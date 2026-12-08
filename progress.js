// The month Home's calendar is showing (see renderHomeCal). Declared first: renderDash can run while this file loads.
const homeCal = { month: null };
// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Home's "focus next" and the Progress page, for someone signed in and set up: what to do
// next, real marks over time, a chart and the numbers for every subject, and the week's mix
// of studying. Everything here is counted from what the student actually did or typed in.
// Nothing is estimated, and when there isn't enough to say something, it says so.
// Loads after school.js.

/* ---------- What you did each day ----------
   { "2026-12-03": { learn: 1, practice: 2, exam: 0, game: 4 } }, kept for five weeks. */
const ACTIVITY_KEY = "cram-activity";
const ACTIVITY_KIND = { lesson: "learn", practice: "practice", exam: "exam", cards: "game", quiz: "game", match: "game", boss: "game" };
function activityLog() { try { return JSON.parse(safeGet(ACTIVITY_KEY) || "{}") || {}; } catch { return {}; } }
// Called by award() every time something is finished: a lesson, a session, an exam or a game round.
function noteActivity(what) {
  const kind = ACTIVITY_KIND[what];
  if (!kind) return;
  const log = activityLog(), day = todayISO();
  log[day] ||= {};
  log[day][kind] = (log[day][kind] || 0) + 1;
  for (const d of Object.keys(log)) if (daysUntil(d) < -35) delete log[d];
  safeSet(ACTIVITY_KEY, JSON.stringify(log));
  if (typeof trackEvent === "function") trackEvent(kind === "game" ? `game_${what}` : kind);
  refreshStreakSoon();
}
function weekActivity() {
  const sum = { learn: 0, practice: 0, exam: 0, game: 0 };
  for (const [day, kinds] of Object.entries(activityLog())) {
    if (daysUntil(day) < -6 || daysUntil(day) > 0) continue;
    for (const k of Object.keys(sum)) sum[k] += Number(kinds?.[k]) || 0;
  }
  return sum;
}

// How many more game rounds earn tickets today (the rule itself lives beside award() in app.js).
function paintRounds() {
  const note = $("rounds-note");
  if (!note) return;
  const left = gameRoundsLeft();
  note.textContent = left > 0
    ? `${left} game ${left === 1 ? "round earns" : "rounds earn"} tickets today. A practice session, lesson or mock exam adds ${ROUNDS_PER_STUDY} more.`
    : `Games are open, but they've stopped earning tickets for now. A practice session, lesson or mock exam adds ${ROUNDS_PER_STUDY} rounds.`;
  note.classList.toggle("is-out", left <= 0);
}

/* ---------- Which subject a study set belongs to ----------
   A set made for a test belongs to that test's subject. Otherwise it matches a subject only
   when exactly one of the student's subjects fits (Biology and Chemistry are both "Science",
   so a Science set isn't guessed into either). */
