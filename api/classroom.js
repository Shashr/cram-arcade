// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Classrooms: a teacher assigns study sets, students join with a code, and the teacher
// sees each student's progress plus the questions the class misses most.
//
// Requests (JSON):
//   POST { action: "create", className, teacherName, sets }  -> { code, teacherKey }
//   GET  /api/classroom?code=ABC123                           -> class name, teacher, sets (for students)
//   POST { action: "join", code, playerId, name }             -> class name, teacher, sets
//   POST { action: "report", code, playerId, setTitle, kind, ... }  -> { ok }
//   POST { action: "dashboard", code, teacherKey }            -> everything the teacher sees
//   POST { action: "addSet" | "removeSet", code, teacherKey, set | setTitle }
//   POST { action: "removeStudent", code, teacherKey, playerId }
//
// The teacher key is a password made for the teacher's browser; only its hash is stored.
// Students are identified by a first name or nickname only.

import crypto from "node:crypto";
import { db } from "./_db.js";
import { TRACE_ID } from "./_trace.js";
import { cors } from "./_cors.js";
import { tooMany, SLOW_DOWN } from "./_ratelimit.js";
import { clientIp } from "./_aiguard.js";

const KEEP_SECONDS = 60 * 60 * 24 * 365;
const MAX_STUDENTS = 200;
const MAX_SETS = 12;
const MAX_SET_BYTES = 60_000;
const MAX_REPORTS_PER_HOUR = 120;
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const keys = (code) => ({
  meta: `class:${code}:meta`,
  sets: `class:${code}:sets`,
  students: `class:${code}:students`,
  progress: `class:${code}:progress`,
  missed: `class:${code}:missed`, // "set␟question" -> times answered wrong (whole class)
  asked: `class:${code}:asked`, // "set␟question" -> times asked (whole class)
  history: `class:${code}:history`, // student -> list of attempts over time
  studentMissed: `class:${code}:smissed`, // "student␟set␟question" -> times wrong
  tasks: `class:${code}:tasks`, // practice sessions and mock exams the teacher assigned
});
const MAX_TASKS = 12;
const TASK_LEVELS = ["easy", "medium", "hard"];
const CATS = ["knowledge", "thinking", "application", "communication"];
const SEP = "\u001f";
const MAX_HISTORY = 200;

// Removes control characters and invisible "format" characters (zero-width spaces, and
// right-to-left overrides that can make text display differently from what it is).
function clean(text, max) {
  return String(text || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\p{Cf}/gu, "").replace(/\s+/g, " ").trim().slice(0, max);
}
// Names people see (students, teachers, classes) are also normalized (NFKC), so look-alike
// characters such as full-width letters become ordinary ones and can't fake another name.
function cleanName(text, max) {
  return clean(String(text || "").normalize("NFKC"), max);
}
function cleanCode(code) {
  return String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}
function hashKey(key) {
  return crypto.createHash("sha256").update(String(key)).digest("hex");
}
// Compares in constant time, so response timing can't reveal how much of a key matched.
function sameHash(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b || ""));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function newCode() {
  let code = "";
  for (let i = 0; i < 6; i++) code += CODE_LETTERS[crypto.randomInt(CODE_LETTERS.length)];
  return code;
}
function validPlayer(id) {
  return /^[a-zA-Z0-9-]{8,64}$/.test(String(id || ""));
}

// Removes one student's name and results from a class.
async function removeStudentData(k, playerId) {
  await Promise.all([db.hdel(k.students, playerId), db.hdel(k.progress, playerId), db.hdel(k.history, playerId)]);
  const theirs = Object.keys(await db.hgetall(k.studentMissed)).filter((key) => key.startsWith(`${playerId}${SEP}`));
  await Promise.all(theirs.map((key) => db.hdel(k.studentMissed, key)));
}

