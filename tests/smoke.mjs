// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Smoke test: plays through the main features in a real (headless) browser.
// Run it with `npm test` before every push. It uses the fake services, so it's free.
//
// First time only: npm install, then npx playwright install chromium
import { chromium } from "playwright";
import { startStack } from "./stack.mjs";

const stack = await startStack({ port: 3311, quiet: true });
const browser = await chromium.launch();
let failed = 0;
const pageErrors = [];

async function newPage(width = 1200, { tourDone = true } = {}) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  // Skip the first-visit tour (it has its own test) unless asked.
  await page.addInitScript((done) => { if (done) localStorage.setItem("cram-tour-done", "yes"); }, tourDone);
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("console", (m) => { if (/Content Security Policy|Refused to/.test(m.text())) pageErrors.push(m.text()); });
  await page.route("**/accounts.google.com/**", (r) => r.abort()); // no real Google in tests
  await page.goto(stack.url);
  await page.waitForTimeout(500);
  return page;
}
async function step(name, fn) {
  try { const note = await fn(); console.log(`PASS  ${name}${note ? `  (${note})` : ""}`); }
  catch (e) { failed++; console.log(`FAIL  ${name}\n      ${String(e.message || e).split("\n")[0]}`); }
}
const check = (ok, msg) => { if (!ok) throw new Error(msg); };

const p = await newPage();

await step("home page loads with its security headers and fonts", async () => {
  const res = await p.request.get(stack.url);
  check(res.headers()["content-security-policy"], "no Content-Security-Policy header");
  const fonts = await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === "loaded").length; });
  check(fonts >= 2, `only ${fonts} fonts loaded`);
});

await step("first visit: a welcome card, then the tour walks through every feature", async () => {
  const t = await newPage(1200, { tourDone: false });
  await t.waitForSelector(".tour-card.center", { timeout: 3000 });
  await t.click(".tour-age .btn-primary");
  let steps = 0;
  while (await t.$(".tour-layer")) {
    const spot = await t.$eval(".tour-spot", (e) => e.getBoundingClientRect().width);
    check(spot > 0, `step ${steps + 1} has no highlight`);
    await t.click(".tour-buttons .btn-primary");
    steps++;
    if (steps > 15) throw new Error("tour never ended");
  }
  await t.reload(); await t.waitForTimeout(1200);
  check(!(await t.$(".tour-layer")), "tour came back on the second visit");
  await t.close();
  return `${steps} steps`;
});

await step("screens: Home mode cards open Learn, Create, Study and Library", async () => {
  for (const [card, page] of [["#mode-learn", "learn"], ["#mode-ai", "create"], ["#mode-play", "study"]]) {
    await p.evaluate(() => goPage("home"));
    await p.click(card);
    check(await p.isVisible(`#page-${page}`), `${card} didn't open ${page}`);
  }
  await p.click("#nav-library");
  check(await p.isVisible("#page-library"), "library tab didn't open");
  await p.goBack();
  check(await p.isVisible("#page-study"), "back button didn't go back");
  await p.click("#go-home");
});

await step("make a study set with AI (fake AI)", async () => {
  await p.click("#mode-ai");
  await p.fill("#source", "photosynthesis");
  await p.click("#make-btn");
  await p.waitForFunction(() => $("status").textContent.startsWith("Ready:"), null, { timeout: 10000 });
  return await p.textContent("#status");
});

