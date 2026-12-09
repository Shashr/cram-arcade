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
const auth = { authorization: `Bearer ${session}` };
const api = async (body, query = "") => {
  const res = await fetch(`/api/admin${query}`, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...auth }, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})) };
};
const shortDay = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString([], { month: "short", day: "numeric" }); };
const sumOver = (days, names) => days.reduce((n, d) => n + names.reduce((a, k) => a + (d.events[k] || 0), 0), 0);
const sumObj = (o, names) => names.reduce((a, k) => a + (o?.[k] || 0), 0);
const fmt = (n) => Number(n || 0).toLocaleString();
const pctOf = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "–");
const STUDY = ["learn", "practice", "exam"], GAMES = ["game_cards", "game_quiz", "game_match", "game_boss"];
const styles = getComputedStyle(document.documentElement);
// Two series, in a fixed order. This pair was checked for colour-blind separation on this surface.
const COLOR = { a: styles.getPropertyValue("--chart-quiz").trim() || "#3a9de0", b: styles.getPropertyValue("--chart-boss").trim() || "#f0566b" };
const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());
const daysSince = (iso) => (iso ? Math.round((Date.parse(`${todayIso()}T12:00:00Z`) - Date.parse(`${iso}T12:00:00Z`)) / 86_400_000) : Infinity);

