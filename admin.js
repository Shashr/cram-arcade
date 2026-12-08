// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// The developers' dashboard. This file is public like every other script, and it holds no
// data: it asks the server for the report with the signed-in account, and the server
// decides whether that account is a developer. For anyone else it shows one sentence.
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const NS = "http://www.w3.org/2000/svg";
const svg = (tag, attrs = {}, text) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (text != null) n.textContent = text; return n; };
let session = "";
try { session = localStorage.getItem("cram-session") || ""; } catch { /* storage blocked */ }
const api = async (body) => {
  const res = await fetch("/api/admin", { method: body ? "POST" : "GET", headers: { "content-type": "application/json", authorization: `Bearer ${session}` }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})) };
};
const shortDay = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString([], { month: "short", day: "numeric" }); };
const sumOver = (days, names) => days.reduce((n, d) => n + names.reduce((a, k) => a + (d.events[k] || 0), 0), 0);
const STUDY = ["learn", "practice", "exam"], GAMES = ["game_cards", "game_quiz", "game_match", "game_boss"];
const styles = getComputedStyle(document.documentElement);
// Two series, in a fixed order. This pair was checked for colour-blind separation on this surface.
const COLOR = { a: styles.getPropertyValue("--chart-quiz").trim() || "#3a9de0", b: styles.getPropertyValue("--chart-boss").trim() || "#f0566b" };

