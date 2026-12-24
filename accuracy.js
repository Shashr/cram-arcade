// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// The public accuracy page: shows the published test result, or says there isn't one yet.
(async () => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const API = window.Capacitor?.isNativePlatform?.() ? "https://cram-arcade.vercel.app" : "";
  const pct = (x) => `${Math.floor(x * 100 + 1e-9)}%`; // rounded down, so it never claims more than it scored
  const up = (x) => `${Math.min(100, Math.ceil(x * 100 - 1e-9))}%`;
  const day = (ms) => new Date(ms).toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" });
  const box = $("acc-result");
  let a;
  try {
    const res = await fetch(`${API}/api/quality`);
    if (!res.ok) throw new Error();
    a = (await res.json()).accuracy;
  } catch {
    box.replaceChildren(el("p", "", "Couldn't load the latest result. Check your connection and refresh the page."));
    return;
  }
  if (!a) {
    box.replaceChildren(el("strong", "acc-none", "No result yet"), el("p", "", "We haven't published a test yet, and we won't guess. The percentage will appear here once a full test is finished and checked, with how many answers it's based on."));
    return;
  }
  box.classList.add("has-result");
  const text = el("div", "acc-says");
  text.append(
    el("p", "acc-main", `of the ${a.n} AI-written answers we tested on ${day(a.at)} were right.`),
    el("p", "", `The real figure is likely between ${pct(a.low)} and ${up(a.high)}.${a.cards ? ` Flashcards were checked separately: ${pct(a.cards.share)} of ${a.cards.n} were right.` : ""}`),
  );
  box.replaceChildren(el("p", "acc-number", pct(a.share)), text);
  if (!a.current) box.append(el("p", "acc-old", "We've changed the AI since this test, so this result is out of date. A new test is needed."));

  // One row a subject: a line for the likely range and a dot for the score, on a shared scale.
  const rows = [...a.subjects].sort((x, y) => y.share - x.share);
  const from = Math.max(0, Math.floor((Math.min(...rows.map((r) => r.low)) * 100 - 1) / 10) * 10), at = (x) => ((x * 100 - from) / (100 - from)) * 100;
  const chart = $("acc-chart");
  for (const r of rows) {
    const row = el("div", "acc-row"), track = el("span", "acc-track"), range = el("i", "acc-range"), dot = el("b", "acc-dot");
    range.style.left = `${at(r.low)}%`; range.style.width = `${at(r.high) - at(r.low)}%`;
    dot.style.left = `${at(r.share)}%`;
    track.append(range, dot);
    track.setAttribute("aria-hidden", "true");
    const value = el("span", "acc-value");
    value.append(el("strong", "", pct(r.share)), el("small", "", ` of ${r.n}`));
    row.title = `${r.name}: ${pct(r.share)} of ${r.n} answers, likely between ${pct(r.low)} and ${up(r.high)}`;
    row.append(el("span", "acc-name", r.name), track, value);
    chart.append(row);
  }
  const scale = el("div", "acc-row acc-scale"), ticks = el("span", "acc-ticks");
  ticks.append(el("span", "", `${from}%`), el("span", "", "100%"));
  scale.setAttribute("aria-hidden", "true");
  scale.append(el("span", ""), ticks, el("span", ""));
  chart.append(scale);
  $("acc-subjects").hidden = false;
})();
