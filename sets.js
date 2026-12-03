// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
/* Editing study sets, remembering mistakes, and Quick practice.
   Loaded after app.js and practice.js, and shares their helpers ($, el, savedSets, sess …).

   - The editor works on a copy of the set. Nothing changes until Save, and Save keeps
     everything else about the set (its lesson, its pin, where it came from).
   - Memory: questions answered wrong are kept on this device with how often they've since
     been answered right, so they can come back: next session at first, then after 1, 3 and
     7 days. Four right answers in a row and the question is dropped.
   - Quick practice: one tap, 8 questions, no choices to make. Due mistakes come first. */

/* ---------- Memory of mistakes ---------- */
const MEMORY_KEY = "cram-memory";
const MEMORY_MAX = 200;
const DAY_MS = 86400000;
const REVIEW_GAPS = [0, 1, 3, 7]; // days until a question returns, by right answers in a row
function memory() { try { return JSON.parse(safeGet(MEMORY_KEY) || "{}") || {}; } catch { return {}; } }
function writeMemory(mem) {
  const all = Object.values(mem);
  if (all.length > MEMORY_MAX) {
    // Full: retired ones go first, then the ones answered right most often, longest ago.
    all.sort((a, b) => Number(Boolean(b.retired)) - Number(Boolean(a.retired)) || b.streak - a.streak || a.last - b.last);
    for (const m of all.slice(0, all.length - MEMORY_MAX)) delete mem[m.id];
  }
  safeSet(MEMORY_KEY, JSON.stringify(mem));
}
// A question that's been learned, marked "got it", or belongs to a deleted set is kept as a
// small marker (no question text) so an older copy on another device can't bring it back.
function retire(mem, id, now = Date.now()) {
  const had = mem[id];
  if (had) mem[id] = { id, set: had.set, retired: true, streak: REVIEW_GAPS.length, wrong: had.wrong || 0, last: now, due: 0 };
}
const liveMistakes = () => Object.values(memory()).filter((m) => !m.retired && m.q);
// Called with a finished session's marked questions. Only questions that have been wrong at
// least once are kept, so this stays small.
function remember(items, fallbackSet) {
  const mem = memory();
  const now = Date.now();
  for (const it of items) {
    if (!it.q?.id || it.state === "unmarked" || it.state === "pending") continue;
    const had = mem[it.q.id]?.retired ? null : mem[it.q.id];
    if (it.state === "right") {
      if (!had) continue;
      had.streak += 1;
      had.last = now;
      if (had.streak >= REVIEW_GAPS.length) retire(mem, it.q.id, now);
      else had.due = now + REVIEW_GAPS[had.streak] * DAY_MS;
      continue;
    }
    const { from, review, ...q } = it.q;
    mem[q.id] = {
      id: q.id, set: from || fallbackSet, q, wrong: (had?.wrong || 0) + 1, streak: 0, first: had?.first || now, last: now, due: now,
      yours: it.state === "blank" ? "" : String(it.yours || "").slice(0, 300), right: String(it.right || "").slice(0, 400),
    };
  }
  writeMemory(mem);
}
function dueMistakes(title, now = Date.now()) {
  return liveMistakes().filter((m) => m.set === title && m.due <= now).sort((a, b) => b.wrong - a.wrong || a.last - b.last);
}
// keep: ids of questions that still exist in the set (after an edit). Without it, the set's
// whole memory goes (after a delete).
function forgetSet(title, keep = null) {
  const mem = memory();
  for (const m of Object.values(mem)) if (m.set === title && !m.retired && !keep?.has(m.id)) retire(mem, m.id);
  writeMemory(mem);
}