function setCourseId(set) {
  if (!set) return "";
  // Filed under one of the student's subjects by name: that's the answer.
  const named = myCourses().find((c) => sameSubject(tidySubject(c.name), subjectOf(set)));
  if (named) return named.id;
  const linked = (player.tests || []).find((t) => t.setTitle === set.title && t.course && courseName(t.course));
  if (linked) return linked.course;
  const fits = myCourses().filter((c) => c.subject && c.subject !== "Other" && c.subject === set.subject);
  return fits.length === 1 ? fits[0].id : "";
}
const avg = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const whole = (n) => `${Math.round(n)}%`;
const inDaysText = (d) => (d === 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`);
function subjectStats(course) {
  const sets = savedSets().filter((s) => setCourseId(s) === course.id);
  const titles = new Set(sets.map((s) => s.title));
  const marks = allResults().filter((t) => t.course === course.id); // newest first
  const sessions = pastResults().filter((r) => (r.mode === "practice" || r.mode === "exam") && r.marks > 0 && (r.sets || [r.title]).some((t) => titles.has(t)));
  const review = liveMistakes().filter((m) => titles.has(m.set) && m.due <= Date.now()).length;
  const next = upcomingTests().find((t) => t.course === course.id) || null;
  return { course, sets, marks, sessions, review, next, hard: (player.profile?.hard || []).includes(course.id) };
}

/* ---------- Focus next ----------
   Up to three things, each from a plain rule and each saying which of your own numbers it
   came from. Order: what's overdue, what's soon, what's slipping. */
function focusNext() {
  const out = [];
  const add = (item) => { if (out.length < 3 && !out.some((x) => x.id === item.id)) out.push(item); };
  const sets = savedSets();
  const results = pastResults();
  const lastOn = (title) => results.find((r) => (r.sets || [r.title]).includes(title));
  const daysSince = (when) => Math.floor((Date.now() - when) / 86_400_000);

  const due = dueResults()[0];
  if (due) add({ id: "mark", title: `Add your mark for ${due.name}`, why: `It was on ${prettyDate(due.date)}. Your marks are how progress is measured here.`, go: "Add mark",
    run: () => { goPage("progress"); $("results").scrollIntoView({ block: "center", behavior: "auto" }); $("results").querySelector(".due-card input")?.focus({ preventScroll: true }); } });

  for (const test of upcomingTests().filter((t) => daysUntil(t.date) <= 7)) {
    const when = inDaysText(daysUntil(test.date));
    const set = sets.find((s) => s.title === test.setTitle);
    if (!set) {
      add({ id: `make:${test.id}`, title: `Make a study set for ${test.name}`, why: `It's ${when} and there's nothing to practise from yet.`, go: "New study set",
        run: () => { linkingTestId = test.id; goPage("create"); $("source").focus(); } });
    } else {
      const last = lastOn(set.title);
      if (last && daysSince(last.when) < 2) continue;
      add({ id: `practise:${test.id}`, title: `Practise ${set.title}`, why: `${test.name} is ${when}. ${last ? `Your last session on it was ${daysSince(last.when)} days ago (${last.pct}%).` : "You haven't practised it yet."}`, go: "Quick practice",
        run: (button) => quickPractice(set, { button }) });
    }
  }

  const mistakes = liveMistakes().filter((m) => m.due <= Date.now()).length;
  if (mistakes) add({ id: "mistakes", title: mistakes === 1 ? "Review 1 mistake" : `Review ${mistakes} mistakes`, why: "Questions you got wrong earlier are due to come back today.", go: "Review",
    run: () => { goPage("practice"); showMistakes(true); } });

  const week = weekActivity();
  if (week.game >= 3 && week.practice + week.exam + week.learn === 0) {
    add({ id: "balance", title: "Do a practice session or a mock exam", why: `In the last 7 days you played ${week.game} game rounds and no practice sessions or mock exams. Games help you remember; sessions and exams show what you can do.`, go: "Practice",
      run: () => goPage("practice") });
  }

  // The subject that's slipping: lowest average over its last three marks (needs two), or one
  // marked as hardest that has no marks or practice at all yet.
  const stats = myCourses().map(subjectStats);
  const weak = stats.filter((s) => s.marks.length >= 2).map((s) => ({ ...s, recent: avg(s.marks.slice(0, 3).map((t) => t.result.pct)) })).sort((a, b) => a.recent - b.recent)[0];
  const target = Number(player.profile?.target) || 0;
  const toCreate = () => { goPage("create"); $("source").focus(); };
  if (weak && weak.recent < (target || 70)) {
    const set = weak.sets[0];
    add({ id: `weak:${weak.course.id}`, title: `Work on ${weak.course.name}`, why: `Your last ${Math.min(3, weak.marks.length)} marks there average ${whole(weak.recent)}${target ? `, and you're aiming for ${target}%` : ""}.`, go: set ? "Quick practice" : "New study set",
      run: (button) => (set ? quickPractice(set, { button }) : toCreate()) });
  }
  const untouched = stats.find((s) => s.hard && !s.marks.length && !s.sessions.length);
  if (untouched) {
    const set = untouched.sets[0];
    add({ id: `hard:${untouched.course.id}`, title: `Start on ${untouched.course.name}`, why: "You said it's one of your hardest, and there's no practice or marks for it yet.", go: set ? "Quick practice" : "New study set",
      run: (button) => (set ? quickPractice(set, { button }) : toCreate()) });
  }

  const lastExam = results.find((r) => r.mode === "exam");
  if (sets.length && (!lastExam || daysSince(lastExam.when) >= 14)) {
    add({ id: "exam", title: "Sit a mock exam", why: lastExam ? `Your last one was ${daysSince(lastExam.when)} days ago.` : "You haven't sat one yet. It's the closest thing here to the real test.", go: "Assess",
      run: () => goPage("assess") });
  }
  return out;
}

/* ---------- Marks over time ---------- */
let markFilter = ""; // a subject id, or "" for all
const MARKS_SVG = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs = {}, text) {
  const node = document.createElementNS(MARKS_SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text != null) node.textContent = text;
  return node;
}
// One line of marks, oldest first, on a 0 to 100 scale. `small` is the version used once per
// subject: same scale, less furniture.
function drawMarks(host, marks, target, small = false) {
  host.replaceChildren();
  // Drawn at the size it's shown, so the labels stay a readable 11px on a phone instead of shrinking with it.
  const W = Math.max(260, Math.round(host.clientWidth) || (small ? 340 : 640));
  const H = small ? 120 : W < 460 ? 170 : 190, L = 34, R = 14, T = small ? 12 : 16, B = small ? 24 : 30;
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "mp-svg", role: "group", "aria-label": `${marks.length} ${marks.length === 1 ? "mark" : "marks"}, oldest first: ${marks.map((t) => `${t.name} ${showPct(t.result.pct)}`).join(", ")}` });
  const time = (t) => new Date(`${t.date}T12:00:00`).getTime();
  const t0 = time(marks[0]), t1 = time(marks[marks.length - 1]);
  const x = (t, i) => (t1 === t0 ? L + ((W - L - R) * (i + 1)) / (marks.length + 1) : L + ((W - L - R) * (time(t) - t0)) / (t1 - t0));
  const y = (pct) => T + ((H - T - B) * (100 - pct)) / 100;
  for (const tick of [0, 50, 100]) {
    svg.append(svgEl("line", { x1: L, x2: W - R, y1: y(tick), y2: y(tick), class: tick === 0 ? "mp-axis" : "mp-grid-line" }));
    if (tick % 50 === 0) svg.append(svgEl("text", { x: L - 8, y: y(tick) + 4, class: "mp-tick", "text-anchor": "end" }, String(tick)));
  }
  const pts = marks.map((t, i) => ({ t, px: x(t, i), py: y(t.result.pct) }));
  // Marks on the same day would share an x: nudge them apart so every dot can be reached.
  for (let i = 1; i < pts.length; i++) if (pts[i].px - pts[i - 1].px < 14) pts[i].px = Math.min(W - R, pts[i - 1].px + 14);
  if (target) svg.append(svgEl("line", { x1: L, x2: W - R, y1: y(target), y2: y(target), class: "mp-target-line" }));
  if (pts.length > 1) svg.append(svgEl("path", { d: pts.map((p, i) => `${i ? "L" : "M"}${p.px.toFixed(1)} ${p.py.toFixed(1)}`).join(" "), class: "mp-line" }));
  if (target && !small) svg.append(svgEl("text", { x: L + 6, y: y(target) - 6, class: "mp-target-text" }, `Your target ${target}%`));
  const shortDate = (iso) => prettyDate(iso).replace(/^\S+\s/, "");
  svg.append(svgEl("text", { x: pts[0].px, y: H - 8, class: "mp-tick", "text-anchor": pts[0].px < 70 ? "start" : "middle" }, shortDate(marks[0].date)));
  if (pts.length > 1 && t1 !== t0) svg.append(svgEl("text", { x: W - R, y: H - 8, class: "mp-tick", "text-anchor": "end" }, shortDate(marks[marks.length - 1].date)));
  const tip = el("div", "mp-tip");
  tip.hidden = true;
  const show = (p) => {
    tip.replaceChildren(el("strong", "", showPct(p.t.result.pct)), el("span", "", p.t.name), el("span", "mp-tip-meta", `${assessmentTag(p.t) ? `${assessmentTag(p.t)}, ` : ""}${prettyDate(p.t.date)}`));
    tip.hidden = false;
    const box = host.getBoundingClientRect(), scale = box.width / W;
    const left = Math.max(4, Math.min(box.width - tip.offsetWidth - 4, p.px * scale - tip.offsetWidth / 2));
    const above = p.py * scale - tip.offsetHeight - 12;
    tip.style.left = `${left}px`;
    tip.style.top = `${above < 0 ? p.py * scale + 14 : above}px`;
  };
  for (const p of pts) {
    const dot = svgEl("circle", { cx: p.px, cy: p.py, r: 5, class: "mp-dot" });
    // The part you can hover, tap or tab to is bigger than the dot.
    const hit = svgEl("circle", { cx: p.px, cy: p.py, r: 15, class: "mp-hit", tabindex: "0", role: "img", "aria-label": `${p.t.name}: ${showPct(p.t.result.pct)}, ${prettyDate(p.t.date)}` });
    const on = () => { dot.classList.add("on"); show(p); }, off = () => { dot.classList.remove("on"); tip.hidden = true; };
    hit.addEventListener("pointerenter", on); hit.addEventListener("pointerleave", off);
    hit.addEventListener("focus", on); hit.addEventListener("blur", off);
    svg.append(dot, hit);
  }
  host.append(svg, tip);
}

/* ---------- Home's top and the Progress page ---------- */
function helloLine() {
  const h = new Date().getHours();
  const name = (account.profile?.name || player.name || "").split(" ")[0];
  return `${h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"}${name ? `, ${name}` : ""}.`;
}
function renderDash() {
  renderHomeCal();
  const top = $("my-top"), prog = $("my-progress");
  if (!top || typeof isSignedIn !== "function") return;
  paintRounds();
  const on = isSignedIn() && Boolean(player.profile?.onboarded);
  prog.hidden = !on;
  document.body.classList.toggle("has-dash", on);
  // Progress, for someone who can't see theirs yet: say why, with the way in.
  const setup = $("progress-setup");
  setup.hidden = on || !gateOn();
  if (!setup.hidden) {
    const text = el("p", "");
    const go = el("button", "btn btn-small btn-primary", isSignedIn() ? "Set up" : "Sign in");
    go.type = "button";
    if (isSignedIn()) {
      text.append(el("strong", "", "Set up your subjects to see your progress. "), "It takes two minutes.");
      go.addEventListener("click", () => openOnboarding());
    } else {
      text.append(el("strong", "", "Progress is saved to your account. "), "Sign in to add your tests, type in your marks and see each subject over time.");
      go.dataset.signin = "track your progress";
    }
    setup.replaceChildren(text, go);
  }

  // Home: the greeting, then what to do next. Both are for everyone; the suggestions come
  // from whatever this person has actually done.
  const focus = focusNext();
  const next = upcomingTests()[0];
  $("my-hello").textContent = isSignedIn() ? helloLine() : "Welcome to Cram Arcade.";
  $("my-next").textContent = next ? `${next.name} is ${inDaysText(daysUntil(next.date))}.`
    : focus.length ? "Here's what to do next." : savedSets().length ? "Pick up where you left off." : "Make a study set, then learn it, practise it and test yourself.";
  $("home-progress").hidden = !on;
  top.hidden = !focus.length && !on;
  const list = $("focus-list");
  list.replaceChildren(...focus.map((f) => {
    const li = el("li", "focus-item");
    li.dataset.focus = f.id.split(":")[0];
    const text = el("div", "focus-text");
    text.append(el("strong", "", f.title), el("span", "", f.why));
    const go = el("button", "btn btn-small", f.go);
    go.type = "button";
    go.addEventListener("click", () => f.run(go));
    li.append(text, go);
    return li;
  }));
  if (!focus.length) list.append(el("li", "focus-none", "Nothing is overdue or slipping. Pick a set below, or add a test in Progress so there's something to aim at."));
  if (!on) return;

  // Marks over time, all subjects together
  const target = Number(player.profile?.target) || 0;
  $("mp-target").textContent = target ? `Aiming for ${target}%` : "";
  const courses = myCourses();
  const everything = allResults().slice(0, 24).reverse(); // oldest first, the most recent 24
  if (markFilter && !everything.some((t) => t.course === markFilter)) markFilter = "";
  const withMarks = courses.filter((c) => everything.some((t) => t.course === c.id));
  const filter = $("mp-filter");
  filter.hidden = withMarks.length < 2;
  filter.replaceChildren(...[{ id: "", name: "All" }, ...withMarks].map((c) => {
    const b = el("button", "chip", c.name);
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(markFilter === c.id));
    b.addEventListener("click", () => { markFilter = c.id; renderDash(); });
    return b;
  }));
  const marks = markFilter ? everything.filter((t) => t.course === markFilter) : everything;
  const plot = $("mp-plot"), note = $("mp-note");
  // A trend needs at least two points. With fewer, say so instead of drawing a chart of one dot.
  plot.classList.toggle("is-empty", marks.length < 2);
  if (marks.length < 2) {
    plot.replaceChildren(el("p", "mp-empty-title", "Add 2 marks to see your trend."),
      el("p", "mp-empty-text", marks.length ? `You have one so far: ${showPct(marks[0].result.pct)} on ${marks[0].name}. After your next test or assignment, add what you got under “Your results” below.`
        : "After each test or assignment, add what you got under “Your results” below. Your marks are plotted here against your target, so you can see whether studying is working."));
    note.textContent = "";
  } else {
    drawMarks(plot, marks, target);
    const pcts = marks.map((t) => t.result.pct);
    const mean = avg(pcts);
    note.textContent = `Average ${whole(mean)} over ${marks.length} marks. Latest ${showPct(pcts[pcts.length - 1])}${target ? `, ${Math.abs(Math.round(mean - target))} points ${mean >= target ? "above" : "below"} your target on average` : ""}.`;
  }

  // The week's mix
  const week = weekActivity();
  const rows = [["learn", "Lessons"], ["practice", "Practice sessions"], ["exam", "Mock exams"], ["game", "Game rounds"]];
  $("mp-week-list").replaceChildren(...rows.map(([k, label]) => {
    const d = el("div", `mp-week-row is-${k}`);
    d.append(el("dt", "", label), el("dd", "", String(week[k])));
    return d;
  }));
  const study = week.learn + week.practice + week.exam;
  $("mp-week-note").textContent = !study && !week.game ? "Nothing in the last 7 days yet."
    : !study ? "All games so far. Games earn tickets when they go with real practice."
      : week.exam === 0 ? "No mock exam this week. One before a test shows what still needs work."
        : "A good mix: you practised and tested yourself.";

  // One block per subject: its own chart and the numbers behind it. A subject with nothing
  // recorded yet is a single line that opens, so the ones with real progress stand out.
  const goal = target || 75;
  const blocks = courses.map((c) => {
    const st = subjectStats(c);
    const pcts = st.marks.map((t) => t.result.pct);
    const mean = avg(pcts);
    const facts = el("dl", "subj-facts");
    const fact = (label, main, sub) => {
      const d = el("div", "");
      const dd = el("dd", "");
      dd.append(el("span", "subj-main", main));
      if (sub) dd.append(el("span", "subj-sub", sub));
      d.append(el("dt", "", label), dd);
      facts.append(d);
    };
    fact("Your marks", pcts.length ? whole(mean) : "None yet", pcts.length > 1 ? `average of ${pcts.length}, latest ${showPct(pcts[0])}` : pcts.length ? "1 mark" : "");
    fact("Practice here", st.sessions.length ? whole(avg(st.sessions.map((r) => r.pct))) : st.sets.length ? "Not yet" : "No study set", st.sessions.length ? `${st.sessions.length} ${st.sessions.length === 1 ? "session" : "sessions"}` : "");
    fact("To review", String(st.review), st.review === 1 ? "mistake due" : "mistakes due");
    fact("Next", st.next ? st.next.name : "Nothing added", st.next ? inDaysText(daysUntil(st.next.date)) : "");
    // "Hard" is what the student said when setting up. It's only repeated while their own
    // marks don't contradict it: a subject averaging at or above their target isn't "hard".
    const tag = !st.hard ? "" : !pcts.length ? "You marked this as hard" : mean < goal ? "You marked this as hard" : "";
    const empty = !pcts.length && !st.sessions.length && !st.next && !st.review;
    if (empty) {
      const fold = document.createElement("details");
      fold.className = "subj subj-empty";
      fold.dataset.course = c.name;
      const sum = el("summary", "");
      sum.append(el("span", "subj-name", c.name), el("span", "subj-empty-note", tag ? `${tag}. Nothing recorded yet` : "Nothing recorded yet"));
      fold.append(sum, facts);
      return fold;
    }
    const block = el("article", "subj");
    block.dataset.course = c.name;
    const head = el("div", "subj-head");
    head.append(el("h5", "subj-name", c.name));
    if (tag) head.append(el("span", "subj-tag", tag));
    const chart = el("div", "subj-chart");
    block.append(head, facts, chart);
    block.chartMarks = st.marks.slice(0, 12).reverse();
    return block;
  });
  $("mp-subject-list").replaceChildren(...blocks.filter((b) => b.tagName !== "DETAILS"), ...blocks.filter((b) => b.tagName === "DETAILS"));
  // Charts are drawn once their boxes are on the page, so they can measure their own width.
  for (const block of $("mp-subject-list").querySelectorAll("article.subj")) {
    const chart = block.querySelector(".subj-chart");
    if (block.chartMarks.length >= 2) drawMarks(chart, block.chartMarks, target, true);
    else chart.append(el("p", "subj-chart-note", block.chartMarks.length ? "One mark so far. Its trend shows after the next one." : "Its trend shows once it has two marks."));
  }
}

