// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Practice sessions, mock exams, and the feedback shown after every game.
// Loaded after app.js and uses its helpers ($, el, state, savedSets, award, goPage …).
//
// One question shape runs everything here:
//   { id, cat, level, topic, format, prompt, explanation, marks, … }
//   cat:    knowledge | thinking | application | communication  (what it asks you to do)
//   level:  easy | medium | hard                                 (how much thinking it takes)
//   format: mc | tf | blank | short | number | order | written   (how you answer)
// Every format except "written" is marked right here in the browser. Written answers are
// marked by the AI against the question's marking points, and are labelled as a guide.

const CATS = {
  knowledge: { name: "Knowledge", plain: "remember the facts", blurb: "Remember definitions, key terms and facts." },
  thinking: { name: "Thinking", plain: "work out why", blurb: "Reason it through: why it happens, how ideas connect." },
  application: { name: "Application", plain: "apply it", blurb: "Use it in a new situation: scenarios and calculations." },
  communication: { name: "Communication", plain: "explain it", blurb: "Explain it clearly in your own words." },
};
const CAT_ORDER = ["knowledge", "thinking", "application", "communication"];
// The same four categories as Ontario's achievement chart (Growing Success; the Grades 9–12 maths and
// science curriculum documents). For OSSD students, questions are written and labelled the way Ontario
// tests are: each question belongs to one category, shown as K/U, T/I, C or A with its marks.
const KTAC = {
  knowledge: { code: "K/U", name: "Knowledge and Understanding", blurb: "Facts, terms, definitions and routine procedures, and understanding the concepts behind them. Multiple choice, true or false, fill in the blank, “define” and “state” questions, and one-step calculations." },
  thinking: { code: "T/I", name: "Thinking", blurb: "Problems where you choose the method yourself: plan, solve, then check and justify. Multi-step problems, finding the error, proving, analysing data, and in science, hypotheses, variables and evaluating conclusions." },
  communication: { code: "C", name: "Communication", blurb: "Explaining clearly in writing: well-organized answers, the right terms, symbols and units, a concluding statement, and an explanation that suits the audience it's for." },
  application: { code: "A", name: "Application", blurb: "Using what you know in real-world and unfamiliar situations: word problems, modelling real situations, and connections to technology, society and the environment." },
};
const catName = (cat, ossd) => (ossd ? `${KTAC[cat].code} · ${CATS[cat].name}` : CATS[cat].name);
const LEVEL_INFO = {
  easy: { name: "Easy", blurb: "Foundations: definitions and recognising ideas." },
  medium: { name: "Medium", blurb: "Understanding and connecting ideas, with some application." },
  hard: { name: "Hard", blurb: "Multi-step reasoning and unfamiliar situations." },
};
const LEVEL_ORDER = ["easy", "medium", "hard"];
const FORMAT_NAMES = { mc: "Multiple choice", tf: "True or false", blank: "Fill in the blank", short: "Short answer", number: "Calculation", order: "Put in order", written: "Written answer" };
const MARK_NOTE = "Marked by AI against the marking points. Treat it as a guide, not an official mark.";

/* ---------- Questions ---------- */
function qid(q) {
  let h = 0;
  const text = `${q.format}|${q.prompt}`;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return `q${(h >>> 0).toString(36)}`;
}
const withId = (q) => ({ ...q, id: q.id || qid(q) });

// Knowledge questions made from the set itself, with no AI: its quiz questions as they are,
// plus "name the term" and true-or-false questions made from the flashcards.
function localQuestions(set) {
  const out = [];
  for (const q of set.quiz || []) {
    if (q.fromCard || q.options?.length !== 4) continue;
    out.push({ cat: "knowledge", level: "easy", topic: null, format: "mc", prompt: q.question, options: q.options, answer: q.answer, explanation: q.explanation || "", marks: 1 });
  }
  const cards = set.cards || [];
  cards.forEach((c, i) => {
    const words = c.front.trim().split(/\s+/).length;
    if (words <= 4 && c.front.length <= 40) {
      out.push({ cat: "knowledge", level: "easy", topic: null, format: "short", prompt: `Which term matches this? “${c.back}”`, accept: [c.front], explanation: `${c.front}: ${c.back}`, marks: 1 });
    }
    // True or false: the card's own answer (true), or another card's answer (false).
    const other = cards[(i + 1 + (i % Math.max(1, cards.length - 1))) % cards.length];
    const truth = i % 2 === 0 || !other || other.back === c.back;
    out.push({ cat: "knowledge", level: "easy", topic: null, format: "tf", prompt: `“${c.front}” goes with: ${truth ? c.back : other.back}`, answer: truth, explanation: `${c.front}: ${c.back}`, marks: 1 });
  });
  for (const q of typeof cardQuestions === "function" ? cardQuestions(cards) : []) {
    out.push({ cat: "knowledge", level: "easy", topic: null, format: "mc", prompt: `What goes with “${q.question}”?`, options: q.options, answer: q.answer, explanation: q.explanation, marks: 1 });
  }
  // Questions made from an AI set carry its id, so a mistake can be traced back to it.
  return out.map((q) => withId(set.trace?.id ? { ...q, trace: set.trace.id } : q));
}

// Questions the AI has already built for a set are kept with it (on this device), so the
// next session at that level doesn't need the AI again.
const memBanks = new Map(); // for sets that aren't saved (the example set)
function bankOf(set) {
  return (savedSets().find((s) => s.title === set.title)?.bank || memBanks.get(set.title) || []).map(withId);
}
function bankAdd(set, questions) {
  const have = bankOf(set);
  const ids = new Set(have.map((q) => q.id));
  const merged = [...questions.map(withId).filter((q) => !ids.has(q.id)), ...have].slice(0, 60);
  const list = savedSets();
  const saved = list.find((s) => s.title === set.title);
  if (saved) { saved.bank = merged; safeSet(SAVED_KEY, JSON.stringify(list)); }
  else memBanks.set(set.title, merged);
  if (state.set?.title === set.title) state.set.bank = merged;
}

// What the AI is given to write questions from: the set's cards, quiz facts and lesson.
function setMaterial(set, max = 9000) {
  const lines = [`Topic: ${set.title}`, "Key terms:"];
  for (const c of set.cards || []) lines.push(`- ${c.front}: ${c.back}`);
  const facts = (set.quiz || []).filter((q) => !q.fromCard && q.options);
  if (facts.length) lines.push("Facts:");
  for (const q of facts) lines.push(`- ${q.question} ${q.options[q.answer]}. ${q.explanation || ""}`);
  if (set.lesson?.steps?.length) {
    lines.push("From the lesson:");
    for (const s of set.lesson.steps) lines.push(`- ${s.say}`);
  }
  return lines.join("\n").slice(0, max);
}

// How many of each kind a session of n questions has.
function planFor(n, focus = "all") {
  if (focus !== "all") return { knowledge: 0, thinking: 0, application: 0, communication: 0, [focus]: n };
  const communication = n >= 8 ? Math.max(1, Math.round(n * 0.12)) : 0;
  const thinking = Math.round(n * 0.25), application = Math.round(n * 0.25);
  return { knowledge: Math.max(0, n - thinking - application - communication), thinking, application, communication };
}

// Recently used questions go to the back of the queue, so sessions don't repeat themselves.
const SEEN_KEY = "cram-seen-questions";
function seenIds() { try { return JSON.parse(safeGet(SEEN_KEY) || "[]"); } catch { return []; } }
function markSeen(questions) {
  const ids = [...new Set([...questions.map((q) => q.id), ...seenIds()])].slice(0, 300);
  safeSet(SEEN_KEY, JSON.stringify(ids));
}

