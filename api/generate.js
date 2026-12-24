// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Serverless function: turns notes or a topic into a study set using Claude.
// Runs on the server, so the API key is never sent to the browser.
import { cors } from "./_cors.js";

import { liveSession } from "./_session.js";
import { needsAccount } from "./_gate.js";
import { planOf } from "./_plans.js";
import { count, seen, studied } from "./_analytics.js";
import { trace, promptVersion } from "./_trace.js";
import { LIMITS, AI_ENABLED, costMicro, originAllowed, clientIp, whoIs, usageFor, reserve, settle, chargeExtra } from "./_aiguard.js";

const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5";
const API = process.env.ANTHROPIC_API_URL || "https://api.anthropic.com";
const MAX_INPUT = 8000; // characters of notes we accept
const MAX_FILES = 4;
const MAX_UPLOAD_BYTES = 3_000_000; // all files together (Vercel accepts ~4.5 MB per request)
const MAX_FILE_TOKENS = 60_000; // about 25 pages; longer files cost too much per set
// How big a set is depends on how much material there is and the size the student asked for
// (see setSize).
const SET_SIZE = { minCards: 10, maxCards: 40, minQuiz: 6, maxQuiz: 20 };
export const SIZES = ["quick", "standard", "comprehensive"];
const PROMPT_TOKENS = 900; // our own instructions, not the student's material
const MAX_OUTPUT_TOKENS = 11000; // enough for the biggest set (60 cards + 24 questions)
export const SUBJECTS = ["Math", "Science", "English", "History", "Geography", "Languages", "Business", "Computer science", "Arts", "Health", "Other"];

// More material, more cards. A topic or a few lines of notes gets 10; it then grows quickly
// at first and more slowly for long files (a long chapter repeats ideas), so about
// a full paste box -> 17 cards, 2 pages -> 21, 5 pages -> 28, and 15+ pages -> the 40-card maximum.
// The student also picks a size:
//   quick          the essentials: 6-15 cards
//   standard       the numbers above: 10-40 cards
//   comprehensive  everything worth knowing for a unit test: 24-60 cards. This is an upper
//                  limit, not a target: the AI is told to stop when the material runs out.
export function setSize(materialTokens, want = "standard") {
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, Math.round(n)));
  const extra = Math.sqrt(Math.max(0, materialTokens - 150)) * 0.16;
  const base = clamp(SET_SIZE.minCards + extra, SET_SIZE.minCards, SET_SIZE.maxCards);
  if (want === "quick") { const cards = clamp(base * 0.6, 6, 15); return { cards, quiz: clamp(cards * 0.5, 4, 8), want }; }
  if (want === "comprehensive") { const cards = clamp(base * 1.5 + 9, 24, 60); return { cards, quiz: clamp(cards * 0.45, 12, 24), want }; }
  return { cards: base, quiz: clamp(base * 0.5, SET_SIZE.minQuiz, SET_SIZE.maxQuiz), want: "standard" };
}
// Big files use more of the daily AI sets, since they cost more to read and make bigger sets.
// Typed notes (8,000 characters max) always count as 1.
export function setsForMaterial(materialTokens) {
  if (materialTokens > 30_000) return 3; // about 13-25 pages
  if (materialTokens > 10_000) return 2; // about 5-12 pages
  return 1;
}
// Room for the reply: cards are short, quiz questions longer.
function outputTokensFor({ cards, quiz }) {
  return Math.min(MAX_OUTPUT_TOKENS, 700 + cards * 90 + quiz * 170);
}
const ATTEMPTS = 2;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