// Keep only the parts of a study set the games need, with sensible limits.
function cleanSet(set) {
  if (!set || typeof set !== "object") return null;
  const cards = (Array.isArray(set.cards) ? set.cards : [])
    .map((c) => ({ front: clean(c?.front, 200), back: clean(c?.back, 300) }))
    .filter((c) => c.front && c.back)
    .slice(0, 100);
  const quiz = (Array.isArray(set.quiz) ? set.quiz : [])
    .filter((q) => q && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 4)
    .map((q) => ({
      question: clean(q.question, 300),
      options: q.options.map((o) => clean(o, 200)),
      answer: q.answer,
      explanation: clean(q.explanation, 300),
      ...(q.fromCard ? { fromCard: true } : {}),
    }))
    .slice(0, 30);
  const title = clean(set.title, 80);
  if (!title || cards.length < 4) return null;
  // An AI set keeps the id of what wrote it, so a student's report can be traced (see _trace.js).
  const from = TRACE_ID.test(String(set.trace?.id || "")) ? { trace: { id: set.trace.id, model: clean(set.trace.model, 80), at: Number(set.trace.at) || 0 } } : {};
  const out = { title, cards, quiz, ...from, ...(set.edited === true ? { edited: true } : {}) };
  return JSON.stringify(out).length <= MAX_SET_BYTES ? out : null;
}

async function readJson(key) {
  const raw = await db.get(key);
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}
async function touch(code) {
  await Promise.all(Object.values(keys(code)).map((k) => db.expire(k, KEEP_SECONDS)));
}
async function loadClass(code) {
  const meta = await readJson(keys(code).meta);
  if (!meta) return null;
  const [sets, tasks] = await Promise.all([readJson(keys(code).sets), readJson(keys(code).tasks)]);
  return { meta, sets: sets || [], tasks: Array.isArray(tasks) ? tasks : [] };
}
async function teacherClass(code, teacherKey) {
  const found = await loadClass(code);
  if (!found || !teacherKey || !sameHash(hashKey(teacherKey), found.meta.keyHash)) return null;
  return found;
}
function publicInfo(code, { meta, sets, tasks }) {
  // An assignment whose set was removed from the class can't be done, so it isn't shown.
  return { code, className: meta.name, teacher: meta.teacher, sets, tasks: (tasks || []).filter((t) => sets.some((s) => s.title === t.set)) };
}

async function wrongKeys(req) {
  const tally = await db.hgetall(`rl:class-key:${Math.floor(Date.now() / 600_000)}`);
  return Number(tally[clientIp(req)] || 0);
}

const reports = new Map();
function tooManyReports(id) {
  const now = Date.now();
  const recent = (reports.get(id) || []).filter((t) => now - t < 3600_000);
  recent.push(now);
  reports.set(id, recent);
  return recent.length > MAX_REPORTS_PER_HOUR;
}

// Merge one game result into the student's running record for that set.
function updateProgress(record, body) {
  const r = { quizBest: null, quizTries: 0, bossFights: 0, bossWins: 0, bestAccuracy: null, bestBossTime: null, cardsKnown: 0, cardsTotal: 0, ...record };
  const n = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
  if (body.kind === "quiz") {
    const total = n(body.total, 1, 100);
    const pct = Math.round((n(body.score, 0, total) / total) * 100);
    r.quizTries += 1;
    r.quizBest = Math.max(r.quizBest ?? 0, pct);
  } else if (body.kind === "boss") {
    r.bossFights += 1;
    const acc = n(body.accuracy, 0, 100);
    r.bestAccuracy = Math.max(r.bestAccuracy ?? 0, acc);
    if (body.won) {
      r.bossWins += 1;
      const secs = Math.max(1, Math.min(3600, Number(body.secs) || 0));
      r.bestBossTime = r.bestBossTime ? Math.min(r.bestBossTime, secs) : secs;
    }
  } else if (body.kind === "cards") {
    r.cardsTotal = n(body.total, 0, 1000);
    r.cardsKnown = Math.max(r.cardsKnown, n(body.known, 0, r.cardsTotal));
  }
  r.last = Date.now();
  return r;
}