async function practiceApi(body) {
  const res = await fetch(API + "/api/practice", { method: "POST", headers: aiHeaders(true), body: JSON.stringify({ ...body, device: DEVICE_ID }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const err = new Error(data.error || "Something went wrong. Try again."); err.status = res.status; throw err; }
  return data;
}

// Picks the questions for a session: from what's already built, plus the set's own
// knowledge questions (easy only), and asks the AI to write whatever is missing.
// Returns { questions, note } where note explains anything that couldn't be done.
async function gatherQuestions({ sets, level, focus = "all", count, onBuild, ossd = false }) {
  const plan = planFor(count, focus);
  const seen = new Set(seenIds());
  const fresh = (list) => shuffle(list).sort((a, b) => Number(seen.has(a.id)) - Number(seen.has(b.id)));
  const pools = {};
  for (const c of CAT_ORDER) pools[c] = [];
  for (const set of sets) {
    // An Ontario paper uses only questions written the Ontario way (the set's own recall questions are fine for K/U).
    for (const q of bankOf(set)) if (q.level === level && (!ossd || q.style === "ossd")) pools[q.cat].push({ ...q, from: set.title });
    if (level === "easy") for (const q of localQuestions(set)) pools.knowledge.push({ ...q, from: set.title });
  }
  for (const c of CAT_ORDER) pools[c] = fresh(pools[c]);
  const short = {};
  let missing = 0;
  for (const c of CAT_ORDER) { short[c] = Math.max(0, plan[c] - pools[c].length); missing += short[c]; }
  let note = "";
  if (missing) {
    onBuild?.(missing);
    try {
      const material = sets.map((s) => setMaterial(s, Math.floor(9000 / sets.length))).join("\n\n");
      const data = await practiceApi({ action: "build", title: sets.map((s) => s.title).join(", "), material, level, counts: short, ...(ossd ? { style: "ossd", grade: player.profile?.grade || "" } : {}) });
      const built = data.questions.map(withId);
      if (sets.length === 1) bankAdd(sets[0], built);
      for (const q of built) pools[q.cat].unshift({ ...q, from: sets[0].title });
    } catch (err) {
      // No AI right now: carry on with what's here, and say so.
      note = err.message === "Failed to fetch" ? "Couldn't reach the server, so this uses the questions already on this device." : err.message;
    }
  }
  const picked = [];
  for (const c of CAT_ORDER) picked.push(...pools[c].slice(0, plan[c]));
  // Still short (the AI wasn't available, or wrote fewer): top up from any category at this
  // level, then from the set's own knowledge questions.
  if (picked.length < count) {
    const used = new Set(picked.map((q) => q.id));
    const extra = [...CAT_ORDER.flatMap((c) => pools[c]), ...fresh(sets.flatMap((s) => localQuestions(s).map((q) => ({ ...q, from: s.title }))))];
    for (const q of extra) {
      if (picked.length >= count) break;
      if (used.has(q.id) || (focus !== "all" && q.cat !== focus && !note)) continue;
      used.add(q.id); picked.push(q);
    }
  }
  if (note && picked.length) {
    const kinds = [...new Set(picked.map((q) => q.cat))];
    note += kinds.length === 1 && kinds[0] === "knowledge" && (focus === "all" || focus !== "knowledge" || level !== "easy")
      ? " This one uses knowledge questions made from your set."
      : "";
  }
  // Knowledge first, written last: a warm-up, then the harder thinking.
  picked.sort((a, b) => CAT_ORDER.indexOf(a.cat) - CAT_ORDER.indexOf(b.cat) || Number(a.format === "written") - Number(b.format === "written"));
  return { questions: picked, note };
}

/* ---------- Marking (in the browser) ---------- */
const normal = (s) => String(s ?? "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9.\-+ ]/g, " ").replace(/\b(the|a|an)\b/g, " ").replace(/\s+/g, " ").trim();
function nearMiss(a, b) {
  // One slip (a typo) in a word of 6+ letters still counts.
  if (Math.abs(a.length - b.length) > 1 || Math.max(a.length, b.length) < 6) return false;
  let i = 0, j = 0, slips = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++slips > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return slips + (a.length - i) + (b.length - j) <= 1;
}
const isBlank = (q, r) => r == null || (typeof r === "string" && !r.trim()) || (q.format === "order" && !Array.isArray(r));
// Returns { earned, marks, state: right | wrong | blank | pending, yours, right }.
function markLocal(q, r) {
  const marks = q.marks || 1;
  const base = { earned: 0, marks, yours: "", right: "" };
  if (q.format === "mc") {
    base.right = q.options[q.answer];
    if (r == null) return { ...base, state: "blank" };
    return { ...base, yours: q.options[r], earned: r === q.answer ? marks : 0, state: r === q.answer ? "right" : "wrong" };
  }
  if (q.format === "tf") {
    base.right = q.answer ? "True" : "False";
    if (r == null) return { ...base, state: "blank" };
    return { ...base, yours: r ? "True" : "False", earned: r === q.answer ? marks : 0, state: r === q.answer ? "right" : "wrong" };
  }
  if (q.format === "blank" || q.format === "short") {
    base.right = q.accept[0];
    if (isBlank(q, r)) return { ...base, state: "blank" };
    const mine = normal(r);
    const ok = q.accept.some((a) => { const want = normal(a); return want === mine || nearMiss(want, mine); });
    return { ...base, yours: r.trim(), earned: ok ? marks : 0, state: ok ? "right" : "wrong" };
  }
  if (q.format === "number") {
    base.right = `${q.answer}${q.unit ? ` ${q.unit}` : ""}`;
    if (isBlank(q, r)) return { ...base, state: "blank" };
    const value = parseFloat(String(r).replace(/,/g, "").replace(/[^0-9eE.+\-]/g, " ").trim());
    const slack = Math.max(q.tolerance || 0, Math.abs(q.answer) * 1e-9);
    const ok = Number.isFinite(value) && Math.abs(value - q.answer) <= slack;
    return { ...base, yours: String(r).trim(), earned: ok ? marks : 0, state: ok ? "right" : "wrong" };
  }
  if (q.format === "order") {
    base.right = q.items.map((t, i) => `${i + 1}. ${t}`).join("  ");
    if (!Array.isArray(r)) return { ...base, state: "blank" };
    const ok = r.every((t, i) => t === q.items[i]);
    return { ...base, yours: r.map((t, i) => `${i + 1}. ${t}`).join("  "), earned: ok ? marks : 0, state: ok ? "right" : "wrong" };
  }
  // Written: marked by the AI when the session is handed in.
  base.right = q.model || "";
  if (isBlank(q, r)) return { ...base, state: "blank" };
  return { ...base, yours: r.trim(), state: "pending" };
}

/* ---------- The session (practice or exam) ---------- */
const sessionEl = $("session");
const sess = { on: false };
function sessionStatus(text) {
  let line = $("session-status");
  if (!line) { line = el("p", "status session-status"); line.id = "session-status"; line.setAttribute("role", "status"); $("session-foot").prepend(line); }
  line.textContent = text;
}

function openSession({ mode, title, sets, level, focus = "all", questions, timed = false, note = "", ossd = false }) {
  Object.assign(sess, {
    on: true, mode, title, sets, level, focus, questions, note, ossd,
    answers: new Array(questions.length).fill(null), touched: new Set(), checked: new Set(),
    flagged: new Set(), i: 0, startedAt: Date.now(), done: false, record: null, quick: false, quickToken: 0, task: null,
    limit: timed ? Math.ceil(questions.reduce((n, q) => n + (q.marks || 1), 0) * 90) * 1000 : 0,
  });
  markSeen(questions);
  sessionEl.dataset.mode = mode;
  sessionEl.dataset.stage = "run";
  $("session-kind").textContent = mode === "exam" ? `Mock exam · ${LEVEL_INFO[level].name}` : `Practice · ${LEVEL_INFO[level].name}`;
  $("session-title").textContent = title;
  $("session-nav").hidden = mode !== "exam";
  clearInterval(sess.timer);
  const clock = $("session-timer");
  clock.hidden = !sess.limit;
  clock.classList.remove("low");
  if (sess.limit) {
    const tick = () => {
      const left = Math.max(0, sess.limit - (Date.now() - sess.startedAt));
      const secs = Math.ceil(left / 1000);
      clock.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
      clock.classList.toggle("low", left < 120000);
      if (left <= 0) { clearInterval(sess.timer); $("session-ask").close(); finishSession("Time's up. Your exam was handed in."); }
    };
    tick();
    sess.timer = setInterval(tick, 500);
  }
  if (!sessionEl.open) sessionEl.showModal();
  showQuestion(0);
}

function setMeter() {
  const n = sess.questions.length;
  const answered = sess.questions.filter((q, i) => !isBlank(q, sess.answers[i]) && (q.format !== "order" || sess.touched.has(i))).length;
  const done = sess.mode === "exam" ? answered : sess.checked.size;
  $("session-fill").style.width = `${(done / n) * 100}%`;
}
const answeredAt = (i) => { const q = sess.questions[i]; return q.format === "order" ? sess.touched.has(i) : !isBlank(q, sess.answers[i]); };

function renderNav() {
  const nav = $("session-nav");
  nav.replaceChildren(...sess.questions.map((q, i) => {
    const b = el("button", "nav-q", String(i + 1));
    b.type = "button";
    const bits = [`Question ${i + 1}`, answeredAt(i) ? "answered" : "not answered"];
    if (sess.flagged.has(i)) bits.push("flagged");
    b.setAttribute("aria-label", bits.join(", "));
    if (i === sess.i) b.setAttribute("aria-current", "step");
    b.classList.toggle("answered", answeredAt(i));
    b.classList.toggle("flagged", sess.flagged.has(i));
    b.addEventListener("click", () => showQuestion(i));
    return b;
  }));
}

// The answer area for one question. `locked` shows it read-only (after checking, or in review).
function answerInput(q, i, locked) {
  const set = (value) => { sess.answers[i] = value; sess.touched.add(i); setMeter(); if (sess.mode === "exam") renderNav(); onAnswerChange(); };
  const current = sess.answers[i];
  if (q.format === "mc" || q.format === "tf") {
    const options = q.format === "mc" ? q.options.map((text, n) => [n, text]) : [[true, "True"], [false, "False"]];
    const box = el("div", `choice-list${q.format === "tf" ? " two" : ""}`);
    box.setAttribute("role", "radiogroup");
    box.setAttribute("aria-label", "Your answer");
    options.forEach(([value, text], n) => {
      const b = el("button", "choice");
      b.type = "button";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(current === value));
      b.disabled = locked;
      b.append(el("span", "choice-key", q.format === "mc" ? "ABCD"[n] : text[0]), el("span", "choice-text", text));
      b.addEventListener("click", () => {
        box.querySelectorAll(".choice").forEach((x) => x.setAttribute("aria-checked", "false"));
        b.setAttribute("aria-checked", "true");
        set(value);
      });
      box.append(b);
    });
    return box;
  }
  if (q.format === "order") {
    if (!Array.isArray(current)) {
      // Start shuffled (and never already in the right order).
      let start = shuffle(q.items);
      if (start.every((t, k) => t === q.items[k])) start = [...start.slice(1), start[0]];
      sess.answers[i] = start;
    }
    const list = el("ol", "order-list");
    const draw = () => {
      list.replaceChildren(...sess.answers[i].map((text, k) => {
        const li = el("li", "order-item");
        const up = el("button", "order-move", "↑"), down = el("button", "order-move", "↓");
        up.type = down.type = "button";
        up.setAttribute("aria-label", `Move “${text}” up`);
        down.setAttribute("aria-label", `Move “${text}” down`);
        up.disabled = locked || k === 0;
        down.disabled = locked || k === sess.answers[i].length - 1;
        const move = (to) => {
          const next = [...sess.answers[i]];
          [next[k], next[to]] = [next[to], next[k]];
          set(next);
          draw();
          list.children[to]?.querySelector(to < k ? ".order-move" : ".order-move:last-child")?.focus();
        };
        up.addEventListener("click", () => move(k - 1));
        down.addEventListener("click", () => move(k + 1));
        li.append(el("span", "order-text", text), up, down);
        return li;
      }));
    };
    draw();
    return list;
  }
  const long = q.format === "written";
  const wrap = el("div", "type-answer");
  const input = el(long ? "textarea" : "input", "text-input answer-box");
  input.id = "session-answer";
  if (long) { input.rows = 5; input.maxLength = 1200; input.placeholder = "Write your answer. Clear and to the point beats long."; }
  else { input.maxLength = 80; input.autocomplete = "off"; input.placeholder = q.format === "number" ? "Your answer (a number)" : "Your answer"; if (q.format === "number") input.inputMode = "decimal"; }
  input.value = typeof current === "string" ? current : "";
  input.readOnly = locked;
  input.setAttribute("aria-label", "Your answer");
  input.addEventListener("input", () => set(input.value));
  // Enter checks the answer in practice. In a mock exam the main button is Hand in, so Enter moves to the
  // next question instead, and on the last one it only moves focus to Hand in (handing in stays a deliberate press).
  if (!long) input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing) return;
    e.preventDefault();
    const next = $("session-next");
    if (!next) $("session-primary")?.click();
    else if (!next.disabled) {
      next.click();
      // Keep the keyboard flowing: land in the new question's answer box, or on its first option.
      ($("session-answer") || $("session-body").querySelector(".q-card button, .q-card input, .q-card select"))?.focus();
    }
    else $("session-primary")?.focus();
  });
  wrap.append(input);
  if (q.format === "number" && q.unit) wrap.append(el("span", "unit", q.unit));
  // Speaking a written answer, where the browser can listen.
  if (long && !locked && typeof SpeechRec !== "undefined" && SpeechRec) {
    const mic = el("button", "btn btn-quiet btn-small say-btn", "Say it instead");
    mic.type = "button";
    mic.setAttribute("aria-pressed", "false");
    mic.addEventListener("click", () => {
      const rec = new SpeechRec();
      rec.lang = navigator.language || "en-US";
      rec.interimResults = false;
      mic.setAttribute("aria-pressed", "true");
      mic.textContent = "Listening…";
      rec.onresult = (ev) => { input.value = `${input.value} ${[...ev.results].map((x) => x[0].transcript).join(" ")}`.trim(); set(input.value); };
      rec.onerror = () => sessionStatus("Couldn't hear that. Check the microphone, or type instead.");
      rec.onend = () => { mic.setAttribute("aria-pressed", "false"); mic.textContent = "Say it instead"; };
      rec.start();
    });
    wrap.append(mic);
  }
  return wrap;
}
let onAnswerChange = () => {};