await step("AI lesson: the whiteboard teaches, answers a question, and saves a set", async () => {
  await p.evaluate(() => { lesson.voiceOn = false; goPage("learn"); });
  check(await p.isVisible("#teach-btn") && !(await p.isVisible("#make-btn")), "Learn screen shows the wrong button");
  await p.fill("#source", "photosynthesis");
  await p.click("#teach-btn");
  await p.waitForSelector("#lesson[open]", { timeout: 10000 });
  await p.waitForSelector("#board .b-title", { timeout: 5000 });
  await p.evaluate(() => { setPlaying(false); goToStep(3); });
  await p.waitForSelector("#board svg.diagram", { timeout: 3000 });
  // Sketches: real drawings, with unknown shapes thrown away by the server.
  const sketchStep = await p.evaluate(() => lesson.data.steps.findIndex((st) => st.board.some((b) => b.kind === "sketch")));
  check(sketchStep >= 0, "the lesson has no sketch");
  check(await p.evaluate((i) => lesson.data.steps[i].board[0].shapes.length === 5, sketchStep), "the server didn't clean the sketch's shapes");
  await p.evaluate((i) => goToStep(i), sketchStep);
  await p.waitForSelector("#board svg.sketch .sk-needle-n", { timeout: 3000 });
  // The next step adds to the same drawing (it doesn't start a new one) and shows an analogy.
  await p.evaluate((i) => { lesson.token++; drawBoard(i + 1, false); }, sketchStep);
  check(await p.evaluate(() => board.querySelectorAll("svg.sketch").length === 1 && !!board.querySelector("svg.sketch .sk-lead") && !!board.querySelector("svg.sketch .tint")), "the drawing didn't grow in place");
  check(await p.evaluate(() => !!board.querySelector(".b-analogy")), "no analogy card on the board");
  // Live fluid flow: it runs, the slider changes the Reynolds number, and walls can be drawn.
  const flowStep = await p.evaluate(() => lesson.data.steps.findIndex((st) => st.board.some((b) => b.kind === "flow")));
  check(flowStep >= 0, "the lesson has no flow simulation");
  await p.evaluate((i) => { lesson.token++; drawBoard(i, false); }, flowStep);
  await p.waitForSelector("#board .b-flow canvas", { timeout: 3000 });
  const t1 = await p.evaluate(() => document.querySelector("#board .b-flow").flowSim.t);
  await p.waitForTimeout(700);
  const t2 = await p.evaluate(() => document.querySelector("#board .b-flow").flowSim.t);
  check(t2 > t1, "the flow simulation isn't running");
  await p.evaluate(() => { const r = document.querySelector("#board .flow-re input"); r.value = "20"; r.dispatchEvent(new Event("input")); });
  check((await p.textContent("#board .flow-regime")).includes("steady"), "the Reynolds slider didn't change the flow description");
  const box = await p.locator("#board .flow-canvas").boundingBox();
  await p.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.3); await p.mouse.down(); await p.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.6, { steps: 4 }); await p.mouse.up();
  check(await p.evaluate(() => document.querySelector("#board .b-flow").flowSim.hasDrawn() && !document.querySelector("#board .flow-clear").hidden), "drawing a wall didn't work");
  // 3D scenes: drawn, unknown parts dropped, and they turn with the arrow keys.
  const sceneStep = await p.evaluate(() => lesson.data.steps.findIndex((st) => st.board.some((b) => b.kind === "scene3d")));
  check(sceneStep >= 0, "the lesson has no 3D scene");
  check(await p.evaluate((i) => lesson.data.steps[i].board[0].parts.length === 4, sceneStep), "the server didn't clean the 3D parts");
  await p.evaluate((i) => { lesson.token++; drawBoard(i, false); }, sceneStep);
  const before3d = await p.getAttribute("#board svg.scene3d .s3-north", "d");
  await p.focus("#board svg.scene3d");
  await p.keyboard.press("ArrowRight");
  check((await p.getAttribute("#board svg.scene3d .s3-north", "d")) !== before3d, "the 3D scene doesn't turn");
  // The drawing is paced to last about as long as the teacher talks.
  const paced = await p.evaluate(() => { lesson.playing = true; const st = lesson.data.steps.find((x) => x.say.split(/\s+/).length > 0 && x.board.length); const i = lesson.data.steps.indexOf(st); lesson.pace = 1; const natural = drawBoard(i, true); lesson.pace = 3; const slow = drawBoard(i, true); lesson.pace = 1; lesson.playing = false; return slow > natural * 2; });
  check(paced, "the drawing speed can't be stretched to the narration");
  await p.fill("#lesson-question", "why are leaves green?");
  await p.click("#lesson-ask button[type=submit]");
  await p.waitForFunction(() => lesson.data.steps.some((s) => s.answer), null, { timeout: 5000 });
  await p.evaluate(() => showLessonCheck());
  const before = await p.evaluate(() => player.tickets);
  await p.evaluate(() => document.querySelectorAll(".check-q").forEach((q, i) => q.querySelectorAll(".check-opt")[lesson.data.quiz[i].answer].click()));
  check((await p.evaluate(() => player.tickets)) > before, "no tickets for the lesson check");
  await p.click("#lesson .sheet-close");
  check((await p.textContent("#lessons-list")).includes("Photosynthesis"), "the lesson isn't in Your lessons");
  check(await p.evaluate(() => savedSets()[0].kind === "lesson" && !!savedSets()[0].lesson), "lesson wasn't saved as a set");
});