export default async function handler(req, res) {
  if (cors(req, res)) return;
  try {
    if (req.method === "GET") {
      if (await tooMany(req, "class-look", 600, 600)) return res.status(429).json(SLOW_DOWN); // stops guessing codes at speed
      const code = cleanCode(req.query?.code);
      const found = code.length === 6 && await loadClass(code);
      if (!found) return res.status(404).json({ error: "No class has that code. Check it with your teacher." });
      return res.status(200).json(publicInfo(code, found));
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Use GET or POST." });
    const body = req.body || {};

    if (body.action === "create") {
      const name = cleanName(body.className, 60);
      const teacher = cleanName(body.teacherName, 40);
      if (!name || !teacher) return res.status(400).json({ error: "Add a class name and the name students call you." });
      if (await tooMany(req, "class-create", 20, 3600)) return res.status(429).json(SLOW_DOWN);
      const sets = (Array.isArray(body.sets) ? body.sets : []).map(cleanSet).filter(Boolean).slice(0, MAX_SETS);
      if (!sets.length) return res.status(400).json({ error: "Pick at least one study set (with 4 or more cards) to assign." });
      let code = newCode();
      for (let i = 0; i < 5 && (await db.exists(keys(code).meta)); i++) code = newCode();
      const teacherKey = crypto.randomBytes(18).toString("base64url");
      await db.set(keys(code).meta, JSON.stringify({ name, teacher, keyHash: hashKey(teacherKey), created: Date.now() }));
      await db.set(keys(code).sets, JSON.stringify(sets));
      await touch(code);
      return res.status(200).json({ ...publicInfo(code, { meta: { name, teacher }, sets }), teacherKey });
    }

    const code = cleanCode(body.code);
    const noClass = async () => {
      // Wrong codes are counted, so codes can't be guessed at speed.
      if (await tooMany(req, "class-miss", 60, 600)) return res.status(429).json(SLOW_DOWN);
      return res.status(404).json({ error: "No class has that code. Check it with your teacher." });
    };
    if (code.length !== 6) return noClass();
    const k = keys(code);

    if (body.action === "join") {
      const found = await loadClass(code);
      if (!found) return noClass();
      if (!validPlayer(body.playerId)) return res.status(400).json({ error: "Missing player id." });
      const name = cleanName(body.name, 30);
      if (!name) return res.status(400).json({ error: "Type your name so your teacher knows it's you." });
      const students = await db.hgetall(k.students);
      if (!students[body.playerId] && Object.keys(students).length >= MAX_STUDENTS) {
        return res.status(400).json({ error: "This class is full." });
      }
      // New students joining one class from one network are limited (a real class is about
      // 30), so one computer can't quickly fill a class with fakes.
      if (!students[body.playerId] && await tooMany(req, "class-join", 80, 3600, `${code}|${clientIp(req)}`)) return res.status(429).json(SLOW_DOWN);
      const joined = students[body.playerId] ? JSON.parse(students[body.playerId]).joined : Date.now();
      await db.hset(k.students, body.playerId, JSON.stringify({ name, joined }));
      await touch(code);
      return res.status(200).json(publicInfo(code, found));
    }

    if (body.action === "leave") {
      // A student leaving deletes their name and results from the class.
      if (!validPlayer(body.playerId)) return res.status(400).json({ error: "Missing player id." });
      await removeStudentData(k, body.playerId);
      return res.status(200).json({ ok: true });
    }

    if (body.action === "report") {
      if (!validPlayer(body.playerId)) return res.status(400).json({ error: "Missing player id." });
      const students = await db.hgetall(k.students);
      if (!students[body.playerId]) return res.status(403).json({ error: "Join the class first." });
      if (tooManyReports(body.playerId)) return res.status(429).json({ error: "Slow down a little." });
      const found = await loadClass(code);
      const setTitle = clean(body.setTitle, 80);
      if (!found || !found.sets.some((s) => s.title === setTitle)) return res.status(400).json({ error: "That set isn't assigned in this class." });
      if (!["quiz", "boss", "cards", "practice", "exam"].includes(body.kind)) return res.status(400).json({ error: "Unknown result." });
      // A practice session or mock exam: one line in the student's history. Only numbers, the
      // level, the four fixed question kinds and (if it was assigned) the assignment it answers.
      if (body.kind === "practice" || body.kind === "exam") {
        const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Number(v) || 0));
        const total = num(body.total, 0, 200);
        if (!total) return res.status(400).json({ error: "Nothing was marked." });
        const earned = num(body.earned, 0, total);
        const entry = { t: Date.now(), set: setTitle, kind: body.kind, pct: Math.round((earned / total) * 100), earned: Math.round(earned * 10) / 10, total };
        if (TASK_LEVELS.includes(body.level)) entry.level = body.level;
        const cats = {};
        for (const c of CATS) { const t = body.cats?.[c]; if (t && Number(t.total) > 0) cats[c] = [Math.round(num(t.earned, 0, 200) * 10) / 10, num(t.total, 0, 200)]; }
        if (Object.keys(cats).length) entry.cats = cats;
        const task = found.tasks.find((t) => t.id === String(body.task || "") && t.set === setTitle && t.type === body.kind);
        if (task) entry.task = task.id;
        const raw = (await db.hgetall(k.history))[body.playerId];
        let log = [];
        try { log = raw ? JSON.parse(raw) : []; } catch { /* start fresh */ }
        log.push(entry);
        await db.hset(k.history, body.playerId, JSON.stringify(log.slice(-MAX_HISTORY)));
        await touch(code);
        return res.status(200).json({ ok: true });
      }
      const all = await db.hgetall(k.progress);
      let mine = {};
      try { mine = JSON.parse(all[body.playerId] || "{}"); } catch { /* start fresh */ }
      mine[setTitle] = updateProgress(mine[setTitle], body);
      await db.hset(k.progress, body.playerId, JSON.stringify(mine));
      // Only real questions from this set are counted, so nobody can fill the teacher's
      // "most missed" list (or the database) with made-up text.
      const theSet = found.sets.find((s) => s.title === setTitle);
      const real = new Set([...theSet.quiz.map((q) => clean(q.question, 200)), ...theSet.cards.map((c) => clean(c.front, 200))]);
      const list = (v) => [...new Set((Array.isArray(v) ? v : []).slice(0, 150).map((m) => clean(m, 200)).filter((m) => real.has(m)))];
      const missed = list(body.missed);
      const asked = list(body.asked);
      for (const m of missed) if (!asked.includes(m)) asked.push(m);
      await Promise.all([
        ...missed.map((m) => db.hincrby(k.missed, `${setTitle}${SEP}${m}`, 1)),
        ...missed.map((m) => db.hincrby(k.studentMissed, `${body.playerId}${SEP}${setTitle}${SEP}${m}`, 1)),
        ...asked.map((m) => db.hincrby(k.asked, `${setTitle}${SEP}${m}`, 1)),
      ]);
      // Attempt log for the teacher's charts (quiz and boss only; flashcards are a running count).
      if (body.kind !== "cards") {
        const raw = (await db.hgetall(k.history))[body.playerId];
        let log = [];
        try { log = raw ? JSON.parse(raw) : []; } catch { /* start fresh */ }
        const total = Math.max(1, Math.min(100, Math.round(Number(body.total) || 1)));
        const pct = body.kind === "quiz"
          ? Math.round((Math.max(0, Math.min(total, Number(body.score) || 0)) / total) * 100)
          : Math.max(0, Math.min(100, Math.round(Number(body.accuracy) || 0)));
        log.push({ t: Date.now(), set: setTitle, kind: body.kind, pct, ...(body.kind === "boss" ? { won: !!body.won } : {}) });
        await db.hset(k.history, body.playerId, JSON.stringify(log.slice(-MAX_HISTORY)));
      }
      await touch(code);
      return res.status(200).json({ ok: true });
    }

    // Everything below is for the teacher only. Too many wrong keys from one network: wait.
    if (await wrongKeys(req) > 30) return res.status(429).json(SLOW_DOWN);
    const found = await teacherClass(code, body.teacherKey);
    if (!found) {
      await tooMany(req, "class-key", 30, 600); // counts this wrong key
      return res.status(403).json({ error: "That class code and teacher key don't match." });
    }

    if (body.action === "dashboard") {
      const [students, progress, missed, asked, history, studentMissed] = await Promise.all([
        db.hgetall(k.students), db.hgetall(k.progress), db.hgetall(k.missed),
        db.hgetall(k.asked), db.hgetall(k.history), db.hgetall(k.studentMissed),
      ]);
      const parse = (raw, fallback) => { try { return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } };
      const missedBy = {};
      for (const [key, count] of Object.entries(studentMissed)) {
        const [id, set, prompt] = key.split(SEP);
        (missedBy[id] ||= []).push({ set, prompt, count: Number(count) });
      }
      const list = Object.entries(students).map(([id, raw]) => {
        const s = parse(raw, {});
        return {
          id, name: s.name || "Student", joined: s.joined || 0,
          progress: parse(progress[id], {}),
          history: parse(history[id], []),
          missed: (missedBy[id] || []).sort((a, b) => b.count - a.count).slice(0, 40),
        };
      });
      const trouble = Object.entries(missed).map(([key, count]) => {
        const [set, prompt] = key.split(SEP);
        const times = Math.max(Number(count), Number(asked[key] || 0));
        return { set, prompt, count: Number(count), asked: times, rate: Math.round((Number(count) / times) * 100) };
      }).sort((a, b) => b.rate - a.rate || b.count - a.count).slice(0, 150);
      return res.status(200).json({ ...publicInfo(code, found), students: list, trouble, database: db.mode });
    }

    if (body.action === "addSet") {
      const set = cleanSet(body.set);
      if (!set) return res.status(400).json({ error: "That study set needs at least 4 cards." });
      const sets = found.sets.filter((s) => s.title !== set.title);
      if (sets.length >= MAX_SETS) return res.status(400).json({ error: `A class can have up to ${MAX_SETS} sets.` });
      sets.push(set);
      await db.set(k.sets, JSON.stringify(sets));
      return res.status(200).json({ ok: true, sets });
    }
    if (body.action === "assign") {
      const type = body.type === "exam" ? "exam" : body.type === "practice" ? "practice" : "";
      const set = clean(body.setTitle, 80);
      if (!type || !found.sets.some((s) => s.title === set)) return res.status(400).json({ error: "Pick practice or a mock exam, and one of the class's sets." });
      if (found.tasks.length >= MAX_TASKS) return res.status(400).json({ error: `A class can have up to ${MAX_TASKS} assignments. Remove an old one first.` });
      const due = /^\d{4}-\d{2}-\d{2}$/.test(String(body.due || "")) ? String(body.due) : "";
      const task = {
        id: crypto.randomBytes(5).toString("hex"), type, set,
        level: TASK_LEVELS.includes(body.level) ? body.level : "medium",
        count: Math.max(5, Math.min(20, Math.round(Number(body.count) || (type === "exam" ? 12 : 10)))),
        ...(due ? { due } : {}), made: Date.now(),
      };
      const tasks = [...found.tasks, task];
      await db.set(k.tasks, JSON.stringify(tasks));
      await touch(code);
      return res.status(200).json({ ok: true, tasks });
    }
    if (body.action === "unassign") {
      const tasks = found.tasks.filter((t) => t.id !== String(body.taskId || ""));
      await db.set(k.tasks, JSON.stringify(tasks));
      return res.status(200).json({ ok: true, tasks });
    }
    if (body.action === "removeSet") {
      const sets = found.sets.filter((s) => s.title !== clean(body.setTitle, 80));
      if (!sets.length) return res.status(400).json({ error: "A class needs at least one set." });
      await db.set(k.sets, JSON.stringify(sets));
      return res.status(200).json({ ok: true, sets });
    }
    if (body.action === "removeStudent") {
      if (!validPlayer(body.playerId)) return res.status(400).json({ error: "Missing student." });
      await removeStudentData(k, body.playerId);
      return res.status(200).json({ ok: true });
    }
    if (body.action === "deleteClass") {
      // Deletes the class and every student's name and results in it, for good.
      await db.del(...Object.values(k));
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: "Unknown action." });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: "The classroom database had a problem. Try again in a moment." });
  }
}