function questionHead(q, i) {
  const head = el("div", "q-head");
  head.append(el("span", "q-count", `Question ${i + 1} of ${sess.questions.length}`), el("span", `q-tag cat-${q.cat}`, catName(q.cat, sess.ossd)), el("span", "q-tag", FORMAT_NAMES[q.format]));
  if (q.topic) head.append(el("span", "q-tag q-topic", q.topic));
  head.append(el("span", "q-marks", `${q.marks || 1} ${(q.marks || 1) === 1 ? "mark" : "marks"}`));
  return head;
}

function showQuestion(i) {
  sess.i = i;
  const q = sess.questions[i];
  const body = $("session-body"), foot = $("session-foot");
  const exam = sess.mode === "exam";
  const locked = !exam && sess.checked.has(i);
  const card = el("div", "q-card");
  card.append(questionHead(q, i));
  const prompt = el("p", "q-prompt", q.prompt);
  prompt.id = "session-prompt";
  card.append(prompt);
  if (q.format === "order") card.append(el("p", "q-hint", "Use the arrows to put these in the right order."));
  if (q.format === "written" && !locked) card.append(el("p", "q-hint", `${q.marks} marks: make ${q.marks} clear points.`));
  card.append(answerInput(q, i, locked));
  const fb = el("div", "q-feedback");
  fb.setAttribute("aria-live", "polite");
  card.append(fb);
  body.replaceChildren(card);
  if (i === 0 && sess.note) body.prepend(el("p", "session-note", sess.note));
  body.scrollTop = 0;

  foot.replaceChildren();
  const last = i === sess.questions.length - 1;
  if (exam) {
    const prev = el("button", "btn", "Previous");
    prev.type = "button"; prev.disabled = i === 0;
    prev.addEventListener("click", () => showQuestion(i - 1));
    const flag = el("button", "btn btn-quiet flag-btn", sess.flagged.has(i) ? "Flagged for review" : "Flag for review");
    flag.type = "button";
    flag.setAttribute("aria-pressed", String(sess.flagged.has(i)));
    flag.addEventListener("click", () => {
      if (sess.flagged.has(i)) sess.flagged.delete(i); else sess.flagged.add(i);
      flag.setAttribute("aria-pressed", String(sess.flagged.has(i)));
      flag.textContent = sess.flagged.has(i) ? "Flagged for review" : "Flag for review";
      renderNav();
    });
    const next = el("button", "btn", "Next");
    next.type = "button"; next.id = "session-next"; next.disabled = last;
    next.addEventListener("click", () => showQuestion(i + 1));
    const hand = el("button", "btn btn-primary", "Hand in");
    hand.type = "button"; hand.id = "session-primary";
    hand.addEventListener("click", askHandIn);
    const left = el("div", "foot-group"), right = el("div", "foot-group");
    left.append(prev, next); right.append(flag, hand);
    foot.append(left, right);
    onAnswerChange = () => {};
    renderNav();
  } else {
    const skip = el("button", "btn btn-quiet", "Skip");
    skip.type = "button";
    const go = el("button", "btn btn-primary", q.format === "written" ? "Save answer" : "Check answer");
    go.type = "button"; go.id = "session-primary";
    const advance = () => (last ? finishSession() : showQuestion(i + 1));
    const toNext = () => {
      skip.remove();
      go.textContent = last ? "See my results" : "Next question";
      go.disabled = false;
      go.onclick = advance;
      go.focus({ preventScroll: true });
    };
    if (locked) { showFeedback(q, i, fb); toNext(); }
    else {
      go.disabled = !answeredAt(i);
      onAnswerChange = () => { go.disabled = !answeredAt(i); };
      go.onclick = () => {
        sess.checked.add(i);
        showQuestion(i); // redraws locked, with the feedback
        const state2 = markLocal(q, sess.answers[i]).state;
        if (state2 === "right") fx.play("good"); else if (state2 === "wrong") fx.play("bad");
        logStudy();
      };
      skip.onclick = () => { sess.answers[i] = q.format === "order" ? sess.answers[i] : null; sess.touched.delete(i); sess.checked.add(i); advance(); };
    }
    foot.append(...(locked ? [go] : [skip, go]));
  }
  setMeter();
  // Put the cursor where the answer goes.
  const first = card.querySelector(".answer-box:not([readonly]), .choice:not(:disabled), .order-move:not(:disabled)");
  if (first && !locked) first.focus({ preventScroll: true }); else body.focus({ preventScroll: true });
}

