// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Serverless function: the AI teacher. Turns a topic, notes, files or a spoken question into
// a whiteboard lesson (what to say + what to draw, step by step), and answers questions the
// student asks during the lesson. Uses Claude, through the same limits and dollar budget
// as AI study sets (api/_aiguard.js).
//
//   POST { action: "start", text, files, device }   -> { title, steps, cards, quiz, ...usage }
//        Counts as 1 AI set (big files count as 2 or 3, like study sets).
//   POST { action: "ask", question, lesson, device } -> { steps, questionsLeft }
//        Uses the separate daily question allowance, not AI sets.
// With adult: true (the person said they're 18 or older) and GEMINI_API_KEY set, Gemini
// writes the lesson; otherwise, or if Gemini fails, Claude does. Under-18s always get Claude.
import { cors } from "./_cors.js";
import { readSession } from "./_session.js";
import { LIMITS, AI_ENABLED, QUESTIONS, costMicro, originAllowed, clientIp, whoIs, questionsWho, usageFor, reserve, settle, chargeExtra } from "./_aiguard.js";
import { fileBlocks, UserError, setsForMaterial } from "./generate.js";
import { geminiEnabled, geminiJSON, toGeminiParts } from "./_gemini.js";

const MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5";
const API = process.env.ANTHROPIC_API_URL || "https://api.anthropic.com";
const MAX_INPUT = 8000;
const MAX_QUESTION = 500;
const MAX_CONTEXT = 6000;
const MAX_FILE_TOKENS = 60_000;
const PROMPT_TOKENS = 1200;
const LESSON_OUTPUT_TOKENS = 5000;
const ANSWER_OUTPUT_TOKENS = 1800;
const ATTEMPTS = 2;

// ---------- What Claude fills in ----------

// One thing written or drawn on the whiteboard. Every kind uses only some of the fields.
const BOARD_ITEM = {
  type: "object",
  properties: {
    kind: {
      type: "string",
      enum: ["title", "text", "bullets", "formula", "diagram", "compare", "note"],
      description: "title: a heading. text: one short sentence. bullets: 2-5 short points. formula: an equation or rule in plain text (use ×, ÷, ², √, →; no LaTeX or underscores, so write 'R total = R1 + R2', not 'R_total'). diagram: boxes joined by arrows. compare: two columns side by side. note: a highlighted tip, warning or memory trick.",
    },
    text: { type: "string", description: "For title, text, formula and note. Keep it short: a whiteboard, not a textbook." },
    items: { type: "array", items: { type: "string" }, description: "For bullets: 2-5 points of a few words each." },
    nodes: {
      type: "array",
      description: "For diagram: 2-6 boxes. Labels of 1-4 words.",
      items: { type: "object", properties: { id: { type: "string" }, label: { type: "string" } }, required: ["id", "label"] },
    },
    edges: {
      type: "array",
      description: "For diagram: arrows between boxes, by id. Optional label of 1-3 words.",
      items: { type: "object", properties: { from: { type: "string" }, to: { type: "string" }, label: { type: "string" } }, required: ["from", "to"] },
    },
    layout: { type: "string", enum: ["flow", "cycle", "hub"], description: "For diagram. flow: left to right steps. cycle: a loop (e.g. the water cycle). hub: the first box in the middle, the others around it." },
    left: { type: "object", properties: { title: { type: "string" }, items: { type: "array", items: { type: "string" } } }, description: "For compare." },
    right: { type: "object", properties: { title: { type: "string" }, items: { type: "array", items: { type: "string" } } }, description: "For compare." },
  },
  required: ["kind"],
};

const STEP = {
  type: "object",
  properties: {
    say: { type: "string", description: "What the teacher says out loud in this step: 1-3 friendly sentences (under 55 words) that explain what is being written or drawn." },
    clear: { type: "boolean", description: "true to wipe the board before this step and start a new page (about every 3-4 steps, when moving to a new idea)." },
    board: { type: "array", items: BOARD_ITEM, description: "0-2 things to write or draw on the board in this step." },
  },
  required: ["say", "board"],
};

