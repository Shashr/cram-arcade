/* ---------- More ways to play: difficulty, the match report, Blitz, The Tower, daily quests ----------
   Loaded after app.js. Everything here asks from the same question pool as Quiz and Boss
   battle (gameQuestions in app.js), so difficulty and typed answers work the same everywhere. */

/* ----- The difficulty picker on Practice ----- */
function paintGameLevel() {
  const box = $("game-level");
  if (!box) return;
  const pick = gameLevelPick();
  box.querySelectorAll(".seg-btn").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.value === pick)));
  const r = GAME_LEVELS[pick];
  $("game-level-desc").textContent = pick === "auto" ? `${r.desc} Right now: ${gameTuning().label}.` : r.desc;
}
$("game-level")?.addEventListener("click", (e) => {
  const b = e.target.closest(".seg-btn");
  if (!b) return;
  safeSet("cram-game-level", b.dataset.value); scheduleSync();
  fx.play("click");
  paintGameLevel();
  // Anything already set up at the old level starts again at the new one.
  startQuiz();
  if (!boss.active) renderBossIntro(boss.next);
});

/* ----- The match report: what happened in a game, in numbers -----
   Shown after Quiz, Boss battle, Blitz and The Tower. Every figure comes from the answers
   that were actually given in that game; the comparison is with your own earlier games. */