// What a student sees after answering one practice question.
function showFeedback(q, i, box) {
  const m = markLocal(q, sess.answers[i]);
  box.className = `q-feedback show is-${m.state}`;
  if (m.state === "pending") {
    box.append(el("p", "fb-verdict", "Saved. It's marked when you finish."));
    const d = el("details", "fb-points");
    d.append(el("summary", "", "Check it yourself against the marking points"));
    const ul = el("ul", "");
    q.criteria.forEach((c) => ul.append(el("li", "", c)));
    d.append(ul);
    box.append(d);
    return;
  }
  box.append(el("p", "fb-verdict", m.state === "right" ? "Correct." : m.state === "blank" ? "Skipped." : "Not quite."));
  if (m.state !== "right") box.append(el("p", "fb-right", `Answer: ${m.right}`));
  if (q.explanation) box.append(el("p", "fb-why", q.explanation));
  const report = window.reportPracticeQuestion?.(q, m.right);
  if (report) box.append(report);
}

function askSession({ title, text, yes, no, onYes }) {
  const d = $("session-ask");
  $("session-ask-title").textContent = title;
  $("session-ask-text").textContent = text;
  $("session-ask-yes").textContent = yes;
  $("session-ask-no").textContent = no;
  $("session-ask-yes").onclick = () => { d.close(); onYes(); };
  $("session-ask-no").onclick = () => d.close();
  d.showModal();
  $("session-ask-no").focus();
}
function askHandIn() {
  const blank = sess.questions.filter((_, i) => !answeredAt(i)).length;
  const bits = [];
  if (blank) bits.push(`${blank} ${blank === 1 ? "question isn't" : "questions aren't"} answered`);
  if (sess.flagged.size) bits.push(`${sess.flagged.size} flagged for review`);
  askSession({
    title: "Hand in your exam?",
    text: bits.length ? `${bits.join(" and ")}. You can't change answers after handing in.` : "Every question is answered. You can't change answers after handing in.",
    yes: "Hand it in", no: "Keep working", onYes: () => finishSession(),
  });
}
// Full screen: the session fills the whole screen (or the whole window, on browsers that
// don't allow real full screen, like Safari on iPhone). Leaving it never ends the session.
function setSessionFull(on) {
  sessionEl.classList.toggle("is-full", on);
  $("session-full").setAttribute("aria-pressed", String(on));
  $("session-full").setAttribute("aria-label", on ? "Leave full screen" : "Full screen");
  $("session-full").title = on ? "Leave full screen" : "Full screen";
  if (on && sessionEl.requestFullscreen && !document.fullscreenElement) sessionEl.requestFullscreen().catch(() => {});
  if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
$("session-full").addEventListener("click", () => setSessionFull(!sessionEl.classList.contains("is-full")));
// Esc or the browser's own control left full screen: go back to the normal size.
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && sessionEl.classList.contains("is-full")) setSessionFull(false);
  // Full screen arrived after the session was already closed or switched back: leave it again.
  if (document.fullscreenElement === sessionEl && (!sessionEl.open || !sessionEl.classList.contains("is-full"))) document.exitFullscreen().catch(() => {});
});
sessionEl.addEventListener("close", () => setSessionFull(false));
function closeSession() {
  clearInterval(sess.timer);
  sess.on = false;
  if (sessionEl.open) sessionEl.close();
}
$("session-close").addEventListener("click", () => {
  if (sess.done || !sess.on) return closeSession();
  const any = sess.questions.some((_, i) => answeredAt(i));
  if (sess.mode === "exam") {
    return askSession({ title: "Leave the exam?", text: "It won't be marked and your answers won't be kept.", yes: "Leave", no: "Stay", onYes: closeSession });
  }
  if (!any) return closeSession();
  askSession({ title: "Stop practising?", text: "You'll get feedback on what you've answered so far.", yes: "See my results", no: "Keep going", onYes: () => finishSession() });
});
sessionEl.addEventListener("cancel", (e) => { e.preventDefault(); $("session-close").click(); }); // Escape asks first

// Marks everything, asks the AI to mark the written answers in one go, then shows results.
async function finishSession(message = "") {
  if (sess.done) return;
  sess.done = true;
  clearInterval(sess.timer);
  $("session-timer").hidden = true;
  const secs = Math.round((Date.now() - sess.startedAt) / 1000);
  // Stopping a practice session early only counts the questions you got to.
  const reached = sess.questions.map((q, i) => [q, i]).filter(([, i]) => sess.mode === "exam" || sess.checked.has(i));
  if (!reached.length) return closeSession();
  const items = reached.map(([q, i]) => ({ q, response: sess.answers[i], ...markLocal(q, q.format === "order" && !sess.touched.has(i) ? null : sess.answers[i]) }));
  const written = items.filter((it) => it.state === "pending");
  let markNote = "";
  if (written.length) {
    sessionEl.dataset.stage = "marking";
    $("session-nav").hidden = true;
    $("session-foot").replaceChildren();
    const wait = el("div", "marking");
    wait.setAttribute("role", "status");
    wait.append(el("span", "spinner"), el("p", "marking-title", `Marking your ${written.length === 1 ? "written answer" : `${written.length} written answers`}`), el("p", "muted small", "Each one is checked against its marking points."));
    $("session-body").replaceChildren(wait);
    // The server marks at most 8 answers a request, so longer papers go in batches.
    // A batch that fails leaves only its own answers unmarked.
    const MARK_BATCH = 8;
    let failed = 0, why = "";
    for (let b = 0; b < written.length; b += MARK_BATCH) {
      const batch = written.slice(b, b + MARK_BATCH);
      try {
        const data = await practiceApi({ action: "mark", title: sess.title, items: batch.map((it) => ({ prompt: it.q.prompt, criteria: it.q.criteria, response: it.yours, cat: it.q.cat, style: it.q.style || "" })) });
        batch.forEach((it, k) => {
          const r = data.results?.[k];
          if (!r) { it.state = "unmarked"; failed++; return; }
          Object.assign(it, { earned: r.earned, met: r.met, feedback: r.feedback, sure: r.sure, state: r.earned >= it.marks ? "right" : r.earned > 0 ? "partly" : "wrong", byAi: true });
        });
      } catch (err) {
        // Not marked: left out of the score, shown with their marking points to self-check.
        batch.forEach((it) => { it.state = "unmarked"; });
        failed += batch.length;
        why = err.message === "Failed to fetch" ? "the server couldn't be reached." : err.message;
      }
    }
    if (failed) {
      markNote = `${failed === 1 ? "One written answer wasn't" : `${failed} written answers weren't`} marked${why ? `: ${why}` : "."} ${failed === 1 ? "It's" : "They're"} left out of your score. Compare ${failed === 1 ? "it" : "them"} with the marking points below.`;
    }
  }
  const record = buildRecord(items, secs, [message, markNote].filter(Boolean).join(" "));
  sess.record = record;
  saveResult(record);
  if (record.mode === "practice" && items.length >= BOSS_NEEDS) notePractised(record.sets); // a finished practice session opens that set's boss battles
  remember(items, sess.title); // wrong answers come back in later sessions (sets.js)
  reportSessionToClass(record); // for a set a teacher assigned: the marks, never the answers
  scheduleSync();
  logStudy();
  const pts = Math.round(record.earned);
  if (sess.mode === "exam") record.tickets = award(15 + pts * 5, "for finishing a mock exam", "exam", { win: record.pct >= 80 });
  else record.tickets = award(5 + pts * 4, "for your practice session", "practice");
  if (record.pct === 100 && record.marks >= 5) { confetti(70); fx.play("win"); } else fx.play(record.pct >= 60 ? "pair" : "good");
  showResults(record);
  const note = guestNote();
  if (note) $("session-body").append(note);
}

