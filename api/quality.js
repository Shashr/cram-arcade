// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Quality: problem reports from students, and the accuracy test.
//
//   GET                                            (anyone)      -> { accuracy }   the published result, or null
//   POST { action: "report", kind, reason, … }     (signed in)   -> { ok }
//   GET ?view=reports                              (developer)   -> { reports }
//   GET ?view=trace&id=S-…                         (developer)   -> { trace }
//   POST { action: "report-verdict", id, verdict } (developer)   -> { ok }
//   GET ?view=runs                                 (developer)   -> { runs, now, budget }
//   GET ?view=run&id=…                             (developer)   -> { run, cases, score, cards, review }
//   POST { action: "run-start", size }             (developer)   -> { run }
//   POST { action: "run-step", id, case }          (developer)   -> { case, … }     makes and checks one case
//   POST { action: "run-verdict", id, item, verdict } (developer) -> { score, cards }
//   POST { action: "publish" | "unpublish", id }   (developer)   -> { accuracy }
//   GET ?view=tutor-runs                           (developer)   -> { runs, now }
//   GET ?view=tutor-run&id=…                       (developer)   -> { run, lessons, score }
//   POST { action: "tutor-start", size }           (developer)   -> { run }
//   GET ?view=tutor-todo&id=…                      (developer)   -> { lessons, student }   what tutor-test.js should teach
//   POST { action: "tutor-lesson", id, lesson, recording } (developer) -> { ok }   saves and checks one recorded lesson
//   POST { action: "tutor-verdict", id, problem, verdict } (developer) -> { score }
import crypto from "node:crypto";
import { db } from "./_db.js";
import { cors } from "./_cors.js";
import { liveSession } from "./_session.js";
import { needsAccount } from "./_gate.js";
import { tooMany, SLOW_DOWN } from "./_ratelimit.js";
import { AI_ENABLED, originAllowed } from "./_aiguard.js";
import { trace, readTrace, TRACE_ID } from "./_trace.js";
import { isAdmin } from "./admin.js";
import { SET_PROMPT, buildPrompt, requestSet, setSize } from "./generate.js";
import { PRACTICE_PROMPT, requestQuestions } from "./practice.js";
import { TUTOR_MODEL, TUTOR_PROMPT } from "./tutor.js";
import { TUTOR_CASES, TUTOR_CASES_VERSION, TUTOR_QUICK, TUTOR_STUDENT } from "./_tutorcases.js";
import { cleanLesson, counts, leakProblem, reviewLesson, transcript, tutorScore, TUTOR_TYPES } from "./_tutoreval.js";
import { CASES, CASES_VERSION, QUICK } from "./_evalcases.js";
import { CHECK_MODEL, EVAL, checkItems, chunksFor, itemsFrom, needsPerson, score, setMaterial, slimItems, worstCaseMicro } from "./_evals.js";

const DAY = 86400;
const str = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const parse = (raw) => { try { return JSON.parse(raw || "null"); } catch { return null; } };
const GEN_MODEL = process.env.CLAUDE_MODEL || "claude-haiku-5-5";