const LESSON_TOOL = {
  name: "lesson",
  description: "Save the finished whiteboard lesson.",
  input_schema: {
    type: "object",
    properties: {
      title: { type: "string", description: "Short lesson title" },
      steps: { type: "array", items: STEP, description: "8-12 steps that build the idea up from the basics." },
      cards: {
        type: "array",
        description: "6-10 flashcards of the key terms and facts from the lesson.",
        items: { type: "object", properties: { front: { type: "string" }, back: { type: "string" } }, required: ["front", "back"] },
      },
      quiz: {
        type: "array",
        description: "4 check-your-understanding questions about the lesson.",
        items: {
          type: "object",
          properties: {
            question: { type: "string" },
            options: { type: "array", items: { type: "string" } },
            answer: { type: "integer", description: "Index (0-3) of the correct option" },
            explanation: { type: "string" },
          },
          required: ["question", "options", "answer", "explanation"],
        },
      },
    },
    required: ["title", "steps", "cards", "quiz"],
  },
};

const ANSWER_TOOL = {
  name: "answer",
  description: "Answer the student's question as a short whiteboard explanation.",
  input_schema: {
    type: "object",
    properties: {
      steps: { type: "array", items: STEP, description: "2-4 steps. The first step should clear the board and write the student's question as a title." },
    },
    required: ["steps"],
  },
};

const TEACHER = `You are a patient, encouraging teacher for high-school students, teaching at a whiteboard.
Explain step by step, starting from what the student already knows. Each step, say 1-3 sentences
out loud and write or draw at most 2 things. The board shows only key words, formulas and drawings;
the full explanation is in what you say. Use a diagram whenever there is a process, cycle, cause and
effect or parts of a whole; use compare for differences; use formula for any equation; use a worked
example with numbers for math and science. Use plain, friendly language and short sentences.
Keep everything accurate and appropriate for a school classroom. If a request isn't something a
teacher would teach, politely teach the closest school topic instead.`;

function lessonPrompt(text, fileCount) {
  const source = fileCount
    ? `The student attached ${fileCount === 1 ? "a file" : `${fileCount} files`} (notes, a handout, slides or photos)${text ? " and wrote the text below" : ""}.
Teach the main ideas in the material. Use its facts and examples.`
    : `The student wants a lesson on the topic or notes below. If it's notes, teach what they cover.`;
  return `${TEACHER}

${source}
Make a lesson of 8-12 steps that takes about 3-5 minutes to listen to, plus flashcards and 4 check questions.
Start with a step that writes the title and says what they'll learn. End with a step that sums up the 2-3 big ideas.
Save it with the lesson tool.${text ? `

Student input:
"""
${text}
"""` : ""}`;
}

function answerPrompt(question, context) {
  return `${TEACHER}

You are in the middle of this lesson:
"""
${context}
"""

The student asks: "${question}"

Answer it in 2-4 whiteboard steps. If the question is unclear, answer the most likely meaning.
If it's off-topic but school-related, answer briefly and connect it back. Save it with the answer tool.`;
}

// ---------- Checking what comes back ----------

const str = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\p{Cf}/gu, "").replace(/\s+/g, " ").trim().slice(0, max);
const list = (v, maxItems, maxLen) => (Array.isArray(v) ? v : []).map((x) => str(x, maxLen)).filter(Boolean).slice(0, maxItems);

function cleanItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  const kind = String(raw.kind || "");
  switch (kind) {
    case "title": case "text": case "formula": case "note": {
      const text = str(raw.text, kind === "title" ? 80 : 180);
      return text ? { kind, text } : null;
    }
    case "bullets": {
      const items = list(raw.items, 6, 90);
      return items.length ? { kind, items } : null;
    }
    case "compare": {
      const side = (s) => ({ title: str(s?.title, 40), items: list(s?.items, 5, 70) });
      const left = side(raw.left), right = side(raw.right);
      return left.items.length && right.items.length ? { kind, left, right } : null;
    }
    case "diagram": {
      const nodes = (Array.isArray(raw.nodes) ? raw.nodes : []).slice(0, 6)
        .map((n) => ({ id: str(n?.id, 20), label: str(n?.label, 40) }))
        .filter((n) => n.id && n.label);
      const ids = new Set(nodes.map((n) => n.id));
      const edges = (Array.isArray(raw.edges) ? raw.edges : []).slice(0, 10)
        .map((e) => ({ from: str(e?.from, 20), to: str(e?.to, 20), label: str(e?.label, 30) }))
        .filter((e) => ids.has(e.from) && ids.has(e.to) && e.from !== e.to);
      const layout = ["flow", "cycle", "hub"].includes(raw.layout) ? raw.layout : "flow";
      return nodes.length >= 2 ? { kind, nodes, edges, layout } : null;
    }
    default:
      return null;
  }
}

export function cleanSteps(raw, maxSteps) {
  const steps = (Array.isArray(raw) ? raw : []).slice(0, maxSteps).map((s) => ({
    say: str(s?.say, 420),
    clear: Boolean(s?.clear),
    board: (Array.isArray(s?.board) ? s.board : []).slice(0, 2).map(cleanItem).filter(Boolean),
  })).filter((s) => s.say);
  return steps;
}

// Starts a fresh board page when a new heading appears or the board would get crowded
// (a diagram takes the room of about two lines), so the board never becomes one long scroll.
export function pageBreaks(steps) {
  let used = 0;
  steps.forEach((s, i) => {
    const room = s.board.reduce((n, b) => n + (b.kind === "diagram" || b.kind === "compare" ? 2 : 1), 0);
    if (i === 0 || s.board.some((b) => b.kind === "title") || used + room > 4) s.clear = true;
    used = s.clear ? room : used + room;
  });
  return steps;
}

export function parseLesson(data) {
  if (!data || typeof data !== "object") throw new Error("Empty reply");
  const steps = pageBreaks(cleanSteps(data.steps, 14));
  if (steps.length < 4) throw new Error("Not enough steps");
  const cards = (Array.isArray(data.cards) ? data.cards : [])
    .map((c) => ({ front: str(c?.front, 120), back: str(c?.back, 200) }))
    .filter((c) => c.front && c.back).slice(0, 12);
  const quiz = (Array.isArray(data.quiz) ? data.quiz : [])
    .filter((q) => q && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4)
    .map((q) => ({ question: str(q.question, 240), options: q.options.map((o) => str(o, 120)), answer: q.answer, explanation: str(q.explanation, 300) }))
    .slice(0, 6);
  if (cards.length < 4) throw new Error("Not enough flashcards"); // the games need at least 4
  return { title: str(data.title, 80) || "Lesson", steps, cards, quiz };
}

// ---------- Calling Gemini (18+ only) ----------

// Same prompt and the same JSON shape as Claude's tool, so the rest of the app can't tell the
// difference. Any failure returns null and the caller uses Claude instead.
async function askGemini(parts, schema, maxTokens, parse) {
  try {
    const g = await geminiJSON([...parts], schema, maxTokens);
    return { result: parse(g.data), spent: g.costMicro };
  } catch (err) {
    console.error("Gemini lesson failed, using Claude", err.message);
    return null;
  }
}
const JSON_NOTE = "\n\nReply with JSON only, following the schema.";

// ---------- Calling Claude ----------

async function askClaude(headers, body, toolName, parse) {
  let spent = 0;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const response = await fetch(`${API}/v1/messages`, {
      method: "POST", headers,
      body: JSON.stringify({ model: MODEL, ...body, tool_choice: { type: "tool", name: toolName } }),
    });
    if (!response.ok) {
      console.error("Anthropic API error", response.status, (await response.text()).slice(0, 300));
      if (response.status < 500) break;
      continue;
    }
    const data = await response.json();
    spent += costMicro(data.usage?.input_tokens || 0, data.usage?.output_tokens || 0);
    try {
      const tool = (data.content || []).find((b) => b.type === "tool_use" && b.name === toolName);
      if (!tool) throw new Error("No tool call");
      return { result: parse(tool.input), spent };
    } catch (err) {
      console.error(`Lesson attempt ${attempt}: unusable reply (stop: ${data.stop_reason})`, err.message);
    }
  }
  return { result: null, spent };
}