/* ---------- Results: what happened, what to review, what to do next ---------- */
function buildRecord(items, secs, note) {
  const counted = items.filter((it) => it.state !== "unmarked");
  const earned = counted.reduce((n, it) => n + it.earned, 0);
  const marks = counted.reduce((n, it) => n + it.marks, 0);
  const tally = (key) => {
    const out = {};
    for (const it of counted) {
      const k = key(it.q);
      if (!k) continue;
      out[k] ||= { earned: 0, marks: 0, n: 0 };
      out[k].earned += it.earned; out[k].marks += it.marks; out[k].n++;
    }
    return out;
  };
  return {
    id: `r${Date.now().toString(36)}`, when: Date.now(), mode: sess.mode, title: sess.title, sets: sess.sets.map((s) => s.title),
    level: sess.level, focus: sess.focus, ossd: Boolean(sess.ossd), secs, note,
    earned, marks, pct: marks ? Math.round((earned / marks) * 100) : 0,
    right: items.filter((it) => it.state === "right").length,
    partly: items.filter((it) => it.state === "partly").length,
    wrong: items.filter((it) => it.state === "wrong").length,
    blank: items.filter((it) => it.state === "blank").length,
    unmarked: items.filter((it) => it.state === "unmarked").length,
    byCat: tally((q) => q.cat), byTopic: tally((q) => q.topic), byFormat: tally((q) => q.format),
    items: items.map(({ q, response, ...rest }) => ({ q, ...rest })),
  };
}

const RESULTS_KEY = "cram-results", EXAMS_KEY = "cram-exams";
function pastResults() { try { return JSON.parse(safeGet(RESULTS_KEY) || "[]"); } catch { return []; } }
function pastExams() { try { return JSON.parse(safeGet(EXAMS_KEY) || "[]"); } catch { return []; } }
// Results stay on this device: a short summary of the last 30, and the last 5 exams in full
// so they can be reviewed.
function saveResult(record) {
  const { items, ...summary } = record;
  safeSet(RESULTS_KEY, JSON.stringify([summary, ...pastResults()].slice(0, 30)));
  if (record.mode === "exam") safeSet(EXAMS_KEY, JSON.stringify([record, ...pastExams()].slice(0, 5)));
}

const fmtTime = (secs) => (secs >= 60 ? `${Math.floor(secs / 60)} min ${secs % 60} s` : `${secs} s`);
const fmtMarks = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

// Only says something about a topic or question type when the student actually attempted
// at least two questions on it. One question isn't a pattern, and a blank isn't evidence.
function insights(record) {
  const tried = (record.items || []).filter((it) => !["blank", "unmarked"].includes(it.state));
  const strong = [], weak = [];
  const look = (name, key) => {
    const groups = {};
    for (const it of tried) {
      const k = key(it.q);
      if (!k) continue;
      groups[k] ||= { earned: 0, marks: 0, n: 0 };
      groups[k].earned += it.earned; groups[k].marks += it.marks; groups[k].n++;
    }
    for (const [k, t] of Object.entries(groups)) {
      if (t.n < 2) continue;
      const share = t.earned / t.marks;
      if (share >= 0.8) strong.push({ kind: name, key: k, label: labelFor(name, k, record.ossd), ...t });
      else if (share <= 0.5) weak.push({ kind: name, key: k, label: labelFor(name, k, record.ossd), ...t });
    }
  };
  look("topic", (q) => q.topic); look("cat", (q) => q.cat);
  // How you answer (multiple choice, written…) only matters if nothing else stood out.
  if (!weak.length) look("format", (q) => q.format);
  const worst = (a, b) => a.earned / a.marks - b.earned / b.marks;
  return { strong: strong.sort((a, b) => worst(b, a)).slice(0, 2), weak: weak.sort(worst).slice(0, 3), tried: tried.length };
}
const labelFor = (kind, key, ossd) => (kind === "cat" ? (ossd ? `${KTAC[key].name} (${KTAC[key].code}) questions` : `${CATS[key].name} questions (${CATS[key].plain})`) : kind === "format" ? `${FORMAT_NAMES[key]} questions` : key);

function nextSteps(record) {
  const { weak } = insights(record);
  const steps = [];
  const set = sess.sets?.[0] || state.set;
  const weakTopic = weak.find((w) => w.kind === "topic");
  const weakCat = weak.find((w) => w.kind === "cat");
  const missed = record.items.filter((it) => ["wrong", "partly", "blank"].includes(it.state));
  if (weakTopic) {
    steps.push({ stage: "learn", text: `Review ${weakTopic.key} with the AI teacher`, why: `You got ${fmtMarks(weakTopic.earned)} of ${weakTopic.marks} marks on it.`, go: () => learnTopic(`${weakTopic.key} (${record.title})`) });
  } else if (record.pct < 50 && record.marks >= 4) {
    steps.push({ stage: "learn", text: `Go back over ${record.title} with the AI teacher`, why: `${record.pct}% says the basics need another look before more practice.`, go: () => learnTopic(record.title) });
  }
  if (missed.length) {
    const cat = weakCat?.key;
    steps.push({
      stage: "practice",
      text: cat ? `Practise more ${CATS[cat].name.toLowerCase()} questions` : "Practise the ones you missed again",
      why: cat ? `${fmtMarks(weakCat.earned)} of ${weakCat.marks} marks on ${CATS[cat].name.toLowerCase()} questions.` : `${missed.length} to get right this time.`,
      go: () => (cat ? startPractice({ set, level: record.level, focus: cat, count: 5 }) : openSession({ mode: "practice", title: record.title, sets: sess.sets, level: record.level, questions: missed.map((it) => it.q) })),
    });
  }
  const li = LEVEL_ORDER.indexOf(record.level);
  if (record.pct >= 80 && record.marks >= 5) {
    if (record.mode === "practice") steps.push({ stage: "assess", text: "Check yourself with a mock exam", why: `${record.pct}% in practice. See if it holds without feedback.`, go: () => { closeSession(); goPage("assess"); } });
    if (li < 2) steps.push({ stage: "practice", text: `Step up to ${LEVEL_INFO[LEVEL_ORDER[li + 1]].name}`, why: `${record.pct}% at ${LEVEL_INFO[record.level].name}.`, go: () => startPractice({ set, level: LEVEL_ORDER[li + 1], focus: "all", count: 10 }) });
  } else if (record.pct < 40 && li > 0 && record.marks >= 5) {
    steps.push({ stage: "practice", text: `Drop to ${LEVEL_INFO[LEVEL_ORDER[li - 1]].name} for a round`, why: `${LEVEL_INFO[record.level].name} was a stretch this time.`, go: () => startPractice({ set, level: LEVEL_ORDER[li - 1], focus: "all", count: 10 }) });
  }
  if (record.mode === "exam" && record.pct < 80 && !steps.some((s) => s.stage === "assess")) {
    steps.push({ stage: "assess", text: "Retake a similar exam afterwards", why: "Once you've worked on the above, see what changed.", go: () => { closeSession(); goPage("assess"); } });
  }
  return steps.slice(0, 3);
}

function cycleStrip(current) {
  const ol = el("ol", "cycle cycle-small");
  ol.setAttribute("aria-label", "The study cycle");
  for (const [key, name] of [["learn", "Learn"], ["practice", "Practice"], ["assess", "Assess"], ["improve", "Improve"]]) {
    const li = el("li", key === current ? "on" : "", name);
    if (key === current) li.setAttribute("aria-current", "step");
    ol.append(li);
  }
  return ol;
}

function reviewItem(it, n) {
  const q = it.q;
  const box = el("details", `review-q is-${it.state}`);
  const sum = el("summary", "");
  const mark = it.state === "unmarked" ? "Not marked" : `${fmtMarks(it.earned)} / ${it.marks}`;
  sum.append(el("span", "review-n", String(n)), el("span", "review-prompt", q.prompt), el("span", `review-mark m-${it.state}`, mark));
  box.append(sum);
  const body = el("div", "review-body");
  body.append(el("p", "review-tags", [catName(q.cat, sess.ossd), FORMAT_NAMES[q.format], q.topic].filter(Boolean).join(" · ")));
  const line = (label, text, cls = "") => { const p = el("p", `review-line ${cls}`); p.append(el("strong", "", `${label} `), document.createTextNode(text)); return p; };
  body.append(line("Your answer:", it.state === "blank" ? "(left blank)" : it.yours, "yours"));
  if (q.format === "written") {
    const ul = el("ul", "criteria");
    q.criteria.forEach((c, k) => {
      const met = it.met?.[k];
      const li = el("li", met ? `met-${met}` : "");
      li.append(el("span", "crit-mark", met === "yes" ? "Shown" : met === "partly" ? "Partly" : met === "no" ? "Missing" : "Check"), el("span", "", c));
      ul.append(li);
    });
    body.append(el("p", "review-label", "Marking points"), ul);
    if (it.feedback) body.append(line("Feedback:", it.feedback));
    if (q.model) body.append(line("A model answer:", q.model));
    if (it.byAi) body.append(el("p", `ai-note${it.sure === false ? " unsure" : ""}`, it.sure === false ? `The AI wasn't sure about this one, so check it against the marking points yourself. ${MARK_NOTE}` : MARK_NOTE));
  } else {
    if (it.state !== "right") body.append(line("Correct answer:", it.right, "right"));
    if (q.explanation) body.append(line("Why:", q.explanation));
  }
  const report = window.reportPracticeQuestion?.(q, it.right || q.model);
  if (report) body.append(report);
  box.append(body);
  return box;
}