/* ---------- Review mistakes and Work on these (the Practice page) ---------- */
function guestNote() {
  if (safeGet(SESSION_KEY)) return null;
  const p = el("p", "guest-note");
  const b = el("button", "link-btn", "Sign in");
  b.type = "button";
  b.addEventListener("click", () => { if (sessionEl.open) closeSession(); openSheet("account"); });
  p.append(document.createTextNode("Your progress is saved on this device only. "), b, document.createTextNode(" to keep it on every device you use."));
  return p;
}
function whenText(m, now = Date.now()) {
  if (m.due <= now) return m.streak ? "Due for another go" : "Not got right yet";
  const days = Math.max(1, Math.round((m.due - now) / DAY_MS));
  return `Right ${m.streak === 1 ? "once" : `${m.streak} times`} since. Comes back in ${days === 1 ? "a day" : `${days} days`}`;
}
function startMistakeSession(list, title = "Review mistakes") {
  if (!list.length || sessionEl.open) return;
  const saved = savedSets();
  const titles = [...new Set(list.map((m) => m.set))];
  const sets = titles.map((t) => saved.find((s) => s.title === t) || (state.set?.title === t ? state.set : { title: t, cards: [], quiz: [] }));
  const questions = list.slice(0, 10).map((m) => ({ ...m.q, from: m.set, review: true }));
  const level = LEVEL_INFO[questions[0].level] ? questions[0].level : "easy";
  openSession({ mode: "practice", title: titles.length === 1 ? titles[0] : title, sets, level, focus: "all", questions });
  $("session-kind").textContent = "Review mistakes";
}
// One more question on the same idea, written by the AI (uses one of the day's practice builds).
async function similarQuestion(m, button, status) {
  if (building) return;
  building = true;
  button.disabled = true;
  status.className = "status";
  status.textContent = "Writing a similar question…";
  try {
    const set = savedSets().find((s) => s.title === m.set) || { title: m.set, cards: [], quiz: [] };
    const material = `${setMaterial(set, 5000)}\n\nWrite a NEW question that tests the same idea as this one, with different wording and numbers:\n${m.q.prompt}\nIts answer: ${m.right || ""}\n${m.q.explanation || ""}`;
    const cat = CATS[m.q.cat] ? m.q.cat : "knowledge";
    const data = await practiceApi({ action: "build", title: m.set, material, level: LEVEL_INFO[m.q.level] ? m.q.level : "easy", counts: { knowledge: 0, thinking: 0, application: 0, communication: 0, [cat]: 1 } });
    const q = (data.questions || []).map(withId)[0];
    if (!q) throw new Error("The AI didn't write one that time. Try again.");
    status.textContent = "";
    openSession({ mode: "practice", title: m.set, sets: [set], level: q.level || "easy", focus: "all", questions: [{ ...q, from: m.set }] });
    $("session-kind").textContent = "A similar question";
  } catch (err) {
    status.className = "status error";
    status.textContent = err.message === "Failed to fetch" ? "Couldn't reach the server. Check your connection." : err.message;
  } finally {
    building = false;
    button.disabled = false;
  }
}
let mistakesOpen = false; // whether Review mistakes has been chosen from the modes
function renderMistakes() {
  const all = liveMistakes().sort((a, b) => Number(b.due <= Date.now()) - Number(a.due <= Date.now()) || b.wrong - a.wrong || b.last - a.last);
  const box = $("mistakes");
  const now = Date.now();
  const due = all.filter((m) => m.due <= now);
  // The row in the list of modes says how many are waiting; the list itself opens when it's chosen.
  $("mode-mistakes-desc").textContent = !all.length ? "Nothing to review yet. Questions you get wrong are kept here to try again."
    : due.length ? `${due.length === 1 ? "1 question" : `${due.length} questions`} ready to try again.`
      : `${all.length === 1 ? "1 question" : `${all.length} questions`} saved. None are due yet.`;
  $("mode-mistakes").classList.toggle("is-empty", !all.length);
  $("mode-mistakes").setAttribute("aria-disabled", String(!all.length));
  if (!all.length) mistakesOpen = false;
  box.hidden = !all.length || !mistakesOpen;
  $("mode-mistakes").setAttribute("aria-expanded", String(!box.hidden));
  if (!all.length) return;
  $("mistakes-sub").textContent = due.length
    ? `${all.length === 1 ? "1 question" : `${all.length} questions`} you got wrong. ${due.length === all.length ? "All ready" : `${due.length} ready`} to try again.`
    : `${all.length === 1 ? "1 question" : `${all.length} questions`} you got wrong. None are due yet: they come back a few days after you get them right.`;
  const go = $("mistakes-go");
  const pool = due.length ? due : all;
  go.textContent = `Practise ${Math.min(10, pool.length) === 1 ? "it" : `these ${Math.min(10, pool.length)}`}`;
  go.onclick = () => { fx.play("click"); startMistakeSession(pool); };
  const SHOW = 12;
  $("mistakes-list").replaceChildren(...all.slice(0, SHOW).map((m, i) => {
    const d = el("details", "review-q is-wrong mistake");
    const sum = el("summary", "");
    sum.append(el("span", "review-n", String(i + 1)), el("span", "review-prompt", m.q.prompt), el("span", "review-mark m-wrong", m.wrong > 1 ? `Wrong ${m.wrong} times` : "Wrong once"));
    const body = el("div", "review-body");
    const line = (label, text, cls = "") => { const p = el("p", `review-line ${cls}`); p.append(el("strong", "", `${label} `), document.createTextNode(text)); return p; };
    body.append(el("p", "review-tags", [m.set, CATS[m.q.cat]?.name, FORMAT_NAMES[m.q.format], m.q.topic].filter(Boolean).join(" · ")));
    body.append(line("Your answer:", m.yours || "(left blank)", "yours"));
    if (m.q.format === "written") {
      if (m.q.criteria?.length) { const ul = el("ul", "criteria"); for (const c of m.q.criteria) { const li = el("li", ""); li.append(el("span", "crit-mark", "Check"), el("span", "", c)); ul.append(li); } body.append(el("p", "review-label", "Marking points"), ul); }
      if (m.q.model) body.append(line("A model answer:", m.q.model));
    } else {
      if (m.right) body.append(line("Correct answer:", m.right, "right"));
      if (m.q.explanation) body.append(line("Why:", m.q.explanation));
    }
    body.append(el("p", "mistake-when", whenText(m, now)));
    const acts = el("div", "mistake-actions");
    const status = el("p", "status");
    status.setAttribute("role", "status");
    const again = el("button", "btn btn-small", "Try it again");
    again.type = "button";
    again.addEventListener("click", () => startMistakeSession([m]));
    const similar = el("button", "btn btn-small btn-quiet", "Try a similar question");
    similar.type = "button";
    similar.addEventListener("click", () => similarQuestion(m, similar, status));
    const got = el("button", "btn btn-small btn-quiet", "I understand this now");
    got.type = "button";
    got.addEventListener("click", () => { const mem = memory(); retire(mem, m.id); writeMemory(mem); scheduleSync(); renderProgress(); });
    acts.append(again, similar, got);
    body.append(acts, status);
    d.append(sum, body);
    return d;
  }));
  $("mistakes-more").hidden = all.length <= SHOW;
  $("mistakes-more").textContent = `And ${all.length - SHOW} more. They'll show here as you clear these.`;
}
// Recommendations come only from recorded results: marks by topic, by kind of question and
// by format across recent practice sessions and exams, plus questions missed more than once.
// A group needs at least 4 marks attempted before anything is said about it.
function workOnThese() {
  const results = pastResults().filter((r) => (r.mode === "practice" || r.mode === "exam") && r.marks > 0);
  const groups = new Map();
  const add = (kind, key, t, r) => {
    const id = `${kind}:${key}`;
    if (!groups.has(id)) groups.set(id, { kind, key, earned: 0, marks: 0, sessions: [], title: r.title });
    const g = groups.get(id);
    g.earned += t.earned; g.marks += t.marks; g.sessions.push({ when: r.when, share: t.marks ? t.earned / t.marks : 0, marks: t.marks });
  };
  for (const r of results) {
    for (const [k, t] of Object.entries(r.byTopic || {})) add("topic", k, t, r);
    for (const [k, t] of Object.entries(r.byCat || {})) if (CATS[k]) add("cat", k, t, r);
    for (const [k, t] of Object.entries(r.byFormat || {})) if (FORMAT_NAMES[k]) add("format", k, t, r);
  }
  const weak = [], better = [];
  for (const g of groups.values()) {
    if (g.marks < 4) continue;
    const share = g.earned / g.marks;
    const name = g.kind === "cat" ? `${CATS[g.key].name} questions (${CATS[g.key].plain})` : g.kind === "format" ? `${FORMAT_NAMES[g.key]} questions` : g.key;
    const s = g.sessions.slice().sort((a, b) => b.when - a.when);
    const older = s.slice(1).filter((x) => x.marks >= 2);
    const before = older.length ? older.reduce((n, x) => n + x.share, 0) / older.length : null;
    if (before != null && s[0].marks >= 2 && s[0].share - before >= 0.25 && s[0].share >= 0.7) {
      better.push({ ...g, name, share, text: `${Math.round(before * 100)}% before, ${Math.round(s[0].share * 100)}% last time.` });
    } else if (share <= 0.6) {
      weak.push({ ...g, name, share, text: `${fmtMarks(g.earned)} of ${fmtMarks(g.marks)} marks across ${g.sessions.length === 1 ? "one session" : `${g.sessions.length} sessions`}.` });
    }
  }
  weak.sort((a, b) => a.share - b.share || b.marks - a.marks);
  const repeats = liveMistakes().filter((m) => m.wrong >= 2).sort((a, b) => b.wrong - a.wrong).slice(0, 3);
  return { weak: weak.slice(0, 4), better: better.slice(0, 2), repeats, sessions: results.length };
}
function renderWorkOn() {
  const { weak, better, repeats, sessions } = workOnThese();
  const box = $("workon");
  box.hidden = !sessions;
  if (!sessions) return;
  const list = $("workon-list");
  const row = (cls, tag, title, text, action) => {
    const li = el("li", `workon-row ${cls}`);
    const info = el("div", "workon-info");
    info.append(el("span", "workon-tag", tag), el("strong", "workon-name", title), el("span", "workon-why", text));
    li.append(info);
    if (action) { const b = el("button", "btn btn-small", action.label); b.type = "button"; b.addEventListener("click", action.go); li.append(b); }
    return li;
  };
  const rows = [];
  for (const g of weak) {
    const set = savedSets().find((s) => s.title === g.title) || state.set;
    const action = g.kind === "cat"
      ? { label: "Practise this", go: () => { loadSet(set, set.kind); startPractice({ set, level: autoLevel(set), focus: g.key, count: 5, statusEl: $("workon-status") }); } }
      : g.kind === "topic"
        ? { label: "Learn it again", go: () => learnTopic(g.key) }
        : null;
    rows.push(row("is-weak", g.kind === "topic" ? "Topic" : g.kind === "cat" ? "Kind of question" : "Question format", g.name, g.text, action));
  }
  for (const m of repeats) rows.push(row("is-weak", "Missed more than once", m.q.prompt, `Wrong ${m.wrong} times, in ${m.set}.`, { label: "Try it again", go: () => startMistakeSession([m]) }));
  for (const g of better) rows.push(row("is-better", "Getting better", g.name, g.text, null));
  list.replaceChildren(...rows);
  $("workon-empty").hidden = rows.length > 0;
  $("workon-empty").textContent = sessions < 2
    ? "One session so far. After another, this shows what to work on, from your own results."
    : "Nothing stands out as weak in your recent sessions. Keep going, or try a harder level.";
}
function renderProgress() {
  renderMistakes();
  renderWorkOn();
  if (typeof paintQuick === "function" && state.set) paintQuick();
  const n = liveMistakes().filter((m) => m.due <= Date.now()).length;
  void n; // Home offers "Review mistakes" once, inside Focus next (progress.js)
  const note = $("practice-guest");
  note.replaceChildren();
  const g = pastResults().length ? guestNote() : null;
  note.hidden = !g;
  if (g) note.append(...g.childNodes);
}
function showMistakes(open = true) {
  mistakesOpen = open;
  renderMistakes();
  if (open && !$("mistakes").hidden) requestAnimationFrame(() => $("mistakes").scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" }));
}
$("mode-mistakes").addEventListener("click", (e) => { if (e.currentTarget.getAttribute("aria-disabled") === "true") return; fx.play("click"); showMistakes(!mistakesOpen); });
$("mode-custom").addEventListener("click", () => {
  fx.play("click");
  const box = $("custom-practice");
  box.open = !box.open;
  if (box.open) requestAnimationFrame(() => box.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" }));
});
$("custom-practice").addEventListener("toggle", () => $("mode-custom").setAttribute("aria-expanded", String($("custom-practice").open)));
sessionEl.addEventListener("close", renderProgress);

/* ---------- Quick practice ---------- */
const QUICK_COUNT = 8;
// Starts easy, then follows the last practice session on this set: 80% or better moves up a
// level, under 40% moves down.
function autoLevel(set) {
  const last = pastResults().find((r) => r.mode === "practice" && r.title === set.title && r.marks >= 4);
  if (!last || !LEVEL_INFO[last.level]) return "easy";
  const li = LEVEL_ORDER.indexOf(last.level);
  if (last.pct >= 80) return LEVEL_ORDER[Math.min(2, li + 1)];
  if (last.pct < 40) return LEVEL_ORDER[Math.max(0, li - 1)];
  return last.level;
}
// Takes n questions, going round the formats so a session isn't all one kind.
function pickVaried(list, n) {
  const byFormat = new Map();
  for (const q of list) { if (!byFormat.has(q.format)) byFormat.set(q.format, []); byFormat.get(q.format).push(q); }
  const out = [];
  while (out.length < n) {
    let took = false;
    for (const group of byFormat.values()) {
      if (out.length >= n) break;
      const q = group.shift();
      if (q) { out.push(q); took = true; }
    }
    if (!took) break;
  }
  return out;
}
// Everything comes from this device, so the session starts at once. Written answers are left
// out (they need AI marking at the end, which isn't quick).
function quickQuestions(set) {
  const level = autoLevel(set);
  const seen = new Set(seenIds());
  const due = dueMistakes(set.title).filter((m) => m.q.format !== "written").slice(0, QUICK_COUNT / 2).map((m) => ({ ...m.q, from: set.title, review: true }));
  const used = new Set(due.map((q) => q.id));
  const fresh = (list) => shuffle(list.filter((q) => !used.has(q.id) && q.format !== "written")).sort((a, b) => Number(seen.has(a.id)) - Number(seen.has(b.id)));
  const take = (list, n) => { const got = pickVaried(list, n); for (const q of got) used.add(q.id); return got; };
  const bank = bankOf(set);
  const atLevel = fresh(bank.filter((q) => q.level === level));
  const unseenDeep = atLevel.filter((q) => !seen.has(q.id)).length;
  const rest = QUICK_COUNT - due.length;
  const deep = take(atLevel, Math.ceil(rest / 2));
  const basics = take(fresh(localQuestions(set)), rest - deep.length);
  const picked = [...due, ...basics, ...deep];
  if (picked.length < QUICK_COUNT) picked.push(...take(fresh(bank), QUICK_COUNT - picked.length));
  // Mistakes first, then the facts as a warm-up, then the harder thinking.
  const rank = (q) => (q.review ? -1 : CAT_ORDER.indexOf(q.cat));
  picked.sort((a, b) => rank(a) - rank(b));
  return { questions: picked.map((q) => ({ ...q, from: set.title })), level, reviewing: due.length, thin: unseenDeep < 3 };
}
// While the student answers, the AI writes a few deeper questions for this set. If they
// arrive in time they replace plain fact questions the student hasn't reached yet; either
// way they're kept for next time. A failure here is silent: the session is already running.
async function deepenQuick(set, level, token) {
  if (typeof isVisitor === "function" && isVisitor()) return; // AI questions need an account; the set's own questions don't
  let built = [];
  try {
    const data = await practiceApi({ action: "build", title: set.title, material: setMaterial(set), level, counts: { knowledge: 0, thinking: 2, application: 2, communication: 0 } });
    built = (data.questions || []).map(withId);
  } catch { return; }
  if (!built.length) return;
  bankAdd(set, built);
  if (!sess.on || sess.done || sess.quickToken !== token) return;
  const usable = built.filter((q) => q.format !== "written" && !sess.questions.some((x) => x.id === q.id)).slice(0, 3);
  let k = sess.questions.length - 1;
  const swapped = [];
  for (const q of usable) {
    while (k > sess.i && (sess.questions[k].review || sess.questions[k].cat !== "knowledge" || sess.checked.has(k) || sess.answers[k] != null)) k--;
    if (k <= sess.i) break;
    sess.questions[k] = { ...q, from: set.title };
    swapped.push(q);
    k--;
  }
  if (swapped.length) markSeen(swapped);
}
let quickToken = 0;
async function quickPractice(set, { statusEl = null, button = null } = {}) {
  if (!set || building || sessionEl.open) return;
  const { questions, level, thin } = quickQuestions(set);
  if (questions.length < 4) {
    // Almost nothing on this device for the set (rare): build a session the usual way.
    return startPractice({ set, level, focus: "all", count: QUICK_COUNT, statusEl, button });
  }
  if (statusEl) statusEl.textContent = "";
  openSession({ mode: "practice", title: set.title, sets: [set], level, focus: "all", questions });
  sess.quick = true;
  sess.quickToken = ++quickToken;
  $("session-kind").textContent = "Quick practice";
  if (thin) deepenQuick(set, level, sess.quickToken);
}
function paintQuick() {
  const set = state.set;
  if (!set) return;
  const due = dueMistakes(set.title).filter((m) => m.q.format !== "written").length;
  const n = Math.min(due, QUICK_COUNT / 2);
  $("quick-desc").textContent = n
    ? `${QUICK_COUNT} mixed questions on ${set.title}. ${n === 1 ? "One you got wrong before comes" : `${n} you got wrong before come`} first.`
    : `${QUICK_COUNT} mixed questions on ${set.title}, with feedback after each one.`;
  $("quick-status").textContent = "";
}
$("quick-start").addEventListener("click", () => { fx.play("click"); quickPractice(state.set, { statusEl: $("quick-status"), button: $("quick-start") }); });
$("set-quick").addEventListener("click", () => { fx.play("click"); quickPractice(state.set, { statusEl: $("set-quick-status"), button: $("set-quick") }); });
$("practice-set").addEventListener("change", paintQuick);

/* ---------- The set editor ---------- */
const editorEl = $("editor");
const ED_SUBJECTS = ["Math", "Science", "English", "History", "Geography", "Languages", "Business", "Computer science", "Arts", "Health", "Other"];
const ed = { title: "", draft: null, dirty: false, undo: null, auto: 0 };
const ED_ICONS = {
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 14l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10l6 6 6-6"/></svg>',
  bin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
};
subjectField($("ed-subject"), { none: NO_SUBJECT });

function edStatus(text = "", error = false) {
  const line = $("ed-status");
  line.className = error ? "status ed-status error" : "status ed-status";
  line.replaceChildren(document.createTextNode(text));
}
function edDirty() { ed.dirty = true; }
const grow = (t) => { t.style.height = "auto"; t.style.height = `${t.scrollHeight + 2}px`; };
function edArea(cls, value, placeholder, label, max, onInput) {
  const t = el("textarea", `text-input ${cls}`);
  t.rows = 1;
  t.maxLength = max;
  t.placeholder = placeholder;
  t.setAttribute("aria-label", label);
  t.value = value;
  t.addEventListener("input", () => { onInput(t.value); edDirty(); grow(t); });
  // Enter moves on instead of adding a line: these are short fields.
  t.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); const all = [...editorEl.querySelectorAll("textarea, input.text-input")].filter((x) => x.offsetParent); all[all.indexOf(t) + 1]?.focus(); } });
  return t;
}
function edTool(icon, label, onClick, cls = "") {
  const b = el("button", `ed-tool ${cls}`);
  b.type = "button";
  b.innerHTML = ED_ICONS[icon];
  b.setAttribute("aria-label", label);
  b.title = label.split(":")[0];
  b.addEventListener("click", onClick);
  return b;
}
function edCounts() {
  const d = ed.draft;
  $("ed-tab-cards").textContent = `Flashcards (${d.cards.length})`;
  $("ed-tab-quiz").textContent = `Quiz questions (${d.quiz.length})`;
}
function renderEdCards(focusAt = -1, focusTool = "") {
  const d = ed.draft;
  const list = $("ed-cards");
  list.replaceChildren(...d.cards.map((c, i) => {
    const li = el("li", "ed-item ed-card");
    const fields = el("div", "ed-fields");
    fields.append(
      edArea("ed-front", c.front, "Term or question", `Card ${i + 1}: term`, 200, (v) => { c.front = v; }),
      edArea("ed-back", c.back, "Answer", `Card ${i + 1}: answer`, 400, (v) => { c.back = v; }),
    );
    if (c.source) fields.append(el("span", "ed-source", `From: ${c.source}`));
    const tools = el("div", "ed-tools");
    const up = edTool("up", `Move up: card ${i + 1}`, () => { [d.cards[i - 1], d.cards[i]] = [d.cards[i], d.cards[i - 1]]; edDirty(); renderEdCards(i - 1, "up"); }, "ed-up");
    const down = edTool("down", `Move down: card ${i + 1}`, () => { [d.cards[i + 1], d.cards[i]] = [d.cards[i], d.cards[i + 1]]; edDirty(); renderEdCards(i + 1, "down"); }, "ed-down");
    up.disabled = i === 0;
    down.disabled = i === d.cards.length - 1;
    tools.append(up, down, edTool("bin", `Delete: card ${i + 1}`, () => removeEdItem("cards", i), "ed-del"));
    li.append(el("span", "ed-num", String(i + 1)), fields, tools);
    return li;
  }));
  list.querySelectorAll("textarea").forEach(grow);
  edCounts();
  if (focusAt >= 0) {
    const row = list.children[focusAt];
    const target = focusTool ? row?.querySelector(`.ed-${focusTool}:not(:disabled)`) || row?.querySelector(".ed-tool:not(:disabled)") : row?.querySelector(".ed-front");
    target?.focus();
    row?.scrollIntoView({ block: "nearest" });
  }
}
function renderEdQuiz(focusAt = -1) {
  const d = ed.draft;
  const list = $("ed-quiz");
  list.replaceChildren(...d.quiz.map((q, i) => {
    const li = el("li", "ed-item ed-q");
    const fields = el("div", "ed-fields");
    fields.append(edArea("ed-question", q.question, "Question", `Question ${i + 1}`, 400, (v) => { q.question = v; }));
    const opts = el("fieldset", "ed-options");
    opts.append(el("legend", "ed-legend", "Answer choices: select the correct one"));
    q.options.forEach((text, k) => {
      const row = el("div", "ed-opt");
      const radio = el("input", "ed-radio");
      radio.type = "radio";
      radio.name = `ed-q-${ed.auto}-${i}`;
      radio.checked = q.answer === k;
      radio.setAttribute("aria-label", `Choice ${"ABCD"[k]} is the correct answer`);
      radio.addEventListener("change", () => { q.answer = k; edDirty(); });
      const input = el("input", "text-input ed-choice");
      input.maxLength = 200;
      input.placeholder = `Choice ${"ABCD"[k]}`;
      input.setAttribute("aria-label", `Question ${i + 1}: choice ${"ABCD"[k]}`);
      input.value = text;
      input.addEventListener("input", () => { q.options[k] = input.value; edDirty(); });
      row.append(radio, input);
      opts.append(row);
    });
    fields.append(opts, edArea("ed-expl", q.explanation || "", "Why the right answer is right (optional)", `Question ${i + 1}: explanation`, 500, (v) => { q.explanation = v; }));
    if (q.source) fields.append(el("span", "ed-source", `From: ${q.source}`));
    const tools = el("div", "ed-tools");
    tools.append(edTool("bin", `Delete: question ${i + 1}`, () => removeEdItem("quiz", i), "ed-del"));
    li.append(el("span", "ed-num", String(i + 1)), fields, tools);
    return li;
  }));
  list.querySelectorAll("textarea").forEach(grow);
  edCounts();
  if (focusAt >= 0) { const row = list.children[focusAt]; row?.querySelector(".ed-question")?.focus(); row?.scrollIntoView({ block: "nearest" }); }
}
// Deleting is instant, with one step of undo.
function removeEdItem(kind, i) {
  const [item] = ed.draft[kind].splice(i, 1);
  ed.undo = { kind, i, item };
  edDirty();
  if (kind === "cards") renderEdCards(); else renderEdQuiz();
  const line = $("ed-status");
  line.className = "status ed-status";
  const undo = el("button", "link-btn", "Undo");
  undo.type = "button";
  undo.id = "ed-undo";
  undo.addEventListener("click", () => {
    if (!ed.undo) return;
    ed.draft[ed.undo.kind].splice(ed.undo.i, 0, ed.undo.item);
    const at = ed.undo.i, k = ed.undo.kind;
    ed.undo = null;
    edStatus("Put back.");
    if (k === "cards") renderEdCards(at); else renderEdQuiz(at);
  });
  line.replaceChildren(document.createTextNode(`${kind === "cards" ? "Card" : "Question"} deleted. `), undo);
}
function edTab(which) {
  const cards = which === "cards";
  $("ed-tab-cards").setAttribute("aria-selected", String(cards));
  $("ed-tab-quiz").setAttribute("aria-selected", String(!cards));
  $("ed-cards-panel").hidden = !cards;
  $("ed-quiz-panel").hidden = cards;
  // Textareas can only be measured once they're on screen.
  editorEl.querySelectorAll(`#ed-${cards ? "cards" : "quiz"} textarea`).forEach(grow);
}
$("ed-tab-cards").addEventListener("click", () => edTab("cards"));
$("ed-tab-quiz").addEventListener("click", () => edTab("quiz"));
$("ed-add-card").addEventListener("click", () => { ed.draft.cards.push({ front: "", back: "" }); edDirty(); renderEdCards(ed.draft.cards.length - 1); });
$("ed-add-q").addEventListener("click", () => { ed.draft.quiz.push({ question: "", options: ["", "", "", ""], answer: -1, explanation: "" }); edDirty(); renderEdQuiz(ed.draft.quiz.length - 1); });
$("ed-title").addEventListener("input", edDirty);
$("ed-subject").addEventListener("change", edDirty);