await step("AI teacher: setup choices, outline, checks graded both ways, questions on their own page, honest summary", async () => {
  const t = await newPage();
  await t.evaluate(() => { localStorage.setItem("cram-lesson-voice", "off"); lesson.voiceOn = false; goPage("learn"); });
  // Nothing typed: a clear error on the topic box, nothing sent.
  const calls = stack.aiCalls.length;
  await t.click("#teach-btn");
  check(await t.getAttribute("#learn-topic", "aria-invalid") === "true" && stack.aiCalls.length === calls, "empty lesson wasn't stopped");
  await t.click("#topic-ideas .chip >> nth=1");
  await t.click("#learn-prefs summary");
  await t.click('[data-level="advanced"]');
  await t.click('[data-style="steps"]');
  const sent = t.waitForRequest((r) => r.url().endsWith("/api/lesson") && r.postDataJSON()?.action === "start");
  await t.press("#learn-topic", "Enter");
  const body = (await sent).postDataJSON();
  check(body.text === "The parts of a cell" && body.prefs.level === "advanced" && body.prefs.style.includes("steps"), "topic or preferences weren't sent");
  await t.waitForSelector("#lesson[open]", { timeout: 10000 });
  // The outline shows the lesson's real sections plus the summary.
  const names = await t.$$eval("#outline-list .outline-name", (n) => n.map((x) => x.textContent));
  check(names.join("|") === "What plants need|Following the energy|Air and leaves|Putting it together|Summary and quiz", `outline is wrong: ${names.join("|")}`);
  check(await t.textContent("#teacher-state") !== "Speaking", "the teacher says it's speaking with the voice off");
  // The first check stops the lesson and waits for the student.
  await t.waitForSelector("#check-card:not([hidden])", { timeout: 20000 });
  check(await t.textContent("#teacher-state") === "Your turn" && !(await t.evaluate(() => lesson.playing)), "the lesson didn't stop for the check");
  await t.fill("#check-answer", "um not sure");
  await t.press("#check-answer", "Enter");
  await t.waitForSelector("#check-go:not([hidden])", { timeout: 8000 });
  check((await t.textContent("#check-result")).includes("Not yet"), "a wrong answer wasn't graded as not yet");
  check(await t.evaluate(() => lesson.data.steps.filter((s) => s.recap).length === 2), "no second explanation after a wrong answer");
  await t.click("#check-go");
  await t.waitForFunction(() => lesson.data.steps[lesson.i]?.recap, null, { timeout: 5000 });
  check(await t.isVisible("#lesson-back") && (await t.textContent("#teacher-where")) === "Explaining it another way", "the second explanation isn't marked");
  // Back to the lesson: its own page again, not drawn on the answer.
  await t.click("#lesson-back");
  await t.waitForFunction(() => !lesson.data.steps[lesson.i]?.answer, null, { timeout: 5000 });
  check(!(await t.textContent("#board")).includes("Why are leaves green?"), "the lesson was drawn on top of the answer");
  // A follow-up question carries where the student is.
  const asked = t.waitForRequest((r) => r.url().endsWith("/api/lesson") && r.postDataJSON()?.action === "ask");
  await t.fill("#lesson-question", "what about at night?");
  await t.press("#lesson-question", "Enter");
  check((await asked).postDataJSON().lesson.includes("WHERE THEY ARE NOW"), "the question didn't say where the student is");
  await t.waitForFunction(() => lesson.data.steps.some((s) => s.asked === "what about at night?"), null, { timeout: 5000 });
  // A right answer to the second check.
  await t.evaluate(() => { const i = lesson.data.steps.findIndex((s) => s.check?.question === "Why are leaves green?"); setPlaying(false); openCheck(i); });
  await t.fill("#check-answer", "chlorophyll reflects green light");
  await t.click("#check-submit");
  await t.waitForSelector("#check-go:not([hidden])", { timeout: 8000 });
  check((await t.textContent("#check-result")).includes("got it"), "a right answer wasn't accepted");
  // The summary: sections, takeaways, both answers, and review only from what was missed.
  await t.evaluate(() => showLessonCheck());
  const end = await t.textContent(".lesson-end");
  check(end.includes("What you covered") && end.includes("It happens in chloroplasts.") && end.includes("Why leaves are green"), "summary is missing parts");
  check(await t.$$eval(".check-list li", (l) => l.length) === 2, "summary should list the 2 checks answered");
  await t.evaluate(() => document.querySelectorAll(".check-q").forEach((q) => q.querySelectorAll(".check-opt")[0].click()));
  check((await t.textContent(".review-list")).includes("What gas do plants take in?"), "a missed quiz question isn't in the review list");
  // Closing and reopening picks up the section, not step 1.
  await t.evaluate(() => { lesson.finished = false; lesson.i = lesson.data.steps.findIndex((s) => s.section === "Air and leaves") + 1; rememberPlace(); });
  await t.click("#lesson .sheet-close");
  await t.evaluate(() => openLesson(state.set.lesson));
  check(await t.evaluate(() => lesson.data.steps[lesson.i].section === "Air and leaves" && !lesson.playing), "reopening didn't pick up where the student left off");
  await t.click("#lesson .sheet-close");
  // The check endpoint refuses empty answers.
  const bad = await t.evaluate(() => fetch("/api/lesson", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "check", question: "q", expect: "e", response: "" }) }).then((r) => r.status));
  check(bad === 400, "an empty check answer wasn't refused");
  await t.close();
});