function showResults(record, { fromHistory = false } = {}) {
  sessionEl.dataset.stage = "results";
  sessionEl.dataset.mode = record.mode;
  $("session-nav").hidden = true;
  $("session-timer").hidden = true;
  $("session-kind").textContent = `${record.mode === "exam" ? "Mock exam" : "Practice"} results · ${LEVEL_INFO[record.level].name}`;
  $("session-title").textContent = record.title;
  $("session-fill").style.width = "100%";
  const body = $("session-body");
  const wrap = el("div", "results");
  if (record.note) wrap.append(el("p", "session-note", record.note));

  // Summary
  const top = el("section", "res-top");
  const score = el("div", "res-score");
  score.append(el("p", "res-pct", `${record.pct}%`), el("p", "res-marks", `${fmtMarks(record.earned)} of ${record.marks} marks`));
  const facts = el("dl", "res-facts");
  const fact = (k, v) => { const d = el("div", ""); d.append(el("dt", "", k), el("dd", "", v)); facts.append(d); };
  fact("Right", String(record.right));
  if (record.partly) fact("Partly right", String(record.partly));
  fact("Wrong", String(record.wrong));
  if (record.blank) fact("Left blank", String(record.blank));
  if (record.unmarked) fact("Not marked", String(record.unmarked));
  fact("Time", fmtTime(record.secs));
  fact("Difficulty", LEVEL_INFO[record.level].name);
  top.append(score, facts);
  wrap.append(top);

  // Breakdown
  const bars = (title, group, name) => {
    const keys = Object.keys(group);
    if (!keys.length) return;
    const sec = el("section", "res-block");
    sec.append(el("h3", "res-h", title));
    const order = name === "cat" ? CAT_ORDER.filter((k) => group[k]) : keys.sort((a, b) => group[a].earned / group[a].marks - group[b].earned / group[b].marks);
    for (const k of order) {
      const t = group[k], share = t.marks ? t.earned / t.marks : 0;
      const row = el("div", "bar-row");
      const bar = el("span", "bar");
      const fill = el("span", `bar-fill ${share >= 0.8 ? "good" : share <= 0.5 ? "low" : "mid"}`);
      fill.style.width = `${Math.max(3, share * 100)}%`;
      bar.append(fill);
      row.append(el("span", "bar-name", name === "cat" ? catName(k, record.ossd) : k), bar, el("span", "bar-num", `${fmtMarks(t.earned)} / ${t.marks}`));
      sec.append(row);
    }
    wrap.append(sec);
  };
  bars(record.ossd ? "By KTAC category" : "By question type", record.byCat, "cat");
  bars("By topic", record.byTopic, "topic");

  // What the answers show
  const { strong, weak } = insights(record);
  const sec = el("section", "res-block");
  sec.append(el("h3", "res-h", "What your answers show"));
  if (strong.length || weak.length) {
    const ul = el("ul", "insight-list");
    for (const s of strong) { const li = el("li", "insight good"); li.append(el("strong", "", "Solid: "), document.createTextNode(`${s.label} (${fmtMarks(s.earned)} of ${s.marks} marks across ${s.n} questions).`)); ul.append(li); }
    for (const w of weak) { const li = el("li", "insight low"); li.append(el("strong", "", "Needs work: "), document.createTextNode(`${w.label} (${fmtMarks(w.earned)} of ${w.marks} marks across ${w.n} questions).`)); ul.append(li); }
    sec.append(ul);
  } else {
    sec.append(el("p", "res-p", insights(record).tried < 4 ? "You answered too few questions here to say what your strong and weak areas are yet." : "No topic or question type stood out as clearly strong or weak this time. The review below shows each question."));
  }
  if (record.blank >= 2) sec.append(el("p", "res-p", `You left ${record.blank} questions blank, so they aren't counted as strengths or weaknesses. A short attempt often earns part marks on written questions.`));
  wrap.append(sec);

  // Next steps (the cycle)
  const steps = nextSteps(record);
  if (steps.length && !fromHistory) {
    const ns = el("section", "res-block next-steps");
    ns.append(el("h3", "res-h", "What to do next"), cycleStrip(record.mode === "exam" ? "assess" : "practice"));
    for (const s of steps) {
      const b = el("button", `next-step stage-${s.stage}`);
      b.type = "button";
      b.append(el("span", "next-stage", { learn: "Learn", practice: "Practice", assess: "Assess" }[s.stage]), el("span", "next-text", s.text), el("span", "next-why", s.why));
      b.addEventListener("click", s.go);
      ns.append(b);
    }
    wrap.append(ns);
  }

  // Review
  const rv = el("section", "res-block");
  const missed = record.items.filter((it) => it.state !== "right");
  rv.append(el("h3", "res-h", record.mode === "exam" ? "Review the whole exam" : missed.length ? "Review what you missed" : "Review"));
  const listBox = el("div", "review-list");
  const draw = (all) => {
    const show = record.items.map((it, i) => [it, i + 1]).filter(([it]) => all || it.state !== "right");
    listBox.replaceChildren(...show.map(([it, n]) => { const node = reviewItem(it, n); if (!all || it.state !== "right") node.open = show.length <= 3; return node; }));
    if (!show.length) listBox.append(el("p", "res-p", "Nothing missed. Every answer was right."));
  };
  if (record.mode === "exam") draw(true);
  else {
    draw(false);
    if (missed.length && missed.length < record.items.length) {
      const more = el("button", "link-btn", "Show every question");
      more.type = "button";
      more.addEventListener("click", () => { draw(true); more.remove(); });
      rv.append(more);
    }
  }
  rv.append(listBox);
  wrap.append(rv);
  body.replaceChildren(wrap);
  body.scrollTop = 0;

  const foot = $("session-foot");
  const done = el("button", "btn btn-primary", "Done");
  done.type = "button";
  done.addEventListener("click", () => { closeSession(); if (currentPage === "practice") renderPractice(); if (currentPage === "assess") renderAssess(); });
  foot.replaceChildren(done);
  if (!sessionEl.open) sessionEl.showModal();
  body.focus({ preventScroll: true });
}

// Sends the student to Learn with the request ready for the tutor.
function learnTopic(text) {
  closeSession();
  tutor.teach(`Teach me ${text}.`);
}

/* ---------- Starting a practice session ---------- */
let building = false;
async function startPractice({ set, level, focus, count, statusEl = null, button = null }) {
  if (building) return;
  building = true;
  const say = (text, error = false) => {
    if (statusEl) { statusEl.className = error ? "status error" : "status"; statusEl.textContent = text; }
    else if (sessionEl.open) sessionStatus(text);
  };
  if (button) button.disabled = true;
  try {
    const ossd = typeof isOSSD === "function" && isOSSD();
    const { questions, note } = await gatherQuestions({ sets: [set], level, focus, count, ossd, onBuild: (n) => say(`Writing ${n} new ${n === 1 ? "question" : "questions"} for this set…`) });
    if (!questions.length) { say(note || "There aren't any questions for that yet. Try Easy, or another set.", true); return; }
    say("");
    openSession({ mode: "practice", title: set.title, sets: [set], level, focus, questions, note, ossd });
  } finally {
    building = false;
    if (button) button.disabled = false;
  }
}