function openEditor(title, tab = "cards") {
  if (typeof needAccount === "function" && !needAccount("edit study sets")) return;
  const set = savedSets().find((s) => s.title === title);
  if (!set || !canEditSet(set.kind, set)) return;
  ed.title = title;
  ed.auto += 1;
  // Questions made automatically from the flashcards aren't listed: they're rebuilt from the
  // edited cards when the set is saved.
  const own = (set.quiz || []).filter((q) => !q.fromCard);
  ed.autoQuiz = (set.quiz || []).length - own.length;
  ed.draft = {
    cards: set.cards.map((c) => ({ ...c })),
    quiz: own.map((q) => ({ ...q, options: [...q.options, "", "", "", ""].slice(0, 4) })),
  };
  ed.dirty = false;
  ed.undo = null;
  $("ed-title").value = set.title;
  $("ed-subject").refill(tidySubject(set.subject));
  const notes = [];
  if (set.lesson) notes.push("This set came from a lesson. Editing it changes the flashcards and questions, not the lesson itself.");
  if (ed.autoQuiz) notes.push(`${ed.autoQuiz} quiz ${ed.autoQuiz === 1 ? "question is" : "questions are"} made automatically from your flashcards, and will follow your changes.`);
  $("ed-note").hidden = !notes.length;
  $("ed-note").textContent = notes.join(" ");
  $("ed-confirm").hidden = true;
  $("ed-buttons").hidden = false;
  edStatus("");
  if (!editorEl.open) editorEl.showModal();
  renderEdCards();
  renderEdQuiz();
  edTab(tab);
  $("editor-body").scrollTop = 0;
}
function closeEditor(force = false) {
  if (ed.dirty && !force) {
    $("ed-confirm").hidden = false;
    $("ed-buttons").hidden = true;
    $("ed-keep").focus();
    return;
  }
  ed.draft = null;
  ed.dirty = false;
  editorEl.close();
}
$("ed-close").addEventListener("click", () => closeEditor());
$("ed-cancel").addEventListener("click", () => closeEditor());
$("ed-keep").addEventListener("click", () => { $("ed-confirm").hidden = true; $("ed-buttons").hidden = false; });
$("ed-discard").addEventListener("click", () => closeEditor(true));
editorEl.addEventListener("cancel", (e) => { e.preventDefault(); closeEditor(); }); // Esc
$("set-edit").addEventListener("click", () => openEditor(state.set.title));
$("terms-edit").addEventListener("click", () => openEditor(state.set.title));