/* ---------- Reports ---------- */
const REPORT_DAYS = 400, MAX_REPORTS = 1000;
export const REASONS = ["wrong", "several", "unclear", "off_topic", "other"];
const KINDS = ["quiz", "card", "practice", "help"];
async function addReport(b) {
  const kind = KINDS.includes(b.kind) ? b.kind : null, reason = REASONS.includes(b.reason) ? b.reason : null;
  const question = str(b.question, 600), answer = str(b.answer, 1200);
  if (!kind || !reason || !question || !answer) return false;
  const options = (Array.isArray(b.options) ? b.options : []).slice(0, 4).map((o) => str(o, 200)).filter(Boolean);
  const from = TRACE_ID.test(String(b.trace || "")) ? String(b.trace) : "";
  const record = {
    kind, question, answer, ...(options.length ? { options } : {}), ...(str(b.explanation, 500) ? { explanation: str(b.explanation, 500) } : {}),
    trace: from, edited: b.edited === true, at: Date.now(), count: 1, reasons: { [reason]: 1 }, notes: str(b.note, 300) ? [str(b.note, 300)] : [], verdict: "",
    // What the server itself recorded about where it came from, not what the browser says.
    origin: await readTrace(from),
  };
  // The same question reported again adds to the first report. The id is made from the question.
  const id = crypto.createHash("sha256").update(JSON.stringify([kind, from, question, answer])).digest("hex").slice(0, 16);
  const old = parse(await db.get(`report:${id}`));
  if (old) {
    Object.assign(record, { count: old.count + 1, reasons: { ...old.reasons, [reason]: (old.reasons?.[reason] || 0) + 1 }, notes: [...record.notes, ...(old.notes || [])].slice(0, 8), verdict: old.verdict, first: old.first || old.at, origin: record.origin || old.origin });
  }
  await db.set(`report:${id}`, JSON.stringify(record));
  await Promise.all([db.expire(`report:${id}`, REPORT_DAYS * DAY), db.hset("reports", id, String(record.at))]);
  return true;
}
async function listReports() {
  const index = Object.entries(await db.hgetall("reports")).sort((a, b) => Number(b[1]) - Number(a[1]));
  // Only the newest thousand are kept, so nobody can fill the database with reports.
  for (const [id] of index.slice(MAX_REPORTS)) await Promise.all([db.del(`report:${id}`), db.hdel("reports", id)]);
  const ids = index.slice(0, MAX_REPORTS).map(([id]) => id);
  const out = [];
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200), raws = await db.mget(...chunk.map((id) => `report:${id}`));
    raws.forEach((raw, k) => { const r = parse(raw); if (r) out.push({ id: chunk[k], ...r }); else db.hdel("reports", chunk[k]).catch(() => {}); });
  }
  return out;
}

/* ---------- Runs of the accuracy test ----------
   evals            hash: run id -> its summary line
   eval:{id}        hash: "run" -> details, "case:{id}" -> its items, "v:{item}" -> a person's verdict,
                    "claim:{case}" -> when a step started on it, "cost" -> millionths of a dollar
   eval:published   the result the public page shows */
const RUN_DAYS = 800;
const month = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date()).slice(0, 7);
async function loadRun(id) {
  if (!/^R-[2-9A-HJ-NP-Z]{8}$/.test(String(id || ""))) return null;
  const all = await db.hgetall(`eval:${id}`), run = parse(all.run);
  if (!run) return null;
  const cases = {}, verdicts = {};
  for (const [k, v] of Object.entries(all)) {
    if (k.startsWith("case:")) cases[k.slice(5)] = parse(v);
    else if (k.startsWith("v:")) verdicts[k.slice(2)] = v;
  }
  return { run, cases, verdicts, cost: Number(all.cost || 0) };
}
const isDone = (c) => Boolean(c?.items?.length && c.items.every((it) => it.result));
function results({ run, cases, verdicts, cost }) {
  const items = run.cases.flatMap((id) => (cases[id]?.items || []).map((it) => ({ ...it, subject: CASES.find((c) => c.id === id)?.subject || "Other" })));
  const done = run.cases.filter((id) => isDone(cases[id]));
  return {
    items, done, complete: done.length === run.cases.length, costUsd: cost / 1e6,
    score: score(items, verdicts), cards: score(items, verdicts, "cards"),
  };
}
async function saveSummary(id) {
  const loaded = await loadRun(id);
  if (!loaded) return null;
  const r = results(loaded), { run } = loaded;
  const line = { id, at: run.at, size: run.size, cases: run.cases.length, done: r.done.length, complete: r.complete, costUsd: r.costUsd, model: run.model, setPrompt: run.setPrompt, practicePrompt: run.practicePrompt, checker: run.checker, n: r.score.n, share: r.score.share, low: r.score.low, high: r.score.high, waiting: r.score.waiting };
  await db.hset("evals", id, JSON.stringify(line));
  return { loaded, r, line };
}
// Is what was tested still what students get? Any change to the model or the instructions makes a result old.
const stillCurrent = (x) => x.model === GEN_MODEL && x.setPrompt === SET_PROMPT && x.practicePrompt === PRACTICE_PROMPT;
export async function publishedAccuracy() {
  const p = parse(await db.get("eval:published"));
  return p ? { ...p, current: stillCurrent(p) } : null;
}