// A line chart of one or two daily series, with a crosshair that reads out the day.
function lineChart(host, days, series) {
  host.replaceChildren();
  if (series.length > 1) {
    const legend = el("ul", "ad-legend");
    for (const s of series) { const li = el("li", ""); const key = el("span", "ad-key"); key.style.background = s.color; li.append(key, s.name); legend.append(li); }
    host.append(legend);
  }
  const W = Math.max(300, Math.round(host.clientWidth - 32) || 900), H = W < 520 ? 200 : 240, L = 34, R = 18, T = 12, B = 26;
  const top = Math.max(4, ...series.flatMap((s) => s.values));
  const nice = top <= 4 ? 4 : Math.ceil(top / 4 / 10 ** Math.floor(Math.log10(top / 4))) * 10 ** Math.floor(Math.log10(top / 4)) * 4;
  const x = (i) => L + ((W - L - R) * i) / (days.length - 1), y = (v) => T + ((H - T - B) * (nice - v)) / nice;
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": series.map((s) => `${s.name}: ${s.values.reduce((a, b) => a + b, 0)} in total, ${s.values.at(-1)} on the last day`).join(". ") });
  for (let i = 0; i <= 4; i++) {
    const v = (nice * i) / 4;
    root.append(svg("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: i ? "ad-grid-line" : "ad-axis" }));
    if (i % 2 === 0) root.append(svg("text", { x: L - 8, y: y(v) + 4, class: "ad-tick", "text-anchor": "end" }, String(v)));
  }
  for (const i of [0, Math.floor((days.length - 1) / 2), days.length - 1]) root.append(svg("text", { x: x(i), y: H - 6, class: "ad-tick", "text-anchor": i === 0 ? "start" : i === days.length - 1 ? "end" : "middle" }, shortDay(days[i].date)));
  const guide = svg("line", { y1: T, y2: H - B, class: "ad-guide" });
  root.append(guide);
  const dots = [];
  for (const s of series) {
    root.append(svg("path", { d: s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" "), class: "ad-line", stroke: s.color }));
    const dot = svg("circle", { r: 4.5, class: "ad-dot", fill: s.color, cx: x(days.length - 1), cy: y(s.values.at(-1)) });
    root.append(dot);
    dots.push(dot);
  }
  const tip = el("div", "ad-tip");
  tip.hidden = true;
  const hit = svg("rect", { x: L, y: T, width: W - L - R, height: H - T - B, class: "ad-hit" });
  const move = (e) => {
    const box = root.getBoundingClientRect();
    const i = Math.max(0, Math.min(days.length - 1, Math.round((((e.clientX - box.left) / box.width) * W - L) / ((W - L - R) / (days.length - 1)))));
    guide.setAttribute("x1", x(i)); guide.setAttribute("x2", x(i)); guide.classList.add("on");
    series.forEach((s, k) => { dots[k].setAttribute("cx", x(i)); dots[k].setAttribute("cy", y(s.values[i])); });
    tip.replaceChildren(el("span", "", shortDay(days[i].date)), ...series.map((s) => { const row = el("span", ""); const key = el("span", "ad-key"); key.style.background = s.color; row.append(key, `${s.name} `, el("b", "", String(s.values[i]))); return row; }));
    tip.hidden = false;
    const hostBox = host.getBoundingClientRect(), px = box.left - hostBox.left + (x(i) / W) * box.width;
    tip.style.left = `${Math.max(4, Math.min(hostBox.width - tip.offsetWidth - 4, px + 12))}px`;
    tip.style.top = `${box.top - hostBox.top + 8}px`;
  };
  hit.addEventListener("pointermove", move);
  hit.addEventListener("pointerdown", move);
  hit.addEventListener("pointerleave", () => { tip.hidden = true; guide.classList.remove("on"); series.forEach((s, k) => { dots[k].setAttribute("cx", x(days.length - 1)); dots[k].setAttribute("cy", y(s.values.at(-1))); }); });
  root.append(hit);
  host.append(root, tip);
}
// Horizontal bars: label, bar, number. The number is always printed, so nothing depends on the bar.
// A row can carry its own printed value ("42% · 17 people") and a top of its own (for shares, 1).
function bars(host, rows, { top: fixedTop } = {}) {
  host.replaceChildren();
  const top = fixedTop || Math.max(1, ...rows.map((r) => r[1]));
  if (!rows.some((r) => r[1] > 0)) { host.append(el("p", "ad-none", "Nothing yet.")); return; }
  for (const [label, value, text] of rows) {
    const row = el("div", "ad-bar");
    const bar = el("i", "");
    bar.style.width = `${Math.min(1, value / top) * 100}%`;
    const track = el("span", "");
    track.append(bar);
    row.title = `${label}: ${text ?? value}`;
    row.append(el("span", "", label), track, el("b", "", String(text ?? value)));
    host.append(row);
  }
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const hourName = (h) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
// Day-of-week by hour: one hue, from faint to strong. Every cell reads out its count on hover, and the
// busiest times are also written out underneath, so nothing depends on telling shades apart.
function heatmap(host, sumHost, grid, noun) {
  host.replaceChildren();
  const top = Math.max(0, ...grid.flat());
  host.append(el("span", "ad-heat-corner"));
  for (let h = 0; h < 24; h++) host.append(el("span", "ad-heat-hour", h % 3 === 0 ? hourName(h).replace(" ", "") : ""));
  const tip = el("div", "ad-tip"); tip.hidden = true;
  grid.forEach((row, d) => {
    host.append(el("span", "ad-heat-day", DAYS[d]));
    row.forEach((v, h) => {
      const cell = el("span", "ad-heat-cell");
      cell.style.setProperty("--v", top ? (0.08 + 0.92 * (v / top)).toFixed(3) : 0);
      if (!v) cell.classList.add("is-zero");
      const say = `${DAYS[d]} ${hourName(h)}–${hourName((h + 1) % 24)}: ${v} ${noun}`;
      cell.setAttribute("aria-label", say);
      cell.addEventListener("pointerenter", () => {
        tip.replaceChildren(el("span", "", `${DAYS[d]}, ${hourName(h)}–${hourName((h + 1) % 24)}`), (() => { const r = el("span", ""); r.append(el("b", "", String(v)), ` ${noun}`); return r; })());
        tip.hidden = false;
        const box = host.parentElement.getBoundingClientRect(), c = cell.getBoundingClientRect();
        tip.style.left = `${Math.max(4, Math.min(box.width - tip.offsetWidth - 4, c.left - box.left + c.width + 6))}px`;
        tip.style.top = `${c.top - box.top - 6}px`;
      });
      cell.addEventListener("pointerleave", () => { tip.hidden = true; });
      host.append(cell);
    });
  });
  host.parentElement.append(tip);
  const slots = grid.flatMap((row, d) => row.map((v, h) => ({ v, d, h }))).filter((x) => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 3);
  host.setAttribute("aria-label", slots.length ? `Busiest: ${slots.map((x) => `${DAYS[x.d]} ${hourName(x.h)} (${x.v})`).join(", ")}` : "No data yet");
  sumHost.textContent = slots.length ? `Busiest: ${slots.map((x) => `${DAYS[x.d]} ${hourName(x.h)}–${hourName((x.h + 1) % 24)} (${x.v})`).join(" · ")}` : "Nothing yet. Opens are counted from this version on.";
  return slots;
}

// The new-student funnel: each step's count, its share of everyone who started, and the drop from the step before.
const FUNNEL = [
  ["started", "Started an account"], ["setup", "Finished setting up"], ["madeSet", "Made a study set"], ["studied", "Studied (lesson, practice, exam or AI set)"], ["cameBack", "Came back on a later day"],
];
function funnel(host, f) {
  host.replaceChildren();
  if (!f.started) { host.append(el("p", "ad-none", "No new accounts in the last 30 days yet.")); return; }
  FUNNEL.forEach(([key, label], i) => {
    const n = f[key] || 0, share = n / f.started;
    const row = el("div", "ad-step");
    const bar = el("i", ""); bar.style.width = `${Math.max(0.5, share * 100)}%`;
    const track = el("span", "ad-step-track"); track.append(bar);
    const prev = i ? f[FUNNEL[i - 1][0]] || 0 : 0;
    const drop = i && prev ? Math.round((1 - n / prev) * 100) : null;
    row.append(el("span", "ad-step-label", label), track, el("b", "", `${n} · ${Math.round(share * 100)}%`));
    if (drop != null && drop > 0) row.append(el("span", "ad-step-drop", `${drop}% stopped before this step`));
    host.append(row);
  });
}

// Plain findings from the numbers: what to look at first, and why. Thresholds are deliberately simple.
const FEATURE_NAMES = {
  ai_set: "AI study sets", set_own: "Typing their own sets", ai_lesson: "The AI tutor", learn: "Finishing a lesson", practice: "Practice sessions", exam: "Mock exams", ai_practice: "AI practice questions",
  game_cards: "Flashcards", game_quiz: "Quiz", game_match: "Match", game_boss: "Boss battles", setup_done: "Setting up subjects", test_added: "Adding tests to the calendar", result_added: "Adding marks",
  click_find_videos: "Finding videos", click_tutor_lost: "\u201cI'm lost\u201d", click_learn_chapter: "Learn by chapter", click_ktac: "KTAC exams (Ontario)", click_crew: "Crews", click_class: "Classes", click_prizes: "The prize counter", click_calendar: "The calendar",
};
const FIX = {
  setup: "Setting up loses people. Make it shorter, or let them skip it and ask for grade and subjects later.",
  madeSet: "People sign up but don't make a set. Put a one-tap \u201cmake a set from a topic\u201d and the example sets right on the first screen.",
  studied: "Sets get made but not studied. Start a lesson or practice straight after a set is made, instead of leaving them on the set page.",
  cameBack: "People don't come back. Give them a reason: reminders before a test, a streak, or the calendar asking what's coming up.",
};
function insights(d, slots) {
  const out = [], n = (...names) => sumOver(d.days, names), mau = d.monthActive || d.active.month;
  const add = (level, title, why) => out.push({ level, title, why });
  if (mau < 20) add("note", `Only ${mau} active ${mau === 1 ? "account" : "accounts"} in 30 days, so read everything here as an early hint.`, "Most findings need about 20 to 30 accounts before they mean much.");
  // The funnel's biggest drop.
  const f = d.funnel;
  if (f?.started >= 5) {
    let worst = null;
    for (let i = 1; i < FUNNEL.length; i++) {
      const prev = f[FUNNEL[i - 1][0]] || 0, now = f[FUNNEL[i][0]] || 0;
      if (prev >= 3) { const drop = 1 - now / prev; if (!worst || drop > worst.drop) worst = { key: FUNNEL[i][0], label: FUNNEL[i][1], prev, now, drop }; }
    }
    if (worst && worst.drop >= 0.3) add("act", FIX[worst.key], `${worst.prev} new accounts reached the step before, but only ${worst.now} went on to \u201c${worst.label.toLowerCase()}\u201d (${Math.round(worst.drop * 100)}% stopped).`);
  }
  // Retention.
  const r7 = d.kpis.retention.d7;
  if (r7.cohort >= 10 && r7.rate < 0.2) add("act", "Few people are still using it a week later. Work on reasons to return before adding features.", `${r7.back} of ${r7.cohort} accounts came back on day 7 (${Math.round(r7.rate * 100)}%). Study apps that last are usually above 20%.`);
  // Tutor: "I'm lost" against sessions started.
  const starts = n("click_tutor_start"), lost = n("click_tutor_lost");
  if (starts >= 10 && lost / starts >= 0.25) add("act", "Students often get lost in tutor sessions. Look at which topics, and slow the tutor down there.", `\u201cI'm lost\u201d was pressed ${lost} times across ${starts} tutor sessions started.`);
  // Practice and exams started but not finished.
  for (const [click, done, name] of [["click_practice_start", "practice", "practice sessions"], ["click_exam_start", "exam", "mock exams"]]) {
    const s = n(click), f2 = n(done);
    if (s >= 10 && f2 / s < 0.5) add("act", `Most ${name} are left unfinished. Try shorter ones, or let people save and come back.`, `${s} started, ${f2} finished.`);
  }
  // Features few people use.
  if (mau >= 10) {
    const low = Object.entries(FEATURE_NAMES).map(([k, name]) => ({ name, share: (d.adoption?.[k] || 0) / mau, people: d.adoption?.[k] || 0 }))
      .filter((x) => x.share < 0.1).sort((a, b) => a.share - b.share).slice(0, 3);
    if (low.length) add("watch", `Hardly anyone uses ${low.map((x) => x.name).join(", ")}. Make them easier to find, or ask a few students why not before building more there.`, low.map((x) => `${x.name}: ${x.people} of ${mau} accounts`).join(" · "));
    const top = Object.entries(FEATURE_NAMES).map(([k, name]) => ({ name, people: d.adoption?.[k] || 0 })).sort((a, b) => b.people - a.people)[0];
    if (top?.people) add("good", `${top.name} is what most people use. Keep it fast and polished, and use it as the way into everything else.`, `${top.people} of ${mau} active accounts used it in 30 days.`);
  }
  // Games against studying.
  const ss = d.kpis.studyShare;
  if (ss.study + ss.games >= 30 && ss.rate < 0.4) add("watch", "It's being used more as a game than for studying. Link each game round to a short practice or a lesson.", `${ss.study} study sessions against ${ss.games} game rounds.`);
  // When.
  if (slots?.length) add("note", `Busiest time: ${DAYS[slots[0].d]} around ${hourName(slots[0].h)}. Send reminders just before it, and ship changes outside it.`, `${slots[0].v} app opens in that hour over 30 days.`);
  const order = { act: 0, watch: 1, good: 2, note: 3 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}
const LEVEL_WORD = { act: "Fix", watch: "Watch", good: "Working", note: "Note" };

const pct = (r) => (r == null ? "Not yet" : `${Math.round(r * 100)}%`);
// One measure: the figure, what it means, and what it's based on.
function kpiBlocks(k) {
  const host = $("ad-kpis");
  host.replaceChildren();
  const block = (title, value, what, basis, good) => {
    const b = el("article", "ad-kpi");
    b.append(el("h3", "", title), el("p", `ad-kpi-num${good === false ? " is-low" : ""}${/^[A-Z][a-z]/.test(value) ? " is-empty" : ""}`, value), el("p", "ad-kpi-what", what), el("p", "ad-kpi-basis", basis));
    host.append(b);
  };
  const r = k.retention;
  const ret = (x, n) => (x.cohort ? `${x.back} of ${x.cohort} accounts came back on day ${n}` : `No account is ${n} ${n === 1 ? "day" : "days"} old yet`);
  block("Day-1 retention", pct(r.d1.rate), "Came back the day after they started.", ret(r.d1, 1));
  block("Day-7 retention", pct(r.d7.rate), "Came back a week after they started. The number buyers look at first.", ret(r.d7, 7));
  block("Day-30 retention", pct(r.d30.rate), "Still using it a month in.", ret(r.d30, 30));
  block("Activation", pct(k.activation.rate), "Did real studying (an AI set, a lesson, practice or a mock exam) within their first week.",
    k.activation.started ? `${k.activation.activated} of ${k.activation.started} accounts that started 7 to 37 days ago` : "Needs accounts at least a week old");
  block("Stickiness", pct(k.stickiness.rate), "The average day's active accounts as a share of the month's. Around 20% is good for a study app.",
    `${k.stickiness.avgDau.toFixed(1)} a day on average, ${k.stickiness.mau} in 30 days`);
  block("Growth", k.growth.change == null ? (k.growth.thisWeek ? "New" : "Not yet") : `${k.growth.change >= 0 ? "+" : ""}${Math.round(k.growth.change * 100)}%`, "New accounts this week against last week.",
    `${k.growth.thisWeek} this week, ${k.growth.lastWeek} last week`);
  const m = k.marks;
  block("Marks after using it", m.avgChange == null ? "Not yet" : `${m.avgChange >= 0 ? "+" : ""}${m.avgChange.toFixed(1)} points`, "The average change from a student's previous mark to their next one in the same subject. Students type their own marks in, so it's self-reported.",
    m.pairs ? `${m.pairs} pairs of marks: ${m.up} went up, ${m.down} went down` : "Needs students with two marks in one subject", m.avgChange == null ? undefined : m.avgChange >= 0);
  block("Studying, not just playing", pct(k.studyShare.rate), "Of everything finished in 30 days, the share that was lessons, practice or mock exams rather than games.",
    `${k.studyShare.study} study sessions, ${k.studyShare.games} game rounds`);
}

function render(d) {
  const n = (...names) => sumOver(d.days, names);
  const tiles = $("ad-tiles");
  const tile = (value, label, sub) => { const box = el("div", ""); box.append(el("dd", "", String(value)), el("dt", "", label)); if (sub) box.append(el("span", "ad-sub", sub)); tiles.append(box); };
  tiles.replaceChildren();
  tile(Math.max(0, d.totals.accounts || 0), "Accounts", "since counting began");
  tile(d.active.today, "Active today");
  tile(d.active.week, "Active in 7 days");
  tile(d.active.month, "Active in 30 days");
  tile(d.days.at(-1).events.open || 0, "App opens today", "by signed-in students");
  tile(sumOver(d.days, ["signin", "signup"]), "Sign-ins in 30 days", `${sumOver(d.days.slice(-7), ["signin", "signup"])} in the last 7`);
  tile(`$${d.ai.todayUsd.toFixed(2)}`, "AI cost today", `of $${d.ai.dailyBudgetUsd.toFixed(2)} a day; $${d.ai.monthUsd.toFixed(2)} of $${d.ai.monthlyBudgetUsd.toFixed(2)} this month`);
  // Cost per active account: what each user costs to serve, which sets the lowest price that works.
  tile(d.active.month ? `$${(d.ai.monthUsd / d.active.month).toFixed(3)}` : "–", "AI cost per active account", "this month so far");
  kpiBlocks(d.kpis);

  lineChart($("ad-active"), d.days, [{ name: "Active accounts", color: COLOR.a, values: d.days.map((x) => x.active) }]);
  // When: app opens if there are any yet, otherwise everything people did.
  const opens = d.hours?.opens || [], useOpens = opens.flat().some((v) => v > 0);
  const slots = heatmap($("ad-heat"), $("ad-heat-sum"), useOpens ? opens : (d.hours?.activity || Array.from({ length: 7 }, () => new Array(24).fill(0))), useOpens ? "app opens" : "things done");
  lineChart($("ad-logins"), d.days, [
    { name: "App opens", color: COLOR.a, values: d.days.map((x) => x.events.open || 0) },
    { name: "Sign-ins", color: COLOR.b, values: d.days.map((x) => (x.events.signin || 0) + (x.events.signup || 0)) },
  ]);
  const people = (k) => d.adoption?.[k] || 0;
  const VIEW_NAMES = { home: "Home", learn: "Learn (AI tutor)", practice: "Practice", assess: "Assess (mock exams)", progress: "Progress", create: "New study set", study: "A study set", library: "Library" };
  bars($("ad-views"), Object.entries(VIEW_NAMES).map(([k, name]) => [name, n(`view_${k}`), `${n(`view_${k}`)} · ${people(`view_${k}`)} people`]).sort((a, b) => b[1] - a[1]));
  const CLICK_LABELS = { new_set: "New study set", make_set: "Make study set", attach_file: "Attach a file", speak: "Speak notes", try_example: "Try an example set", tutor_start: "Start the tutor", tutor_lost: "\u201cI'm lost\u201d",
    tutor_videos: "Tutor: Videos tab", find_videos: "Find videos", learn_chapter: "Learn by chapter", quick_practice: "Quick practice", practice_start: "Start practice", exam_start: "Start a mock exam", ktac: "KTAC section",
    prizes: "Prize counter", crew: "Crew", class: "Class", calendar: "Calendar", settings: "Settings" };
  bars($("ad-clicks"), Object.entries(CLICK_LABELS).map(([k, name]) => [name, n(`click_${k}`), `${n(`click_${k}`)} · ${people(`click_${k}`)} people`]).filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 12));
  const mau = d.monthActive || d.active.month;
  bars($("ad-adopt"), Object.entries(FEATURE_NAMES).map(([k, name]) => [name, mau ? people(k) / mau : 0, `${mau ? Math.round((people(k) / mau) * 100) : 0}% · ${people(k)}`]).sort((a, b) => b[1] - a[1]), { top: 1 });
  funnel($("ad-funnel"), d.funnel || {});
  const list = $("ad-insights");
  list.replaceChildren(...insights(d, slots).map((x) => { const li = el("li", `ad-insight is-${x.level}`); li.append(el("span", "ad-insight-tag", LEVEL_WORD[x.level]), el("p", "ad-insight-title", x.title), el("p", "ad-insight-why", x.why)); return li; }));
  if (!list.children.length) list.append(el("li", "ad-none", "Nothing stands out yet."));
  lineChart($("ad-mix"), d.days, [
    { name: "Lessons, practice and mock exams", color: COLOR.a, values: d.days.map((x) => STUDY.reduce((n, k) => n + (x.events[k] || 0), 0)) },
    { name: "Game rounds", color: COLOR.b, values: d.days.map((x) => GAMES.reduce((n, k) => n + (x.events[k] || 0), 0)) },
  ]);
  bars($("ad-features"), [
    ["AI study sets", n("ai_set")], ["AI lessons", n("ai_lesson")], ["Questions to the teacher", n("ai_question")], ["AI practice builds", n("ai_practice")],
    ["Lessons finished", n("learn")], ["Practice sessions", n("practice")], ["Mock exams", n("exam")],
    ["Flashcards", n("game_cards")], ["Quiz", n("game_quiz")], ["Match", n("game_match")], ["Boss battle", n("game_boss")], ["Own sets typed", n("set_own")],
  ]);
  bars($("ad-start"), [["Sign-ups", n("signup")], ["Finished setting up", n("setup_done")], ["Tests added", n("test_added")], ["Marks added", n("result_added")], ["Accounts deleted", n("account_deleted")]]);
  const order = ["6", "7", "8", "9", "10", "11", "12", "college", "other"];
  bars($("ad-grades"), order.filter((g) => d.grades[g]).map((g) => [g === "college" ? "College" : g === "other" ? "Other" : `Grade ${g}`, d.grades[g]]));
  bars($("ad-subjects"), Object.entries(d.subjects).sort((a, b) => b[1] - a[1]));
  $("ad-plan-note").textContent = `Premium isn't on sale ($${d.pricing.monthlyUsd} a month is the price being considered). This is for testing it: Free allows ${d.plans.free.sets} AI sets a day, Premium ${d.plans.premium.sets}. The account has to have signed in at least once since this page was added.`;
}

async function start() {
  const status = $("admin-status");
  if (!session) { status.textContent = "This page is for the developers. Sign in to Cram Arcade first."; return; }
  let reply;
  try { reply = await api(); } catch { status.className = "status error"; status.textContent = "Couldn't reach the server. Check your connection and reload."; return; }
  if (reply.status !== 200) { status.textContent = reply.status === 403 || reply.status === 401 ? "This page is for the developers." : (reply.data.error || "Something went wrong."); return; }
  status.textContent = "";
  $("admin-body").hidden = false;
  render(reply.data);
  loadAccounts();
  let width = innerWidth, timer = 0;
  addEventListener("resize", () => { if (innerWidth === width) return; width = innerWidth; clearTimeout(timer); timer = setTimeout(() => render(reply.data), 150); });
}
$("ad-plan").addEventListener("submit", async (e) => {
  e.preventDefault();
  const status = $("ad-plan-status");
  status.className = "status";
  status.textContent = "Saving…";
  const reply = await api({ action: "plan", email: $("ad-email").value.trim(), plan: $("ad-plan-pick").value }).catch(() => ({ status: 0, data: {} }));
  if (reply.status === 200) { status.textContent = `Done. That account is now on ${reply.data.plan === "premium" ? "Premium" : "Free"}.`; loadAccounts(); }
  else { status.classList.add("error"); status.textContent = reply.data.error || "Couldn't save that. Try again."; }
});
// The CSV is fetched with the sign-in (a plain link wouldn't carry it), then saved.
$("ad-csv").addEventListener("click", async (e) => {
  e.preventDefault();
  const res = await fetch("/api/admin?format=csv", { headers: { authorization: `Bearer ${session}` } });
  if (!res.ok) return;
  const url = URL.createObjectURL(await res.blob());
  const a = el("a", "");
  a.href = url;
  a.download = (res.headers.get("content-disposition") || "").match(/filename="([^"]+)"/)?.[1] || "cram-arcade-usage.csv";
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
});
// Accounts: every account that exists now, searchable. Fetched separately so the charts
// never wait on it.
let accounts = [];
const PROVIDER = { google: "Google", microsoft: "Microsoft", email: "Email" };
async function loadAccounts() {
  const rows = $("ad-acct-rows");
  const res = await fetch("/api/admin?view=accounts", { headers: { authorization: `Bearer ${session}` } }).catch(() => null);
  const data = res?.ok ? await res.json().catch(() => null) : null;
  if (!data) { rows.replaceChildren(emptyRow("Couldn't load the accounts. Reload to try again.")); return; }
  accounts = data.accounts || [];
  drawAccounts();
}
function emptyRow(text) { const tr = el("tr", ""); const td = el("td", "ad-none", text); td.colSpan = 5; tr.append(td); return tr; }
function drawAccounts() {
  const q = $("ad-acct-search").value.trim().toLowerCase();
  const list = q ? accounts.filter((a) => a.email.includes(q) || a.name.toLowerCase().includes(q)) : accounts;
  $("ad-acct-count").textContent = q ? `${list.length} of ${accounts.length}` : `${accounts.length} total`;
  if (!list.length) { $("ad-acct-rows").replaceChildren(emptyRow(accounts.length ? "No account matches that." : "No accounts yet.")); return; }
  $("ad-acct-rows").replaceChildren(...list.map((a) => {
    const tr = el("tr", "");
    const provider = el("span", `ad-pill is-${a.provider}`, PROVIDER[a.provider] || a.provider);
    const plan = el("span", `ad-pill is-${a.plan}`, a.plan === "premium" ? "Premium" : "Free");
    const act = el("button", "ad-link", "Change plan");
    act.type = "button";
    act.addEventListener("click", () => { $("ad-email").value = a.email; $("ad-plan-pick").value = a.plan === "premium" ? "free" : "premium"; $("plans").scrollIntoView({ behavior: "smooth", block: "start" }); $("ad-email").focus({ preventScroll: true }); });
    const cells = [el("td", "ad-acct-name", a.name || "—"), el("td", "ad-acct-email", a.email || "—"), el("td", ""), el("td", ""), el("td", "ad-acct-act")];
    cells[0].dataset.label = "Name"; cells[1].dataset.label = "Email"; cells[2].dataset.label = "Sign-in"; cells[3].dataset.label = "Plan";
    cells[2].append(provider); cells[3].append(plan); cells[4].append(act);
    tr.append(...cells);
    return tr;
  }));
}
$("ad-acct-search").addEventListener("input", drawAccounts);
// A cell starting with = + - @ would run as a formula in a spreadsheet, so it gets a ' in front.
const csvCell = (v) => { let t = String(v ?? ""); if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; return `"${t.replace(/"/g, '""')}"`; };
$("ad-acct-csv").addEventListener("click", () => {
  const lines = [["name", "email", "sign_in", "plan"].join(","), ...accounts.map((a) => [a.name, a.email, PROVIDER[a.provider] || a.provider, a.plan].map(csvCell).join(","))];
  const url = URL.createObjectURL(new Blob([lines.join("\n") + "\n"], { type: "text/csv" }));
  const a = el("a", "");
  a.href = url; a.download = `cram-arcade-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
});
start();