// Enter in a one-line box doesn't save the whole set by accident.
$("editor-form").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("input")) e.preventDefault(); });

// A renamed set keeps its history: tests linked to it, past results, best times and mistakes.
function renameSetRefs(from, to) {
  let touched = false;
  for (const t of player.tests || []) if (t.setTitle === from) { t.setTitle = to; touched = true; }
  if (touched) savePlayer();
  for (const key of [RESULTS_KEY, EXAMS_KEY]) {
    let list;
    try { list = JSON.parse(safeGet(key) || "[]"); } catch { continue; }
    for (const r of list) {
      if (r.title === from) r.title = to;
      if (Array.isArray(r.sets)) r.sets = r.sets.map((x) => (x === from ? to : x));
    }
    safeSet(key, JSON.stringify(list));
  }
  try {
    for (const k of Object.keys(localStorage)) {
      for (const prefix of ["cram-best:", "cram-boss:"]) {
        if (k === prefix + from || k.startsWith(`${prefix}${from}:`)) {
          localStorage.setItem(prefix + to + k.slice((prefix + from).length), localStorage.getItem(k));
          localStorage.removeItem(k);
        }
      }
    }
  } catch { /* storage blocked */ }
  const mem = memory();
  for (const m of Object.values(mem)) if (m.set === from) m.set = to;
  writeMemory(mem);
  if (examPick.has(from)) { examPick.delete(from); examPick.add(to); }
}