/* ---------- The Practice page ---------- */
const picks = { level: "medium", focus: "all", length: "10", examLevel: "medium", examLength: "12", timed: "timed", examFocus: "all" };
try { Object.assign(picks, JSON.parse(safeGet("cram-practice-picks") || "{}")); } catch { /* keep defaults */ }
function segment(id, key, onChange) {
  const box = $(id);
  const paint = () => box.querySelectorAll(".seg-btn").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.value === picks[key])));
  box.querySelectorAll(".seg-btn").forEach((b) => b.addEventListener("click", () => {
    picks[key] = b.dataset.value;
    safeSet("cram-practice-picks", JSON.stringify(picks));
    paint(); onChange?.();
  }));
  // Arrow keys move between the choices, like radio buttons.
  box.addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    const all = [...box.querySelectorAll(".seg-btn")], at = all.indexOf(document.activeElement);
    if (at < 0) return;
    e.preventDefault();
    const to = all[(at + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1) + all.length) % all.length];
    to.focus(); to.click();
  });
  paint();
}
function allSets() {
  const list = savedSets();
  return state.set && !list.some((s) => s.title === state.set.title) ? [state.set, ...list] : list;
}
// A nudge based on the last two practice sessions on this set at this level, never on one.
function levelTip(set) {
  const last = pastResults().filter((r) => r.mode === "practice" && r.title === set.title && r.level === picks.level && r.marks >= 5).slice(0, 2);
  if (last.length < 2) return "";
  const li = LEVEL_ORDER.indexOf(picks.level);
  const scores = `${last[1].pct}% and ${last[0].pct}%`;
  if (last.every((r) => r.pct >= 80) && li < 2) return `Your last two ${LEVEL_INFO[picks.level].name} sessions were ${scores}. You're ready to try ${LEVEL_INFO[LEVEL_ORDER[li + 1]].name}.`;
  if (last.every((r) => r.pct < 40) && li > 0) return `Your last two ${LEVEL_INFO[picks.level].name} sessions were ${scores}. A round on ${LEVEL_INFO[LEVEL_ORDER[li - 1]].name} would help first.`;
  return "";
}
function paintBuilder() {
  $("pb-level-desc").textContent = LEVEL_INFO[picks.level].blurb;
  $("pb-focus-desc").textContent = picks.focus === "all" ? "A bit of everything: facts, reasoning, applying it and explaining it." : `${CATS[picks.focus].name} questions. ${CATS[picks.focus].blurb}`;
  const tip = levelTip(state.set);
  $("pb-tip").hidden = !tip;
  $("pb-tip").textContent = tip;
}
function historyRow(r, onOpen) {
  const row = el(onOpen ? "button" : "div", "history-row");
  if (onOpen) { row.type = "button"; row.addEventListener("click", onOpen); }
  const when = new Date(r.when).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  row.append(el("span", "history-title", r.title), el("span", "history-meta", `${LEVEL_INFO[r.level]?.name || ""} · ${when}`), el("span", `history-score ${r.pct >= 80 ? "good" : r.pct < 50 ? "low" : ""}`, `${r.pct}%`));
  return row;
}
function renderPractice() {
  const select = $("practice-set");
  // The student's own sets, then the example sets (Biology, Chemistry, Physics...) to practise any time.
  const saved = savedSets();
  const sets = allSets().filter((x) => !isExampleSet(x) || saved.some((s) => s.title === x.title));
  const examples = EXAMPLE_SETS.filter((x) => !sets.some((s) => s.title === x.title));
  // Grouped by subject, in the same order as the Library.
  const groups = bySubject(sets);
  const option = (x) => { const o = el("option", "", x.title); o.value = x.title; o.selected = x.title === state.set.title; return o; };
  const group = (name, list) => { const g = document.createElement("optgroup"); g.label = name; g.append(...list.map(option)); return g; };
  if (groups.length < 2 && groups[0]?.[0] === NO_SUBJECT) select.replaceChildren(...sets.map(option));
  else select.replaceChildren(...groups.map(([name, list]) => group(name, list)));
  if (examples.length) select.append(group("Example sets", examples));
  // The Games page has the same picker: a copy of the options, kept on the same set.
  const twin = $("games-set");
  twin.replaceChildren(...[...select.children].map((n) => n.cloneNode(true)));
  twin.value = select.value;
  paintBuilder();
  $("pb-status").textContent = "";
  if (typeof paintQuick === "function") paintQuick();
  if (typeof paintBossLock === "function") paintBossLock();
  if (typeof renderProgress === "function") renderProgress();
  const recent = pastResults().filter((r) => r.mode === "practice").slice(0, 5);
  $("practice-history").hidden = !recent.length;
  $("practice-list").replaceChildren(...recent.map((r) => historyRow(r)));
}
$("practice-set").addEventListener("change", (e) => {
  const s = allSets().find((x) => x.title === e.target.value) || EXAMPLE_SETS.find((x) => x.title === e.target.value);
  if (s && s.title !== state.set.title) loadSet(s, s.kind || (isExampleSet(s) ? "example" : "ai"));
  paintBuilder();
});
$("games-set").addEventListener("change", (e) => { const s = $("practice-set"); s.value = e.target.value; s.dispatchEvent(new Event("change", { bubbles: true })); });
segment("pb-level", "level", paintBuilder);
segment("pb-focus", "focus", paintBuilder);
segment("pb-length", "length");
$("pb-start").addEventListener("click", () => startPractice({ set: state.set, level: picks.level, focus: picks.focus, count: Number(picks.length), statusEl: $("pb-status"), button: $("pb-start") }));
document.querySelectorAll(".game-row[data-game]").forEach((b) => b.addEventListener("click", () => { goStudy(b.dataset.game); fx.play("click"); }));

/* ---------- The Assess page ---------- */
const examPick = new Set();
const ossdOn = () => typeof isOSSD === "function" && isOSSD();
const examFocus = () => (ossdOn() && KTAC[picks.examFocus] ? picks.examFocus : "all");
function paintExam() {
  const n = Number(picks.examLength), ossd = ossdOn(), focus = examFocus();
  $("eb-ktac-group").hidden = !ossd;
  $("eb-ktac-offer").hidden = ossd;
  $("eb-ktac-blurb").textContent = focus === "all" ? "A full paper, like a unit test: every question labelled K/U, T/I, C or A, with its marks." : KTAC[focus].blurb;
  const plan = planFor(n, focus);
  const marks = plan.knowledge + plan.thinking + plan.application + plan.communication * 3 + Math.round(plan.thinking / 3) * 2;
  const mins = Math.ceil((marks * 90) / 60);
  const what = focus === "all" ? `${n} questions across ${ossd ? "all four KTAC categories" : "knowledge, thinking, application and communication"}` : `${n} ${KTAC[focus].name} (${KTAC[focus].code}) questions`;
  $("eb-summary").textContent = `${what}, at ${LEVEL_INFO[picks.examLevel].name} level. ${picks.timed === "timed" ? `About ${mins} minutes on the clock (90 seconds a mark).` : "No time limit."}`;
  // The same plan, laid out as a list beside the Start button.
  const chosen = [...examPick];
  const rows = [
    ["Study sets", chosen.length ? chosen.join(", ") : "None chosen yet"],
    ["Questions", `${n} (${marks} marks)`],
    ["Difficulty", LEVEL_INFO[picks.examLevel].name],
    [ossd ? "KTAC categories" : "Question types", focus === "all" ? (ossd ? "All four: K/U, T/I, C and A" : "Knowledge, thinking, application and communication") : `${KTAC[focus].name} (${KTAC[focus].code})`],
    ["Timing", picks.timed === "timed" ? `Timed: about ${mins} minutes` : "Untimed"],
  ];
  $("eb-plan").replaceChildren(...rows.flatMap(([k, v]) => [el("dt", "", k), el("dd", "", v)]));
  $("exam-count").textContent = `${examPick.size} of 3 selected`;
  $("exam-count").classList.toggle("is-full", examPick.size >= 3);
  $("eb-start").disabled = !examPick.size;
}
let examSearch = "";
const examOpen = new Set(); // subjects the student has opened or closed by hand: "name" open, "!name" closed
function toggleExamSet(title, on) {
  if (on && examPick.size >= 3) { $("eb-status").className = "status error"; $("eb-status").textContent = "An exam can cover up to 3 sets. Take one off first."; return false; }
  $("eb-status").className = "status"; $("eb-status").textContent = "";
  if (on) examPick.add(title); else examPick.delete(title);
  return true;
}
// What the exam covers: what's chosen, a search box, and every set under its subject. It all
// sits in the page (no box that scrolls inside the page), with subjects that fold away.
function paintExamSets() {
  const sets = allSets();
  const chosen = $("exam-chosen");
  chosen.replaceChildren(...[...examPick].map((title) => {
    const chip = el("button", "chosen-chip");
    chip.type = "button";
    chip.setAttribute("aria-label", `Take ${title} off the exam`);
    chip.append(el("span", "", title), el("span", "chosen-x", "×"));
    chip.addEventListener("click", () => { toggleExamSet(title, false); paintExamSets(); paintExam(); });
    return chip;
  }));
  if (!examPick.size) chosen.append(el("span", "chosen-none", "Nothing chosen yet. Pick up to 3 sets below."));
  const words = examSearch.split(/\s+/).filter(Boolean);
  const hit = (x) => words.every((w) => `${x.title}\n${subjectOf(x)}`.toLowerCase().includes(w));
  const groups = bySubject(sets.filter(hit));
  const box = $("exam-sets");
  box.replaceChildren();
  $("exam-search-wrap").hidden = sets.length < 6;
  if (!groups.length) { box.append(el("p", "muted small", `No set matches “${examSearch}”.`)); return; }
  const flat = groups.length === 1 && groups[0][0] === NO_SUBJECT;
  for (const [name, list] of groups) {
    const row = (x) => {
      const label = el("label", "check-row");
      const input = el("input", "");
      input.type = "checkbox";
      input.checked = examPick.has(x.title);
      input.addEventListener("change", () => { if (!toggleExamSet(x.title, input.checked)) input.checked = false; paintExamSets(); paintExam(); });
      label.append(input, el("span", "check-name", x.title), el("span", "check-meta", `${x.cards.length} terms`));
      return label;
    };
    if (flat) { box.append(...list.map(row)); continue; }
    const picked = list.filter((x) => examPick.has(x.title)).length;
    const group = document.createElement("details");
    group.className = "exam-group";
    group.dataset.subject = name;
    // Open when you're searching, when it holds a chosen set, or when there are only a few sets.
    group.open = examOpen.has(`!${name}`) ? false : examOpen.has(name) || Boolean(words.length) || picked > 0 || sets.length <= 8;
    const summary = el("summary", "");
    summary.append(el("span", "exam-group-name", name), el("span", "exam-group-count", picked ? `${picked} chosen of ${list.length}` : `${list.length} ${list.length === 1 ? "set" : "sets"}`));
    group.append(summary, ...list.map(row));
    group.addEventListener("toggle", () => { examOpen.delete(name); examOpen.delete(`!${name}`); examOpen.add(group.open ? name : `!${name}`); });
    box.append(group);
  }
}
$("exam-search").addEventListener("input", (e) => { examSearch = e.target.value.trim().toLowerCase(); paintExamSets(); });
function renderAssess() {
  const titles = new Set(allSets().map((x) => x.title));
  for (const t of [...examPick]) if (!titles.has(t)) examPick.delete(t);
  if (!examPick.size && state.set) examPick.add(state.set.title);
  paintExamSets();
  $("eb-status").className = "status";
  $("eb-status").textContent = "";
  paintExam();
  const exams = pastExams();
  $("exam-history").hidden = !exams.length;
  $("exam-list").replaceChildren(...exams.map((r) => historyRow(r, () => { sess.sets = allSets().filter((s) => r.sets.includes(s.title)); sess.ossd = Boolean(r.ossd); sess.done = true; showResults(r, { fromHistory: true }); })));
}
segment("eb-level", "examLevel", paintExam);
segment("eb-length", "examLength", paintExam);
segment("eb-timed", "timed", paintExam);
segment("eb-ktac", "examFocus", paintExam);
$("eb-ktac-on").addEventListener("click", () => {
  if (typeof saveProfile === "function") saveProfile({ ossd: true });
  paintExam();
  $("eb-ktac").querySelector('[aria-checked="true"]')?.focus();
});
$("eb-start").addEventListener("click", async () => {
  if (building) return;
  const sets = allSets().filter((s) => examPick.has(s.title));
  if (!sets.length) return;
  building = true;
  const status = $("eb-status"), btn = $("eb-start");
  status.className = "status";
  btn.disabled = true;
  try {
    const ossd = ossdOn(), focus = examFocus();
    const { questions, note } = await gatherQuestions({ sets, level: picks.examLevel, focus, ossd, count: Number(picks.examLength), onBuild: () => { status.textContent = "Writing your exam paper…"; } });
    if (questions.length < 4) { status.className = "status error"; status.textContent = note || "There isn't enough in that set for an exam yet. Add more to it, or choose another."; return; }
    status.textContent = "";
    const title = sets.map((s) => s.title).join(" + ") + (focus === "all" ? "" : ` · ${KTAC[focus].code}`);
    openSession({ mode: "exam", title, sets, level: picks.examLevel, focus, ossd, questions: shuffleWithin(questions), timed: picks.timed === "timed", note });
  } finally {
    building = false;
    btn.disabled = !examPick.size;
  }
});
// An exam paper mixes question types, but keeps the long written answers for the end.
function shuffleWithin(questions) {
  return [...shuffle(questions.filter((q) => q.format !== "written")), ...questions.filter((q) => q.format === "written")];
}

