// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// The developers' answer checks: run the accuracy test, settle disagreements, read students'
// reports, and look up what wrote a set. Like admin.js this file is public and holds no data:
// the server decides who may see anything (api/quality.js).
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
let session = "";
try { session = localStorage.getItem("cram-session") || ""; } catch { /* storage blocked */ }
async function api(body, query = "") {
  try {
    const res = await fetch(`/api/quality${query}`, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", authorization: `Bearer ${session}` }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, data: await res.json().catch(() => ({})) };
  } catch { return { status: 0, data: { error: "Couldn't reach the server. Check your connection." } }; }
}
const pct = (x) => `${(Math.floor(x * 1000 + 1e-9) / 10).toFixed(1).replace(/\.0$/, "")}%`;
const range = (s) => `${Math.floor(s.low * 100)}–${Math.ceil(s.high * 100)}%`;
const money = (n) => `$${n.toFixed(2)}`;
const day = (ms) => new Date(ms).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
const when = (ms) => new Date(ms).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const modelName = (id) => String(id || "unknown").replace(/-\d{8}$/, "").replace(/-(\d+)-(\d+)$/, " $1.$2").replace(/-/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase());
const say = (id, text, bad = false) => { $(id).className = bad ? "status error" : "status"; $(id).textContent = text; };
function button(cls, text, fn) { const b = el("button", cls, text); b.type = "button"; b.addEventListener("click", fn); return b; }
function fillTable(host, heads, rows, empty) {
  const tr = el("tr", "");
  heads.forEach((h, i) => { const th = el("th", i === 0 || h.text ? "is-text" : "", h.label ?? h); th.scope = "col"; tr.append(th); });
  const head = el("thead", ""), body = el("tbody", "");
  head.append(tr);
  for (const row of rows) { const r = el("tr", ""); row.forEach((c, i) => { const td = el("td", i === 0 || heads[i].text ? "is-text" : ""); td.append(c instanceof Node ? c : document.createTextNode(c)); r.append(td); }); body.append(r); }
  if (!rows.length) { const r = el("tr", ""), td = el("td", "is-text ad-none", empty); td.colSpan = heads.length; r.append(td); body.append(r); }
  host.replaceChildren(head, body);
}
function radios(id, onPick) {
  $(id).querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    $(id).querySelectorAll("button").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
    onPick(b.dataset.f);
  }));
}

/* ---------- The accuracy test ---------- */
const PARALLEL = 3; // cases being made and checked at once
let info = null, open = null, running = false, reviewShow = "todo", at = 0;