renderDash();
getConfig().then(renderDash);
if (typeof sessionEl !== "undefined") sessionEl.addEventListener("close", renderDash);
$("onboard").addEventListener("close", renderDash);
// The charts are drawn to fit, so they're redrawn when the window changes width.
let dashWidth = innerWidth, dashTimer = 0;
addEventListener("resize", () => {
  if (innerWidth === dashWidth) return; // a phone's address bar sliding away changes only the height
  dashWidth = innerWidth;
  clearTimeout(dashTimer);
  dashTimer = setTimeout(() => { if (currentPage === "progress") renderDash(); }, 150);
});

// Home's calendar: this month beside Focus next, with test days and study sessions marked and
// the next three tests underneath. A day opens the full calendar there, where things are added.
function homeCalDay(iso) {
  cal.selected = iso;
  const d = new Date(`${iso}T12:00:00`);
  cal.month = new Date(d.getFullYear(), d.getMonth(), 1);
  openSheet("calendar");
}
function renderHomeCal() {
  const box = $("home-cal");
  if (!box) return;
  box.hidden = typeof isVisitor === "function" && isVisitor();
  $("home-split").classList.toggle("has-cal", !box.hidden);
  if (box.hidden) return;
  const now = new Date();
  homeCal.month ||= new Date(now.getFullYear(), now.getMonth(), 1);
  const year = homeCal.month.getFullYear(), month = homeCal.month.getMonth();
  $("hc-month").textContent = homeCal.month.toLocaleDateString([], { month: "long", year: "numeric" });
  $("hc-today").hidden = year === now.getFullYear() && month === now.getMonth();
  const today = todayISO();
  const tests = player.tests || [];
  const sessions = player.sessions || [];
  const grid = $("hc-grid");
  grid.replaceChildren();
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  for (let i = 0; i < 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const head = el("span", "hc-dow", d.toLocaleDateString([], { weekday: "narrow" }));
    head.setAttribute("role", "columnheader");
    head.setAttribute("aria-label", d.toLocaleDateString([], { weekday: "long" }));
    grid.append(head);
  }
  const weeks = Math.ceil((first.getDay() + new Date(year, month + 1, 0).getDate()) / 7);
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const iso = isoOf(d);
    const dayTests = tests.filter((t) => t.date === iso);
    const daySessions = sessions.filter((x) => x.date === iso);
    const cell = el("button", "hc-day");
    cell.type = "button";
    cell.setAttribute("role", "gridcell");
    cell.dataset.date = iso;
    cell.classList.toggle("other", d.getMonth() !== month);
    cell.classList.toggle("today", iso === today);
    cell.classList.toggle("past", iso < today);
    cell.classList.toggle("has-test", dayTests.length > 0);
    cell.append(el("span", "hc-num", String(d.getDate())));
    if (dayTests.length || daySessions.length) {
      const dots = el("span", "hc-dots");
      if (dayTests.length) dots.append(el("i", "hc-dot is-test"));
      if (daySessions.length) dots.append(el("i", "hc-dot is-study"));
      cell.append(dots);
    }
    const what = [...dayTests.map((t) => t.name), ...daySessions.map((x) => (typeof sessionTitle === "function" ? sessionTitle(x) : "Study session"))];
    cell.setAttribute("aria-label", [iso === today ? `Today, ${prettyDate(iso)}` : prettyDate(iso), ...what].join(", "));
    if (what.length) cell.title = what.join("\n");
    cell.addEventListener("click", () => homeCalDay(iso));
    grid.append(cell);
  }
  // The next three tests, nearest first.
  const list = $("hc-list");
  list.replaceChildren();
  const next = upcomingTests().slice(0, 3);
  for (const t of next) {
    const d = new Date(`${t.date}T12:00:00`);
    const days = daysUntil(t.date);
    const row = el("li", "");
    const btn = el("button", `hc-item${days <= 3 ? " is-soon" : ""}`);
    btn.type = "button";
    const date = el("span", "hc-date");
    date.append(el("span", "hc-date-m", d.toLocaleDateString([], { month: "short" })), el("span", "hc-date-d", String(d.getDate())));
    const text = el("span", "hc-item-text");
    const tag = typeof assessmentTag === "function" ? assessmentTag(t) : "";
    text.append(el("strong", "", t.name), el("span", "hc-item-meta", [tag, inDaysText(days)].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase())));
    btn.append(date, text);
    btn.addEventListener("click", () => homeCalDay(t.date));
    row.append(btn);
    list.append(row);
  }
  if (!next.length) {
    const row = el("li", "hc-empty");
    const add = el("button", "link-btn", "Add a test");
    add.type = "button";
    add.addEventListener("click", () => homeCalDay(today));
    row.append(el("span", "", "No tests coming up. "), add);
    list.append(row);
  }
}
$("hc-prev").addEventListener("click", () => { homeCal.month = new Date(homeCal.month.getFullYear(), homeCal.month.getMonth() - 1, 1); renderHomeCal(); });
$("hc-next").addEventListener("click", () => { homeCal.month = new Date(homeCal.month.getFullYear(), homeCal.month.getMonth() + 1, 1); renderHomeCal(); });
$("hc-today").addEventListener("click", () => { homeCal.month = null; renderHomeCal(); });
$("hc-open").addEventListener("click", () => homeCalDay(todayISO()));