$("editor-form").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!ed.draft) return;
  const fail = (text, tab, node) => {
    edStatus(text, true);
    if (tab) edTab(tab);
    node?.focus();
    node?.scrollIntoView({ block: "center" });
    fx.play("bad");
  };
  const title = $("ed-title").value.trim().replace(/\s+/g, " ");
  if (!title) return fail("Give the set a name.", "", $("ed-title"));
  const list = savedSets();
  const at = list.findIndex((s) => s.title === ed.title);
  if (at < 0) return fail("This set isn't in your Library any more, so it can't be saved.");
  if (title !== ed.title && list.some((s) => s.title.toLowerCase() === title.toLowerCase() && s.title !== ed.title)) {
    return fail(`You already have a set called “${title}”. Pick a different name.`, "", $("ed-title"));
  }
  // Cards: rows left completely empty are dropped; half-filled ones are pointed out.
  const cardRows = [...$("ed-cards").children];
  const cards = [];
  for (let i = 0; i < ed.draft.cards.length; i++) {
    const c = ed.draft.cards[i];
    const front = c.front.trim(), back = c.back.trim();
    if (!front && !back) continue;
    if (!front || !back) return fail(`Card ${i + 1} needs ${front ? "an answer" : "a term"}.`, "cards", cardRows[i]?.querySelector(front ? ".ed-back" : ".ed-front"));
    cards.push({ ...c, front, back });
  }
  if (cards.length < 4) return fail(`A set needs at least 4 cards (this one has ${cards.length}).`, "cards", $("ed-add-card"));
  const qRows = [...$("ed-quiz").children];
  const quiz = [];
  for (let i = 0; i < ed.draft.quiz.length; i++) {
    const q = ed.draft.quiz[i];
    const question = q.question.trim();
    const options = q.options.map((o) => o.trim());
    if (!question && options.every((o) => !o)) continue;
    if (!question) return fail(`Question ${i + 1} needs its question.`, "quiz", qRows[i]?.querySelector(".ed-question"));
    const blank = options.findIndex((o) => !o);
    if (blank >= 0) return fail(`Question ${i + 1} needs all four choices filled in.`, "quiz", qRows[i]?.querySelectorAll(".ed-choice")[blank]);
    if (new Set(options.map((o) => o.toLowerCase())).size < 4) return fail(`Question ${i + 1} has the same choice twice.`, "quiz", qRows[i]?.querySelector(".ed-choice"));
    if (!(q.answer >= 0 && q.answer < 4)) return fail(`Pick the correct answer for question ${i + 1}.`, "quiz", qRows[i]?.querySelector(".ed-radio"));
    const { fromCard, ...rest } = q;
    quiz.push({ ...rest, question, options, explanation: (q.explanation || "").trim() });
  }
  const old = list[at];
  const keyOf = (c) => `${c.front}\u0001${c.back}`;
  const now = new Set(cards.map(keyOf));
  // A card was reworded or removed: questions the AI built from the old cards, and mistakes
  // recorded on them, could now be wrong, so they go. They're rebuilt as the set is used.
  const changed = old.cards.some((c) => !now.has(keyOf(c)));
  const plain = (qs) => JSON.stringify(qs.map((q) => [String(q.question).trim(), q.options.map((o) => String(o).trim()), q.answer, String(q.explanation || "").trim()]));
  const quizChanged = plain((old.quiz || []).filter((q) => !q.fromCard)) !== plain(quiz);
  const auto = ed.autoQuiz ? shuffle(cardQuestions(cards)).slice(0, ed.autoQuiz) : [];
  const next = { ...old, title, cards, quiz: [...quiz, ...auto], savedAt: Date.now(), edited: true };
  const subject = pickedSubjectFor("ed-subject");
  if (subject) next.subject = addSubject(subject); else delete next.subject;
  if (changed || quizChanged) {
    delete next.bank;
    forgetSet(old.title, new Set(localQuestions(next).map((q) => q.id)));
  }
  list.splice(at, 1);
  list.unshift(next);
  if (title !== old.title) renameSetRefs(old.title, title);
  const wasOpen = state.set?.title === old.title;
  ed.draft = null;
  ed.dirty = false;
  editorEl.close();
  writeSets(list);
  if (wasOpen) loadSet(next, next.kind);
  if (currentPage === "practice") renderPractice();
  if (currentPage === "assess") renderAssess();
  if (currentPage === "home") renderHome();
  ticketToastText(`Saved: ${cards.length} cards${next.quiz.length ? ` and ${next.quiz.length} questions` : ""}.`);
  fx.play("good");
});