const LIMIT_MESSAGES = {
  person: (who) => who.signedIn
    ? `You've used all ${who.limit} AI study sets and lessons for today. You get more at midnight.`
    : `You've used all ${who.limit} AI study sets and lessons for today. Sign in to get ${LIMITS.perAccount} a day.`,
  minute: () => "Lots of lessons are being made from your network right now. Wait a minute and try again.",
  network: () => "Your network has made a lot of AI lessons today. Try again tomorrow.",
  site: () => "Cram Arcade has taught a lot of lessons today. Try again tomorrow.",
  budget: () => "Cram Arcade has taught a lot of lessons today. Try again tomorrow.",
};
const QUESTION_MESSAGES = {
  person: (who) => `You've asked all ${who.limit} questions for today. You can ask more tomorrow${who.signedIn ? "" : `, or sign in to ask ${LIMITS.questionsPerAccount} a day`}.`,
  minute: () => "Lots of questions are coming from your network right now. Wait a minute and ask again.",
  network: () => "Your network has asked a lot of questions today. Try again tomorrow.",
  site: () => "The teacher has answered a lot of questions today. Try again tomorrow.",
  budget: () => "The teacher has answered a lot of questions today. Try again tomorrow.",
};

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  if (!originAllowed(req)) return res.status(403).json({ error: "Lessons can only be started from Cram Arcade." });
  if (!AI_ENABLED) return res.status(503).json({ error: "AI lessons are paused right now." });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: "The server is missing its API key." });

  const session = readSession(req);
  const who = whoIs(session, req.body?.device);
  const ip = clientIp(req);
  const headers = { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" };
  const action = req.body?.action;
  const useGemini = req.body?.adult === true && geminiEnabled();

  // ---- A question during the lesson ----
  if (action === "ask") {
    const question = str(req.body?.question, MAX_QUESTION);
    const context = String(req.body?.lesson || "").slice(0, MAX_CONTEXT);
    if (!question) return res.status(400).json({ error: "Type or say your question first." });
    const qWho = questionsWho(who);
    const worst = costMicro((Math.ceil((context.length + question.length) / 3) + PROMPT_TOKENS) * ATTEMPTS, ANSWER_OUTPUT_TOKENS * ATTEMPTS);
    const r = await reserve(qWho, ip, worst, QUESTIONS).catch((err) => { console.error(err); return { reason: "site" }; });
    if (!r.ticket) return res.status(429).json({ error: QUESTION_MESSAGES[r.reason](qWho) });
    let out = { result: null, spent: 0 };
    const parseAnswer = (input) => {
      const steps = pageBreaks(cleanSteps(input?.steps, 5));
      if (!steps.length) throw new Error("No steps");
      return steps;
    };
    try {
      if (useGemini) out = (await askGemini([{ text: answerPrompt(question, context) + JSON_NOTE }], ANSWER_TOOL.input_schema, ANSWER_OUTPUT_TOKENS * 2, parseAnswer)) || out;
      if (!out.result) {
        out = await askClaude(headers, {
          max_tokens: ANSWER_OUTPUT_TOKENS,
          messages: [{ role: "user", content: answerPrompt(question, context) }],
          tools: [ANSWER_TOOL],
        }, "answer", parseAnswer);
      }
    } catch (err) { console.error(err); }
    await settle(r.ticket, out.spent, { gotSet: Boolean(out.result) });
    const u = await usageFor(qWho).catch(() => null);
    if (!out.result) return res.status(502).json({ error: "The teacher couldn't answer that one. Try asking it a different way. (It didn't count.)" });
    return res.status(200).json({ steps: out.result, questionsLeft: u?.left ?? null });
  }

  // ---- Start a lesson ----
  if (action !== "start") return res.status(400).json({ error: "Unknown action." });
  const text = String(req.body?.text || "").trim();
  let blocks;
  try {
    blocks = fileBlocks(req.body?.files);
  } catch (err) {
    if (err instanceof UserError) return res.status(400).json({ error: err.message });
    throw err;
  }
  if (!text && !blocks.length) return res.status(400).json({ error: "Type or say a topic, paste notes or attach a file first." });
  if (text.length > MAX_INPUT) return res.status(400).json({ error: `That's too long. Keep it under ${MAX_INPUT} characters.` });

  const worstInput = (blocks.length ? MAX_FILE_TOKENS : 0) + Math.ceil(text.length / 2) + PROMPT_TOKENS;
  const r = await reserve(who, ip, costMicro(worstInput * ATTEMPTS, LESSON_OUTPUT_TOKENS * ATTEMPTS)).catch((err) => { console.error(err); return { reason: "site" }; });
  if (!r.ticket) {
    const u = await usageFor(who).catch(() => null);
    return res.status(429).json({ error: LIMIT_MESSAGES[r.reason](who), ...(u || {}) });
  }

  const messages = [{ role: "user", content: [...blocks, { type: "text", text: lessonPrompt(text, blocks.length) }] }];
  let out = { result: null, spent: 0 };
  let setsUsed = 1;
  let provider = "claude";
  try {
    if (blocks.length) {
      // Measure the files first (free), like study sets: long files cost more.
      const check = await fetch(`${API}/v1/messages/count_tokens`, { method: "POST", headers, body: JSON.stringify({ model: MODEL, messages }) });
      const tokens = check.ok ? (await check.json()).input_tokens : null;
      if (!tokens || tokens > MAX_FILE_TOKENS) {
        await settle(r.ticket, 0, { gotSet: false });
        return res.status(400).json({ error: tokens ? `That file is too long (about ${Math.round(tokens / 2500)} pages). Upload one chapter or a few pages at a time.` : "Couldn't read that file. Try again, or save it as a PDF." });
      }
      setsUsed = setsForMaterial(tokens - PROMPT_TOKENS);
      if (!(await chargeExtra(r.ticket, who, setsUsed - 1))) {
        await settle(r.ticket, 0, { gotSet: false });
        const u = await usageFor(who).catch(() => null);
        return res.status(429).json({ error: `That file is big, so a lesson on it uses ${setsUsed} of your AI sets, but you have ${u ? u.left : "fewer"} left today. Upload a shorter part, or try again tomorrow.`, ...(u || {}) });
      }
    }
    if (useGemini) {
      const parts = [...toGeminiParts(blocks), { text: lessonPrompt(text, blocks.length) + JSON_NOTE }];
      const g = await askGemini(parts, LESSON_TOOL.input_schema, LESSON_OUTPUT_TOKENS * 2, parseLesson);
      if (g) { out = g; provider = "gemini"; }
    }
    if (!out.result) out = await askClaude(headers, { max_tokens: LESSON_OUTPUT_TOKENS, messages, tools: [LESSON_TOOL] }, "lesson", parseLesson);
  } catch (err) {
    console.error(err);
  }
  await settle(r.ticket, out.spent, { gotSet: Boolean(out.result) });
  console.log("AI lesson", { ok: Boolean(out.result), provider, steps: out.result?.steps.length, cost_usd: out.spent / 1_000_000, files: blocks.length, signedIn: who.signedIn });
  const u = await usageFor(who).catch(() => null);
  if (!out.result) return res.status(502).json({ error: "Couldn't make a lesson from that. Try again, or reword it. (This one didn't count toward your limit.)", ...(u || {}) });
  return res.status(200).json({ ...out.result, ...(u || {}), setsUsed, provider });
}
