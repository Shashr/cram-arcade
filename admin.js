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
function bars(host, rows) {
  host.replaceChildren();
  const top = Math.max(1, ...rows.map((r) => r[1]));
  if (!rows.some((r) => r[1] > 0)) { host.append(el("p", "ad-none", "Nothing yet.")); return; }
  for (const [label, value] of rows) {
    const row = el("div", "ad-bar");
    const bar = el("i", "");
    bar.style.width = `${(value / top) * 100}%`;
    const track = el("span", "");
    track.append(bar);
    row.append(el("span", "", label), track, el("b", "", String(value)));
    host.append(row);
  }
}

function render(d) {
  const tiles = $("ad-tiles");
  const tile = (value, label, sub) => { const box = el("div", ""); box.append(el("dd", "", String(value)), el("dt", "", label)); if (sub) box.append(el("span", "ad-sub", sub)); tiles.append(box); };
  tiles.replaceChildren();
  tile(Math.max(0, d.totals.accounts || 0), "Accounts", "since counting began");
  tile(d.active.today, "Active today");
  tile(d.active.week, "Active in 7 days");
  tile(d.active.month, "Active in 30 days");
  tile(`$${d.ai.todayUsd.toFixed(2)}`, "AI cost today", `of $${d.ai.dailyBudgetUsd.toFixed(2)} a day; $${d.ai.monthUsd.toFixed(2)} of $${d.ai.monthlyBudgetUsd.toFixed(2)} this month`);

  lineChart($("ad-active"), d.days, [{ name: "Active accounts", color: COLOR.a, values: d.days.map((x) => x.active) }]);
  lineChart($("ad-mix"), d.days, [
    { name: "Lessons, practice and mock exams", color: COLOR.a, values: d.days.map((x) => STUDY.reduce((n, k) => n + (x.events[k] || 0), 0)) },
    { name: "Game rounds", color: COLOR.b, values: d.days.map((x) => GAMES.reduce((n, k) => n + (x.events[k] || 0), 0)) },
  ]);
  const n = (...names) => sumOver(d.days, names);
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
  let width = innerWidth, timer = 0;
  addEventListener("resize", () => { if (innerWidth === width) return; width = innerWidth; clearTimeout(timer); timer = setTimeout(() => render(reply.data), 150); });
}
$("ad-plan").addEventListener("submit", async (e) => {
  e.preventDefault();
  const status = $("ad-plan-status");
  status.className = "status";
  status.textContent = "Saving…";
  const reply = await api({ action: "plan", email: $("ad-email").value.trim(), plan: $("ad-plan-pick").value }).catch(() => ({ status: 0, data: {} }));
  if (reply.status === 200) status.textContent = `Done. That account is now on ${reply.data.plan === "premium" ? "Premium" : "Free"}.`;
  else { status.classList.add("error"); status.textContent = reply.data.error || "Couldn't save that. Try again."; }
});
start();