renderProgress();

/* ---------- Learning from a set, or from your mistakes ---------- */
// Opens Learn with the set as the lesson's material, plus what the student has got wrong in it.
function learnFromSet(set, onlyMistakes = false) {
  if (sessionEl.open) closeSession();
  const wrong = liveMistakes().filter((m) => (onlyMistakes ? true : m.set === set?.title)).slice(0, 8);
  const lines = [];
  if (set && !onlyMistakes) lines.push(setMaterial({ ...set, lesson: null }, 5000));
  if (wrong.length) {
    lines.push("", "Questions I got wrong recently (spend the most time on these ideas):");
    for (const m of wrong) lines.push(`- ${m.q.prompt}${m.yours ? ` I answered: ${m.yours}.` : ""}${m.right ? ` Correct: ${m.right}.` : ""}`);
  }
  goPage("learn");
  $("learn-topic").value = (onlyMistakes ? "The ideas I keep getting wrong" : set.title).slice(0, 200);
  source.value = lines.join("\n").trim().slice(0, 8000);
  source.dispatchEvent(new Event("input", { bubbles: true }));
  $("learn-topic").focus();
  $("learn-topic").scrollIntoView({ block: "center" });
}
$("set-learn").addEventListener("click", () => learnFromSet(state.set));
$("mistakes-learn").addEventListener("click", () => learnFromSet(null, true));