// A line chart of one or two daily series, with a crosshair that reads out the day.
function lineChart(host, days, series) {
  host.replaceChildren();
  if (series.length > 1) {
    const legend = el("ul", "ad-legend");
    for (const s of series) { const li = el("li", ""); const key = el("span", "ad-key"); key.style.background = s.color; li.append(key, s.name); legend.append(li); }
    host.append(legend);
  }
  const W = Math.max(300, Math.round(host.clientWidth) || 900), H = W < 520 ? 190 : 220, L = 34, R = 14, T = 10, B = 26;
  const top = Math.max(4, ...series.flatMap((s) => s.values));
  const step = 10 ** Math.floor(Math.log10(top / 4));
  const nice = top <= 4 ? 4 : Math.ceil(top / 4 / step) * step * 4;
  const x = (i) => L + ((W - L - R) * i) / Math.max(1, days.length - 1), y = (v) => T + ((H - T - B) * (nice - v)) / nice;
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": series.map((s) => `${s.name}: ${s.values.reduce((a, b) => a + b, 0)} in total, ${s.values.at(-1)} on the last day`).join(". ") });
  for (let i = 0; i <= 4; i++) {
    const v = (nice * i) / 4;
    root.append(svg("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: i ? "ad-grid-line" : "ad-axis" }));
    if (i % 2 === 0) root.append(svg("text", { x: L - 8, y: y(v) + 4, class: "ad-tick", "text-anchor": "end" }, fmt(v)));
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
  const rest = () => { tip.hidden = true; guide.classList.remove("on"); series.forEach((s, k) => { dots[k].setAttribute("cx", x(days.length - 1)); dots[k].setAttribute("cy", y(s.values.at(-1))); }); };
  const move = (e) => {
    const box = root.getBoundingClientRect();
    const i = Math.max(0, Math.min(days.length - 1, Math.round((((e.clientX - box.left) / box.width) * W - L) / ((W - L - R) / Math.max(1, days.length - 1)))));
    guide.setAttribute("x1", x(i)); guide.setAttribute("x2", x(i)); guide.classList.add("on");
    series.forEach((s, k) => { dots[k].setAttribute("cx", x(i)); dots[k].setAttribute("cy", y(s.values[i])); });
    tip.replaceChildren(el("span", "", shortDay(days[i].date)), ...series.map((s) => { const row = el("span", ""); const key = el("span", "ad-key"); key.style.background = s.color; row.append(key, `${s.name} `, el("b", "", fmt(s.values[i]))); return row; }));
    tip.hidden = false;
    const hostBox = host.getBoundingClientRect(), px = box.left - hostBox.left + (x(i) / W) * box.width;
    tip.style.left = `${Math.max(4, Math.min(hostBox.width - tip.offsetWidth - 4, px + 12))}px`;
    tip.style.top = `${box.top - hostBox.top + 8}px`;
  };
  hit.addEventListener("pointermove", move);
  hit.addEventListener("pointerdown", move);
  hit.addEventListener("pointerleave", rest);
  root.append(hit);
  host.append(root, tip);
}
// Horizontal bars: label, bar, number. The number is always printed, so nothing depends on the bar.
function bars(host, rows, { top: fixedTop, empty = "Nothing yet." } = {}) {
  host.replaceChildren();
  const top = fixedTop || Math.max(1, ...rows.map((r) => r[1]));
  if (!rows.some((r) => r[1] > 0)) { host.append(el("p", "ad-none", empty)); return; }
  for (const [label, value, text] of rows) {
    const row = el("div", "ad-bar");
    const bar = el("i", "");
    bar.style.width = `${Math.min(1, value / top) * 100}%`;
    const track = el("span", "");
    track.append(bar);
    row.title = `${label}: ${text ?? value}`;
    row.append(el("span", "", label), track, el("b", "", String(text ?? fmt(value))));
    host.append(row);
  }
}
const shareRows = (obj = {}) => { const total = Object.values(obj).reduce((a, b) => a + b, 0); return Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v, `${fmt(v)} · ${pctOf(v, total)}`]); };

// A table with clickable column headings. cols: [{ key, label, text?, num?, cell?(row) }]
function table(host, cols, rows, { sort: initial, empty = "Nothing yet.", limit = Infinity, onCount, onSort } = {}) {
  let sort = initial || { key: cols[0].key, dir: "desc" };
  let shown = limit;
  const draw = () => {
    const c = cols.find((x) => x.key === sort.key);
    const val = (r) => (c.sortValue ? c.sortValue(r) : r[c.key]);
    const sorted = [...rows].sort((a, b) => {
      const A = val(a), B = val(b);
      const d = typeof A === "number" || typeof B === "number" ? (Number(A) || 0) - (Number(B) || 0) : String(A ?? "").localeCompare(String(B ?? ""));
      return sort.dir === "asc" ? d : -d;
    });
    const head = el("thead", ""), tr = el("tr", "");
    for (const col of cols) {
      const th = el("th", col.text ? "is-text" : "");
      if (col.label === "") th.append(el("span", "ad-sr", "Actions"));
      th.scope = "col";
      if (col.key === sort.key) th.setAttribute("aria-sort", sort.dir === "asc" ? "ascending" : "descending");
      const b = el("button", "", col.label);
      b.type = "button";
      if (!col.label) b.hidden = true;
      b.addEventListener("click", () => { sort = { key: col.key, dir: sort.key === col.key && sort.dir === "desc" ? "asc" : col.text ? "asc" : "desc" }; onSort?.(sort); draw(); });
      th.append(b);
      tr.append(th);
    }
    head.append(tr);
    const body = el("tbody", "");
    if (!sorted.length) { const r = el("tr", ""); const td = el("td", "is-text ad-none", empty); td.colSpan = cols.length; r.append(td); body.append(r); }
    for (const row of sorted.slice(0, shown)) {
      const r = el("tr", "");
      for (const col of cols) {
        const td = el("td", col.text ? "is-text" : "");
        const out = col.cell ? col.cell(row) : row[col.key];
        if (out instanceof Node) td.append(out);
        else { td.textContent = typeof out === "number" ? fmt(out) : out ?? ""; if (out === 0) td.classList.add("ad-zero"); }
        r.append(td);
      }
      body.append(r);
    }
    host.replaceChildren(head, body);
    onCount?.(Math.min(shown, sorted.length), sorted.length, () => { shown += limit; draw(); });
  };
  draw();
}
const inbar = (share, text) => { const w = el("div", "ad-inbar"), t = el("span", ""), i = el("i", ""); i.style.width = `${Math.max(0, Math.min(1, share)) * 100}%`; t.append(i); w.append(t, el("b", "", text)); return w; };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const hourName = (h) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;
// Day-of-week by hour: one hue, from faint to strong. Every cell reads out its count on hover, and the
// busiest times are also written out underneath, so nothing depends on telling shades apart.
function heatmap(host, sumHost, grid, noun, days) {
  host.replaceChildren();
  const top = Math.max(0, ...grid.flat());
  host.append(el("span", ""));
  for (let h = 0; h < 24; h++) host.append(el("span", "ad-heat-hour", h % 3 === 0 ? hourName(h).replace(" ", "") : ""));
  host.parentElement.querySelector(".ad-tip")?.remove();
  const tip = el("div", "ad-tip"); tip.hidden = true;
  grid.forEach((row, d) => {
    host.append(el("span", "ad-heat-day", DAYS[d]));
    row.forEach((v, h) => {
      const cell = el("span", "ad-heat-cell");
      cell.style.setProperty("--v", top ? (0.08 + 0.92 * (v / top)).toFixed(3) : 0);
      if (!v) cell.classList.add("is-zero");
      cell.setAttribute("aria-label", `${DAYS[d]} ${hourName(h)}–${hourName((h + 1) % 24)}: ${v} ${noun}`);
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
  sumHost.textContent = slots.length ? `Busiest: ${slots.map((x) => `${DAYS[x.d]} ${hourName(x.h)}–${hourName((x.h + 1) % 24)} (${x.v} ${noun})`).join(" · ")}. Last ${days} days.` : "Nothing yet. Opens are counted from this version on.";
  return slots;
}

// The new-student funnel: each step's count, its share of everyone who started, and the drop from the step before.
const FUNNEL = [
  ["started", "Started an account"], ["setup", "Finished setting up"], ["madeSet", "Made a study set"], ["studied", "Studied (lesson, practice, exam or AI set)"], ["cameBack", "Came back on a later day"],
];
function funnel(host, f) {
  host.replaceChildren();
  if (!f.started) { host.append(el("p", "ad-none", "No new accounts in this period yet.")); return; }
  if (f.from) host.append(el("p", "ad-none ad-funnel-note", `Counts accounts made since ${new Date(`${f.from}T12:00:00`).toLocaleDateString("en-CA", { month: "long", day: "numeric" })}, when these steps started being recorded.`));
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

// What each feature is called, and the counts behind "uses".
const FEATURES = [
  ["ai_set", "AI study sets", ["ai_set"]], ["set_own", "Typing their own sets", ["set_own"]], ["ai_lesson", "AI tutor", ["ai_lesson"]], ["learn", "Lessons finished", ["learn"]],
  ["practice", "Practice sessions", ["practice"]], ["ai_practice", "AI practice questions", ["ai_practice"]], ["exam", "Mock exams", ["exam"]],
  ["game_cards", "Flashcards", ["game_cards"]], ["game_quiz", "Quiz", ["game_quiz"]], ["game_match", "Match", ["game_match"]], ["game_boss", "Boss battles", ["game_boss"]],
  ["setup_done", "Setting up subjects", ["setup_done"]], ["test_added", "Adding tests to the calendar", ["test_added"]], ["result_added", "Adding marks", ["result_added"]],
  ["click_find_videos", "Finding videos", ["click_find_videos"]], ["click_tutor_lost", "“I'm lost” in the tutor", ["click_tutor_lost"]], ["click_learn_chapter", "Learn by chapter", ["click_learn_chapter"]],
  ["click_ktac", "KTAC exams (Ontario)", ["click_ktac"]], ["click_try_example", "Example sets", ["click_try_example"]], ["click_crew", "Crews", ["click_crew"]], ["click_class", "Classes", ["click_class"]],
  ["click_prizes", "Prize counter", ["click_prizes"]], ["click_calendar", "Calendar", ["click_calendar"]],
];
const FEATURE_NAMES = Object.fromEntries(FEATURES.map(([k, name]) => [k, name]));
const FIX = {
  setup: "Setting up loses people. Make it shorter, or let them skip it and ask for grade and subjects later.",
  madeSet: "People sign up but don't make a set. Put a one-tap “make a set from a topic” and the example sets right on the first screen.",
  studied: "Sets get made but not studied. Start a lesson or practice straight after a set is made, instead of leaving them on the set page.",
  cameBack: "People don't come back. Give them a reason: reminders before a test, a streak, or the calendar asking what's coming up.",
};
function insights(d, slots) {
  const out = [], n = (...names) => sumOver(d.days, names), mau = d.monthActive || d.active.period || 0, P = d.period;
  const add = (level, title, why) => out.push({ level, title, why });
  if (mau < 20) add("note", `Only ${mau} active ${mau === 1 ? "student" : "students"} in ${P} days, so read everything here as an early hint.`, "Most findings need about 20 to 30 students before they mean much.");
  const f = d.funnel;
  if (f?.started >= 5) {
    let worst = null;
    for (let i = 1; i < FUNNEL.length; i++) {
      const prev = f[FUNNEL[i - 1][0]] || 0, now = f[FUNNEL[i][0]] || 0;
      // "Came back" can't be judged until new accounts have had a day to come back.
      if (FUNNEL[i][0] === "cameBack" && (d.kpis.retention.d1.cohort || 0) < 5) continue;
      if (prev >= 3) { const drop = 1 - now / prev; if (!worst || drop > worst.drop) worst = { key: FUNNEL[i][0], label: FUNNEL[i][1], prev, now, drop }; }
    }
    if (worst && worst.drop >= 0.3) add("act", FIX[worst.key], `${worst.prev} new accounts reached the step before, but only ${worst.now} went on to “${worst.label.toLowerCase()}” (${Math.round(worst.drop * 100)}% stopped).`);
  }
  const r7 = d.kpis.retention.d7;
  if (r7.cohort >= 10 && r7.rate < 0.2) add("act", "Few people are still using it a week later. Work on reasons to return before adding features.", `${r7.back} of ${r7.cohort} accounts came back on day 7 (${Math.round(r7.rate * 100)}%). Study apps that last are usually above 20%.`);
  const starts = n("click_tutor_start"), lost = n("click_tutor_lost");
  if (starts >= 10 && lost / starts >= 0.25) add("act", "Students often get lost in tutor sessions. Look at which topics, and slow the tutor down there.", `“I'm lost” was pressed ${lost} times across ${starts} tutor sessions started.`);
  for (const [click, done, name] of [["click_practice_start", "practice", "practice sessions"], ["click_exam_start", "exam", "mock exams"]]) {
    const s = n(click), f2 = n(done);
    if (s >= 10 && f2 / s < 0.5) add("act", `Most ${name} are left unfinished. Try shorter ones, or let people save and come back.`, `${s} started, ${f2} finished.`);
  }
  if (mau >= 10) {
    const low = FEATURES.map(([k, name]) => ({ name, people: d.adoption?.[k] || 0 })).filter((x) => x.people / mau < 0.1).sort((a, b) => a.people - b.people).slice(0, 3);
    if (low.length) add("watch", `Hardly anyone uses ${low.map((x) => x.name).join(", ")}. Make them easier to find, or ask a few students why not before building more there.`, low.map((x) => `${x.name}: ${x.people} of ${mau}`).join(" · "));
  }
  const top = FEATURES.filter(([k]) => k !== "setup_done").map(([k, name]) => ({ name, people: d.adoption?.[k] || 0 })).sort((a, b) => b.people - a.people)[0];
  if (top?.people) add("good", `${top.name} is what most students use. Keep it fast and polished, and use it as the way into everything else.`, `${top.people} of ${mau} active students used it in ${P} days.`);
  const ss = d.kpis.studyShare;
  if (ss.study + ss.games >= 30 && ss.rate < 0.4) add("watch", "It's being used more as a game than for studying. Link each game round to a short practice or a lesson.", `${ss.study} study sessions against ${ss.games} game rounds.`);
  const order = { act: 0, watch: 1, good: 2, idea: 3, note: 4 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

// Marketing: which channel, which message, which audience, which time. Each comes with its basis.
function marketing(d, slots, users) {
  const out = [], add = (level, title, why) => out.push({ level, title, why }), P = d.period;
  const vSrc = d.acquisition?.visits?.src || {}, sSrc = d.acquisition?.signups?.src || {};
  const signups = Object.values(sSrc).reduce((a, b) => a + b, 0), visits = Object.values(vSrc).reduce((a, b) => a + b, 0);
  const rows = sourceRows(d, users);
  const best = rows.filter((r) => r.signups >= 2).sort((a, b) => b.signups - a.signups)[0];
  if (best) add("good", `${best.name} brings the most new students. Put more of your posting there first.`, `${best.signups} of ${signups} sign-ups in ${P} days${best.visits ? `, from ${best.visits} first visits (${pctOf(best.signups, best.visits)} signed up)` : ""}.`);
  const convert = rows.filter((r) => r.visits >= 10).sort((a, b) => b.signups / b.visits - a.signups / a.visits);
  if (convert.length >= 2) {
    const hi = convert[0], lo = convert.at(-1);
    if (hi.signups / hi.visits > 2 * (lo.signups / Math.max(1, lo.visits))) add("watch", `Visitors from ${lo.name} rarely sign up, unlike ${hi.name}. Check that what you post there matches what they see when they arrive.`, `${hi.name}: ${pctOf(hi.signups, hi.visits)} of ${hi.visits} visitors signed up. ${lo.name}: ${pctOf(lo.signups, lo.visits)} of ${lo.visits}.`);
  }
  const keep = rows.filter((r) => r.joined >= 5).sort((a, b) => b.stayed / b.joined - a.stayed / a.joined)[0];
  if (keep && keep.stayed) add("idea", `Students from ${keep.name} are the most likely to come back. Worth more effort than a source that only brings sign-ups.`, `${keep.stayed} of ${keep.joined} students who joined from there used it on more than one day.`);
  const tagged = Object.keys(sSrc).some((k) => !/^(Direct|Google search|Other search)$/.test(k) && !k.includes("."));
  if (!tagged) add("idea", "Tag the links you post, so each channel gets credit by name.", `Add ?utm_source=tiktok (or instagram, discord, a teacher's name) to the link. Right now ${pctOf(sSrc.Direct || 0, signups)} of sign-ups have no source.`);
  // Audience: grade, Ontario, subjects.
  const grades = Object.entries(d.grades || {}).sort((a, b) => b[1] - a[1]), gTotal = grades.reduce((a, [, v]) => a + v, 0);
  const subjects = Object.entries(d.subjects || {}).filter(([k]) => k !== "Other").sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (gTotal >= 3) {
    const g = grades.slice(0, 2).map(([k]) => (k === "college" ? "college" : k === "other" ? "other" : `Grade ${k}`));
    add("idea", `Aim at ${g.join(" and ")} students${subjects.length ? `, with ${subjects.map(([k]) => k).join(", ")} as the example subjects` : ""}.`, `${grades.slice(0, 2).map(([k, v]) => `${k === "college" ? "College" : `Grade ${k}`}: ${pctOf(v, gTotal)}`).join(" · ")} of ${gTotal} students who set up${subjects.length ? `. Top subjects: ${subjects.map(([k, v]) => `${k} (${v})`).join(", ")}` : ""}.`);
  }
  const set = users.filter((u) => u.grade);
  const ossd = set.filter((u) => u.ossd).length;
  if (set.length >= 5 && ossd / set.length >= 0.3) add("idea", "Lead Ontario posts with KTAC mock exams: a large share of students are in Ontario high schools, and nobody else offers practice by achievement-chart category.", `${ossd} of ${set.length} students who set up picked Ontario high school (OSSD).`);
  // Device.
  const dev = d.acquisition?.signups?.dev || {}, devTotal = Object.values(dev).reduce((a, b) => a + b, 0);
  if (devTotal >= 5 && (dev.Phone || 0) / devTotal >= 0.5) add("idea", "Most students sign up on a phone. Make posts and the first screen work best as a phone screen recording, not a desktop screenshot.", `${dev.Phone} of ${devTotal} sign-ups were on a phone.`);
  // What to show off.
  const mau = d.monthActive || 0;
  const top = FEATURES.filter(([k]) => !["setup_done", "test_added", "result_added"].includes(k)).map(([k, name]) => ({ name, people: d.adoption?.[k] || 0 })).sort((a, b) => b.people - a.people)[0];
  if (top?.people && mau >= 5) add("good", `Show ${top.name.toLowerCase()} in your posts. It's what students actually use, so it's what will keep new ones.`, `${top.people} of ${mau} active students used it in ${P} days.`);
  if (slots?.length) {
    const s = slots[0];
    add("idea", `Post on ${DAYS[s.d]} around ${hourName((s.h + 23) % 24)}, an hour before the busiest time, and send reminders then too.`, `${s.v} app opens on ${DAYS[s.d]} between ${hourName(s.h)} and ${hourName((s.h + 1) % 24)}, the busiest hour in ${P} days.`);
  }
  // People to ask for a quote or a referral.
  const fans = users.filter((u) => u.days >= 3).sort((a, b) => score(b) - score(a)).slice(0, 3);
  if (fans.length) add("idea", "Ask your most active students for a short quote or to share it with a friend: they're your best ads.", fans.map((u) => `${u.name || u.email} (${u.days} days, ${score(u)} things done)`).join(" · "));
  if (!signups && !visits) add("note", "No first visits or sign-ups with a source yet. They're counted from this version on.", "Sources are worked out from the link a visitor arrives on.");
  return out;
}
const score = (u) => u.sets + u.tutor + u.practice + u.exams + u.games;

// Sources: first visits and sign-ups in the period (counted by the server), and how many of the
// students who joined from each have come back on another day (from the accounts list).
function sourceRows(d, users) {
  const vSrc = d.acquisition?.visits?.src || {}, sSrc = d.acquisition?.signups?.src || {};
  const since = d.days[0].date;
  const joined = {}, stayed = {};
  for (const u of users) {
    if (!u.first || u.first < since) continue;
    joined[u.source] = (joined[u.source] || 0) + 1;
    if (u.days >= 2) stayed[u.source] = (stayed[u.source] || 0) + 1;
  }
  const names = new Set([...Object.keys(vSrc), ...Object.keys(sSrc), ...Object.keys(joined)]);
  names.delete("Unknown");
  return [...names].map((name) => ({ name, visits: vSrc[name] || 0, signups: sSrc[name] || 0, joined: joined[name] || 0, stayed: stayed[name] || 0 }));
}

const pct = (r) => (r == null ? "Not yet" : `${Math.round(r * 100)}%`);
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
  block("Marks after using it", m.avgChange == null ? "Not yet" : `${m.avgChange >= 0 ? "+" : ""}${m.avgChange.toFixed(1)} points`, "The average change from a student's previous mark to their next one in the same subject. Self-reported.",
    m.pairs ? `${m.pairs} pairs of marks: ${m.up} went up, ${m.down} went down` : "Needs students with two marks in one subject", m.avgChange == null ? undefined : m.avgChange >= 0);
  block("Studying, not just playing", pct(k.studyShare.rate), "Of everything finished in 30 days, the share that was lessons, practice or mock exams rather than games.",
    `${k.studyShare.study} study sessions, ${k.studyShare.games} game rounds`);
}

// An up or down arrow with the change against the period before. The direction is in words for screen readers.
function delta(now, before, { invert = false } = {}) {
  const span = el("span", "ad-delta");
  if (before == null) { span.textContent = "no earlier period to compare"; return span; }
  if (!before) { span.textContent = now ? "none the period before" : "–"; return span; }
  const change = (now - before) / before, up = change > 0;
  if (Math.abs(change) < 0.005) { span.textContent = "no change"; return span; }
  span.classList.add(up !== invert ? "is-up" : "is-down");
  const icon = svg("svg", { viewBox: "0 0 10 10", "aria-hidden": "true" });
  icon.append(svg("path", { d: up ? "M5 1 9 8H1z" : "M5 9 1 2h8z", fill: "currentColor" }));
  span.append(icon, `${Math.round(Math.abs(change) * 100)}% ${up ? "up" : "down"}`);
  return span;
}

function status(u) {
  if (!u.last) return ["none", "Signed in, nothing saved"];
  const since = daysSince(u.last), age = daysSince(u.first);
  if (age <= 7) return ["new", "New"];
  if (since <= 7) return ["active", "Active"];
  if (since <= 21) return ["quiet", "Going quiet"];
  return ["gone", "Inactive"];
}
const VIA = { google: "Google", email: "Email", microsoft: "Microsoft" };
const PROVIDER = VIA;
const GRADE = (g) => (!g ? "" : g === "college" ? "College" : g === "other" ? "Other" : `Gr ${g}`);
const users = { all: [], q: "", f: "all", loaded: false };
function renderUsers() {
  const q = users.q.trim().toLowerCase();
  const rows = users.all.filter((u) => {
    if (users.f !== "all" && status(u)[0] !== users.f) return false;
    return !q || [u.email, u.name, u.source, u.campaign].some((v) => String(v || "").toLowerCase().includes(q));
  });
  const num = (key, label) => ({ key, label, num: true });
  table($("ad-users"), [
    { key: "email", label: "Student", text: true, cell: (u) => { const w = el("div", "ad-who"); const a = el("a", "", u.email || "(no email)"); if (u.email) a.href = `mailto:${u.email}`; w.append(a, el("span", "", [u.name, PROVIDER[u.provider] || u.provider].filter(Boolean).join(" · "))); return w; } },
    { key: "status", label: "Status", text: true, sortValue: (u) => ({ new: 0, active: 1, quiet: 2, gone: 3, none: 4 })[status(u)[0]], cell: (u) => { const [k, w] = status(u); return el("span", `ad-status is-${k}`, w); } },
    { key: "last", label: "Last active", text: true, cell: (u) => { if (!u.last) return "–"; if (!u.fromSaved) return shortDay(u.last); const w = el("span", "ad-saved", shortDay(u.last)); w.title = "From their saved study data: they haven't been back since per-student tracking began on December 8."; return w; } },
    { key: "first", label: "Joined", text: true, cell: (u) => (u.first ? shortDay(u.first) : "–") },
    num("days", "Days active"),
    { key: "source", label: "Source", text: true, cell: (u) => [u.source, u.campaign].filter(Boolean).join(" · ") || "–" },
    { key: "grade", label: "Grade", text: true, cell: (u) => [GRADE(u.grade), u.ossd ? "OSSD" : ""].filter(Boolean).join(" · ") || "–" },
    { key: "device", label: "Device", text: true, cell: (u) => [u.platform === "Android app" ? "App" : "", u.device].filter(Boolean).join(" · ") || "–" },
    num("sets", "Sets made"), num("tutor", "Tutor"), num("practice", "Practice"), num("exams", "Exams"), num("games", "Games"), num("opens", "Opens"),
    { key: "plan", label: "Plan", text: true, cell: (u) => el("span", `ad-pill is-${u.plan}`, u.plan === "premium" ? "Premium" : "Free") },
    { key: "act", label: "", text: true, sortValue: () => 0, cell: (u) => {
      const b = el("button", "ad-link", "Change plan");
      b.type = "button";
      b.addEventListener("click", () => { $("ad-email").value = u.email; $("ad-plan-pick").value = u.plan === "premium" ? "free" : "premium"; $("plans").scrollIntoView({ behavior: "smooth", block: "start" }); $("ad-email").focus({ preventScroll: true }); });
      return b;
    } },
  ], rows, {
    sort: users.sort || { key: "last", dir: "desc" }, limit: 50, onSort: (sort) => { users.sort = sort; },
    empty: !users.loaded ? "Loading…" : users.all.length ? "No students match." : "No accounts yet.",
    onCount: (shown, total, more) => {
      $("ad-acct-count").textContent = users.loaded ? `${fmt(total)}${total !== users.all.length ? ` of ${fmt(users.all.length)}` : " total"}` : "";
      const btn = $("ad-acct-more");
      btn.hidden = shown >= total;
      btn.onclick = more;
    },
  });
}

const VIEW_NAMES = { home: "Home", learn: "Learn (AI tutor)", practice: "Practice", assess: "Assess (mock exams)", progress: "Progress", create: "New study set", study: "A study set", library: "Library" };
const CLICK_LABELS = { new_set: "New study set", make_set: "Make study set", attach_file: "Attach a file", speak: "Speak notes", try_example: "Try an example set", tutor_start: "Start the tutor", tutor_lost: "“I'm lost”",
  tutor_videos: "Tutor: Videos tab", find_videos: "Find videos", learn_chapter: "Learn by chapter", quick_practice: "Quick practice", practice_start: "Start practice", exam_start: "Start a mock exam", ktac: "KTAC section",
  prizes: "Prize counter", crew: "Crew", class: "Class", calendar: "Calendar", settings: "Settings" };
const LEVEL_WORD = { act: "Fix", watch: "Watch", good: "Working", idea: "Try", note: "Note" };
const findings = (host, list, empty) => {
  host.replaceChildren(...list.map((x) => { const li = el("li", `ad-insight is-${x.level}`); li.append(el("span", "ad-insight-tag", LEVEL_WORD[x.level]), el("p", "ad-insight-title", x.title), el("p", "ad-insight-why", x.why)); return li; }));
  if (!host.children.length) host.append(el("li", "ad-none", empty));
};

function render(d) {
  const n = (...names) => sumOver(d.days, names), P = d.period, prev = d.prev || { events: {} };
  const pn = (...names) => sumObj(prev.events, names);
  $("ad-range").textContent = `Production · ${shortDay(d.days[0].date)} – ${shortDay(d.days.at(-1).date)} · Toronto time`;

  // Headline figures.
  const tiles = $("ad-tiles");
  tiles.replaceChildren();
  const tile = (label, value, ...subs) => { const box = el("div", ""); box.append(el("dt", "", label), el("dd", "", String(value))); for (const s of subs) if (s) box.append(s instanceof Node ? s : el("span", "ad-sub", s)); tiles.append(box); };
  const signups = n("signup"), visits = n("visit"), studies = n(...STUDY);
  tile("Active students", fmt(d.active.period), delta(d.active.period, prev.active), `${d.active.today} today · ${d.active.week} in 7 days`);
  tile("New sign-ups", fmt(signups), delta(signups, pn("signup")), `${fmt(Math.max(0, d.totals.accounts || 0))} accounts in all`);
  tile("Visit to sign-up", visits ? pctOf(signups, visits) : "–", el("span", "ad-sub", `${fmt(visits)} first visits`), `${fmt(pn("visit"))} first visits the period before`);
  tile("Day-7 retention", pct(d.kpis.retention.d7.rate), el("span", "ad-sub", d.kpis.retention.d7.cohort ? `${d.kpis.retention.d7.back} of ${d.kpis.retention.d7.cohort} came back` : "No account is 7 days old yet"));
  tile("Study sessions", fmt(studies), delta(studies, pn(...STUDY)), "lessons, practice and mock exams");
  tile("App opens", fmt(n("open")), delta(n("open"), pn("open")), `${d.days.at(-1).events.open || 0} today`);
  tile("AI cost this month", `$${d.ai.monthUsd.toFixed(2)}`, `$${d.ai.todayUsd.toFixed(2)} today, of $${d.ai.dailyBudgetUsd.toFixed(2)} a day`);
  tile("AI cost per student", d.active.month ? `$${(d.ai.monthUsd / d.active.month).toFixed(3)}` : "–", "this month, per active student");
  lineChart($("ad-active"), d.days, [{ name: "Active students", color: COLOR.a, values: d.days.map((x) => x.active) }]);

  // When.
  const opens = d.hours?.opens || [], useOpens = opens.flat().some((v) => v > 0);
  const slots = heatmap($("ad-heat"), $("ad-heat-sum"), useOpens ? opens : (d.hours?.activity || Array.from({ length: 7 }, () => new Array(24).fill(0))), useOpens ? "app opens" : "things done", P);
  findings($("ad-insights"), insights(d, slots), "Nothing stands out yet.");

  // Growth and marketing.
  findings($("ad-market"), marketing(d, slots, users.all), "Not enough to go on yet.");
  lineChart($("ad-signups"), d.days, [
    { name: "First visits", color: COLOR.a, values: d.days.map((x) => x.events.visit || 0) },
    { name: "Sign-ups", color: COLOR.b, values: d.days.map((x) => x.events.signup || 0) },
  ]);
  const src = sourceRows(d, users.all), maxSignups = Math.max(1, ...src.map((r) => r.signups));
  table($("ad-sources"), [
    { key: "name", label: "Source", text: true },
    { key: "visits", label: "First visits", num: true },
    { key: "signups", label: "Sign-ups", num: true, cell: (r) => inbar(r.signups / maxSignups, fmt(r.signups)) },
    { key: "rate", label: "Signed up", num: true, sortValue: (r) => (r.visits ? r.signups / r.visits : -1), cell: (r) => (r.visits ? pctOf(r.signups, r.visits) : "–") },
    { key: "stayed", label: "Came back", num: true, sortValue: (r) => (r.joined ? r.stayed / r.joined : -1), cell: (r) => (r.joined ? `${r.stayed} of ${r.joined}` : "–") },
  ], src, { sort: { key: "signups", dir: "desc" }, empty: "No sources yet. They're counted from this version on." });
  const sg = d.acquisition?.signups || {};
  bars($("ad-via"), shareRows(Object.fromEntries(Object.entries(sg.via || {}).map(([k, v]) => [VIA[k] || k, v]))), { empty: "No sign-ups in this period yet." });
  bars($("ad-platform"), shareRows(sg.on), { empty: "No sign-ups in this period yet." });
  bars($("ad-device"), shareRows(sg.dev), { empty: "No sign-ups in this period yet." });
  const order = ["6", "7", "8", "9", "10", "11", "12", "college", "other"], gTotal = order.reduce((a, g) => a + (d.grades[g] || 0), 0);
  bars($("ad-grades"), order.filter((g) => d.grades[g]).map((g) => [g === "college" ? "College" : g === "other" ? "Other" : `Grade ${g}`, d.grades[g], `${d.grades[g]} · ${pctOf(d.grades[g], gTotal)}`]));
  const set = users.all.filter((u) => u.grade), ossd = set.filter((u) => u.ossd).length;
  $("ad-ossd-note").textContent = set.length ? `Picked when setting up, all time. ${ossd} of ${set.length} students with a grade on record are in Ontario high schools (OSSD).` : "Picked when setting up, all time.";
  bars($("ad-subjects"), Object.entries(d.subjects).sort((a, b) => b[1] - a[1]).slice(0, 12));
  lineChart($("ad-logins"), d.days, [
    { name: "App opens", color: COLOR.a, values: d.days.map((x) => x.events.open || 0) },
    { name: "Sign-ins", color: COLOR.b, values: d.days.map((x) => (x.events.signin || 0) + (x.events.signup || 0)) },
  ]);

  // What gets used.
  const mau = d.monthActive || d.active.period || 0;
  const feat = FEATURES.map(([key, name, events]) => { const people = d.adoption?.[key] || 0, uses = n(...events); return { key, name, people, share: mau ? people / mau : 0, uses, per: people ? uses / people : 0, prevUses: pn(...events) }; });
  table($("ad-feature-table"), [
    { key: "name", label: "Feature", text: true },
    { key: "people", label: "Students", num: true },
    { key: "share", label: "Of active students", num: true, cell: (r) => inbar(r.share, pctOf(r.people, mau)) },
    { key: "uses", label: "Uses", num: true },
    { key: "per", label: "Uses per student", num: true, cell: (r) => (r.people ? r.per.toFixed(1) : "–") },
    { key: "trend", label: `vs ${P} days before`, num: true, sortValue: (r) => (r.prevUses ? (r.uses - r.prevUses) / r.prevUses : r.uses ? 99 : 0), cell: (r) => delta(r.uses, r.prevUses) },
  ], feat, { sort: { key: "people", dir: "desc" } });
  lineChart($("ad-mix"), d.days, [
    { name: "Lessons, practice and mock exams", color: COLOR.a, values: d.days.map((x) => STUDY.reduce((s, k) => s + (x.events[k] || 0), 0)) },
    { name: "Game rounds", color: COLOR.b, values: d.days.map((x) => GAMES.reduce((s, k) => s + (x.events[k] || 0), 0)) },
  ]);
  const people = (k) => d.adoption?.[k] || 0;
  bars($("ad-views"), Object.entries(VIEW_NAMES).map(([k, name]) => [name, n(`view_${k}`), `${fmt(n(`view_${k}`))} · ${people(`view_${k}`)}`]).sort((a, b) => b[1] - a[1]));
  bars($("ad-clicks"), Object.entries(CLICK_LABELS).map(([k, name]) => [name, n(`click_${k}`), `${fmt(n(`click_${k}`))} · ${people(`click_${k}`)}`]).filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 12));

  // Retention.
  kpiBlocks(d.kpis);
  funnel($("ad-funnel"), d.funnel || {});

  // Students.
  renderUsers();
  $("ad-plan-note").textContent = `Premium isn't on sale ($${d.pricing.monthlyUsd} a month is the price being considered). This is for testing it: Free allows ${d.plans.free.sets} AI sets a day, Premium ${d.plans.premium.sets}. The account has to have signed in at least once.`;
}

let current = null, period = 30;
async function load() {
  const status = $("admin-status");
  let reply;
  try { reply = await api(null, `?days=${period}`); } catch { status.className = "status error"; status.textContent = "Couldn't reach the server. Check your connection and reload."; return false; }
  if (reply.status !== 200) { status.textContent = reply.status === 403 || reply.status === 401 ? "This page is for the developers." : (reply.data.error || "Something went wrong."); return false; }
  status.textContent = "";
  current = reply.data;
  return true;
}
// Accounts: every account that exists now, with its activity. Fetched separately so the charts
// never wait on it; the parts that use it (sources, campaign advice, OSSD share) redraw when it lands.
async function loadAccounts() {
  const res = await fetch("/api/admin?view=accounts", { headers: auth }).catch(() => null);
  const data = res?.ok ? await res.json().catch(() => null) : null;
  users.loaded = true;
  if (!data) { $("ad-users").replaceChildren(el("tbody", "")); $("ad-users").firstChild.append((() => { const tr = el("tr", ""); const td = el("td", "ad-none", "Couldn't load the students. Reload to try again."); tr.append(td); return tr; })()); return; }
  users.all = data.accounts || [];
  if (current) render(current);
}
async function start() {
  const status = $("admin-status");
  if (!session) { status.textContent = "This page is for the developers. Sign in to Cram Arcade first."; return; }
  if (!(await load())) return;
  $("admin-body").hidden = false;
  $("ad-period").hidden = false;
  render(current);
  loadAccounts();
  let width = innerWidth, timer = 0;
  addEventListener("resize", () => { if (innerWidth === width) return; width = innerWidth; clearTimeout(timer); timer = setTimeout(() => render(current), 150); });
  // The section links follow the scroll.
  const links = [...document.querySelectorAll(".ad-nav a")];
  const seen = new Map();
  const spy = new IntersectionObserver((entries) => {
    for (const e of entries) seen.set(e.target.id, e.isIntersecting);
    const on = links.find((a) => seen.get(a.hash.slice(1)));
    links.forEach((a) => { a.classList.toggle("is-on", a === on); if (a === on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  }, { rootMargin: "-25% 0px -65% 0px" });
  for (const a of links) spy.observe($(a.hash.slice(1)));
}

$("ad-period").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-days]");
  if (!b || Number(b.dataset.days) === period) return;
  period = Number(b.dataset.days);
  for (const x of $("ad-period").querySelectorAll("button")) x.setAttribute("aria-checked", String(x === b));
  document.body.setAttribute("aria-busy", "true");
  if (await load()) render(current);
  document.body.removeAttribute("aria-busy");
});
$("ad-acct-search").addEventListener("input", (e) => { users.q = e.target.value; renderUsers(); });
$("ad-acct-filter").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-f]");
  if (!b) return;
  users.f = b.dataset.f;
  for (const x of $("ad-acct-filter").querySelectorAll("button")) x.setAttribute("aria-checked", String(x === b));
  renderUsers();
});
$("ad-plan").addEventListener("submit", async (e) => {
  e.preventDefault();
  const status = $("ad-plan-status");
  status.className = "status";
  status.textContent = "Saving…";
  const reply = await api({ action: "plan", email: $("ad-email").value.trim(), plan: $("ad-plan-pick").value }).catch(() => ({ status: 0, data: {} }));
  if (reply.status === 200) { status.textContent = `Done. That account is now on ${reply.data.plan === "premium" ? "Premium" : "Free"}.`; loadAccounts(); }
  else { status.classList.add("error"); status.textContent = reply.data.error || "Couldn't save that. Try again."; }
});
// Where accounts live, and the one-time move from Redis to Postgres (on AWS or Supabase).
const STORE_ROWS = [["profile", "Accounts"], ["data", "Synced study data"], ["emailacct", "Email sign-ins"], ["acctmail", "Email lookups"], ["plan", "Plans set"], ["streak", "Streaks"], ["classes", "Classes"], ["crews", "Crews"]];
const AWS_SETTINGS = "CRAM_AWS_REGION, CRAM_AWS_DB_CLUSTER_ARN, CRAM_AWS_DB_SECRET_ARN, CRAM_AWS_ACCESS_KEY_ID and CRAM_AWS_SECRET_ACCESS_KEY";
function renderStore(st) {
  const note = $("ad-store-note"), table = $("ad-store-table"), go = $("ad-store-switch"), setup = $("ad-store-setup");
  const where = st.provider || "Postgres", aws = st.provider === "AWS";
  const ping = st.lastPing ? ` The daily check last ran ${new Date(st.lastPing).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}.` : "";
  table.hidden = !st.configured;
  table.querySelector("thead th:last-child").textContent = `In ${where}`;
  const done = st.mode === "supabase" && st.groups === "supabase";
  go.hidden = !(st.configured && st.reachable && st.schemaOk && !done);
  go.textContent = st.mode === "supabase" ? `Move classes and crews to ${where}` : `Copy everything and switch to ${where}`;
  setup.hidden = !(aws && (st.schemaMissing || (st.reachable && !st.schemaOk)));
  setup.textContent = st.schemaMissing ? "Create the tables on AWS" : "Update the tables on AWS";
  if (!st.configured) note.textContent = `Accounts are in Redis. No accounts database is connected: for AWS add ${AWS_SETTINGS} to the server's settings (or SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY for Supabase), then redeploy.`;
  else if (st.schemaMissing) note.textContent = "AWS is connected, and the database is empty. Press Create the tables (it takes a few seconds; if the database was asleep, up to half a minute).";
  else if (!st.reachable) note.textContent = aws
    ? `AWS is connected but didn't answer${st.error ? `: ${st.error}` : "."} Check the settings, that the cluster's Data API is on, and that its first database is called cram.`
    : `Supabase is connected but didn't answer${st.error ? `: ${st.error}` : "."} Check the two settings, and that db/schema.sql has been run in the SQL editor.`;
  else if (!st.schemaOk) note.textContent = aws
    ? "AWS is connected, but its tables are from an older copy of db/schema.sql. Press Update the tables (it's safe), then Check again."
    : "Supabase is connected, but its tables are from an older copy of db/schema.sql. Run the newest one in the SQL editor (it's safe to run again), then press Check again.";
  else if (done) note.textContent = `Accounts, classes and crews live in ${where}. Daily limits and usage counts stay in Redis. The old Redis copies are kept as a backup and are no longer updated.${ping}`;
  else if (st.mode === "supabase") note.textContent = `Accounts live in ${where}. Classes and crews are still in Redis: the button moves them too.`;
  else note.textContent = `${where} is connected and ready. Accounts, classes and crews are still in Redis. The button copies everything across, checks the counts, then switches. It takes a few seconds and can't be undone from here. Best done when nobody is studying.`;
  table.querySelector("tbody").replaceChildren(...STORE_ROWS.map(([k, label]) => {
    const tr = el("tr", "");
    tr.append(el("th", "", label), el("td", "", fmt(st.redis?.[k])), el("td", "", st.supabase ? fmt(st.supabase[k]) : "–"));
    tr.firstChild.scope = "row";
    return tr;
  }));
}
$("ad-store-setup").addEventListener("click", async () => {
  const status = $("ad-store-status"), setup = $("ad-store-setup");
  setup.disabled = true; status.className = "status"; status.textContent = "Making the tables… (up to half a minute if the database was asleep)";
  const reply = await api({ action: "store-setup" }).catch(() => ({ status: 0, data: {} }));
  setup.disabled = false;
  if (reply.status === 200) { renderStore(reply.data); status.textContent = `Done: ${fmt(reply.data.statements)} steps ran. The tables are ready.`; }
  else { status.classList.add("error"); status.textContent = reply.data.error || "The tables weren't made. Nothing was changed; try again."; }
});
async function loadStore() {
  const reply = await api(null, "?view=store").catch(() => ({ status: 0, data: {} }));
  if (reply.status === 200) renderStore(reply.data); else $("ad-store-note").textContent = "Couldn't check the storage. Try again.";
}
$("ad-store-check").addEventListener("click", async () => {
  const status = $("ad-store-status");
  status.className = "status"; status.textContent = "";
  await loadStore();
  // Once switched, checking also sweeps up anything still only in Redis. It is safe to repeat.
  if (!$("ad-store-table").hidden && $("ad-store-switch").hidden && /^Accounts, classes and crews live in/.test($("ad-store-note").textContent)) {
    const again = await api({ action: "store-catchup" }).catch(() => ({ status: 0, data: {} }));
    if (again.status === 200) { renderStore(again.data); status.textContent = "Checked. Nothing is left behind in Redis."; }
  }
});
$("ad-store-switch").addEventListener("click", async () => {
  const status = $("ad-store-status"), go = $("ad-store-switch");
  if (go.dataset.armed !== "yes") { go.dataset.armed = "yes"; go.textContent = "Yes, copy and switch now"; status.className = "status"; status.textContent = "This moves accounts, classes and crews out of Redis for good. Press again to confirm."; return; }
  go.disabled = true; status.className = "status"; status.textContent = "Copying…";
  const reply = await api({ action: "store-switch" }).catch(() => ({ status: 0, data: {} }));
  go.disabled = false; go.dataset.armed = "";
  if (reply.status === 200) {
    renderStore(reply.data);
    const c = reply.data.copied || {};
    status.textContent = reply.data.already ? "Already switched." : `Switched: ${fmt(c.profile)} accounts, ${fmt(c.classes)} classes and ${fmt(c.crews)} crews copied. Checking for stragglers in a few seconds…`;
    // Other servers may write to Redis for a few more seconds; sweep up after them once they've noticed.
    if (!reply.data.already) setTimeout(async () => {
      const again = await api({ action: "store-catchup" }).catch(() => ({ status: 0, data: {} }));
      if (again.status === 200) { renderStore(again.data); status.textContent = "Done. Everything has moved, and nothing was left behind."; }
      else { status.classList.add("error"); status.textContent = "Switched, but the final check didn't run. Press Check again in a minute; nothing is lost."; }
    }, 12_000);
  }
  else { status.classList.add("error"); status.textContent = reply.data.error || "The switch didn't happen. Nothing was changed."; }
});
loadStore();

const save = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const a = el("a", "");
  a.href = url; a.download = name;
  document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
};
// The daily totals are fetched with the sign-in (a plain link wouldn't carry it), then saved.
$("ad-csv").addEventListener("click", async () => {
  const res = await fetch("/api/admin?format=csv", { headers: auth });
  if (!res.ok) return;
  save(await res.blob(), (res.headers.get("content-disposition") || "").match(/filename="([^"]+)"/)?.[1] || "cram-arcade-usage.csv");
});
// A cell starting with = + - @ would run as a formula in a spreadsheet, so it gets a ' in front.
const csvCell = (v) => { let t = String(v ?? ""); if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; return `"${t.replace(/"/g, '""')}"`; };
$("ad-acct-csv").addEventListener("click", () => {
  const cols = ["name", "email", "provider", "plan", "first", "last", "days", "source", "campaign", "platform", "device", "grade", "ossd", "sets", "tutor", "practice", "exams", "games", "opens"];
  const lines = [cols.join(","), ...users.all.map((u) => cols.map((c) => csvCell(c === "provider" ? PROVIDER[u.provider] || u.provider : c === "ossd" ? (u.ossd ? "yes" : "") : u[c])).join(","))];
  save(new Blob([lines.join("\n") + "\n"], { type: "text/csv" }), `cram-arcade-students-${todayIso()}.csv`);
});
start();