const STATS_KEY = "cram-game-stats";
const gameHistory = () => { try { const a = JSON.parse(safeGet(STATS_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } };
const secsText = (ms) => `${(ms / 1000).toFixed(ms < 9950 ? 1 : 0)}s`;
function matchReport(host, { game, tally, right, total, secs = 0, level = "", won, extra = [] }) {
  host.querySelector(".match-report")?.remove();
  if (!tally || !tally.times.length) return;
  const times = tally.times;
  const avg = times.reduce((a, t) => a + t.ms, 0) / times.length;
  const rights = times.filter((t) => t.right);
  const fastest = rights.length ? Math.min(...rights.map((t) => t.ms)) : null;
  const slowest = Math.max(...times.map((t) => t.ms));
  const acc = total ? Math.round((right / total) * 100) : 0;
  const past = gameHistory().filter((g) => g.game === game);
  const usual = past.length ? past.reduce((a, g) => a + g.avg, 0) / past.length : null;
  const bestAvg = past.length ? Math.min(...past.map((g) => g.avg)) : null;

  const box = el("section", "match-report");
  box.setAttribute("aria-label", "Match report");
  const head = el("div", "mr-head");
  head.append(el("h3", "mr-title", "Match report"));
  if (level) head.append(el("span", "mr-level", level));
  box.append(head);

  const grid = el("dl", "mr-grid");
  const tile = (value, label, note = "", cls = "") => {
    const d = el("div", `mr-tile ${cls}`.trim());
    d.append(el("dd", "mr-value", value), el("dt", "mr-label", label));
    if (note) d.append(el("span", "mr-note", note));
    grid.append(d);
  };
  tile(`${acc}%`, "Accuracy", `${right} of ${total} right`, "is-main");
  const diff = usual == null ? "" : Math.abs(avg - usual) < 150 ? "About your usual pace" : `${secsText(Math.abs(avg - usual))} ${avg < usual ? "faster" : "slower"} than your usual`;
  tile(secsText(avg), "Average time per question", diff, "is-main");
  if (fastest != null) tile(secsText(fastest), "Fastest right answer");
  tile(secsText(slowest), "Longest think");
  tile(String(tally.best), "Best streak", tally.best >= 5 ? "in a row" : "");
  if (tally.typed) tile(`${tally.typedRight} of ${tally.typed}`, "Typed answers right");
  if (secs >= 5) tile((times.length / (secs / 60)).toFixed(1), "Answers a minute");
  for (const [value, label] of extra) tile(String(value), label);
  box.append(grid);

  // One bar per question: how long it took, and whether it was right.
  if (times.length >= 3) {
    const strip = el("div", "mr-strip");
    strip.setAttribute("role", "img");
    strip.setAttribute("aria-label", `Time taken on each of ${times.length} questions. Fastest ${secsText(Math.min(...times.map((t) => t.ms)))}, slowest ${secsText(slowest)}.`);
    const top = Math.max(slowest, 1);
    times.slice(-40).forEach((t, i) => {
      const bar = el("i", t.right ? "is-right" : "is-wrong");
      bar.style.height = `${Math.max(8, Math.round((t.ms / top) * 100))}%`;
      bar.title = `Question ${i + 1}: ${secsText(t.ms)}, ${t.right ? "right" : "wrong"}`;
      strip.append(bar);
    });
    const cap = el("p", "mr-cap");
    cap.append(el("span", "", "Time on each question"), el("span", "mr-key is-right", "Right"), el("span", "mr-key is-wrong", "Wrong"));
    box.append(strip, cap);
  }
  if (bestAvg != null && avg < bestAvg && acc >= 70) box.append(el("p", "mr-best", "Your fastest average yet in this game."));
  host.append(box);
  safeSet(STATS_KEY, JSON.stringify([{ game, avg: Math.round(avg), acc, n: times.length, when: Date.now() }, ...gameHistory()].slice(0, 40))); scheduleSync();
}

/* ----- Shared by Blitz and The Tower: put one question on screen ----- */
function askInto(host, q, onAnswer) {
  host.replaceChildren();
  const kind = el("p", "eyebrow", q.typed ? "Type the answer" : q.kind === "hard" ? "Think it through" : q.kind === "card" ? "Which answer matches this?" : "Question");
  const prompt = el("p", "quiz-q", q.prompt);
  const opts = el("div", `options${q.typed ? " is-typed" : ""}`);
  const shownAt = performance.now();
  let done = false;
  const finish = (response) => {
    if (done) return;
    done = true;
    const right = answerRight(q, response);
    opts.querySelectorAll(".option").forEach((b, n) => { b.disabled = true; if (n === q.answer) b.classList.add("correct"); else if (n === response) b.classList.add("wrong"); });
    opts.querySelector(".typed-input")?.classList.add(right ? "is-right" : "is-wrong");
    onAnswer(right, performance.now() - shownAt, response);
  };
  if (q.typed) {
    opts.append(typedBox(finish, "arcade-typed"));
  } else {
    q.options.forEach((text, n) => {
      const b = el("button", "option");
      b.type = "button";
      b.innerHTML = `<span class="letter">${n + 1}</span><span></span>`;
      b.lastChild.textContent = text;
      b.addEventListener("click", () => finish(n));
      opts.append(b);
    });
  }
  host.append(kind, prompt, opts);
  if (q.typed) opts.querySelector("input").focus({ preventScroll: true });
  return { finish, isTyped: Boolean(q.typed) };
}
// Questions for a run, easiest first inside the range you chose; `level` picks the nearest unseen one.
function runPool() {
  const range = gameRange();
  const all = gameQuestions();
  const fit = all.filter((q) => q.tier >= range.min && q.tier <= range.max);
  return { range, pool: new Set(fit.map((q) => q.prompt)).size >= 4 ? fit : all.filter((q) => q.tier <= 1) };
}
function drawFrom(run, level) {
  let fresh = run.pool.filter((q) => !run.seen.has(q));
  if (!fresh.length) { run.seen.clear(); fresh = run.pool.filter((q) => q !== run.q); if (!fresh.length) fresh = run.pool; }
  const nearest = Math.min(...fresh.map((q) => Math.abs(q.tier - level)));
  const q = fresh.find((x) => Math.abs(x.tier - level) === nearest);
  run.seen.add(q);
  return q;
}
const missedList = (run) => [...run.missed.values()].map(({ q, yours }) => ({ prompt: q.prompt, yours: yours || "", answer: answerText(q), why: q.explain || "", q: gameToPractice(q) }));

/* ----- Blitz: a minute on the clock -----
   Every right answer scores, and a streak scores more. A wrong answer shows the right one
   (the clock waits while you read it) and breaks the streak. */
const BLITZ = { ms: 60_000, wrongMs: 1400, rightMs: 260 };
const blitz = { active: false, raf: 0 };
const blitzKey = () => "cram-blitz:" + state.set.title;
function renderBlitzIntro() {
  stopBlitz();
  const body = $("blitz-body");
  if (!body) return;
  const best = Number(safeGet(blitzKey())) || 0;
  body.innerHTML = `<div class="run-intro run-blitz">
    <p class="eyebrow">Blitz</p>
    <h3 class="run-title">60 seconds. Go.</h3>
    <ul class="rules"><li>Each right answer scores <strong>100</strong>, plus <strong>25 more</strong> for every answer in your streak (up to 5).</li><li>A wrong answer shows you the right one. The clock waits while you read it, but your streak is gone.</li><li>Questions come at the difficulty you picked on Practice.</li></ul>
    <p class="run-best">${best ? `Your best on this set: <strong>${best}</strong>` : "No score on this set yet"}</p>
    <div class="card-controls"><button class="btn btn-primary btn-fight" id="blitz-start" type="button">Start the clock</button></div>
  </div>`;
  $("blitz-start").addEventListener("click", startBlitz);
}
function stopBlitz() { cancelAnimationFrame(blitz.raf); clearTimeout(blitz.wait); blitz.active = false; }
function startBlitz() {
  const { range, pool } = runPool();
  const body = $("blitz-body");
  if (pool.length < 4) { body.innerHTML = '<p class="muted">This set is too small for Blitz.</p>'; return; }
  stopBlitz();
  Object.assign(blitz, { active: true, range, pool, seen: new Set(), missed: new Map(), tally: newTally(), level: range.start, left: BLITZ.ms, last: performance.now(), paused: false, score: 0, right: 0, answered: 0, streak: 0, start: Date.now() });
  body.innerHTML = `<div class="run run-blitz" id="blitz-run">
    <div class="run-hud"><div class="run-stat"><strong id="blitz-score">0</strong><span>Score</span></div><div class="run-clock"><div class="timer" id="blitz-timer"><span id="blitz-fill"></span></div><b id="blitz-time" class="mono">1:00</b></div><div class="run-stat"><strong id="blitz-streak">0</strong><span>Streak</span></div></div>
    <div class="run-q" id="blitz-q"></div>
    <p class="feedback" id="blitz-log" aria-live="polite"></p>
  </div>`;
  fx.play("enrage");
  bringIntoView($("blitz-run")); // the Start button sits below the game, so bring the game itself into view
  const tick = (now) => {
    if (!blitz.active) return;
    const dt = now - blitz.last;
    blitz.last = now;
    if (!blitz.paused) blitz.left = Math.max(0, blitz.left - dt);
    const frac = blitz.left / BLITZ.ms;
    $("blitz-fill").style.width = `${frac * 100}%`;
    $("blitz-timer").classList.toggle("low", frac < 0.2);
    const s = Math.ceil(blitz.left / 1000);
    $("blitz-time").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    if (blitz.left <= 0) return endBlitz();
    blitz.raf = requestAnimationFrame(tick);
  };
  blitz.raf = requestAnimationFrame(tick);
  nextBlitz();
}
function nextBlitz() {
  if (!blitz.active) return;
  blitz.paused = false;
  blitz.last = performance.now();
  const q = drawFrom(blitz, blitz.level);
  blitz.q = q;
  blitz.ask = askInto($("blitz-q"), q, (right, ms, response) => {
    logStudy();
    blitz.answered++;
    tallyAnswer(blitz.tally, q, right, ms);
    const log = $("blitz-log");
    if (right) {
      blitz.right++;
      blitz.streak++;
      const gain = 100 + 25 * Math.min(blitz.streak - 1, 5);
      blitz.score += gain;
      if (blitz.streak % 2 === 0) blitz.level = Math.min(blitz.range.max, blitz.level + 1);
      fx.play(blitz.streak >= 3 ? "crit" : "good");
      log.innerHTML = `<strong class="ok">+${gain}</strong>`;
      replay($("blitz-score"), "bump", 300);
    } else {
      blitz.streak = 0;
      blitz.level = Math.max(blitz.range.min, blitz.level - 1);
      blitz.missed.set(q.prompt, { q, yours: q.typed ? String(response) : q.options[response] });
      blitz.paused = true; // the clock waits while the answer is on screen
      fx.play("bad");
      log.innerHTML = '<strong class="no">Not that one.</strong> <span></span>';
      log.lastChild.textContent = `The answer is ${answerText(q)}.`;
      replay($("blitz-run"), "shake", 400);
    }
    $("blitz-score").textContent = String(blitz.score);
    $("blitz-streak").textContent = String(blitz.streak);
    blitz.wait = setTimeout(nextBlitz, right ? BLITZ.rightMs : BLITZ.wrongMs);
  });
}
function endBlitz() {
  stopBlitz();
  const body = $("blitz-body");
  const best = Number(safeGet(blitzKey())) || 0;
  const record = blitz.score > best;
  if (record) safeSet(blitzKey(), String(blitz.score)); scheduleSync();
  noteSkill(blitz.right, blitz.answered, blitz.level);
  questEvent("blitz", blitz.right);
  const tune = gameTuning(blitz.level);
  const got = award(Math.round(Math.min(60, blitz.right * 4) * tune.tickets), "for your Blitz", "blitz");
  reportToClass({ kind: "quiz", score: blitz.right, total: blitz.answered, missed: [...blitz.missed.keys()], asked: [...blitz.seen].map((q) => q.prompt) });
  if (record && blitz.score) { confetti(80); fx.play("win"); } else fx.play("pair");
  const card = el("div", "run-end run-blitz");
  card.append(el("p", "eyebrow", "Time's up"));
  const big = el("p", "score-big");
  big.append(el("span", "", "0"));
  card.append(big, el("p", "run-sub", `${blitz.right} right ${blitz.right === 1 ? "answer" : "answers"} in a minute${record && best ? `. That beats your best of ${best}` : record ? ". A first score on this set" : best ? `. Your best is ${best}` : ""}.`));
  countUp(big.firstChild, blitz.score);
  if (got > 0) { const p = el("p", "prize-line"); p.append(el("strong", "", `+${got} tickets`)); card.append(p); }
  const row = el("div", "card-controls");
  const again = el("button", "btn btn-primary", "Go again");
  again.type = "button";
  again.addEventListener("click", startBlitz);
  row.append(again);
  card.append(row);
  matchReport(card, { game: "blitz", tally: blitz.tally, right: blitz.right, total: blitz.answered, secs: BLITZ.ms / 1000, level: tune.label, extra: [[String(blitz.score), "Score"]] });
  gameFeedback(card, { game: "blitz", right: blitz.right, total: blitz.answered, secs: BLITZ.ms / 1000, missed: missedList(blitz) });
  body.replaceChildren(card);
  again.focus({ preventScroll: true });
}

/* ----- The Tower: a floor for every right answer -----
   No clock. The questions get harder as you climb, and three slips end the climb. Every
   fifth floor is a landing: reach it and you get a slip back. */
const TOWER = { slips: 3, landing: 5, top: 30 };
const tower = { active: false };
const towerKey = () => "cram-tower:" + state.set.title;
function renderTowerIntro() {
  tower.active = false;
  const body = $("tower-body");
  if (!body) return;
  const best = Number(safeGet(towerKey())) || 0;
  body.innerHTML = `<div class="run run-tower tower-game" id="tower-run">
    <div class="tower-world"><canvas class="tower-canvas" id="tower-canvas" role="img" aria-label="A stone tower rising out of a lava canyon"></canvas><p class="tower-world-tag">${best ? `Your best: floor ${best}` : "Floor 0"}</p></div>
    <div class="tower-main tower-brief">
      <p class="eyebrow">The Tower</p>
      <h3 class="run-title">How high can you climb?</h3>
      <ul class="rules"><li>Every right answer takes you up <strong>one floor</strong>. There's no clock: think it through.</li><li>The questions get <strong>harder as you climb</strong>.</li><li>A wrong answer is a slip, and the <strong>lava rises</strong>. Three slips and the climb is over. Every 5th floor is a landing that gives one slip back.</li></ul>
      <p class="run-best">${best ? `Highest floor on this set: <strong>${best}</strong>` : "You haven't climbed this set yet"}</p>
      <div class="card-controls"><button class="btn btn-primary btn-fight" id="tower-start" type="button">Start climbing</button></div>
    </div>
  </div>`;
  towerScene.mount($("tower-canvas"));
  towerScene.set({ floor: 0, slips: TOWER.slips, maxSlips: TOWER.slips, best }, true);
  $("tower-start").addEventListener("click", startTower);
}
function startTower() {
  const { range, pool } = runPool();
  const body = $("tower-body");
  if (pool.length < 4) { body.innerHTML = '<p class="muted">This set is too small for The Tower.</p>'; return; }
  Object.assign(tower, { active: true, range, pool, seen: new Set(), missed: new Map(), tally: newTally(), floor: 0, slips: TOWER.slips, right: 0, answered: 0, start: Date.now() });
  body.innerHTML = `<div class="run run-tower tower-game" id="tower-run">
    <div class="tower-world"><canvas class="tower-canvas" id="tower-canvas" role="img" aria-label="You, climbing a stone tower above rising lava"></canvas><p class="tower-world-tag" id="tower-tag"></p></div>
    <div class="tower-main">
      <div class="run-hud"><div class="run-stat"><strong id="tower-floor">0</strong><span>Floor</span></div><div class="run-stat"><span class="hearts" id="tower-slips"></span><span>Slips left</span></div></div>
      <div class="run-q" id="tower-q"></div>
      <p class="feedback" id="tower-log" aria-live="polite"></p>
      <div class="card-controls" id="tower-next"></div>
    </div>
  </div>`;
  towerScene.mount($("tower-canvas"));
  towerScene.set({ floor: 0, slips: TOWER.slips, maxSlips: TOWER.slips, best: Number(safeGet(towerKey())) || 0 }, true);
  paintTower();
  bringIntoView($("tower-run"));
  nextTower();
}
// The level for a floor: one step harder every three floors, inside the range you chose.
const towerLevel = () => Math.min(tower.range.max, tower.range.min + Math.floor(tower.floor / 3));
function paintTower() {
  $("tower-floor").textContent = String(tower.floor);
  const slips = $("tower-slips");
  slips.replaceChildren(...Array.from({ length: TOWER.slips }, (_, i) => { const h = el("span", `heart${i < tower.slips ? "" : " lost"}`); h.innerHTML = HEART_SVG; return h; }));
  slips.setAttribute("aria-label", `${tower.slips} slips left`);
  // The world shows the same thing: where you are, and lava that's closer the fewer slips you have.
  towerScene.set({ floor: tower.floor, slips: Math.max(0, tower.slips), maxSlips: TOWER.slips, best: Number(safeGet(towerKey())) || 0 });
  const next = TOWER.landing - (tower.floor % TOWER.landing);
  $("tower-tag").textContent = tower.slips <= 0 ? "The lava got you" : `Floor ${tower.floor} · landing in ${next}`;
}
function nextTower() {
  if (!tower.active) return;
  $("tower-next").replaceChildren();
  $("tower-log").textContent = "";
  const q = drawFrom(tower, towerLevel());
  tower.q = q;
  askInto($("tower-q"), q, (right, ms, response) => {
    logStudy();
    tower.answered++;
    tallyAnswer(tower.tally, q, right, ms);
    const log = $("tower-log");
    if (right) {
      tower.right++;
      tower.floor++;
      const landing = tower.floor % TOWER.landing === 0;
      if (landing && tower.slips < TOWER.slips) tower.slips++;
      fx.play(landing ? "crit" : "good");
      log.innerHTML = `<strong class="ok">${landing ? `Floor ${tower.floor}: a landing.` : `Up to floor ${tower.floor}.`}</strong> <span></span>`;
      log.lastChild.textContent = [landing ? "One slip back." : "", q.explain].filter(Boolean).join(" ");
      towerScene.climb();
    } else {
      tower.slips--;
      tower.missed.set(q.prompt, { q, yours: q.typed ? String(response) : q.options[response] });
      fx.play("hurt");
      log.innerHTML = '<strong class="no">A slip.</strong> <span></span>';
      log.lastChild.textContent = `The answer is ${answerText(q)}. ${q.explain || ""}`.trim();
      towerScene.slip();
    }
    paintTower();
    if (tower.slips <= 0) towerScene.fall();
    const over = tower.slips <= 0 || tower.floor >= TOWER.top;
    const go = el("button", "btn btn-primary", over ? "See how high you got" : "Keep climbing");
    go.type = "button";
    go.addEventListener("click", () => (over ? endTower() : nextTower()));
    $("tower-next").replaceChildren(go);
    // A right answer moves on by itself; after a slip you choose when, once you've read the answer.
    if (right && !over) tower.wait = setTimeout(() => { if (tower.active && tower.q === q) nextTower(); }, 900);
    else go.focus({ preventScroll: true });
  });
}
function endTower() {
  clearTimeout(tower.wait);
  towerScene.stop();
  tower.active = false;
  const best = Number(safeGet(towerKey())) || 0;
  const record = tower.floor > best;
  if (record) safeSet(towerKey(), String(tower.floor)); scheduleSync();
  noteSkill(tower.right, tower.answered, towerLevel());
  questEvent("tower", tower.floor);
  const tune = gameTuning(towerLevel());
  const got = award(Math.round(Math.min(70, tower.floor * 5) * tune.tickets), "for your climb", "tower");
  reportToClass({ kind: "quiz", score: tower.right, total: tower.answered, missed: [...tower.missed.keys()], asked: [...tower.seen].map((q) => q.prompt) });
  const top = tower.floor >= TOWER.top;
  if (record && tower.floor) { confetti(top ? 140 : 70); fx.play("win"); } else fx.play("lose");
  const card = el("div", "run-end run-tower");
  card.append(el("p", "eyebrow", top ? "You reached the top" : "The climb is over"));
  const big = el("p", "score-big");
  big.append(document.createTextNode("Floor "), el("span", "", "0"));
  card.append(big, el("p", "run-sub", record && best ? `Higher than your best of ${best}.` : record ? "Your first climb on this set." : `Your highest is floor ${best}.`));
  countUp(big.lastChild, tower.floor);
  if (got > 0) { const p = el("p", "prize-line"); p.append(el("strong", "", `+${got} tickets`)); card.append(p); }
  const row = el("div", "card-controls");
  const again = el("button", "btn btn-primary", "Climb again");
  again.type = "button";
  again.addEventListener("click", startTower);
  row.append(again);
  card.append(row);
  const secs = (Date.now() - tower.start) / 1000;
  matchReport(card, { game: "tower", tally: tower.tally, right: tower.right, total: tower.answered, secs, level: tune.label, extra: [[String(tower.floor), "Floor reached"], [String(Math.max(0, tower.slips)), "Slips left"]] });
  gameFeedback(card, { game: "tower", right: tower.right, total: tower.answered, secs, missed: missedList(tower) });
  $("tower-body").replaceChildren(card);
  again.focus({ preventScroll: true });
}
// Called by showView: leaving a run ends it, and coming to one shows its start screen.
function arcadeShown(view) {
  if (view !== "blitz" && blitz.active) renderBlitzIntro();
  if (view !== "tower" && tower.active) renderTowerIntro();
  if (view === "blitz" && !blitz.active && !$("blitz-body").querySelector(".run-end")) renderBlitzIntro();
  if (view === "tower" && !tower.active && !$("tower-body").querySelector(".run-end")) renderTowerIntro();
}
// Number keys answer in Blitz and The Tower, the same as in a boss battle.
document.addEventListener("keydown", (e) => {
  if (e.target.matches("textarea, input") || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = "1234".indexOf(e.key);
  if (e.key.length !== 1 || n < 0) return;
  const host = !$("view-blitz").hidden && blitz.active ? $("blitz-q") : !$("view-tower").hidden && tower.active ? $("tower-q") : null;
  host?.querySelectorAll(".option")[n]?.click();
});

/* ----- Daily quests -----
   Three small goals a day: one is always real study (a practice session, lesson or mock
   exam), the others are things to do in the games. Progress only moves when you answer
   questions; the reward is tickets, claimed once. The same three for everyone on a given day. */
const QUESTS = [
  { id: "study", study: true, goal: 1, tickets: 30, text: "Finish a practice session, a lesson or a mock exam" },
  { id: "right", goal: 20, tickets: 20, text: "Get 20 answers right in the games" },
  { id: "right", goal: 35, tickets: 30, text: "Get 35 answers right in the games" },
  { id: "typed", goal: 6, tickets: 25, text: "Get 6 typed answers right" },
  { id: "streak", goal: 8, tickets: 25, text: "Get 8 right in a row in one game", best: true },
  { id: "boss", goal: 1, tickets: 25, text: "Beat a boss" },
  { id: "boss", goal: 2, tickets: 35, text: "Beat two different bosses", distinct: true },
  { id: "bosshard", goal: 1, tickets: 35, text: "Beat a boss on Medium or Hard" },
  { id: "blitz", goal: 10, tickets: 25, text: "Get 10 right in one Blitz", best: true },
  { id: "tower", goal: 8, tickets: 25, text: "Reach floor 8 of The Tower", best: true },
];
const QUEST_KEY = "cram-quests";
const questDay = () => todayISO();
function todaysQuests() {
  // Picked from the date, so they change every day without anything being stored.
  const seed = [...questDay()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
  const games = QUESTS.filter((q) => !q.study);
  const a = games[seed % games.length];
  let b = games[(seed * 7 + 3) % games.length];
  if (b.id === a.id) b = games.find((q) => q.id !== a.id && q !== a);
  return [QUESTS[0], a, b].map((q, i) => ({ ...q, key: `${q.id}:${q.goal}:${i}` }));
}
function questState() {
  let s = null;
  try { s = JSON.parse(safeGet(QUEST_KEY) || "null"); } catch { s = null; }
  if (!s || s.day !== questDay()) s = { day: questDay(), done: {}, claimed: [], bosses: [] };
  return s;
}
function questEvent(id, amount = 1, detail) {
  const s = questState();
  for (const q of todaysQuests().filter((x) => x.id === id)) {
    if (q.distinct) { if (detail && !s.bosses.includes(detail)) s.bosses.push(detail); s.done[q.key] = s.bosses.length; }
    else s.done[q.key] = q.best ? Math.max(s.done[q.key] || 0, amount) : (s.done[q.key] || 0) + amount;
  }
  safeSet(QUEST_KEY, JSON.stringify(s)); scheduleSync();
  renderQuests();
}
function renderQuests() {
  const box = $("quests");
  if (!box) return;
  const hide = typeof isVisitor === "function" && isVisitor();
  box.hidden = hide;
  if (hide) return;
  const s = questState();
  const list = $("quest-list");
  list.replaceChildren(...todaysQuests().map((q) => {
    const have = Math.min(q.goal, s.done[q.key] || 0), done = have >= q.goal, claimed = s.claimed.includes(q.key);
    const li = el("li", `quest${done ? " is-done" : ""}${claimed ? " is-claimed" : ""}${q.study ? " is-study" : ""}`);
    const text = el("div", "quest-text");
    text.append(el("strong", "", q.text), el("span", "quest-count", `${have} of ${q.goal}`));
    const bar = el("div", "quest-bar");
    bar.setAttribute("role", "progressbar");
    bar.setAttribute("aria-valuemin", "0");
    bar.setAttribute("aria-valuemax", String(q.goal));
    bar.setAttribute("aria-valuenow", String(have));
    bar.setAttribute("aria-label", q.text);
    const fill = el("span", "");
    fill.style.width = `${(have / q.goal) * 100}%`;
    bar.append(fill);
    const claim = el("button", "btn btn-small quest-claim", claimed ? "Claimed" : `Claim ${q.tickets} tickets`);
    claim.type = "button";
    claim.disabled = !done || claimed;
    if (!done) claim.textContent = `${q.tickets} tickets`;
    claim.addEventListener("click", () => {
      const now = questState();
      if (now.claimed.includes(q.key) || (now.done[q.key] || 0) < q.goal) return;
      now.claimed.push(q.key);
      safeSet(QUEST_KEY, JSON.stringify(now)); scheduleSync();
      player.tickets += q.tickets;
      player.earned += q.tickets;
      savePlayer();
      if (typeof renderHud === "function") renderHud();
      ticketToast(q.tickets, "for a daily quest");
      fx.play("win");
      renderQuests();
    });
    li.append(text, bar, claim);
    return li;
  }));
}

paintGameLevel();
renderQuests();

/* ----- Game records travel with your account -----
   Best Blitz scores, highest Tower floors, how you're doing on each set (for "Adapts to you"),
   bosses beaten, today's quests, the match-report history and the difficulty you picked.
   localData/mergeData/applyData in app.js call these. Merging keeps the better of the two
   sides, so syncing never loses a record or undoes a claimed quest. */
const GAME_PREFIX = { blitz: "cram-blitz:", tower: "cram-tower:", skill: "cram-skill:" };
function gameData() {
  const out = { blitz: {}, tower: {}, skill: {}, wins: bossWins(), quests: questState(), history: gameHistory(), level: safeGet("cram-game-level") || "" };
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      for (const [name, prefix] of Object.entries(GAME_PREFIX)) if (k.startsWith(prefix)) out[name][k.slice(prefix.length)] = Number(localStorage.getItem(k)) || 0;
    }
  } catch { /* storage blocked */ }
  return out;
}
function mergeGames(local = {}, cloud = {}) {
  const most = (a = {}, b = {}) => { const o = { ...b }; for (const [k, v] of Object.entries(a)) o[k] = Math.max(o[k] || 0, v || 0); return o; };
  const wins = { ...(cloud.wins || {}) };
  for (const [t, w] of Object.entries(local.wins || {})) {
    const c = wins[t];
    wins[t] = !c ? w : { n: Math.max(c.n || 0, w.n || 0), rank: RANKS.indexOf(w.rank) > RANKS.indexOf(c.rank) ? w.rank : c.rank };
  }
  // Quests: only today's count. On the same day, the further progress and every claim on either side.
  const today = questDay();
  const lq = local.quests?.day === today ? local.quests : null, cq = cloud.quests?.day === today ? cloud.quests : null;
  const quests = !lq || !cq ? lq || cq || null : {
    day: today,
    done: most(lq.done, cq.done),
    claimed: [...new Set([...(lq.claimed || []), ...(cq.claimed || [])])],
    bosses: [...new Set([...(lq.bosses || []), ...(cq.bosses || [])])],
  };
  const seen = new Set();
  const history = [...(local.history || []), ...(cloud.history || [])]
    .filter((g) => g && g.when && !seen.has(`${g.game}:${g.when}`) && seen.add(`${g.game}:${g.when}`))
    .sort((a, b) => b.when - a.when).slice(0, 40);
  return {
    blitz: most(local.blitz, cloud.blitz), tower: most(local.tower, cloud.tower),
    skill: { ...(cloud.skill || {}), ...(local.skill || {}) }, // how you're doing right now: this device's view is the latest
    wins, quests, history, level: local.level || cloud.level || "",
  };
}
function applyGames(g) {
  if (!g) return;
  for (const [name, prefix] of Object.entries(GAME_PREFIX)) for (const [title, v] of Object.entries(g[name] || {})) safeSet(prefix + title, String(v));
  safeSet(WINS_KEY, JSON.stringify(g.wins || {}));
  if (g.quests) safeSet(QUEST_KEY, JSON.stringify(g.quests));
  safeSet(STATS_KEY, JSON.stringify(g.history || []));
  if (g.level) safeSet("cram-game-level", g.level);
  paintGameLevel();
  renderQuests();
}