await step("natural voice: lesson lines are fetched as audio (fake Azure), with the device voice as a choice", async () => {
  const v = await newPage();
  const before = stack.voiceCalls.length;
  await v.evaluate(() => goPage("learn"));
  await v.fill("#source", "photosynthesis");
  await v.click("#teach-btn");
  await v.waitForSelector("#lesson[open]", { timeout: 10000 });
  await v.waitForFunction(() => voiceState.clips.size > 0, null, { timeout: 8000 });
  await v.waitForTimeout(600);
  const call = stack.voiceCalls[before];
  check(call && call.key === "fake-voice-key" && call.body.includes("MultilingualNeural"), "the voice request didn't reach Azure correctly");
  const voices = await v.$$eval("#lesson-voice-pick option", (o) => o.map((x) => x.value));
  check(voices.filter((x) => x.startsWith("cloud:")).length === 4, "natural voices missing from the voice menu");
  const gpu = await v.evaluate(() => Boolean(navigator.gpu));
  check(voices.filter((x) => x.startsWith("local:")).length === (gpu ? 4 : 0), "on-device voices should be offered only where the graphics chip can be used");
  const bad = await v.evaluate(() => fetch("/api/voice", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "" }) }).then((r) => r.status));
  check(bad === 400, "empty voice text wasn't refused");
  await v.click("#lesson .sheet-close");
  await v.close();
  return `${stack.voiceCalls.length - before} lines read`;
});

await step("flashcards open with the new set", async () => {
  await p.evaluate(() => goPage("create"));
  await p.fill("#source", "photosynthesis");
  await p.click("#make-btn");
  await p.waitForFunction(() => $("status").textContent.startsWith("Ready:"), null, { timeout: 10000 });
  await p.evaluate(() => showView("cards"));
  check(await p.isVisible("#view-cards"), "flashcards screen didn't open");
  const text = await p.textContent("#view-cards");
  check(text.includes("Term 1"), "the new set's first card isn't showing");
});

await step("quiz: answer every question and earn tickets", async () => {
  const t0 = await p.evaluate(() => player.tickets);
  await p.evaluate(() => { showView("quiz"); startQuiz(); });
  for (let i = 0; i < 30; i++) {
    if (!(await p.$("#quiz-body .option:not([disabled])"))) break;
    await p.evaluate(() => { const q = state.set.quiz[quiz.i]; document.querySelectorAll("#quiz-body .option")[q.answer].click(); });
    const next = await p.$('#quiz-body button:has-text("Next question"), #quiz-body button:has-text("See my score")');
    if (next) await next.click();
  }
  await p.waitForTimeout(700);
  const won = (await p.evaluate(() => player.tickets)) - t0;
  check(won > 0, "no tickets earned");
  return `+${won} tickets`;
});