// The subjects the AI may file a new set under: the student's own list when the page sends
// one, otherwise the broad defaults. Names are stripped to letters, digits, spaces and a few
// harmless marks, so a subject's name can't be used to slip instructions into the prompt.
export function subjectChoices(raw) {
  const names = (Array.isArray(raw) ? raw : []).slice(0, 16)
    .map((n) => String(n ?? "").replace(/[^\p{L}\p{N} &'()+.\/-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40))
    .filter((n) => n.length >= 2);
  const unique = [...new Map(names.map((n) => [n.toLowerCase(), n])).values()];
  return unique.length ? [...unique.filter((n) => n.toLowerCase() !== "other"), "Other"] : SUBJECTS;
}
// The same choice, cleaned the same way, when the student picked the subject themselves.
export const pickedSubject = (raw) => { const [name] = subjectChoices([raw]); return name && name !== "Other" && typeof raw === "string" && raw.trim() ? name : ""; };

// The grade a student gave when they set up their account ("6" to "12", or "college").
// Anything else is ignored, so this can't be used to slip instructions into a prompt.
export function gradeLevel(grade) {
  const g = String(grade ?? "");
  if (/^[678]$/.test(g)) return `grade ${g} (middle school)`;
  if (/^(9|10|11|12)$/.test(g)) return `grade ${g} (high school)`;
  if (g === "college") return "first-year college";
  return "";
}

export function buildPrompt(text, fileCount = 0, size = { cards: 10, quiz: 6, want: "standard" }, grade = "") {
  const level = gradeLevel(grade);
  const source = fileCount
    ? `The student attached ${fileCount === 1 ? "a file" : `${fileCount} files`} (class notes, a lab report, a handout, slides or photos of notes)${text ? " and added the text below" : ""}.
Create a study set from it. Use only facts from the files${text ? " and text" : ""}.`
    : `The student gave you either a topic or their own notes.
Create a study set from it. If it is notes, use only facts from the notes.
If it is a short topic, use accurate, well-established facts at a ${level || "high-school"} level.${level ? `
The student is in ${level}. Use wording and examples that fit that level, but never leave out or water down anything their own notes cover.` : ""}`;
  const depth = size.want === "quick"
    ? `
This is a QUICK set for a short review: only the most important ideas, the ones a test is
most likely to ask.`
    : size.want === "comprehensive"
      ? `
This is a COMPREHENSIVE set for a whole unit test. Go through the material from beginning
to end and cover everything worth knowing: main ideas, then the smaller terms, important
details, formulas, examples and how the ideas are applied.
The numbers below are UPPER LIMITS, not targets. When the material runs out, STOP: a
shorter set of real content is better than a padded one. Never reword an earlier card or
question to reach the number.`
      : size.cards > SET_SIZE.minCards
        ? `
This is a lot of material, so the set is bigger. Cover ALL of it: spread the cards and
questions evenly from the beginning to the end, so nothing important is left out.`
        : "";
  const count = size.want === "comprehensive"
    ? `up to ${size.cards} cards and up to ${size.quiz} quiz questions`
    : `exactly ${size.cards} cards and ${size.quiz} quiz questions`;
  return `You are a study coach. ${source}
${depth}
Save it with the study_set tool.

Accuracy comes first:
- Stay with the student's material. Keep its terminology exactly as written (their teacher's
  words are the ones on the test). Don't add outside facts to notes or files.
- One idea per card. Never put the same fact on two cards, and don't ask a quiz question twice
  in different words.
- If part of the material is unreadable, cut off, contradictory or unclear, leave that part
  out rather than guessing, and say what was unclear in "gaps" (one plain sentence). Leave
  "gaps" empty when everything was clear.
- Write in clear, student-friendly language.

Format: ${count}. Card backs are short (under 25 words).
Each quiz question has exactly 4 options, "answer" is the index (0-3) of the correct one,
the wrong options must be plausible, and the explanation says why the right one is right.
Card fronts must be unique.${fileCount || text.length > 400 ? `
For each card and question, fill "source" with the heading, section or page of the material
it came from (2-6 words, for example "Page 2: Mitosis"). Leave it out if you can't tell.` : ""}
Pick the one "subject" that fits best from the list you're given ("Other" if none does).
${text ? `
Student input:
"""
${text}
"""` : ""}`;
}

// Turns uploaded files into message blocks Claude can read (PDF pages and photos).
export function fileBlocks(files) {
  if (!Array.isArray(files) || !files.length) return [];
  if (files.length > MAX_FILES) throw new UserError(`Attach up to ${MAX_FILES} files at a time.`);
  let bytes = 0;
  return files.map((f) => {
    const data = String(f?.data || "");
    const type = String(f?.type || "");
    // Word documents arrive as their text (read on the student's device); the rest as base64.
    if (type === "text/plain") {
      bytes += Buffer.byteLength(data);
      if (bytes > MAX_UPLOAD_BYTES) throw new UserError("Those files are too big. Keep them under 3 MB together, or upload one chapter at a time.");
      if (!data.trim()) throw new UserError("One of the files doesn't have any text in it.");
      return { type: "document", source: { type: "text", media_type: "text/plain", data }, title: String(f?.name || "Document").slice(0, 120) };
    }
    bytes += Math.floor((data.length * 3) / 4);
    if (bytes > MAX_UPLOAD_BYTES) throw new UserError("Those files are too big. Keep them under 3 MB together, or upload one chapter at a time.");
    if (!/^[A-Za-z0-9+/=]+$/.test(data)) throw new UserError("One of the files couldn't be read. Try attaching it again.");
    if (type === "application/pdf") return { type: "document", source: { type: "base64", media_type: type, data } };
    if (IMAGE_TYPES.has(type)) return { type: "image", source: { type: "base64", media_type: type, data } };
    throw new UserError("Attach a PDF, a Word document or a photo.");
  });
}

export class UserError extends Error {}

// Claude fills in this form, so the reply always comes back as valid, structured data.
export const STUDY_SET_TOOL = {
  name: "study_set",
  description: "Save the finished study set.",
  input_schema: {
    type: "object",
    properties: {
      title: { type: "string", description: "Short title for the set" },
      subject: { type: "string", enum: SUBJECTS },
      gaps: { type: "string", description: "One sentence on anything in the material that was unreadable, cut off or unclear and so was left out. Empty if nothing was." },
      cards: {
        type: "array",
        items: {
          type: "object",
          properties: { front: { type: "string" }, back: { type: "string" }, source: { type: "string", description: "Where in the material this came from, 2-6 words. Optional." } },
          required: ["front", "back"],
        },
      },
      quiz: {
        type: "array",
        items: {
          type: "object",
          properties: {
            question: { type: "string" },
            options: { type: "array", items: { type: "string" } },
            answer: { type: "integer", description: "Index (0-3) of the correct option" },
            explanation: { type: "string" },
            source: { type: "string", description: "Where in the material this came from, 2-6 words. Optional." },
          },
          required: ["question", "options", "answer", "explanation"],
        },
      },
    },
    required: ["title", "cards", "quiz"],
  },
};

// Accepts the tool's data (an object) or, as a fallback, text containing JSON.
export function parseStudySet(raw, subjects = SUBJECTS) {
  let data = raw;
  if (typeof raw === "string") {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start === -1 || end === -1) throw new Error("No JSON in reply");
    data = JSON.parse(raw.slice(start, end + 1));
  }
  if (!data || typeof data !== "object") throw new Error("Empty reply");
  // The same term or the same question twice is dropped (the AI is told not to, but check).
  const key = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const src = (x) => (x && typeof x.source === "string" && x.source.trim() ? { source: x.source.trim().slice(0, 80) } : {});
  const seenCards = new Set(), seenQs = new Set();
  const cards = (data.cards || [])
    .filter((c) => c && c.front && c.back)
    .map((c) => ({ front: String(c.front).trim().slice(0, 200), back: String(c.back).trim().slice(0, 400), ...src(c) }))
    .filter((c) => { const k = key(c.front); if (!k || seenCards.has(k)) return false; seenCards.add(k); return true; });
  const quiz = (data.quiz || [])
    .filter((q) => q && q.question && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4)
    .map((q) => ({
      question: String(q.question).trim().slice(0, 400),
      options: q.options.map((o) => String(o).trim().slice(0, 200)),
      answer: q.answer,
      explanation: String(q.explanation || "").trim().slice(0, 500),
      ...src(q),
    }))
    .filter((q) => { const k = key(q.question); if (!k || seenQs.has(k)) return false; seenQs.add(k); return true; });
  if (cards.length < 4) throw new Error("Not enough flashcards");
  const subject = subjects.includes(data.subject) && data.subject !== "Other" ? data.subject : "";
  const gaps = typeof data.gaps === "string" ? data.gaps.trim().slice(0, 240) : "";
  return { title: String(data.title || "Study set").trim().slice(0, 80), cards, quiz, ...(subject ? { subject } : {}), ...(gaps ? { gaps } : {}) };
}

// The version of the instructions behind a set (see _trace.js): every shape of the prompt, and the form.
export const SET_PROMPT = promptVersion(
  ...SIZES.flatMap((want) => [buildPrompt("sample", 0, { cards: 10, quiz: 6, want }), buildPrompt("sample", 1, { cards: 30, quiz: 15, want }, "11")]),
  STUDY_SET_TOOL,
);
export const aiHeaders = () => ({
  "content-type": "application/json",
  "x-api-key": process.env.ANTHROPIC_API_KEY,
  "anthropic-version": "2023-06-01",
});
// Asks Claude for the set; if the reply is unusable, tries once more before giving up. The accuracy
// test (quality.js) calls this same function, so what it measures is what students get.
// Returns { set, model, spent } with set null when nothing usable came back.
export async function requestSet({ messages, size, subjects = SUBJECTS, chosen = "" }) {
  let spent = 0, set = null, model = MODEL;
  for (let attempt = 1; attempt <= ATTEMPTS && !set; attempt++) {
    const response = await fetch(`${API}/v1/messages`, {
      method: "POST",
      headers: aiHeaders(),
      body: JSON.stringify({
        model: MODEL, max_tokens: outputTokensFor(size), messages,
        tools: [{ ...STUDY_SET_TOOL, input_schema: { ...STUDY_SET_TOOL.input_schema, properties: { ...STUDY_SET_TOOL.input_schema.properties, subject: { type: "string", enum: subjects } } } }],
        tool_choice: { type: "tool", name: "study_set" },
      }),
    }).catch((err) => { console.error("Anthropic request failed", err.message); return null; });
    if (!response) break;
    if (!response.ok) {
      console.error("Anthropic API error", response.status, (await response.text()).slice(0, 300));
      if (response.status < 500) break;
      continue;
    }
    const data = await response.json();
    model = data.model || MODEL;
    spent += costMicro(data.usage?.input_tokens || 0, data.usage?.output_tokens || 0);
    try {
      const tool = (data.content || []).find((b) => b.type === "tool_use" && b.name === "study_set");
      set = parseStudySet(tool ? tool.input : (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join(""), subjects);
      if (chosen) set.subject = chosen; // the student's own choice always wins
    } catch (err) {
      console.error(`Attempt ${attempt}: unusable reply (stop: ${data.stop_reason})`, err.message);
    }
  }
  return { set, model, spent };
}

const LIMIT_MESSAGES = {
  person: (who) => who.signedIn
    ? `You've used all ${who.limit} AI study sets for today. You get more at midnight, and "Type my own" has no limit.`
    : `You've used all ${who.limit} AI study sets for today. Sign in to get ${LIMITS.perAccount} a day, or use "Type my own" (no limit).`,
  minute: () => "Lots of AI study sets are being made from your network right now. Wait a minute and try again.",
  network: () => "Your network has made a lot of AI study sets today. Try again tomorrow, or use \"Type my own\" for now.",
  site: () => "Study Saga has made a lot of AI study sets today. Try again tomorrow, or use \"Type my own\" for now.",
  budget: () => "Study Saga has made a lot of AI study sets today. Try again tomorrow, or use \"Type my own\" for now.",
};

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const session = await liveSession(req);
  const who = whoIs(session, req.body?.device || req.query?.device, await planOf(session));
  // Tell the page when it sent a sign-in that's no longer valid, so it can sign out cleanly
  // instead of looking signed in while being counted as a guest.
  const sessionValid = req.headers?.authorization ? Boolean(session) : null;

  // GET: how many AI sets this person has left today.
  if (req.method === "GET") {
    const u = await usageFor(who).catch(() => ({ limit: who.limit, used: 0, left: who.limit, signedIn: who.signedIn }));
    return res.status(200).json({ ...u, perAccount: LIMITS.perAccount, sessionValid });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Use GET or POST." });
  if (!originAllowed(req)) return res.status(403).json({ error: "AI study sets can only be made from Study Saga." });
  if (needsAccount(req, res, session)) return;
  if (!AI_ENABLED) return res.status(503).json({ error: "AI study sets are paused right now. You can still use \"Type my own\"." });

  const text = String(req.body?.text || "").trim();
  let blocks;
  try {
    blocks = fileBlocks(req.body?.files);
  } catch (err) {
    if (err instanceof UserError) return res.status(400).json({ error: err.message });
    throw err;
  }
  if (!text && !blocks.length) return res.status(400).json({ error: "Type a topic, paste some notes or attach a file first." });
  if (text.length > MAX_INPUT) {
    return res.status(400).json({ error: `That's too long. Keep it under ${MAX_INPUT} characters.` });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: "The server is missing its API key." });
  }

  // Reserve the most this set could possibly cost before spending anything.
  const ip = clientIp(req);
  const worstInput = (blocks.length ? MAX_FILE_TOKENS : 0) + Math.ceil(text.length / 2) + 1500;
  const worst = costMicro(worstInput * ATTEMPTS, MAX_OUTPUT_TOKENS * ATTEMPTS);
  const r = await reserve(who, ip, worst).catch((err) => { console.error(err); return { reason: "site" }; });
  if (!r.ticket) {
    const u = await usageFor(who).catch(() => null);
    return res.status(429).json({ error: LIMIT_MESSAGES[r.reason](who), ...(u || {}) });
  }

  const headers = aiHeaders();
  // Size the set to the material: typed text is about 4 characters per token; files are
  // measured exactly below. The prompt is rebuilt once we know.
  const want = SIZES.includes(req.body?.size) ? req.body.size : "standard";
  let size = setSize(Math.ceil(text.length / 4), want);
  const subjects = subjectChoices(req.body?.subjects);
  const chosen = pickedSubject(req.body?.subject);
  const buildMessages = () => [{ role: "user", content: [...blocks, { type: "text", text: buildPrompt(text, blocks.length, size, req.body?.grade) }] }];
  let messages = buildMessages();
  let spent = 0; // what the AI calls really cost, in millionths of a dollar
  let setsUsed = 1; // big files count as 2 or 3
  let set = null, model = MODEL;
  try {
    // Long files are expensive: check their size first (counting tokens is free).
    if (blocks.length) {
      const check = await fetch(`${API}/v1/messages/count_tokens`, { method: "POST", headers, body: JSON.stringify({ model: MODEL, messages }) });
      const tokens = check.ok ? (await check.json()).input_tokens : null;
      if (tokens && tokens <= MAX_FILE_TOKENS) {
        size = setSize(Math.max(0, tokens - PROMPT_TOKENS), want);
        messages = buildMessages();
      }
      if (!tokens || tokens > MAX_FILE_TOKENS) {
        await settle(r.ticket, 0, { gotSet: false });
        return res.status(400).json({ error: tokens ? `That file is too long (about ${Math.round(tokens / 2500)} pages). Upload one chapter or a few pages at a time.` : "Couldn't read that file. Try again, or save it as a PDF." });
      }
      setsUsed = setsForMaterial(tokens - PROMPT_TOKENS);
      if (!(await chargeExtra(r.ticket, who, setsUsed - 1))) {
        await settle(r.ticket, 0, { gotSet: false });
        const u = await usageFor(who).catch(() => null);
        const pages = Math.round((tokens - PROMPT_TOKENS) / 2500);
        return res.status(429).json({ error: `That file is about ${pages} pages, so it uses ${setsUsed} of your AI sets, but you have ${u ? u.left : "fewer"} left today. Upload a shorter part (up to about 4 pages uses 1 set), or try again tomorrow.`, ...(u || {}) });
      }
    }
    const out = await requestSet({ messages, size, subjects, chosen });
    ({ set, model, spent } = out);
  } catch (err) {
    console.error(err);
  }
  await settle(r.ticket, spent, { gotSet: Boolean(set) });
  if (set) { count("ai_set"); seen(session?.sub, "ai_set"); studied(session?.sub); }
  console.log("AI set", { ok: Boolean(set), cards: set?.cards.length, asked: size, cost_usd: spent / 1_000_000, files: blocks.length, signedIn: who.signedIn });
  const u = await usageFor(who).catch(() => null);
  if (!set) {
    return res.status(502).json({ error: "Couldn't build a study set from that. Try again, or reword it. (This one didn't count toward your limit.)", ...(u || {}) });
  }
  // Where this set came from: kept on the server by id, and sent along with the set.
  const from = blocks.length ? "file" : text.length > 400 ? "notes" : "topic";
  const origin = await trace("S", { model, prompt: SET_PROMPT, from, size: want, cards: set.cards.length, quiz: set.quiz.length });
  return res.status(200).json({ ...set, trace: origin, ...(u || {}), setsUsed, size: want, asked: size.cards });
}