/* ---------- Classes: results to the teacher, and assigned practice and exams ---------- */
// A practice session or mock exam on a class set sends the teacher its marks: the total, the
// level, and marks by kind of question. The questions and the student's answers stay here.
function reportSessionToClass(record) {
  if (sess.sets.length !== 1 || !record.marks) return;
  const set = savedSets().find((s) => s.title === sess.sets[0].title);
  if (!set?.classCode || !(player.classes || []).some((c) => c.code === set.classCode)) return;
  const cats = {};
  for (const [k, t] of Object.entries(record.byCat || {})) cats[k] = { earned: t.earned, total: t.marks };
  player.classQueue ||= [];
  player.classQueue.push({ kind: record.mode, code: set.classCode, setTitle: set.title, earned: record.earned, total: record.marks, level: record.level, cats, ...(sess.task ? { task: sess.task } : {}) });
  player.classQueue = player.classQueue.slice(-50);
  if (sess.task) { player.tasksDone ||= {}; player.tasksDone[sess.task] = record.pct; }
  savePlayer();
  flushClassQueue();
}
const dueText = (iso) => { const d = daysUntil(iso); return d < 0 ? `was due ${prettyDate(iso)}` : d === 0 ? "due today" : d === 1 ? "due tomorrow" : `due ${prettyDate(iso)}`; };
const taskName = (t) => `${t.type === "exam" ? "Mock exam" : "Practice"}: ${t.set}`;
const taskMeta = (t) => `${t.count} questions, ${LEVEL_INFO[t.level]?.name || "Medium"}${t.due ? `, ${dueText(t.due)}` : ""}`;
async function startTask(t, classCode, button, status) {
  if (building) return;
  const set = savedSets().find((s) => s.title === t.set && s.classCode === classCode);
  if (!set) { status.className = "status error"; status.textContent = "That set isn't on this device yet. Close this and open Class again to fetch it."; return; }
  building = true;
  button.disabled = true;
  status.className = "status";
  try {
    const { questions, note } = await gatherQuestions({ sets: [set], level: t.level, count: t.count, onBuild: () => { status.textContent = t.type === "exam" ? "Writing your exam paper…" : "Writing your questions…"; } });
    if (questions.length < 4) { status.className = "status error"; status.textContent = note || "There isn't enough in that set yet."; return; }
    status.textContent = "";
    loadSet(set, "class");
    $("classroom").close();
    openSession({ mode: t.type, title: set.title, sets: [set], level: t.level, focus: "all", questions: t.type === "exam" ? shuffleWithin(questions) : questions, timed: false, note });
    sess.task = t.id;
  } finally {
    building = false;
    button.disabled = false;
  }
}
// The student's side: what the teacher has assigned in this class, and what's been done.
function classTaskList(c) {
  const tasks = c.tasks || [];
  if (!tasks.length) return null;
  const box = el("div", "class-tasks");
  box.append(el("h4", "class-tasks-title", "Assigned by your teacher"));
  for (const t of tasks) {
    const row = el("div", "class-task");
    const done = player.tasksDone?.[t.id];
    const info = el("div", "class-task-info");
    info.append(el("strong", "", taskName(t)), el("span", "muted small", done != null ? `Done: ${done}%. ${taskMeta(t)}` : taskMeta(t)));
    const status = el("p", "status");
    status.setAttribute("role", "status");
    const go = el("button", done != null ? "btn small-btn" : "btn btn-primary small-btn", done != null ? "Do it again" : "Start");
    go.type = "button";
    go.addEventListener("click", () => startTask(t, c.code, go, status));
    row.append(info, go, status);
    box.append(row);
  }
  return box;
}
// The teacher's side: assign practice or a mock exam on one of the class's sets, and see who
// has done each one. Scores come from each student's history, matched by assignment.
function renderTeacherTasks(body, d, mine) {
  const tasks = d.tasks || [];
  body.append(el("p", "muted small", "Students see these in their Class panel. You see each student's score, level and marks by kind of question, not their answers."));
  for (const t of tasks) {
    const card = el("div", "task-card");
    const head = el("div", "task-head");
    const title = el("div", "");
    title.append(el("h3", "task-title", taskName(t)), el("p", "muted small", taskMeta(t)));
    const remove = el("button", "btn btn-quiet small-btn", "Remove");
    remove.type = "button";
    remove.addEventListener("click", async () => {
      remove.disabled = true;
      try { const out = await classApi({ action: "unassign", code: d.code, teacherKey: mine.key, taskId: t.id }); d.tasks = out.tasks; renderDashboard(); } catch { remove.disabled = false; }
    });
    head.append(title, remove);
    card.append(head);
    const rows = d.students.map((s) => {
      const tries = (s.history || []).filter((h) => h.task === t.id);
      return { name: s.name, tries, best: tries.length ? Math.max(...tries.map((h) => h.pct)) : null };
    });
    const done = rows.filter((r) => r.best != null);
    card.append(el("p", "task-sum", !d.students.length ? "No students have joined yet." : `${done.length} of ${rows.length} done${done.length ? `, average best score ${Math.round(done.reduce((n, r) => n + r.best, 0) / done.length)}%` : ""}.`));
    if (rows.length) {
      const table = el("table", "task-table");
      table.innerHTML = "<thead><tr><th scope='col'>Student</th><th scope='col'>Best</th><th scope='col'>Tries</th><th scope='col'>Weakest kind of question</th></tr></thead>";
      const tb = el("tbody", "");
      for (const r of rows.sort((a, b) => (a.best ?? 101) - (b.best ?? 101))) {
        const tr = el("tr", "");
        // Weakest kind on the best attempt, only if at least 2 marks were on it.
        const top = r.tries.slice().sort((a, b) => b.pct - a.pct)[0];
        const weak = top?.cats ? Object.entries(top.cats).filter(([, v]) => v[1] >= 2).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1])[0] : null;
        tr.append(el("th", "", r.name), el("td", "", r.best == null ? "Not done" : `${r.best}%`), el("td", "", String(r.tries.length || "")),
          el("td", "", weak && weak[1][0] / weak[1][1] < 0.7 ? `${CATS[weak[0]]?.name || weak[0]} (${weak[1][0]} of ${weak[1][1]})` : ""));
        tr.firstChild.scope = "row";
        tb.append(tr);
      }
      table.append(tb);
      card.append(table);
    }
    body.append(card);
  }
  // Assign something new.
  const form = el("form", "task-form");
  form.innerHTML = `
    <h3 class="sheet-sub">Assign practice or a mock exam</h3>
    <div class="task-fields">
      <label>Type<select class="text-input" name="type"><option value="practice">Practice session</option><option value="exam">Mock exam</option></select></label>
      <label>Study set<select class="text-input" name="set"></select></label>
      <label>Difficulty<select class="text-input" name="level"><option value="easy">Easy</option><option value="medium" selected>Medium</option><option value="hard">Hard</option></select></label>
      <label>Questions<select class="text-input" name="count"><option>5</option><option selected>10</option><option>15</option><option>20</option></select></label>
      <label>Due <span class="opt">optional</span><input class="text-input" type="date" name="due"></label>
    </div>
    <div class="task-go"><p class="status" role="status"></p><button class="btn btn-primary" type="submit">Assign to the class</button></div>`;
  form.elements.set.replaceChildren(...d.sets.map((s) => new Option(s.title, s.title)));
  form.elements.due.min = todayISO();
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const status = form.querySelector(".status"), btn = form.querySelector("button[type=submit]");
    status.className = "status";
    btn.disabled = true;
    try {
      const out = await classApi({ action: "assign", code: d.code, teacherKey: mine.key, type: form.elements.type.value, setTitle: form.elements.set.value, level: form.elements.level.value, count: Number(form.elements.count.value), due: form.elements.due.value });
      d.tasks = out.tasks;
      fx.play("good");
      renderDashboard();
    } catch (err) {
      status.className = "status error";
      status.textContent = err.message;
      btn.disabled = false;
    }
  });
  body.append(form);
}