await step("boss battle: Play button opens it and the boss can be beaten", async () => {
  await p.evaluate(() => goPage("home"));
  await p.click("#hud-play");
  await p.waitForTimeout(300);
  await p.evaluate(() => { boss.next = "exam"; renderBossIntro("exam"); });
  await p.click("#boss-start");
  await p.waitForTimeout(1200);
  for (let i = 0; i < 40; i++) {
    if (await p.$(".boss-end")) break;
    await p.evaluate(() => { if (boss.active && !boss.locked && boss.q) bossAnswer(boss.q.answer); });
    await p.waitForTimeout(250);
  }
  await p.waitForSelector(".boss-end", { timeout: 8000 });
  const text = await p.textContent(".boss-end");
  check(/defeated/i.test(text), "boss wasn't defeated: " + text.slice(0, 80));
});

await step("boss arena: all four bosses fight, react, change phase and can be won or lost", async () => {
  const results = [];
  for (const type of ["exam", "clock", "shield", "hydra"]) {
    await p.evaluate((t) => renderBossIntro(t), type);
    check(await p.isVisible(".intro-battle .fighter") && await p.isVisible(".intro-battle .boss-sprite svg"), `${type}: the intro has no fighters`);
    await p.click("#boss-start");
    check(await p.isVisible("#battle .scene-art") && await p.isVisible("#hero") && await p.isVisible("#boss-hp"), `${type}: the arena is missing its scene, fighter or health bar`);
    check((await p.textContent("#boss-round")) === "Question 1", `${type}: no question counter`);
    const startHp = await p.evaluate(() => boss.hp);
    // A wrong answer: the boss attacks and the rules apply as before.
    const before = await p.evaluate(() => ({ hearts: boss.hearts, clock: boss.clockLeft }));
    await p.evaluate(() => bossAnswer((boss.q.answer + 1) % 4));
    check(await p.evaluate(() => document.querySelector("#fx-layer .fx-shot") !== null), `${type}: the boss didn't attack on a wrong answer`);
    const after = await p.evaluate(() => ({ hearts: boss.hearts, clock: boss.clockLeft, hp: boss.hp, shield: boss.shield }));
    if (type === "clock") check(before.clock - after.clock >= 5000, "clock: a wrong answer didn't cost 5 seconds");
    else check(after.hearts === before.hearts - 1, `${type}: a wrong answer didn't cost a heart`);
    if (type === "hydra") check(after.hp === startHp + 1 && await p.evaluate(() => document.querySelectorAll(".hy-head:not(.chopped)").length === boss.hp), "hydra: a new head wasn't drawn");
    // Play it out with right answers (and attacks for the Deadline).
    let sawPhase = 1;
    for (let i = 0; i < 80; i++) {
      if (await p.$(".boss-end")) break;
      const st = await p.evaluate(() => {
        if (!boss.active) return null;
        if (boss.type === "clock" && boss.energy >= 5) useAttack("blast");
        else if (boss.type === "clock" && boss.energy >= 1 && boss.hp <= 60 * boss.energy) useAttack("jab");
        else if (!boss.locked && boss.q) bossAnswer(boss.q.answer);
        return { phase: boss.phase, shield: boss.shield, rings: document.querySelectorAll("#barrier i:not(.down)").length, heads: document.querySelectorAll(".hy-head:not(.chopped)").length, hp: boss.hp, attr: document.getElementById("arena")?.dataset.phase };
      });
      if (st) {
        sawPhase = Math.max(sawPhase, st.phase);
        if (type === "shield") check(st.rings === st.shield, `shield: ${st.rings} rings drawn for ${st.shield} layers`);
        if (type === "hydra") check(st.heads === st.hp, `hydra: ${st.heads} heads drawn for ${st.hp}`);
        check(String(st.phase) === st.attr, `${type}: the arena's phase is out of step`);
      }
      await p.waitForTimeout(200);
    }
    await p.waitForSelector(".boss-end.won", { timeout: 8000 });
    check(sawPhase === 3, `${type}: never reached the final phase (got ${sawPhase})`);
    const end = await p.textContent(".boss-end");
    check(/defeated/i.test(end) && end.includes(type === "hydra" ? "Heads chopped" : "Damage dealt") && end.includes("Right answers"), `${type}: the victory screen is missing stats`);
    check(await p.isVisible(".end-battle .boss-sprite.ko"), `${type}: no beaten boss on the victory screen`);
    results.push(type);
  }
  // Losing: three wrong answers, then a defeat screen with a rematch.
  await p.evaluate(() => startBoss("exam"));
  for (let i = 0; i < 8 && !(await p.$(".boss-end")); i++) {
    await p.evaluate(() => { if (boss.active && !boss.locked) bossAnswer((boss.q.answer + 1) % 4); });
    await p.waitForTimeout(1200);
  }
  await p.waitForSelector(".boss-end.lost", { timeout: 9000 });
  check((await p.textContent(".boss-end")).includes("Rematch") && await p.isVisible(".end-battle .fighter.down"), "the defeat screen is missing the rematch or the fallen fighter");
  // The Deadline's abilities keep their costs and damage.
  await p.evaluate(() => { startBoss("clock"); boss.energy = 8; updateBossHud(); });
  const hp0 = await p.evaluate(() => boss.hp);
  await p.click('[data-attack="slam"]');
  check(await p.evaluate((h) => boss.hp === h - 220 && boss.energy === 5, hp0), "Slam should cost 3 energy and deal 220");
  await p.keyboard.press("e");
  check(await p.evaluate((h) => boss.hp === h - 670 && boss.energy === 0, hp0), "Brain Blast (E) should cost 5 energy and deal 450");
  check(await p.isDisabled('[data-attack="jab"]'), "abilities should lock with no energy");
  await p.evaluate(() => renderBossIntro("exam"));
  return results.join(", ");
});