async function loadRuns() {
  const { status, data } = await api(null, "?view=runs");
  if (status !== 200) return { status, data };
  info = data;
  // Once a run has finished, its real cost per case gives a better estimate than ours.
  const last = info.runs.find((r) => r.complete && r.costUsd > 0);
  const cost = (n) => (last ? `about ${money((last.costUsd / last.cases) * n)}, going by your last run` : `roughly ${n > 10 ? "$2 to $5" : "$0.30 to $1"} (an estimate until you've run one)`);
  $("ck-quick-note").textContent = `${info.sizes.quick} cases, one for each subject, about 80 answers. Costs ${cost(info.sizes.quick)}. Too small to publish, but good for a first look or after changing a prompt.`;
  $("ck-full-note").textContent = `${info.sizes.full} cases, about 450 answers. Costs ${cost(info.sizes.full)}. This is the one you can publish.`;
  const p = info.published;
  $("ck-public").textContent = !p ? "Nothing is published yet, so students see no percentage."
    : `Students see ${pct(p.share)} of ${p.n} answers, tested ${day(p.at)}.${p.current ? "" : " The model or instructions have changed since, so the page calls it out of date. Run a new full test."}`;
  $("ck-public").classList.toggle("is-old", Boolean(p && !p.current));
  $("ck-runs-block").hidden = !info.runs.length;
  fillTable($("ck-runs"), [{ label: "Started" }, { label: "Size", text: true }, { label: "Wrote the answers", text: true }, "Cases", "Answers", "Right", "To check", "Cost", ""], info.runs.map((r) => [
    when(r.at), r.size === "full" ? "Full" : "Quick", `${modelName(r.model)}, ${r.setPrompt}`, `${r.done} of ${r.cases}`, String(r.n), r.n ? `${pct(r.share)} (${range(r)})` : "–", String(r.waiting), money(r.costUsd),
    button("link-btn", "Open", () => openRun(r.id, true)),
  ]), "No runs yet.");
  return { status, data };
}
async function openRun(id, scroll = false) {
  const { status, data } = await api(null, `?view=run&id=${encodeURIComponent(id)}`);
  if (status !== 200) { say("ck-run-status", data.error || "Couldn't open that run.", true); return; }
  open = data; at = 0;
  paintRun();
  if (scroll) $("ck-run").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
function paintRun() {
  const { run, cases, score, cards } = open, done = cases.filter((c) => c.done).length;
  $("ck-run").hidden = false;
  $("ck-run-title").textContent = `${run.size === "full" ? "Full test" : "Quick look"}, ${when(run.at)}`;
  $("ck-continue").hidden = open.complete || running;
  $("ck-continue").disabled = !run.current;
  $("ck-progress").hidden = open.complete;
  $("ck-progress").setAttribute("aria-valuemax", cases.length);
  $("ck-progress").setAttribute("aria-valuenow", done);
  $("ck-progress").firstElementChild.style.width = `${(done / cases.length) * 100}%`;
  $("ck-progress-text").textContent = open.complete
    ? `${modelName(run.model)} wrote the answers with instructions ${run.setPrompt} (sets) and ${run.practicePrompt} (practice). ${modelName(run.checker)} checked them.`
    : `${done} of ${cases.length} cases checked.${run.current ? running ? " Keep this page open." : "" : " The model or instructions have changed since this began, so it can't be finished."}`;
  const tile = (label, value, sub) => { const d = el("div", ""); d.append(el("dt", "", label), el("dd", "", value), el("span", "ad-sub", sub)); return d; };
  $("ck-tiles").replaceChildren(
    tile("Quiz and practice answers right", score.n ? pct(score.share) : "–", score.n ? (score.waiting ? `of ${score.n} so far. Disagreements count as wrong until you check them.` : `of ${score.n}, likely ${range(score)}`) : "nothing checked yet"),
    tile("The two AIs disagreed", String(score.disagreed), score.confirmedWrong ? `${score.confirmedWrong} confirmed wrong or unclear` : "none confirmed wrong yet"),
    tile("Hand-checked where they agreed", String(score.audited), score.auditWrong ? `${score.auditWrong} wrong anyway` : score.audited ? "none wrong so far" : "none checked yet"),
    tile("Flashcards right", cards.n ? pct(cards.share) : "–", cards.n ? `of ${cards.n}${cards.waiting ? `, ${cards.waiting} to check` : ""}` : "nothing checked yet"),
  );
  fillTable($("ck-subjects"), [{ label: "Subject" }, "Answers", "Right", "Likely range"], [...score.subjects].sort((a, b) => a.share - b.share).map((s) => [s.name, String(s.n), pct(s.share), range(s)]), "Nothing checked yet.");
  paintReview();
  const isLive = info?.published?.run === run.id;
  const why = !open.complete ? "This run has to finish before it can be published."
    : score.waiting ? `${score.waiting} answer${score.waiting === 1 ? "" : "s"} left to check before this can be published.`
      : score.n < open.minToPublish ? `It takes at least ${open.minToPublish} answers for a number worth showing. This run has ${score.n}.`
        : isLive ? "This is the result students see." : "Every check is done. Publishing puts this on the public accuracy page and on new sets.";
  $("ck-publish-note").textContent = why;
  $("ck-publish").hidden = isLive;
  $("ck-publish").disabled = !open.complete || score.waiting > 0 || score.n < open.minToPublish;
  $("ck-unpublish").hidden = !isLive;
}
const PROBLEM = { no_right_choice: "No choice is right", several_right: "More than one choice is right", cannot_tell: "Can't be answered as written" };
function paintReview() {
  const all = open.review, todo = all.filter((x) => !x.verdict), list = reviewShow === "todo" ? todo : all.filter((x) => x.verdict);
  $("ck-review").hidden = !all.length;
  $("ck-review-title").textContent = todo.length ? `${todo.length} to check` : "Every check is done";
  const box = $("ck-item");
  at = Math.max(0, Math.min(at, list.length - 1));
  const it = list[at];
  if (!it) { box.replaceChildren(el("p", "ad-none", reviewShow === "todo" ? (open.complete ? "Nothing left to check in this run." : "Nothing to check yet. More may appear as the run goes on.") : "Nothing checked yet.")); return; }
  const audit = it.result.agree;
  const where = el("p", "ck-where", `${at + 1} of ${list.length} · ${it.subject} · ${{ quiz: "Quiz question", practice: "Practice question", card: "Flashcard" }[it.made]}`);
  const why = el("p", `ck-why${audit ? " is-audit" : ""}`, audit ? "Random check: both AIs agree on this one. Is it really right?" : it.group === "cards" ? "The checker thinks this card may be wrong." : it.result.problem ? PROBLEM[it.result.problem] || "The checker found a problem with the question." : "The two AIs gave different answers.");
  const q = el("p", "ck-q", it.prompt);
  const body = [];
  if (it.options) {
    const theirs = /^\(?([A-D])/.exec(it.result.theirs.trim().toUpperCase())?.[1];
    const ol = el("ul", "ck-options");
    it.options.forEach((o, i) => {
      const L = "ABCD"[i], li = el("li", L === it.ours ? "is-ours" : "");
      li.append(el("b", "", L), el("span", "", o));
      if (L === it.ours) li.append(el("em", "", "Marked right"));
      if (L === theirs && L !== it.ours) li.append(el("em", "is-theirs", "Checker's answer"));
      ol.append(li);
    });
    body.push(ol);
  } else {
    const dl = el("dl", "ck-pair"), pair = (k, v) => { const d = el("div", ""); d.append(el("dt", "", k), el("dd", "", v)); dl.append(d); };
    pair(it.group === "cards" ? "The card's answer" : "Marked right", `${it.ours}${it.unit ? ` ${it.unit}` : ""}${it.accept?.length > 1 ? ` (also: ${it.accept.slice(1).join(", ")})` : ""}`);
    if (it.group !== "cards") pair("Checker's answer", it.result.theirs || "none");
    body.push(dl);
  }
  if (it.why) body.push(el("p", "ck-line", `What students are told: ${it.why}`));
  if (it.result.reason) body.push(el("p", "ck-line", `The checker says: ${it.result.reason}`));
  if (it.notes) { const d = el("details", "ck-notes"); d.append(el("summary", "", "The notes it was made from"), el("pre", "", it.notes)); body.push(d); }
  const verdict = (v, text, key) => { const b = button(`ck-verdict${it.verdict === v ? " is-on" : ""}`, "", () => judge(it, v)); b.dataset.v = v; b.append(el("span", "", text), el("kbd", "", key)); return b; };
  const acts = el("div", "ck-acts");
  acts.append(verdict("right", it.group === "cards" ? "The card is right" : "Our answer is right", "R"), verdict("wrong", it.group === "cards" ? "The card is wrong" : "Our answer is wrong", "W"), verdict("unclear", it.group === "cards" ? "Misleading" : "Bad question", "U"));
  const nav = el("div", "ck-nav");
  const back = button("link-btn", "Back", () => { at--; paintReview(); }), skip = button("link-btn", "Skip", () => { at++; paintReview(); });
  back.disabled = at === 0; skip.disabled = at >= list.length - 1;
  nav.append(back, skip, el("span", "ck-trace-id", it.trace || ""));
  box.replaceChildren(where, why, q, ...body, acts, nav);
}
async function judge(it, v) {
  const before = it.verdict;
  it.verdict = v; // shown straight away; put back if the server says no
  paintReview();
  $("ck-item").focus({ preventScroll: true });
  const { status, data } = await api({ action: "run-verdict", id: open.run.id, item: it.id, verdict: v });
  if (status !== 200) { it.verdict = before; say("ck-run-status", data.error || "That check wasn't saved. Try again.", true); paintReview(); return; }
  open.score = data.score; open.cards = data.cards;
  paintRun();
}
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input, textarea") || e.metaKey || e.ctrlKey || e.altKey || !$("ck-item").contains(document.activeElement)) return;
  const v = { r: "right", w: "wrong", u: "unclear" }[e.key.toLowerCase()];
  if (v) { e.preventDefault(); $("ck-item").querySelector(`[data-v="${v}"]`)?.click(); }
});
radios("ck-review-filter", (f) => { reviewShow = f; at = 0; paintReview(); });