/* ---------- Test plans: what to do in each study session ---------- */
// Each planned session gets a suggested activity, building from learning to checking:
// understand it, practise it, sit a mock exam, then clear up mistakes the day before.
// It's a suggestion: the student can change any session's activity or remove the session.
const PLAN_ACTIVITIES = {
  learn: { name: "Learn it with the AI teacher", short: "learn it" },
  cards: { name: "Flashcards", short: "flashcards" },
  quick: { name: "Quick practice", short: "quick practice" },
  practice: { name: "Practice: applying it", short: "practice" },
  exam: { name: "Mock exam", short: "mock exam" },
  review: { name: "Review mistakes", short: "review mistakes" },
};
const PLAN_ORDER = { 1: ["quick"], 2: ["quick", "review"], 3: ["quick", "exam", "review"], 4: ["learn", "quick", "exam", "review"] };
function planActivity(s) {
  if (PLAN_ACTIVITIES[s.activity]) return s.activity;
  const all = sessionsFor(s.testId);
  const at = Math.max(0, all.findIndex((x) => x.id === s.id));
  const order = PLAN_ORDER[all.length] || ["learn", "quick", ...Array(Math.max(0, all.length - 4)).fill("practice"), "exam", "review"];
  return order[Math.min(at, order.length - 1)];
}
function startPlanned(session, set) {
  const what = planActivity(session);
  loadSet(set, set.kind);
  if (what === "learn") return learnFromSet(set);
  if (what === "cards") return goStudy("cards");
  if (what === "exam") { examPick.clear(); examPick.add(set.title); return goPage("assess"); }
  if (what === "practice") { picks.focus = "application"; goPage("practice"); const box = $("custom-practice"); box.open = true; document.querySelectorAll("#pb-focus .seg-btn").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.value === picks.focus))); paintBuilder(); requestAnimationFrame(() => box.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" })); return; }
  if (what === "review" && liveMistakes().some((m) => m.set === set.title)) return startMistakeSession(liveMistakes().filter((m) => m.set === set.title));
  goPage("practice");
  quickPractice(set, { statusEl: $("quick-status") });
}
function planDetails(test, planned) {
  const box = el("details", "plan");
  box.open = planOpen.has(test.id);
  box.addEventListener("toggle", () => { if (box.open) planOpen.add(test.id); else planOpen.delete(test.id); });
  box.append(el("summary", "", "See the plan"));
  const list = el("ol", "plan-list");
  for (const s of planned) {
    const li = el("li", `plan-row${s.done ? " is-done" : ""}`);
    li.append(el("span", "plan-when", `${s.done ? "Done" : sessionLabel(s)}`));
    const pick = el("select", "test-select plan-pick");
    pick.setAttribute("aria-label", `What to do ${sessionLabel(s)}`);
    for (const [id, a] of Object.entries(PLAN_ACTIVITIES)) pick.append(new Option(a.name, id, false, planActivity(s) === id));
    pick.addEventListener("change", () => { s.activity = pick.value; savePlayer(); renderReminders(); scheduleSync(); });
    li.append(pick);
    if (!s.done) {
      const go = el("button", "btn btn-small", "Start");
      go.type = "button";
      go.addEventListener("click", () => studyFor(s));
      const drop = el("button", "plan-drop", "×");
      drop.type = "button";
      drop.setAttribute("aria-label", `Remove the session ${sessionLabel(s)}`);
      drop.addEventListener("click", () => { player.sessions = player.sessions.filter((x) => x.id !== s.id); savePlayer(); renderTests(); renderReminders(); scheduleSync(); });
      li.append(go, drop);
    }
    list.append(li);
  }
  box.append(list, el("p", "muted small plan-note", "A suggestion, not a rule: change what any session is for, or remove one. A session counts once you've answered 15 questions that day."));
  return box;
}
const planOpen = new Set();
renderTests();
renderReminders();