// Makes and checks one case. Safe to call again: what is already made or checked isn't paid for twice.
async function runStep(id, caseId) {
  const loaded = await loadRun(id);
  const c = CASES.find((x) => x.id === caseId);
  if (!loaded || !c || !loaded.run.cases.includes(caseId)) return { status: 404, body: { error: "That run or case doesn't exist." } };
  const key = `eval:${id}`, monthKey = `evm:${month()}`;
  let saved = loaded.cases[caseId];
  if (isDone(saved)) return { status: 200, body: { case: caseId, done: true } };
  // One step at a time for each case. A claim older than six minutes belongs to a step that died.
  const claim = `claim:${caseId}`;
  if (!(await db.hsetnx(key, claim, String(Date.now())))) {
    const at = Number((await db.hgetall(key))[claim] || 0);
    if (Date.now() - at < 360_000) return { status: 409, body: { error: "This case is already being checked.", busy: true } };
    await db.hset(key, claim, String(Date.now()));
  }
  let reserved = 0, spent = 0;
  const settle = async () => { const diff = spent - reserved; reserved = 0; spent = 0; if (diff) await Promise.all([db.hincrby(key, "cost", diff), db.hincrby(monthKey, "cost", diff)]); };
  try {
    // Hold back the most this case could cost before spending anything.
    const worst = worstCaseMicro(saved?.items ? chunksFor(saved.items.filter((it) => !it.result)) : 4) + 20_000;
    const [runNow, monthNow] = await Promise.all([db.hincrby(key, "cost", worst), db.hincrby(monthKey, "cost", worst)]);
    reserved = worst;
    await db.expire(monthKey, 70 * DAY);
    if (Number(runNow) > EVAL.runBudget * 1e6 || Number(monthNow) > EVAL.monthBudget * 1e6) {
      const which = Number(runNow) > EVAL.runBudget * 1e6 ? `this run's limit of $${EVAL.runBudget}` : `the month's limit of $${EVAL.monthBudget}`;
      return { status: 429, body: { error: `Stopped before going past ${which}. What's been checked so far is saved.`, budget: true } };
    }
    if (!saved?.items) {
      const size = setSize(Math.ceil(c.text.length / 4), "standard");
      const made = await requestSet({ messages: [{ role: "user", content: buildPrompt(c.text, 0, size, c.grade) }], size });
      spent += made.spent;
      if (!made.set) return { status: 502, body: { error: "The app couldn't make a set for this case." } };
      const level = CASES.indexOf(c) % 2 ? "hard" : "medium";
      const asked = await requestQuestions({ title: made.set.title, material: setMaterial(made.set), level, counts: { knowledge: 2, thinking: 2, application: 2, communication: 0 } });
      spent += asked.spent;
      const [setTrace, practiceTrace] = await Promise.all([
        trace("S", { model: made.model, prompt: SET_PROMPT, from: c.kind, run: id, case: caseId }),
        asked.result ? trace("P", { model: asked.model, prompt: PRACTICE_PROMPT, from: "set", level, run: id, case: caseId }) : null,
      ]);
      saved = { title: made.set.title, items: itemsFrom(caseId, made.set, asked.result, { set: setTrace.id, practice: practiceTrace?.id || "" }) };
      await db.hset(key, `case:${caseId}`, JSON.stringify(saved));
    }
    const out = await checkItems(c, saved.items, id);
    spent += out.spent;
    if (!out.left) slimItems(saved.items);
    await db.hset(key, `case:${caseId}`, JSON.stringify(saved));
    if (out.left) return { status: 502, body: { error: out.error || `${out.left} answers couldn't be checked. Press Continue to try them again.` } };
    return { status: 200, body: { case: caseId, done: true } };
  } finally {
    await settle().catch((err) => console.error("eval settle failed", err.message));
    await db.hdel(key, claim).catch(() => {});
    await saveSummary(id).catch(() => {});
  }
}