await step("crew: start a crew and a friend joins it", async () => {
  await p.evaluate(() => goPage("home"));
  await p.click("#open-crew"); await p.waitForTimeout(200);
  await p.fill("#crew-name-me", "Sam"); await p.fill("#crew-new-name", "Test crew");
  await p.click("#crew-create button[type=submit]"); await p.waitForTimeout(500);
  const code = await p.evaluate(() => player.crew?.code);
  check(code && code.length === 5, "no crew code");
  const friend = await newPage();
  await friend.click("#open-crew"); await friend.waitForTimeout(200);
  await friend.fill("#crew-name-me", "Ali"); await friend.fill("#crew-code", code);
  await friend.click("#crew-join button[type=submit]"); await friend.waitForTimeout(600);
  const board = await friend.textContent("#crew-body");
  check(board.includes("Sam") && board.includes("Ali"), "board doesn't show both players");
  await friend.close();
  await p.evaluate(() => document.querySelectorAll("dialog[open]").forEach((d) => d.close()));
  return `code ${code}`;
});

await step("classroom: teacher makes a class, a student joins", async () => {
  const res = await p.request.post(`${stack.url}/api/classroom`, {
    headers: { origin: stack.url },
    data: { action: "create", className: "Bio 11", teacherName: "Ms. Lee", sets: [{ title: "Cells", cards: [{ front: "a", back: "b" }, { front: "c", back: "d" }, { front: "e", back: "f" }, { front: "g", back: "h" }], quiz: [] }] },
  });
  const created = await res.json();
  check(created.code && created.teacherKey, "class not created");
  const join = await p.request.post(`${stack.url}/api/classroom`, { data: { action: "join", code: created.code, playerId: "student-1234567", name: "Maya" } });
  check(join.ok(), "student couldn't join");
  const dash = await (await p.request.post(`${stack.url}/api/classroom`, { data: { action: "dashboard", code: created.code, teacherKey: created.teacherKey } })).json();
  check(dash.students?.some((s) => s.name === "Maya"), "teacher can't see the student");
  const wrongKey = await p.request.post(`${stack.url}/api/classroom`, { data: { action: "dashboard", code: created.code, teacherKey: "wrong" } });
  check(wrongKey.status() === 403, "dashboard opened with a wrong teacher key");
});

await step("sign in and delete the account (fake Google)", async () => {
  await p.evaluate(async () => { await signIn({ action: "signin", credential: "good-tester" }); });
  check((await p.textContent("#open-account")).includes("Tester"), "not signed in");
  const session = await p.evaluate(() => localStorage.getItem("cram-session"));
  const del = await p.request.post(`${stack.url}/api/account`, { headers: { authorization: `Bearer ${session}` }, data: { action: "delete" } });
  check(del.ok(), "delete failed");
});