/* ---------- Streaks and the global leaderboard ----------
   A day counts when you finish a lesson, a practice session, a mock exam or a game round.
   The server keeps the count (so it can't be edited here) and the leaderboard, which shows
   only first names and streaks. Anyone can take themselves off it. */
const streak = { data: null, timer: 0, error: "" };
async function boardApi(body) {
  const session = safeGet(SESSION_KEY);
  if (!session) return null;
  const headers = { authorization: `Bearer ${session}` };
  if (body) headers["content-type"] = "application/json";
  const res = await fetch(API + "/api/board", body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || "Couldn't reach the leaderboard. Check your connection.");
  return data;
}
async function loadStreak() {
  if (!safeGet(SESSION_KEY)) { streak.data = null; paintStreak(); return; }
  try { streak.data = await boardApi(); streak.error = ""; } catch (err) { streak.error = err.message; }
  paintStreak();
  if ($("board").open) renderBoard();
}
// After a finished activity: the report goes to the server first, so look a moment later.
function refreshStreakSoon() { clearTimeout(streak.timer); streak.timer = setTimeout(loadStreak, 1800); }
const dayWord = (n) => (n === 1 ? "day" : "days");
function paintStreak() {
  const chip = $("home-streak");
  const me = streak.data?.me;
  chip.hidden = !me;
  $("set-board-group").hidden = !me;
  if (!me) return;
  $("streak-num").textContent = String(me.streak);
  $("streak-word").textContent = me.streak ? "-day streak" : "Start a streak";
  $("streak-num").hidden = !me.streak;
  // Still alive from yesterday, but nothing yet today: say so before it's lost.
  const atRisk = me.streak > 0 && !me.today;
  chip.classList.toggle("is-cold", !me.streak);
  chip.classList.toggle("is-risk", atRisk);
  $("streak-sub").textContent = atRisk ? "Study today to keep it" : me.rank && !me.hidden ? `#${me.rank} on the leaderboard` : "Leaderboard";
  chip.setAttribute("aria-label", `${me.streak ? `${me.streak}-day study streak` : "No study streak yet"}${atRisk ? ", study today to keep it" : ""}. Open the leaderboard`);
  setSwitch("set-board", !me.hidden);
  setSwitch("board-show", !me.hidden);
}
function renderBoard() {
  const body = $("board-body");
  body.replaceChildren();
  const d = streak.data;
  if (!d) { body.append(el("p", "status error", streak.error || "Sign in to see the leaderboard.")); return; }
  const me = d.me;
  // Your own numbers first.
  const mine = el("div", "streak-mine");
  const stat = (num, label) => { const b = el("div", "streak-stat"); b.append(el("strong", "", num), el("span", "", label)); return b; };
  mine.append(stat(String(me.streak), `${dayWord(me.streak)} in a row`), stat(String(me.best), "best streak"), stat(me.hidden ? "Hidden" : me.rank ? `#${me.rank}` : "–", me.hidden ? "not on the board" : `of ${d.total}`));
  body.append(mine);
  body.append(el("p", "muted small streak-rule", me.today
    ? "Today counts. Come back tomorrow to keep it going."
    : me.streak ? "Finish a lesson, practice session, mock exam or game round today to keep your streak." : "Finish a lesson, practice session, mock exam or game round to start a streak. Days run midnight to midnight, Toronto time."));
  if (!d.top.length) { body.append(el("p", "board-invite", "Nobody has a streak yet. Finish something today and you're first.")); return; }
  const list = el("ol", "board");
  const row = (p) => {
    const li = el("li", p.me ? "board-row me" : "board-row");
    li.append(el("span", `board-rank rank-${p.rank}`, String(p.rank)));
    const who = el("span", "board-who");
    const nameRow = el("span", "board-name-row");
    nameRow.append(el("span", "board-name", p.name));
    if (p.me) nameRow.append(el("span", "board-you", "You"));
    who.append(nameRow);
    const score = el("span", "board-score");
    score.append(el("strong", "", String(p.streak)), el("span", "", dayWord(p.streak)));
    li.append(who, score);
    return li;
  };
  for (const p of d.top) list.append(row(p));
  // Outside the top: your own row underneath, so you can see where you stand.
  if (me.rank && !d.top.some((p) => p.me)) { list.append(el("li", "board-gap", "…")); list.append(row({ rank: me.rank, name: "You", streak: me.streak, me: true })); }
  body.append(list);
}
async function setShown(show, status) {
  try { streak.data = await boardApi({ action: "hide", hidden: !show }); streak.error = ""; }
  catch (err) { streak.error = err.message; if (status) status.textContent = err.message; }
  paintStreak();
  if ($("board").open) renderBoard();
}
$("home-streak").addEventListener("click", () => { renderBoard(); openSheet("board"); loadStreak(); });
$("board-show").addEventListener("click", () => setShown($("board-show").getAttribute("aria-pressed") !== "true"));
$("set-board").addEventListener("click", () => setShown($("set-board").getAttribute("aria-pressed") !== "true"));
setTimeout(loadStreak, 1600);