/* ---------- The tutor test ----------
   tevals          hash: run id -> its summary line
   teval:{id}      hash: "run", "l:{lesson}" -> { recording, review, counts }, "v:{lesson}.{problem}" -> verdict, "cost" */
async function loadTutorRun(id) {
  if (!/^T-[2-9A-HJ-NP-Z]{8}$/.test(String(id || ""))) return null;
  const all = await db.hgetall(`teval:${id}`), run = parse(all.run);
  if (!run) return null;
  const lessons = {}, verdicts = {};
  for (const [k, v] of Object.entries(all)) { if (k.startsWith("l:")) lessons[k.slice(2)] = parse(v); else if (k.startsWith("v:")) verdicts[k.slice(2)] = v; }
  // Looked for when a run is opened, so runs from before this check get it too.
  for (const l of Object.values(lessons)) { const leak = l?.review && l.recording && leakProblem(l.recording); if (leak) l.review.problems.push(leak); }
  const done = run.lessons.filter((x) => lessons[x]?.review).map((x) => ({ id: x, subject: TUTOR_CASES.find((c) => c.id === x)?.subject || "", ...lessons[x] }));
  return { run, lessons, verdicts, done, cost: Number(all.cost || 0), score: tutorScore(done, verdicts) };
}
const tutorCurrent = (x) => x.model === TUTOR_MODEL && x.prompt === TUTOR_PROMPT;
async function saveTutorSummary(id) {
  const t = await loadTutorRun(id);
  if (!t) return null;
  const { run, score: s } = t, line = { id, at: run.at, size: run.size, lessons: run.lessons.length, done: t.done.length, model: run.model, prompt: run.prompt, build: run.build, good: s.good, n: s.n, share: s.share, low: s.low, high: s.high, waiting: s.waiting, costUsd: t.cost / 1e6 };
  await db.hset("tevals", id, JSON.stringify(line));
  return { t, line };
}
async function saveLesson(id, lessonId, recording) {
  const t = await loadTutorRun(id), c = TUTOR_CASES.find((x) => x.id === lessonId);
  if (!t || !c || !t.run.lessons.includes(lessonId)) return { status: 404, body: { error: "That run or lesson doesn't exist." } };
  if (t.lessons[lessonId]?.review) return { status: 200, body: { ok: true } };
  const key = `teval:${id}`, monthKey = `evm:${month()}`, lesson = cleanLesson(recording);
  // Saved before it is checked, so a lesson never has to be taught twice.
  await db.hset(key, `l:${lessonId}`, JSON.stringify({ recording: lesson }));
  const worst = worstCaseMicro(1) + 60_000;
  const [runNow, monthNow] = await Promise.all([db.hincrby(key, "cost", worst), db.hincrby(monthKey, "cost", worst)]);
  await db.expire(monthKey, 70 * DAY);
  let spent = 0;
  try {
    if (Number(runNow) > EVAL.runBudget * 1e6 || Number(monthNow) > EVAL.monthBudget * 1e6) return { status: 429, body: { error: "Stopped before going past the spending limit for tests. What's been recorded is saved.", budget: true } };
    const out = await reviewLesson(c, lesson);
    spent = out.spent || 0;
    if (!out.review) return { status: 502, body: { error: out.error } };
    await db.hset(key, `l:${lessonId}`, JSON.stringify({ recording: lesson, review: out.review, counts: counts(lesson) }));
    return { status: 200, body: { ok: true } };
  } finally {
    await Promise.all([db.hincrby(key, "cost", spent - worst), db.hincrby(monthKey, "cost", spent - worst)]).catch(() => {});
    await saveTutorSummary(id).catch(() => {});
  }
}

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const view = String(req.query?.view || ""), action = String(req.body?.action || "");

  // The published result, for the public page. Nothing about any student is in it.
  if (req.method === "GET" && !view) return res.status(200).json({ accuracy: await publishedAccuracy().catch(() => null) });

  const session = await liveSession(req);
  if (req.method === "POST" && action === "report") {
    if (!originAllowed(req)) return res.status(403).json({ error: "Reports can only be sent from Study Saga." });
    if (needsAccount(req, res, session)) return;
    if (await tooMany(req, "report", 25, 3600, session?.sub ? `acct:${session.sub}` : undefined)) return res.status(429).json({ error: "That's a lot of reports in one hour. Try again a bit later." });
    if (!(await addReport(req.body))) return res.status(400).json({ error: "That report is missing something. Try again." });
    return res.status(200).json({ ok: true });
  }

  // Everything below is for the developers only, decided on the server every time.
  if (!session) return res.status(401).json({ error: "Sign in first." });
  if (!(await isAdmin(session))) return res.status(403).json({ error: "This page is for the developers." });
  if (await tooMany(req, "quality", 1500, 3600, `acct:${session.sub}`)) return res.status(429).json(SLOW_DOWN);

  if (req.method === "GET") {
    if (view === "reports") return res.status(200).json({ reports: await listReports() });
    if (view === "trace") return res.status(200).json({ trace: await readTrace(req.query.id) });
    if (view === "runs") {
      const runs = Object.values(await db.hgetall("evals")).map(parse).filter(Boolean).sort((a, b) => b.at - a.at);
      const spentMonth = Number((await db.hgetall(`evm:${month()}`)).cost || 0) / 1e6;
      return res.status(200).json({
        runs: runs.map((r) => ({ ...r, current: stillCurrent(r) })), published: await publishedAccuracy(),
        now: { model: GEN_MODEL, setPrompt: SET_PROMPT, practicePrompt: PRACTICE_PROMPT, checker: CHECK_MODEL },
        sizes: { quick: QUICK.length, full: CASES.length }, budget: { runUsd: EVAL.runBudget, monthUsd: EVAL.monthBudget, spentMonthUsd: spentMonth }, minToPublish: EVAL.minToPublish,
      });
    }
    if (view === "run") {
      const loaded = await loadRun(req.query.id);
      if (!loaded) return res.status(404).json({ error: "That run doesn't exist." });
      const r = results(loaded);
      return res.status(200).json({
        run: { ...loaded.run, current: stillCurrent(loaded.run) }, costUsd: r.costUsd, complete: r.complete, minToPublish: EVAL.minToPublish,
        cases: loaded.run.cases.map((id) => { const c = CASES.find((x) => x.id === id); return { id, subject: c?.subject, kind: c?.kind, name: c?.kind === "topic" ? c.text : c?.text.split("\n")[0], done: isDone(loaded.cases[id]) }; }),
        score: r.score, cards: r.cards,
        // What needs a person: every disagreement, and the random hand check.
        review: r.items.filter(needsPerson).map((it) => ({ ...it, notes: CASES.find((c) => it.id.startsWith(`${c.id}.`) && c.kind === "notes")?.text || "", verdict: loaded.verdicts[it.id] || "" })),
      });
    }
    if (view === "tutor-runs") {
      const runs = Object.values(await db.hgetall("tevals")).map(parse).filter(Boolean).sort((a, b) => b.at - a.at);
      return res.status(200).json({ runs: runs.map((r) => ({ ...r, current: tutorCurrent(r) })), sizes: { quick: TUTOR_QUICK.length, full: TUTOR_CASES.length }, now: { model: TUTOR_MODEL, prompt: TUTOR_PROMPT } });
    }
    if (view === "tutor-todo") {
      const t = await loadTutorRun(req.query.id);
      if (!t) return res.status(404).json({ error: "That run doesn't exist." });
      // Only what the pretend student types. The answer key stays here.
      return res.status(200).json({ student: TUTOR_STUDENT, current: tutorCurrent(t.run), total: t.run.lessons.length, lessons: t.run.lessons.filter((x) => !t.lessons[x]?.review).map((x) => { const c = TUTOR_CASES.find((y) => y.id === x); return { id: x, title: c.title, say: c.say, recording: t.lessons[x]?.recording ? true : undefined }; }) });
    }
    if (view === "tutor-run") {
      const t = await loadTutorRun(req.query.id);
      if (!t) return res.status(404).json({ error: "That run doesn't exist." });
      return res.status(200).json({
        run: { ...t.run, current: tutorCurrent(t.run) }, costUsd: t.cost / 1e6, score: t.score, types: TUTOR_TYPES,
        lessons: t.run.lessons.map((x) => { const c = TUTOR_CASES.find((y) => y.id === x), l = t.lessons[x]; return { id: x, title: c?.title, subject: c?.subject, facts: c?.facts, done: Boolean(l?.review), counts: l?.counts, summary: l?.review?.summary, teaching: l?.review?.teaching || [], transcript: l?.recording ? transcript(l.recording) : "", problems: (l?.review?.problems || []).map((p) => ({ ...p, verdict: t.verdicts[`${x}.${p.id}`] || "" })) }; }),
      });
    }
    return res.status(400).json({ error: "Unknown view." });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Use GET or POST." });

  if (action === "report-verdict") {
    const id = String(req.body.id || ""), verdict = String(req.body.verdict || "");
    if (!["", "wrong", "fine"].includes(verdict)) return res.status(400).json({ error: "Pick wrong or fine." });
    const r = /^[0-9a-f]{16}$/.test(id) ? parse(await db.get(`report:${id}`)) : null;
    if (!r) return res.status(404).json({ error: "That report is gone." });
    await db.set(`report:${id}`, JSON.stringify({ ...r, verdict }));
    await db.expire(`report:${id}`, REPORT_DAYS * DAY);
    return res.status(200).json({ ok: true });
  }
  if (action === "run-start") {
    if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: "The server is missing its API key." });
    if (!AI_ENABLED) return res.status(503).json({ error: "AI is switched off right now." });
    const size = req.body.size === "full" ? "full" : "quick";
    const id = `R-${[...crypto.randomBytes(8)].map((b) => "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"[b % 32]).join("")}`;
    const run = { id, at: Date.now(), size, cases: size === "full" ? CASES.map((c) => c.id) : QUICK, casesVersion: CASES_VERSION, model: GEN_MODEL, setPrompt: SET_PROMPT, practicePrompt: PRACTICE_PROMPT, checker: CHECK_MODEL };
    await db.hset(`eval:${id}`, "run", JSON.stringify(run));
    await db.expire(`eval:${id}`, RUN_DAYS * DAY);
    const out = await saveSummary(id);
    return res.status(200).json({ run: out.line });
  }
  if (action === "run-step") {
    if (!AI_ENABLED) return res.status(503).json({ error: "AI is switched off right now." });
    const run = parse((await db.hgetall(`eval:${str(req.body.id, 20)}`)).run);
    // Half a run on one version and half on another would measure neither.
    if (run && !stillCurrent(run)) return res.status(409).json({ error: "The model or instructions have changed since this run began, so it can't be finished. Start a new one." });
    const out = await runStep(str(req.body.id, 20), str(req.body.case, 20));
    return res.status(out.status).json(out.body);
  }
  if (action === "run-verdict") {
    const id = str(req.body.id, 20), item = str(req.body.item, 40), verdict = String(req.body.verdict || "");
    const loaded = await loadRun(id);
    if (!loaded) return res.status(404).json({ error: "That run doesn't exist." });
    if (!["", "right", "wrong", "unclear"].includes(verdict)) return res.status(400).json({ error: "Pick right, wrong or unclear." });
    if (!results(loaded).items.some((it) => it.id === item && needsPerson(it))) return res.status(404).json({ error: "That answer isn't waiting for a check." });
    if (verdict) await db.hset(`eval:${id}`, `v:${item}`, verdict); else await db.hdel(`eval:${id}`, `v:${item}`);
    const { r } = await saveSummary(id);
    return res.status(200).json({ score: r.score, cards: r.cards });
  }
  if (action === "publish") {
    const out = await saveSummary(str(req.body.id, 20));
    if (!out) return res.status(404).json({ error: "That run doesn't exist." });
    const { r, loaded } = out, s = r.score;
    if (!r.complete) return res.status(409).json({ error: "This run isn't finished yet." });
    if (s.waiting) return res.status(409).json({ error: `${s.waiting} answer${s.waiting === 1 ? " is" : "s are"} still waiting for a person to check.` });
    if (s.n < EVAL.minToPublish) return res.status(409).json({ error: `Only ${s.n} answers were tested. It takes at least ${EVAL.minToPublish} for a number worth showing.` });
    const slim = (x) => ({ n: x.n, share: x.share, low: x.low, high: x.high });
    const result = {
      run: loaded.run.id, at: loaded.run.at, publishedAt: Date.now(), model: loaded.run.model, setPrompt: loaded.run.setPrompt, practicePrompt: loaded.run.practicePrompt, checker: loaded.run.checker,
      ...slim(s), disagreed: s.disagreed, confirmedWrong: s.confirmedWrong, audited: s.audited, auditWrong: s.auditWrong,
      subjects: s.subjects.map((x) => ({ name: x.name, ...slim(x) })),
      cards: r.cards.waiting ? null : slim(r.cards),
    };
    await db.set("eval:published", JSON.stringify(result));
    return res.status(200).json({ accuracy: { ...result, current: stillCurrent(result) } });
  }
  if (action === "tutor-start") {
    if (!process.env.ANTHROPIC_API_KEY || !process.env.GEMINI_API_KEY) return res.status(500).json({ error: "The server needs both its Anthropic and its Gemini key for this." });
    if (!AI_ENABLED) return res.status(503).json({ error: "AI is switched off right now." });
    const size = req.body.size === "full" ? "full" : "quick";
    const id = `T-${[...crypto.randomBytes(8)].map((b) => "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"[b % 32]).join("")}`;
    const run = { id, at: Date.now(), size, lessons: size === "full" ? TUTOR_CASES.map((c) => c.id) : TUTOR_QUICK, casesVersion: TUTOR_CASES_VERSION, model: TUTOR_MODEL, prompt: TUTOR_PROMPT, build: String(process.env.VERCEL_GIT_COMMIT_SHA || "").slice(0, 7), checker: CHECK_MODEL };
    await db.hset(`teval:${id}`, "run", JSON.stringify(run));
    await db.expire(`teval:${id}`, RUN_DAYS * DAY);
    return res.status(200).json({ run: (await saveTutorSummary(id)).line });
  }
  if (action === "tutor-lesson") {
    const id = str(req.body.id, 20), lessonId = str(req.body.lesson, 40);
    // A lesson recorded earlier whose check failed can be checked again without teaching it again.
    const again = req.body.recording ? null : (await loadTutorRun(id))?.lessons[lessonId]?.recording;
    if (!req.body.recording && !again) return res.status(400).json({ error: "There is no recording of that lesson." });
    const out = await saveLesson(id, lessonId, req.body.recording || again);
    return res.status(out.status).json(out.body);
  }
  if (action === "tutor-verdict") {
    const id = str(req.body.id, 20), key = str(req.body.problem, 60), verdict = String(req.body.verdict || "");
    const t = await loadTutorRun(id), [lessonId, problem] = key.split(".");
    if (!["", "real", "not"].includes(verdict)) return res.status(400).json({ error: "Pick real or not." });
    if (!t?.lessons[lessonId]?.review?.problems.some((p) => p.id === problem)) return res.status(404).json({ error: "That problem doesn't exist." });
    if (verdict) await db.hset(`teval:${id}`, `v:${key}`, verdict); else await db.hdel(`teval:${id}`, `v:${key}`);
    return res.status(200).json({ score: (await saveTutorSummary(id)).t.score });
  }
  if (action === "unpublish") { await db.del("eval:published"); return res.status(200).json({ accuracy: null }); }
  return res.status(400).json({ error: "Unknown action." });
}