// Works through the cases a few at a time. Each is saved on the server as it finishes, so closing
// the page loses nothing: Continue picks up what's left.
async function work(id) {
  if (running) return;
  running = true;
  await openRun(id);
  if (!open || open.run.id !== id) { running = false; return; }
  const queue = open.cases.filter((c) => !c.done).map((c) => c.id), problems = [];
  let stop = "", inRow = 0;
  say("ck-run-status", "Running. Keep this page open; it takes a few minutes.");
  const worker = async () => {
    while (queue.length && !stop) {
      const caseId = queue.shift();
      const { status, data } = await api({ action: "run-step", id, case: caseId });
      if (status === 200) inRow = 0;
      else if (data.budget || [401, 403, 503].includes(status) || (status === 409 && !data.busy)) stop = data.error;
      else { problems.push(data.error || "A case didn't finish."); if (++inRow >= 3) stop = `Stopped after three problems in a row. The last one: ${problems.at(-1)}`; }
      const keep = at;
      if (open?.run.id === id) { await openRun(id); at = keep; paintReview(); }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  running = false;
  await loadRuns();
  await openRun(id);
  if (stop) say("ck-run-status", stop, true);
  else if (problems.length) say("ck-run-status", `${problems.length} case${problems.length === 1 ? "" : "s"} didn't finish. Press Continue to try again. ${problems[0]}`, true);
  else say("ck-run-status", open.score.waiting ? `Finished. ${open.score.waiting} answer${open.score.waiting === 1 ? "" : "s"} need you to check them below.` : "Finished.");
}
// It spends money, so it asks twice.
function armed(id, first, second, go) {
  const b = $(id);
  let on = false, timer;
  b.addEventListener("click", () => {
    if (running) { say("ck-run-status", "A test is already running."); return; }
    if (!on) { on = true; b.textContent = second; timer = setTimeout(() => { on = false; b.textContent = first; }, 6000); return; }
    clearTimeout(timer); on = false; b.textContent = first; go();
  });
}
async function start(size) {
  say("ck-run-status", "Starting…");
  const { status, data } = await api({ action: "run-start", size });
  if (status !== 200) { say("ck-run-status", data.error || "Couldn't start.", true); return; }
  await work(data.run.id);
}
armed("ck-quick", "Run a quick look", "Yes, spend it and run", () => start("quick"));
armed("ck-full", "Run the full test", "Yes, spend it and run", () => start("full"));
$("ck-continue").addEventListener("click", () => work(open.run.id));
armed("ck-publish", "Publish this result", "Yes, show it to students", async () => {
  const { status, data } = await api({ action: "publish", id: open.run.id });
  if (status !== 200) { say("ck-run-status", data.error || "Couldn't publish that.", true); return; }
  await loadRuns(); paintRun(); say("ck-run-status", "Published. New sets show it within five minutes.");
});
$("ck-unpublish").addEventListener("click", async () => {
  const { status, data } = await api({ action: "unpublish", id: open.run.id });
  if (status !== 200) { say("ck-run-status", data.error || "Couldn't take it down.", true); return; }
  await loadRuns(); paintRun(); say("ck-run-status", "Taken down. Students see no percentage now.");
});
window.addEventListener("beforeunload", (e) => { if (running) e.preventDefault(); });

/* ---------- The tutor test ----------
   The lessons run in a tab of their own (tutor-test.js); this only starts them and shows what came back. */
let tutorInfo = null, tutorRun = null;
const testAddress = (id) => `/?tutor-test=${id}#learn`;
async function loadTutorRuns() {
  const { status, data } = await api(null, "?view=tutor-runs");
  if (status !== 200) { say("tt-status", data.error || "Couldn't load the tutor's tests.", true); return; }
  tutorInfo = data;
  const last = data.runs.find((r) => r.done === r.lessons && r.costUsd > 0), cost = (n) => (last ? `about ${money((last.costUsd / last.lessons) * n)}, going by your last run` : `roughly ${n > 10 ? "$0.60 to $2" : "$0.20 to $0.70"} (an estimate until you've run one)`);
  $("tt-quick-note").textContent = `${data.sizes.quick} lessons, about 8 minutes. Checking them costs ${cost(data.sizes.quick)}.`;
  $("tt-full-note").textContent = `${data.sizes.full} lessons, about 25 minutes. Checking them costs ${cost(data.sizes.full)}.`;
  $("tt-runs-block").hidden = !data.runs.length;
  fillTable($("tt-runs"), [{ label: "Started" }, { label: "Size", text: true }, { label: "Tutor", text: true }, "Lessons", "Nothing wrong", "To check", "Cost", ""], data.runs.map((r) => [
    when(r.at), r.size === "full" ? "Full" : "Quick", `${r.model}, ${r.prompt}${r.build ? `, build ${r.build}` : ""}`, `${r.done} of ${r.lessons}`, r.n ? `${r.good} of ${r.n}` : "–", String(r.waiting), money(r.costUsd), button("link-btn", "Open", () => openTutorRun(r.id, true)),
  ]), "No runs yet.");
}
async function openTutorRun(id, scroll = false) {
  const { status, data } = await api(null, `?view=tutor-run&id=${encodeURIComponent(id)}`);
  if (status !== 200) { say("tt-status", data.error || "Couldn't open that run.", true); return; }
  tutorRun = data;
  paintTutorRun();
  if (scroll) $("tt-run").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
function paintTutorRun() {
  const { run, lessons, score: s } = tutorRun, done = lessons.filter((l) => l.done).length;
  $("tt-run").hidden = false;
  $("tt-title").textContent = `${run.size === "full" ? "Full test" : "Quick look"}, ${when(run.at)}`;
  $("tt-about").textContent = `${done} of ${lessons.length} lessons checked. Tutor: ${run.model}, instructions ${run.prompt}${run.build ? `, build ${run.build}` : ""}.${run.current ? "" : " The tutor has changed since."}`;
  $("tt-continue").hidden = done === lessons.length || !run.current;
  $("tt-continue").href = testAddress(run.id);
  const tile = (label, value, sub) => { const d = el("div", ""); d.append(el("dt", "", label), el("dd", "", value), el("span", "ad-sub", sub)); return d; };
  $("tt-tiles").replaceChildren(
    tile("Lessons with nothing wrong", s.n ? `${s.good} of ${s.n}` : "–", s.n ? (s.waiting ? `${s.waiting} problem${s.waiting === 1 ? "" : "s"} still to check, counted as real until then` : `the real rate is likely ${range(s)}`) : "nothing checked yet"),
    tile("Drawings the app refused", s.draws ? `${s.refused} of ${s.draws}` : "–", "the tutor got the details wrong, so nothing was shown"),
    tile("Talked before drawing", s.withBoard ? `${s.talkedFirst} of ${s.withBoard}` : "–", "answers where the talking started before anything was on the board"),
    tile("Reminders and rescues", s.n ? String(s.nudges + s.backup) : "–", s.n ? `${s.nudges} reminders, ${s.backup} drawn by the app instead.${s.held ? ` ${s.held} times the app kept something from being heard.` : ""} First word after ${s.firstWordMs != null ? `${(s.firstWordMs / 1000).toFixed(1)} s` : "–"}` : ""),
  );
  paintTypes();
  $("tt-lessons").replaceChildren(...lessons.map(lessonRow));
}
function paintTypes() {
  const s = tutorRun.score, host = $("tt-types");
  host.replaceChildren(...(s.types.length ? s.types.map((t) => { const row = el("div", "ad-bar"), track = el("span", ""), bar = el("i", ""); bar.style.width = `${(t.lessons / s.n) * 100}%`; track.append(bar); row.append(el("span", "", t.name), track, el("b", "", `${t.lessons} of ${s.n} lessons`)); return row; }) : [el("p", "ad-none", s.n ? "No problems found." : "Nothing checked yet.")]));
}
function lessonRow(l) {
  const d = el("details", "tt-lesson"), sum = el("summary", ""), real = l.problems.filter((p) => p.verdict !== "not");
  sum.append(el("span", "tt-name", l.title), el("span", "tt-subject", l.subject), el("span", `tt-mark${!l.done ? "" : real.length ? " is-bad" : " is-good"}`, !l.done ? "Not checked" : real.length ? `${real.length} problem${real.length === 1 ? "" : "s"}` : "Nothing wrong"));
  d.append(sum);
  const body = el("div", "tt-body");
  if (l.summary) body.append(el("p", "ck-line", l.summary));
  for (const p of l.problems) {
    const box = el("div", `tt-problem${p.verdict === "not" ? " is-off" : ""}`);
    box.append(el("p", "ck-why", tutorRun.types[p.type] || "Problem"), el("p", "tt-quote", p.type === "said" || p.type === "board" || p.type === "gave-away" || p.type === "leak" ? `“${p.text}”` : p.text));
    if (p.why) box.append(el("p", "ck-line", p.type === "said" || p.type === "board" ? `What's true: ${p.why}` : p.why));
    if (p.sure) box.append(el("p", "ck-line", "Seen in the recording itself, not by the AI checker."));
    {
      const acts = el("div", "ck-acts"), v = (value, text) => button(`ck-verdict${p.verdict === value ? " is-on" : ""}`, text, async () => {
        const next = p.verdict === value ? "" : value, { status, data } = await api({ action: "tutor-verdict", id: tutorRun.run.id, problem: `${l.id}.${p.id}`, verdict: next });
        if (status !== 200) { say("tt-status", data.error || "That wasn't saved. Try again.", true); return; }
        p.verdict = next; tutorRun.score = data.score;
        const openNow = [...document.querySelectorAll("#tt-lessons details")].map((x) => x.open);
        paintTutorRun();
        [...document.querySelectorAll("#tt-lessons details")].forEach((x, i) => { x.open = openNow[i]; });
      });
      acts.append(v("real", "Real mistake"), v("not", "Not a mistake"));
      box.append(acts);
    }
    body.append(box);
  }
  if (l.teaching.length) { const ul = el("ul", "tt-teach"); for (const t of l.teaching) ul.append(el("li", "", t)); body.append(el("p", "ck-where", "How it taught (not counted as mistakes)"), ul); }
  if (l.facts) body.append(el("p", "ck-line", `Answer key: ${l.facts}`));
  if (l.transcript) { const t = el("details", "ck-notes"); t.append(el("summary", "", "Read the whole lesson"), el("pre", "", l.transcript)); body.append(t); }
  if (!l.done) body.append(el("p", "ck-line", l.transcript ? "Recorded, but not checked yet. Continue checks it." : "Not taught yet."));
  d.append(body);
  return d;
}
async function startTutor(size) {
  // Opened straight from the press, or the browser would block it as a pop-up. It gets its address once there's a run.
  const tab = window.open("", "_blank");
  const { status, data } = await api({ action: "tutor-start", size });
  if (status !== 200) { tab?.close(); say("tt-status", data.error || "Couldn't start.", true); return; }
  if (tab) tab.location = testAddress(data.run.id);
  await loadTutorRuns(); await openTutorRun(data.run.id);
  say("tt-status", tab ? "The lessons are running in the other tab. Keep it open and in front, then come back and press Refresh." : "Your browser blocked the new tab. Press Continue to open it.");
}
armed("tt-quick", "Run a quick look", "Yes, spend it and run", () => startTutor("quick"));
armed("tt-full", "Run the full test", "Yes, spend it and run", () => startTutor("full"));
$("tt-refresh").addEventListener("click", async () => { await loadTutorRuns(); if (tutorRun) await openTutorRun(tutorRun.run.id); });

/* ---------- Reports ---------- */
const REASON = { wrong: "The answer is wrong", several: "More than one choice is right", unclear: "Confusing or missing something", off_topic: "Not about the topic", other: "Something else" };
const MADE = { quiz: "Quiz question", card: "Flashcard", practice: "Practice question", help: "Quick help" };
let reports = [], repShow = "todo";
async function loadReports() {
  const { status, data } = await api(null, "?view=reports");
  if (status !== 200) { $("ck-reports").replaceChildren(el("p", "ad-none", data.error || "Couldn't load the reports.")); return; }
  reports = data.reports;
  paintReports();
}
const originText = (o) => (o ? `${modelName(o.model)}, instructions ${o.prompt}` : "");
function paintReports() {
  const todo = reports.filter((r) => !r.verdict), wrong = reports.filter((r) => r.verdict === "wrong");
  $("ck-rep-count").textContent = reports.length ? `${todo.length} to check, ${reports.length} in all` : "";
  const groups = {};
  for (const r of wrong) { const k = originText(r.origin) || "Made before sets had ids"; groups[k] = (groups[k] || 0) + 1; }
  $("ck-origins-block").hidden = !wrong.length;
  fillTable($("ck-origins"), [{ label: "Written by" }, "Confirmed wrong"], Object.entries(groups).sort((a, b) => b[1] - a[1]).map(([k, n]) => [k, String(n)]), "");
  const list = repShow === "todo" ? todo : repShow === "wrong" ? wrong : reports;
  $("ck-reports").replaceChildren(...(list.length ? list.slice(0, 100).map(reportCard) : [el("p", "ad-none", repShow === "todo" ? "No reports to check." : repShow === "wrong" ? "None confirmed wrong yet." : "No reports yet.")]));
}
function reportCard(r) {
  const card = el("article", "ck-item");
  const why = Object.entries(r.reasons).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${REASON[k] || k}${n > 1 ? ` (${n})` : ""}`).join(", ");
  card.append(el("p", "ck-where", [MADE[r.kind], when(r.at), r.count > 1 ? `reported ${r.count} times` : ""].filter(Boolean).join(" · ")), el("p", "ck-why", why), el("p", "ck-q", r.question));
  if (r.options) { const ul = el("ul", "ck-options"); r.options.forEach((o, i) => { const li = el("li", o === r.answer ? "is-ours" : ""); li.append(el("b", "", "ABCD"[i]), el("span", "", o)); if (o === r.answer) li.append(el("em", "", "Marked right")); ul.append(li); }); card.append(ul); }
  else card.append(el("p", "ck-line", `Answer given: ${r.answer}`));
  if (r.explanation) card.append(el("p", "ck-line", `What students are told: ${r.explanation}`));
  for (const n of r.notes) card.append(el("p", "ck-line ck-note", `“${n}”`));
  if (r.edited) card.append(el("p", "ck-line", "The student has edited this set, so the mistake may not be the AI's."));
  const acts = el("div", "ck-acts");
  const v = (value, text) => button(`ck-verdict${r.verdict === value ? " is-on" : ""}`, text, async () => {
    const next = r.verdict === value ? "" : value;
    const { status } = await api({ action: "report-verdict", id: r.id, verdict: next });
    if (status === 200) { r.verdict = next; paintReports(); }
  });
  acts.append(v("wrong", "It's wrong"), v("fine", "It's fine"));
  const nav = el("div", "ck-nav");
  nav.append(el("span", "ck-origin", r.origin ? `Written by ${originText(r.origin)}` : "Made before sets had ids"), el("span", "ck-trace-id", r.trace || ""));
  card.append(acts, nav);
  return card;
}
radios("ck-rep-filter", (f) => { repShow = f; paintReports(); });

/* ---------- Look up a set ---------- */
$("ck-trace-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = $("ck-trace-id").value.trim().toUpperCase(), out = $("ck-trace-out");
  const { status, data } = await api(null, `?view=trace&id=${encodeURIComponent(id)}`);
  const t = data.trace;
  if (status !== 200 || !t) { out.replaceChildren(el("p", "ad-none", status === 200 ? "No record of that id. Check it for typos. Records are kept for 400 days." : data.error || "Couldn't look that up.")); return; }
  const dl = el("dl", "ck-pair"), pair = (k, v) => { if (v == null || v === "") return; const d = el("div", ""); d.append(el("dt", "", k), el("dd", "", String(v))); dl.append(d); };
  pair("What it is", { S: "Study set", P: "Practice questions", Q: "Quick help answer" }[t.id[0]]);
  pair("Written by", `${modelName(t.model)} (${t.model})`);
  pair("Instructions", `${t.prompt}${info && [info.now.setPrompt, info.now.practicePrompt].includes(t.prompt) ? ", still in use" : ""}`);
  pair("Made", when(t.at));
  pair("Made from", { topic: "A topic", notes: "Typed notes", file: "A file", set: "A study set", question: "A question" }[t.from] || t.from);
  pair("Size", t.cards ? `${t.cards} cards, ${t.quiz} quiz questions` : t.count ? `${t.count} questions, ${t.level}` : "");
  pair("Part of a test", t.run ? `${t.run}, case ${t.case}` : "");
  out.replaceChildren(dl);
});

(async () => {
  if (!session) { say("ck-status", "Sign in to Study Saga with a developer's Google account, then open this page again."); return; }
  const { status, data } = await loadRuns();
  if (status !== 200) { say("ck-status", data.error || "Couldn't load this page. Refresh to try again.", true); return; }
  $("ck-status").hidden = true;
  $("ck-body").hidden = false;
  loadReports();
  if (info.runs[0]) openRun(info.runs[0].id);
  await loadTutorRuns();
  if (tutorInfo?.runs[0]) await openTutorRun(tutorInfo.runs[0].id);
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
})();