/* ---------- Feedback after every game ---------- */
// Called by the quiz, match, flashcards and boss battle when a round ends (see app.js).
// `missed` is a list of { prompt, answer, yours, why } taken from what really happened.
function gameFeedback(host, { game, right, total, secs = 0, missed = [], extra = "" }) {
  host.querySelector(".game-feedback")?.remove();
  const box = el("section", "game-feedback");
  box.append(el("h3", "res-h", "How that went"));
  const wrong = total - right;
  const pct = total ? Math.round((right / total) * 100) : 0;
  const facts = el("dl", "res-facts");
  const fact = (k, v) => { const d = el("div", ""); d.append(el("dt", "", k), el("dd", "", v)); facts.append(d); };
  if (total) { fact("Accuracy", `${pct}%`); fact("Right", String(right)); fact("Wrong", String(wrong)); }
  if (secs) fact("Time", fmtTime(Math.round(secs)));
  if (facts.children.length) box.append(facts);
  if (extra) box.append(el("p", "res-p", extra));
  if (missed.length) {
    box.append(el("p", "review-label", missed.length === 1 ? "The one to review" : `The ${missed.length} to review`));
    const list = el("div", "review-list");
    missed.slice(0, 12).forEach((m, i) => {
      const d = el("details", "review-q is-wrong");
      d.open = missed.length <= 3;
      const sum = el("summary", "");
      sum.append(el("span", "review-n", String(i + 1)), el("span", "review-prompt", m.prompt));
      const body = el("div", "review-body");
      const line = (label, text, cls = "") => { const p = el("p", `review-line ${cls}`); p.append(el("strong", "", `${label} `), document.createTextNode(text)); return p; };
      if (m.yours) body.append(line("Your answer:", m.yours, "yours"));
      body.append(line("Correct answer:", m.answer, "right"));
      if (m.why) body.append(line("Why:", m.why));
      d.append(sum, body);
      list.append(d);
    });
    box.append(list);
  } else if (total) {
    box.append(el("p", "res-p", "Nothing to review: you got every one right."));
  }
  // Next steps, from what happened in this round.
  const steps = el("div", "next-steps");
  steps.append(el("p", "review-label", "What to do next"), cycleStrip("practice"));
  const step = (stage, text, why, go) => {
    const b = el("button", `next-step stage-${stage}`);
    b.type = "button";
    b.append(el("span", "next-stage", { learn: "Learn", practice: "Practice", assess: "Assess" }[stage]), el("span", "next-text", text), el("span", "next-why", why));
    b.addEventListener("click", go);
    steps.append(b);
  };
  const set = state.set;
  if (missed.length) {
    const asQuestions = missed.map((m) => m.q).filter(Boolean).map(withId);
    if (asQuestions.length) step("practice", missed.length === 1 ? "Try the one you missed again" : `Try the ${asQuestions.length} you missed again`, "Same questions, with the answer explained after each.", () => openSession({ mode: "practice", title: set.title, sets: [set], level: "easy", questions: asQuestions }));
    if (total && pct < 50) step("learn", `Go over ${set.title} with the AI teacher`, `${pct}% suggests the ideas need explaining again, not just more drilling.`, () => learnTopic(set.title));
  }
  if (!missed.length || pct >= 80) {
    step("practice", "Try a practice session with harder question types", "Thinking and application questions, not only recall.", () => { goPage("practice"); });
    step("assess", "Check yourself with a mock exam", "No hints or feedback until you hand it in.", () => goPage("assess"));
  }
  box.append(steps);
  const note = guestNote();
  if (note) box.append(note);
  host.append(box);
  // What was missed in a game is remembered too, so it comes back in Quick practice and Review mistakes.
  const missedQs = missed.filter((m) => m.q).map((m) => ({ q: { ...withId(m.q), from: set.title }, state: "wrong", yours: m.yours || "", right: m.answer || "" }));
  if (missedQs.length) remember(missedQs, set.title);
  scheduleSync();
  // Remembered on this device, so Practice can show how recent rounds went.
  if (total) safeSet(RESULTS_KEY, JSON.stringify([{ id: `g${Date.now().toString(36)}`, when: Date.now(), mode: game, title: set.title, level: "easy", earned: right, marks: total, pct, secs: Math.round(secs) }, ...pastResults()].slice(0, 30)));
}

// Turns a quiz question (four options) into a question for a practice session.
function fromQuiz(q) {
  return { cat: "knowledge", level: "easy", topic: null, format: "mc", prompt: q.question || q.prompt, options: q.options, answer: q.answer, explanation: q.explanation || "", marks: 1 };
}

// Pages opened directly by address (#practice, #assess) before this file loaded.
if (currentPage === "practice") renderPractice();
if (currentPage === "assess") renderAssess();