await step("security: forged sign-ins, deleted accounts, script injection and flooding are all refused", async () => {
  const api = (path, data, headers = {}) => p.request.post(`${stack.url}${path}`, { headers, data });
  // Sign-ins can't be forged, and stop working once the account is deleted.
  const alice = await (await api("/api/account", { action: "signin", credential: "good-alice" })).json();
  const [, mac] = alice.session.split(".");
  const forged = Buffer.from(JSON.stringify({ sub: "tester", iat: Date.now(), exp: Date.now() + 1e9 })).toString("base64url");
  check((await p.request.get(`${stack.url}/api/account`, { headers: { authorization: `Bearer ${forged}.${mac}` } })).status() === 401, "a forged sign-in was accepted");
  await api("/api/account", { action: "delete" }, { authorization: `Bearer ${alice.session}` });
  check((await api("/api/account", { action: "save", data: { x: 1 } }, { authorization: `Bearer ${alice.session}` })).status() === 401, "an old sign-in still works after the account was deleted");
  // Script text in names is shown as text, never run, on the teacher's dashboard.
  const bad = `<img src=x onerror="window.__xss=1">`;
  const cards = ["a", "c", "e", "g"].map((f) => ({ front: f, back: f + "!" }));
  const cls = await (await api("/api/classroom", { action: "create", className: bad, teacherName: bad, sets: [{ title: bad, cards, quiz: [{ question: "Real question?", options: ["1", "2", "3", "4"], answer: 0, explanation: bad }] }] })).json();
  await api("/api/classroom", { action: "join", code: cls.code, playerId: "xss-student-01", name: bad });
  // A student can only report questions that are really in the set.
  await api("/api/classroom", { action: "report", code: cls.code, playerId: "xss-student-01", setTitle: cls.sets[0].title, kind: "quiz", score: 0, total: 1, missed: ["Real question?", bad, "made-up question"] });
  const dash = await (await api("/api/classroom", { action: "dashboard", code: cls.code, teacherKey: cls.teacherKey })).json();
  check(dash.trouble.length === 1 && dash.trouble[0].prompt === "Real question?", "made-up questions reached the teacher's dashboard");
  await p.evaluate(async ({ code, key }) => {
    window.__xss = 0;
    (player.teaching ||= []).push({ code, key, name: "x" });
    openSheet("classroom");
    await openDashboard(code);
  }, { code: cls.code, key: cls.teacherKey });
  await p.waitForTimeout(400);
  check(await p.evaluate(() => window.__xss === 0 && !document.querySelector("#class-body img[src='x']")), "script text in a name was treated as HTML");
  check((await p.textContent("#class-body")).includes("onerror"), "the dashboard didn't show the class");
  await p.evaluate(() => { player.teaching.pop(); document.querySelectorAll("dialog[open]").forEach((d) => d.close()); });
  // One computer can't fill a class with fake students or guess codes quickly.
  let joined = 0;
  for (let i = 0; i < 90; i++) if ((await api("/api/classroom", { action: "join", code: cls.code, playerId: `bot-${String(i).padStart(8, "0")}`, name: `Bot ${i}` })).ok()) joined++;
  check(joined < 85, `${joined} fake students joined one class from one computer`);
  let guesses = 0;
  for (let i = 0; i < 70; i++) if ((await api("/api/classroom", { action: "join", code: "ZZZZ" + String(i).padStart(2, "0"), playerId: "guesser-00001", name: "G" })).status() === 404) guesses++;
  check(guesses <= 60, `${guesses} wrong class codes were allowed in a row`);
  return `${joined} of 90 fake joins and ${guesses} of 70 code guesses got through before the limit`;
});

await step("AI limits: requests from another website are refused", async () => {
  const res = await p.request.post(`${stack.url}/api/generate`, { headers: { origin: "https://evil.example" }, data: { text: "x", device: "d-12345678" } });
  check(res.status() === 403, `expected 403, got ${res.status()}`);
});

await step("phone size: nothing scrolls sideways", async () => {
  const phone = await newPage(390);
  const wide = await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  await phone.close();
  check(!wide, "the page is wider than the phone screen");
});

await step("no errors in the page", async () => { check(pageErrors.length === 0, pageErrors.join(" | ")); });

await browser.close();
stack.stop();
console.log(failed ? `\n${failed} check(s) failed.` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
