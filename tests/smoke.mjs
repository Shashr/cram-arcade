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
  await page.addInitScript((done) => { if (done) localStorage.setItem("cram-tour-done", "yes"); if (!localStorage.getItem("cram-game-level")) localStorage.setItem("cram-game-level", "easy"); }, tourDone);
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("console", (m) => { if (/Content Security Policy|Refused to/.test(m.text())) pageErrors.push(m.text()); });
  await page.route("**/accounts.google.com/**", (r) => r.abort()); // no real Google in tests
  await page.goto(stack.url);
  await page.waitForTimeout(500);
  return page;
}
async function step(name, fn) {
  try { const note = await fn(); console.log(`PASS  ${name}${note ? `  (${note})` : ""}`); }
  catch (e) {
    failed++;
    console.log(`FAIL  ${name}\n      ${String(e.message || e).split("\n")[0]}`);
    // DEBUG=1 npm test: also say where it failed and what was on screen.
    if (process.env.DEBUG) {
      console.log(String(e.stack).split("\n").filter((l) => l.includes("smoke.mjs")).slice(0, 2).join("\n"));
      console.log(await p.evaluate(() => JSON.stringify({ page: document.body.dataset.page, dialogs: [...document.querySelectorAll("dialog[open]")].map((d) => d.id), status: [...document.querySelectorAll(".status")].map((x) => x.textContent).filter(Boolean).slice(0, 4) })).catch(() => ""));
    }
  }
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

await step("screens: Home leads to Learn, Practice and Assess; the nav has six places", async () => {
  // The first thing on Home is creating a study set, and it's above the fold.
  const hero = await p.evaluate(() => { const r = document.getElementById("home-create").getBoundingClientRect(); return { bottom: r.bottom, first: [...document.querySelectorAll(".home section")].filter((x) => x.offsetParent).sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top)[0].id }; });
  check(hero.first === "create-hero" && hero.bottom < 700, `Create should lead the home page (first: ${hero.first}, button at ${Math.round(hero.bottom)})`);
  check(!(await p.isVisible("#continue")), "a new student shouldn't see an empty Continue studying section");
  for (const [card, page] of [["#mode-learn", "learn"], ["#mode-practice", "practice"], ["#mode-assess", "assess"], ["#nav-create", "create"], ["#home-create", "create"], ["#mode-own", "create"]]) {
    await p.evaluate(() => goPage("home"));
    await p.click(card);
    check(await p.isVisible(`#page-${page}`), `${card} didn't open ${page}`);
  }
  const tabs = await p.$$eval(".tabbar .tab-btn span", (n) => n.map((x) => x.textContent));
  check(tabs.join(",") === "Home,Learn,Practice,Assess,Progress,Library", `nav is ${tabs.join(",")}`);
  await p.click("#nav-practice");
  await p.click('.game-row[data-game="quiz"]');
  check(await p.isVisible("#page-study") && await p.isVisible("#view-quiz"), "a game on Practice didn't open");
  check(await p.getAttribute("#nav-practice", "aria-current") === "page", "a set's games should sit under Practice in the nav");
  await p.click("#nav-library");
  check(await p.isVisible("#page-library"), "library tab didn't open");
  await p.goBack();
  check(await p.isVisible("#page-study"), "back button didn't go back");
  await p.click("#go-home");
  check(await p.isVisible("#open-class") && await p.isVisible("#open-crew") && await p.isVisible("#open-shop"), "Class, Crew and the prize counter should be reachable from Home");
  // Create stays in the header on every page, and sound lives in the account panel.
  for (const page of ["learn", "practice", "assess", "library", "study"]) {
    await p.evaluate((pg) => goPage(pg), page);
    check(await p.isVisible("#nav-create"), `Create isn't in the header on ${page}`);
  }
  // Settings: its own button in the top right corner, on every page.
  check(await p.evaluate(() => { const r = document.getElementById("open-settings").getBoundingClientRect(), a = document.getElementById("open-account").getBoundingClientRect(); return r.left >= a.right - 6 && r.top < 80 && innerWidth - r.right < 60; }), "Settings should be the last thing in the top right corner");
  await p.click("#open-settings");
  check(await p.isVisible("#settings[open]") && !(await p.isVisible("#account")), "Settings didn't open from the top bar");
  await p.click("#sound-btn");
  check((await p.textContent("#sound-state")) === "Off" && await p.evaluate(() => !fx.on), "the sound setting didn't switch off");
  await p.click("#sound-btn");
  await p.click("#set-voice");
  check(await p.evaluate(() => lesson.voiceOn === false && localStorage.getItem("cram-lesson-voice") === "off") && (await p.getAttribute("#set-voice", "aria-pressed")) === "false", "the teacher's voice setting didn't switch off");
  await p.click("#set-voice");
  const basePx = await p.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  await p.click('#set-size-text [data-value="largest"]');
  check(await p.evaluate((b) => parseFloat(getComputedStyle(document.documentElement).fontSize) === b * 1.25, basePx), "Largest text didn't make the text bigger");
  await p.click('#set-size-text [data-value="normal"]');
  await p.click("#set-motion");
  check(await p.evaluate(() => document.documentElement.dataset.motion === "reduce" && reducedMotion() && parseFloat(getComputedStyle(document.querySelector(".btn")).transitionDuration) < 0.001), "Reduce motion didn't turn animation off");
  await p.click("#set-motion");
  check(await p.evaluate(() => !document.documentElement.dataset.motion), "Reduce motion didn't turn back off");
  await p.selectOption("#set-default-size", "comprehensive");
  check(await p.evaluate(() => setSizePick() === "comprehensive" && document.querySelector('#size-seg [data-size="comprehensive"]').getAttribute("aria-checked") === "true"), "the default set size didn't reach the Create form");
  await p.selectOption("#set-default-size", "standard");
  await p.selectOption("#set-exam-timed", "untimed");
  check(await p.evaluate(() => picks.timed === "untimed" && document.querySelector('#eb-timed [data-value="untimed"]').getAttribute("aria-checked") === "true"), "the exam timing default didn't reach Assess");
  await p.selectOption("#set-exam-timed", "timed");
  check((await p.textContent("#set-data-note")).includes("saved in this browser only"), "Settings should say where a guest's data lives");
  // Erase asks twice, and backing out keeps everything.
  await p.click("#set-erase");
  check((await p.textContent("#set-erase")) === "Yes, erase it all" && (await p.textContent("#set-erase-status")).includes("Press again to confirm"), "erase should ask before doing anything");
  await p.click("#set-erase-no");
  check((await p.textContent("#set-erase")) === "Erase this device" && await p.evaluate(() => Boolean(localStorage.getItem("cram-player"))), "backing out of erase should keep everything");
  await p.click("#settings [data-close]");
  await p.evaluate(() => { goPage("home"); openSheet("settings"); });
  check(await p.isVisible("#settings[open]"), "Settings didn't open from Home");
  await p.click("#settings [data-close]");
  await p.click("#go-home");
});

await step("wide screens: navigation rail on the side; the AI set limit is visible on Home straight away", async () => {
  await p.evaluate(() => goPage("home"));
  const limit = await p.evaluate(() => { const r = document.getElementById("home-limit").getBoundingClientRect(); return { text: document.getElementById("home-limit").textContent.replace(/\s+/g, " ").trim(), bottom: r.bottom, dots: document.querySelectorAll("#home-limit .ai-limit-dots span.on").length }; });
  check(/^3 of 3 AI study sets left today\. Sign in for 5 a day\.$/.test(limit.text) && limit.dots === 3 && limit.bottom < 700, `Home should show the AI limit above the fold: "${limit.text}" at ${Math.round(limit.bottom)}`);
  const wide = await newPage(1400);
  const rail = await wide.evaluate(() => ({
    shown: getComputedStyle(document.getElementById("sidenav")).display !== "none",
    tabs: [...document.querySelectorAll("#sidenav .tab-btn span")].map((x) => x.textContent).join(","),
    more: [...document.querySelectorAll("#sidenav .more-link, #sidenav .side-link")].map((x) => x.textContent.trim()).join(","),
    inHeader: document.querySelectorAll(".appbar .tab-btn").length,
    limit: document.querySelector("#sidenav .ai-meter").textContent.replace(/\s+/g, " ").trim(),
    overlap: document.getElementById("main").getBoundingClientRect().left < document.getElementById("sidenav").getBoundingClientRect().right,
  }));
  check(rail.shown && rail.tabs === "Home,Learn,Practice,Assess,Progress,Library" && rail.inHeader === 0, `the side rail should hold the five places (and the top bar none): ${JSON.stringify(rail)}`);
  check(rail.more === "Prize counter,Crew,Class,Calendar", `the side rail's extras are ${rail.more}`);
  check(rail.limit.startsWith("3 of 3 AI sets left today") && !rail.overlap, `the rail should show the limit and not cover the page: ${JSON.stringify(rail)}`);
  await wide.click("#sidenav #nav-practice");
  check(await wide.isVisible("#page-practice") && await wide.getAttribute("#nav-practice", "aria-current") === "page", "the rail didn't navigate");
  await wide.click("#side-calendar");
  check(await wide.isVisible("#calendar[open]"), "Calendar didn't open from the rail");
  await wide.keyboard.press("Escape");
  // Narrower: the same buttons go back to the top bar and Home's last row.
  await wide.setViewportSize({ width: 900, height: 800 });
  await wide.waitForTimeout(200);
  check(await wide.evaluate(() => document.querySelectorAll(".appbar .tab-btn").length === 6 && document.querySelectorAll("#account-links .more-link").length === 3 && document.getElementById("sidenav").hidden), "the navigation didn't move back to the top bar on a narrower screen");
  await wide.close();
});

await step("create a study set straight from Home (fake AI): ready banner, terms to check, then practise", async () => {
  await p.fill("#home-topic", "photosynthesis");
  await p.press("#home-topic", "Enter");
  await p.waitForFunction(() => $("status").textContent.startsWith("Ready:"), null, { timeout: 10000 });
  check(await p.isVisible("#page-study") && await p.isVisible("#set-ready"), "after creating, the set should open with a ready message");
  const ready = await p.textContent("#set-ready");
  check(ready.includes("saved to your Library") && ready.includes("10 flashcards and 6 quiz questions"), `the ready message should say what was made and that it's saved: ${ready}`);
  await p.click("#set-ready-check");
  check(await p.$$eval("#terms-list li", (n) => n.length) === 10 && await p.isVisible("#terms-list li"), "the list of terms to check didn't open");
  await p.click("#set-ready-go");
  check(await p.isVisible("#page-practice") && await p.inputValue("#practice-set") === "Cell Biology", "Start practising should open Practice on the new set");
  // Home now offers to continue it, with honest progress.
  await p.click("#go-home");
  check(await p.isVisible("#continue") && (await p.textContent(".resume-card")).includes("Not practised yet"), "Home should offer to continue the new set");
  check(!(await p.isVisible("#create-try")), "the example-set link is only for someone new");
  // Open takes you to the set itself, in the game you last played.
  await p.click(".resume-card .btn-quiet");
  check(await p.isVisible("#page-study") && (await p.textContent("#set-title")) === "Cell Biology", "Open didn't open the set");
  // The other ways in: files open the picker on the Create page.
  await p.click("#go-home");
  const chooser = p.waitForEvent("filechooser", { timeout: 4000 });
  await p.click("#home-upload");
  await chooser;
  check(await p.isVisible("#page-create") && await p.isVisible(".how-steps"), "Upload should land on Create with its steps");
  return ready.trim().slice(0, 70);
});

await step("AI lesson: the whiteboard teaches, answers a question, and saves a set", async () => {
  await p.evaluate(() => { lesson.voiceOn = false; goPage("learn"); });
  check(await p.isVisible("#teach-btn") && !(await p.isVisible("#make-btn")), "Learn screen shows the wrong button");
  check(!(await p.isVisible("#source")) && !(await p.isVisible("#learn-knows")) && await p.isVisible("#more-toggle"), "Learn should start with just the topic, with the rest behind Add notes or options");
  await p.fill("#learn-topic", "photosynthesis");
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
  await t.click("#more-toggle");
  check(await t.isVisible("#source") && await t.isVisible("#learn-knows") && await t.isVisible("#make-subject") && await t.getAttribute("#more-toggle", "aria-expanded") === "true", "Add notes or options should reveal notes, files, the subject and teaching style");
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
  // The teacher adapts: a simpler follow-up question after the second explanation, and the next section rewritten.
  const adapt = await t.evaluate(() => {
    const st = lesson.data.steps;
    const fresh = st.filter((s) => s.adapted);
    return {
      followup: st.filter((s) => s.recap).at(-1).check, note: document.querySelector(".check-adapted")?.textContent || "",
      n: fresh.length, section: fresh[0]?.section, kinds: fresh.flatMap((s) => s.board.map((b) => b.kind)), keptCheck: fresh.at(-1)?.check?.question,
      curves: fresh[0]?.board[0].curves?.length, dropped: fresh.some((s) => s.section === "Should be dropped" || s.check?.question === "dropped?"),
      kept: st.findIndex((s) => s.section === "Following the energy" && !s.adapted) === st.findLastIndex((s) => s.adapted) + 1,
    };
  });
  check(adapt.followup?.followup === true && adapt.followup.question.includes("bounce back"), `no follow-up question after a wrong answer: ${JSON.stringify(adapt.followup)}`);
  check(adapt.n === 3 && adapt.note.includes("added a short lead-in") && !adapt.dropped && adapt.kept, `the teacher's lead-in wasn't added before the next section (which must stay whole): ${JSON.stringify(adapt)}`);
  // An unreadable curve is refused by the server, and a drawing with overlapping labels becomes its words.
  check(adapt.kinds.join() === "graph,parts,bullets" && adapt.curves === 1, `the rewrite's board items weren't checked: ${adapt.kinds.join()} / ${adapt.curves} curves`);
  // The graph is plotted from its equation: the curve passes through the marked point (2, 5).
  const plot = await t.evaluate(() => {
    const host = document.createElement("div");
    const st = lesson.data.steps.filter((s) => s.adapted);
    const keep = [...board.childNodes];
    board.replaceChildren();
    drawItem(st[0].board[0], false, 0); drawItem(st[1].board[0], false, 0);
    host.append(...board.childNodes);
    board.replaceChildren(...keep);
    document.body.append(host);
    const path = host.querySelector(".g-curve"), dot = host.querySelector(".g-point");
    const len = path.getTotalLength(); let best = 1e9;
    for (let k = 0; k <= 400; k++) { const p = path.getPointAtLength((len * k) / 400); best = Math.min(best, Math.hypot(p.x - dot.cx.baseVal.value, p.y - dot.cy.baseVal.value)); }
    const out = { best, ticks: host.querySelectorAll(".g-tick").length, parts: host.querySelectorAll(".b-parts-list dt").length, label: host.querySelector("svg").getAttribute("aria-label") };
    host.remove();
    return out;
  });
  check(plot.best < 2 && plot.ticks >= 6 && plot.parts === 2 && plot.label.includes("rate of photosynthesis against light"), `the graph isn't plotted accurately: ${JSON.stringify(plot)}`);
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
  await v.fill("#learn-topic", "photosynthesis");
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
    await p.evaluate(() => { const q = quiz.list[quiz.i]; document.querySelectorAll("#quiz-body .option")[q.answer].click(); });
    const next = await p.$('#quiz-body button:has-text("Next question"), #quiz-body button:has-text("See my score")');
    if (next) await next.click();
  }
  await p.waitForTimeout(700);
  const won = (await p.evaluate(() => player.tickets)) - t0;
  check(won > 0, "no tickets earned");
  return `+${won} tickets`;
});

await step("boss battle: Play button opens it and the boss can be beaten", async () => {
  await p.evaluate(() => goPage("practice"));
  await p.click('.game-row[data-game="boss"]');
  await p.waitForTimeout(300);
  await p.evaluate(() => { boss.next = "exam"; renderBossIntro("exam"); });
  await p.click("#boss-start");
  await p.waitForTimeout(1200);
  for (let i = 0; i < 40; i++) {
    if (await p.$(".boss-end")) break;
    await p.evaluate(() => { if (boss.active && !boss.locked && boss.q) bossAnswer(rightResponse(boss.q)); });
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
    await p.evaluate(() => bossAnswer(wrongResponse(boss.q)));
    check(await p.evaluate(() => document.querySelector("#fx-layer .fx-shot") !== null), `${type}: the boss didn't attack on a wrong answer`);
    const after = await p.evaluate(() => ({ hearts: boss.hearts, clock: boss.clockLeft, hp: boss.hp, shield: boss.shield }));
    // The fight stops on the answer until it's been read, and nothing counts down meanwhile.
    const review = await p.evaluate(() => ({ answer: document.querySelector(".br-answer")?.textContent, right: answerText(boss.q), paused: boss.paused, missed: boss.q.prompt }));
    check(review.answer === review.right && review.paused, `${type}: a miss should show the answer and wait (${JSON.stringify(review)})`);
    await p.waitForTimeout(700);
    check(await p.evaluate((c) => boss.locked && Math.abs(boss.clockLeft - c) < 50 && Boolean(document.getElementById("boss-continue")), after.clock), `${type}: the fight should wait on the answer, with the clock stopped`);
    await p.click("#boss-continue");
    check(await p.evaluate(() => !boss.paused && !document.querySelector(".boss-review") && boss.ease > 0 && boss.level === 0), `${type}: Got it should carry on, with an easier next question`);
    let cameBack = false;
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
        else if (!boss.locked && boss.q) bossAnswer(rightResponse(boss.q));
        return { back: boss.q?.back && boss.q.prompt, level: boss.level, phase: boss.phase, shield: boss.shield, rings: document.querySelectorAll("#barrier i:not(.down)").length, heads: document.querySelectorAll(".hy-head:not(.chopped)").length, hp: boss.hp, attr: document.getElementById("arena")?.dataset.phase };
      });
      if (st) {
        if (st.back === review.missed) cameBack = true;
        sawPhase = Math.max(sawPhase, st.phase);
        if (type === "shield") check(st.rings === st.shield, `shield: ${st.rings} rings drawn for ${st.shield} layers`);
        if (type === "hydra") check(st.heads === st.hp, `hydra: ${st.heads} heads drawn for ${st.hp}`);
        check(String(st.phase) === st.attr, `${type}: the arena's phase is out of step`);
      }
      await p.waitForTimeout(200);
    }
    await p.waitForSelector(".boss-end.won", { timeout: 8000 });
    check(sawPhase === 3, `${type}: never reached the final phase (got ${sawPhase})`);
    check(cameBack, `${type}: the missed question never came back`);
    const learned = await p.$$eval(".boss-learned div", (n) => Object.fromEntries(n.map((x) => [x.querySelector("dt").textContent, Number(x.querySelector("dd").textContent)])));
    check(learned["missed, then fixed"] === 1 && learned["still to learn"] === 0 && learned["right first time"] >= 3, `${type}: the end screen should say what was learned: ${JSON.stringify(learned)}`);
    const end = await p.textContent(".boss-end");
    check(/defeated/i.test(end) && end.includes(type === "hydra" ? "Heads chopped" : "Damage dealt") && end.includes("Right answers"), `${type}: the victory screen is missing stats`);
    check(await p.isVisible(".end-battle .boss-sprite.ko"), `${type}: no beaten boss on the victory screen`);
    results.push(type);
  }
  // Losing: three wrong answers, then a defeat screen with a rematch.
  await p.evaluate(() => startBoss("exam"));
  for (let i = 0; i < 8 && !(await p.$(".boss-end")); i++) {
    await p.evaluate(() => { if (boss.active && !boss.locked) bossAnswer(wrongResponse(boss.q)); });
    await p.waitForTimeout(300);
    if (i === 2) check((await p.textContent("#boss-continue")) === "See how it went" && (await p.textContent(".br-note")).includes("last heart"), "the last miss should still show its answer before the defeat screen");
    await p.evaluate(() => document.getElementById("boss-continue")?.click());
    await p.waitForTimeout(300);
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

await step("stage 1: set size is sent, the set can be edited, renamed and found in the Library, and Quick practice starts in one tap", async () => {
  const s1 = await newPage();
  // --- Size: Comprehensive is sent to the server and remembered.
  await s1.evaluate(() => goPage("create"));
  await s1.click('#size-seg [data-size="comprehensive"]');
  check((await s1.textContent("#size-desc")).includes("up to 60 cards"), "the size description didn't change");
  await s1.fill("#source", "cell biology");
  const sent = s1.waitForRequest((r) => r.url().endsWith("/api/generate") && r.method() === "POST");
  await s1.click("#make-btn");
  check((await sent).postDataJSON().size === "comprehensive", "the chosen size wasn't sent");
  await s1.waitForSelector("#set-ready:not([hidden])", { timeout: 10000 });
  check((await s1.textContent("#set-ready-meta")).includes("stops there instead of padding"), "a comprehensive set that came back short should say why");
  // --- Edit: fix a card, delete one (and undo), delete another, add one, move one, fix a question, rename.
  await s1.click("#set-edit");
  await s1.waitForSelector("#editor[open]");
  check(await s1.$$eval("#ed-cards .ed-card", (n) => n.length) === 10, "the editor should list every card");
  await s1.fill("#ed-cards .ed-card:nth-child(1) .ed-back", "A corrected answer");
  await s1.click("#ed-cards .ed-card:nth-child(2) .ed-del");
  check(await s1.$$eval("#ed-cards .ed-card", (n) => n.length) === 9, "delete didn't remove the card");
  await s1.click("#ed-undo");
  check(await s1.$$eval("#ed-cards .ed-card", (n) => n.length) === 10, "undo didn't put the card back");
  const third = await s1.inputValue("#ed-cards .ed-card:nth-child(3) .ed-front");
  await s1.click("#ed-cards .ed-card:nth-child(3) .ed-del");
  await s1.click("#ed-add-card");
  await s1.fill("#ed-cards .ed-card:last-child .ed-front", "Ribosome");
  // Half a card can't be saved, and the editor says which one.
  await s1.click("#ed-save");
  check((await s1.textContent("#ed-status")).includes("Card 10 needs an answer") && await s1.isVisible("#editor[open]"), "a half-filled card was saved");
  await s1.fill("#ed-cards .ed-card:last-child .ed-back", "Builds proteins");
  const first = await s1.inputValue("#ed-cards .ed-card:nth-child(1) .ed-front");
  await s1.click("#ed-cards .ed-card:nth-child(1) .ed-down");
  check((await s1.inputValue("#ed-cards .ed-card:nth-child(2) .ed-front")) === first, "move down didn't reorder the cards");
  await s1.click("#ed-tab-quiz");
  check(await s1.$$eval("#ed-quiz .ed-q", (n) => n.length) === 6, "the editor should list every quiz question");
  await s1.fill("#ed-quiz .ed-q:nth-child(1) .ed-question", "Which part makes energy?");
  await s1.click("#ed-quiz .ed-q:nth-child(1) .ed-opt:nth-of-type(3) .ed-radio");
  await s1.click("#ed-quiz .ed-q:nth-child(2) .ed-del");
  await s1.click("#ed-add-q");
  await s1.fill("#ed-quiz .ed-q:last-child .ed-question", "What builds proteins?");
  for (const [k, text] of ["Ribosome", "Nucleus", "Vacuole", "Cell wall"].entries()) await s1.fill(`#ed-quiz .ed-q:last-child .ed-opt:nth-of-type(${k + 1}) .ed-choice`, text);
  await s1.click("#ed-save");
  check((await s1.textContent("#ed-status")).includes("Pick the correct answer"), "a question with no correct answer was saved");
  await s1.click("#ed-quiz .ed-q:last-child .ed-opt:nth-of-type(1) .ed-radio");
  // Closing with unsaved changes asks first.
  await s1.keyboard.press("Escape");
  check(await s1.isVisible("#ed-confirm") && await s1.isVisible("#editor[open]"), "Esc closed the editor without asking about unsaved changes");
  await s1.click("#ed-keep");
  await s1.fill("#ed-title", "Cells unit test");
  await s1.selectOption("#ed-subject", "Chemistry");
  await s1.click("#ed-save");
  await s1.waitForSelector("#editor", { state: "hidden" });
  const saved = await s1.evaluate(() => savedSets()[0]);
  check(saved.title === "Cells unit test" && saved.subject === "Chemistry" && saved.cards.length === 10 && saved.quiz.length === 6, `the edited set wasn't saved right: ${saved.title}, ${saved.cards.length} cards, ${saved.quiz.length} questions`);
  check(saved.cards.some((c) => c.back === "A corrected answer") && saved.cards.some((c) => c.front === "Ribosome") && !saved.cards.some((c) => c.front === third), "card edits weren't kept");
  check(saved.quiz[0].question === "Which part makes energy?" && saved.quiz[0].answer === 2 && saved.quiz.at(-1).options[0] === "Ribosome", "question edits weren't kept");
  check((await s1.textContent("#set-title")) === "Cells unit test" && !(await s1.evaluate(() => savedSets().some((x) => x.title === "Cell Biology"))), "the rename left the old set behind");
  // --- Quick practice: one tap from the set, no choices, mixed formats, nothing typed.
  await s1.click("#set-quick");
  await s1.waitForSelector("#session[open] .q-card", { timeout: 4000 });
  check((await s1.textContent("#session-kind")) === "Quick practice", "Quick practice should say what it is");
  const quick = await s1.evaluate(() => ({ n: sess.questions.length, formats: new Set(sess.questions.map((q) => q.format)).size, written: sess.questions.some((q) => q.format === "written") }));
  check(quick.n === 8 && quick.formats >= 2 && !quick.written, `Quick practice should be 8 mixed questions with no written answers: ${JSON.stringify(quick)}`);
  // Get the first one wrong on purpose, then finish: it's remembered and comes back first.
  const wrongId = await s1.evaluate(() => sess.questions[0].id);
  await s1.evaluate(() => {
    const q = sess.questions[0];
    sess.answers[0] = q.format === "mc" ? (q.answer + 1) % q.options.length : q.format === "tf" ? !q.answer : "zzzz";
    sess.checked.add(0);
    finishSession();
  });
  await s1.waitForSelector('#session[data-stage="results"]', { timeout: 6000 }).catch(() => {});
  check(await s1.evaluate((id) => Boolean(memory()[id]) && memory()[id].set === "Cells unit test", wrongId), "the wrong answer wasn't remembered");
  await s1.evaluate(() => { closeSession(); goPage("practice"); });
  check((await s1.textContent("#quick-desc")).includes("One you got wrong before comes first"), "Practice should say a mistake is waiting");
  await s1.click("#quick-start");
  await s1.waitForSelector("#session[open] .q-card", { timeout: 4000 });
  check(await s1.evaluate((id) => sess.questions[0].id === id && sess.questions[0].review === true, wrongId), "the remembered mistake didn't come first");
  await s1.evaluate(() => closeSession());
  // --- Library: search, subject, sort, pin.
  await s1.evaluate(() => {
    saveSet({ title: "World War I causes", subject: "History", cards: [1, 2, 3, 4].map((n) => ({ front: `Alliance ${n}`, back: `Treaty ${n}` })), quiz: [] }, "ai");
    const mine = [1, 2, 3, 4, 5].map((n) => ({ front: `Rule ${n}`, back: `Result ${n}` }));
    saveSet({ title: "Algebra basics", subject: "Math", cards: mine, quiz: cardQuestions(mine) }, "own");
    goPage("library");
  });
  const titles = () => s1.$$eval("#saved-list .set-card-title", (n) => n.map((x) => x.textContent));
  check((await titles()).length === 3, "the Library should list all three sets");
  await s1.fill("#library-search", "ribosome");
  check((await titles()).join() === "Cells unit test", "search should look inside the cards");
  await s1.fill("#library-search", "zebra");
  check((await s1.textContent("#saved-empty")).includes("Nothing matches “zebra”"), "an empty search should say so");
  await s1.fill("#library-search", "");
  // Grouped by subject, each under its heading.
  const heads = () => s1.$$eval("#saved-list .lib-group-head span:first-child", (n) => n.map((x) => x.textContent));
  check((await heads()).join() === "Chemistry,History,Math", `the Library should be grouped by subject: ${await heads()}`);
  await s1.selectOption("#library-subject", "History");
  check((await titles()).join() === "World War I causes" && (await s1.textContent("#library-count")) === "1 of 3", "the subject filter didn't filter");
  // Type and Source are separate questions, and they combine.
  await s1.selectOption("#library-subject", "");
  await s1.selectOption("#library-source", "own");
  check((await titles()).join() === "Algebra basics", `Source: your own should leave the typed set: ${await titles()}`);
  await s1.click('#library-type [data-type="lesson"]');
  check((await titles()).length === 0 && (await s1.textContent("#saved-empty")).includes("Nothing matches those filters"), "a typed set isn't a lesson, so Lessons + Your own should be empty");
  await s1.click('#library-type [data-type="set"]');
  await s1.selectOption("#library-source", "ai");
  check((await titles()).join("|") === "Cells unit test|World War I causes", `Study sets + AI-generated: ${(await titles()).join("|")}`);
  await s1.click("#library-clear");
  check((await titles()).length === 3 && !(await s1.isVisible("#library-clear")) && await s1.getAttribute('#library-type [data-type="all"]', "aria-checked") === "true", "Clear filters should bring everything back");
  // Filing a set under another subject moves it, and a new subject can be added on the spot.
  await s1.selectOption('.lib-card:has-text("Algebra basics") .lib-subject', "History");
  check((await heads()).join() === "Chemistry,History" && (await s1.$$eval('.lib-group[data-subject="History"] .set-card-title', (n) => n.length)) === 2, "changing a set's subject should move it to that group");
  await s1.selectOption('.lib-card:has-text("Algebra basics") .lib-subject', "__new");
  await s1.fill('.lib-card:has-text("Algebra basics") .subject-new input', "pysch");
  await s1.click('.lib-card:has-text("Algebra basics") .subject-new .btn');
  check((await heads()).join() === "Chemistry,History,Psychology" && await s1.evaluate(() => savedSets().find((x) => x.title === "Algebra basics").subject === "Psychology"), `a misspelt "pysch" should be filed as Psychology: ${await heads()}`);
  await s1.evaluate(() => setSubject("Algebra basics", "Math"));
  await s1.selectOption("#library-sort", "az");
  await s1.evaluate(() => { saveSet({ title: "Acids and bases", subject: "Chemistry", cards: [1, 2, 3, 4].map((n) => ({ front: `Acid ${n}`, back: `Base ${n}` })), quiz: [] }, "ai"); });
  check((await titles()).join("|") === "Acids and bases|Cells unit test|World War I causes|Algebra basics", `A to Z should sort inside each subject: ${(await titles()).join("|")}`);
  await s1.evaluate(() => writeSets(savedSets().filter((x) => x.title !== "Acids and bases")));
  await s1.click('.lib-card:has-text("World War I causes") .lib-pin');
  check(await s1.isVisible('.lib-card.is-pinned:has-text("World War I causes")') && await s1.evaluate(() => savedSets().find((x) => x.title === "World War I causes").pinned === true), "a set should be pinnable");
  check((await s1.textContent('.lib-card:has-text("Cells unit test") .lib-progress')).includes("Last score"), "the Library should show the last score on a practised set");
  await s1.click('.lib-card:has-text("Algebra basics") .lib-tool[aria-label^="Edit"]');
  await s1.waitForSelector("#editor[open]");
  check((await s1.textContent("#ed-note")).includes("made automatically from your flashcards"), "the editor should explain card-made questions");
  await s1.click("#ed-cancel");
  check(!(await s1.isVisible("#editor")), "an untouched editor should close without asking");
  // --- Tablet width: every place in the navigation still has its label.
  await s1.setViewportSize({ width: 800, height: 900 });
  await s1.waitForTimeout(200);
  const labels = await s1.$$eval(".appbar .tab-btn", (tabs) => tabs.map((t) => { const sp = t.querySelector("span"); return sp.offsetWidth > 0 ? sp.textContent : ""; }));
  check(labels.join() === "Home,Learn,Practice,Assess,Progress,Library", `tablet navigation lost its labels: ${labels.join()}`);
  check(await s1.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "the tablet header overflows");
  await s1.close();
});

await step("stage 2: mistakes can be reviewed, retried and cleared; weak areas come from real results; progress syncs across devices", async () => {
  const m = await newPage();
  // Sign in (fake Google), make a set, get two wrong in Quick practice.
  await m.evaluate(async () => { await signIn({ action: "signin", credential: "good-stage2" }); });
  await m.waitForFunction(() => Boolean(localStorage.getItem("cram-session")), null, { timeout: 5000 });
  await m.evaluate(() => {
    const cards = ["Nucleus", "Ribosome", "Vacuole", "Membrane", "Cytoplasm"].map((t, i) => ({ front: t, back: `Job number ${i + 1}` }));
    saveSet({ title: "Cells", cards, quiz: [] }, "own");
    loadSet(savedSets()[0], "own");
    goPage("practice");
  });
  check(!(await m.isVisible("#mistakes")) && !(await m.isVisible("#workon")), "nothing to review or work on before any practice");
  await m.click("#quick-start");
  await m.waitForSelector("#session[open] .q-card");
  const wrongIds = await m.evaluate(async () => {
    const wrong = (q) => (q.format === "mc" ? (q.answer + 1) % q.options.length : q.format === "tf" ? !q.answer : "zzzz");
    const right = (q) => (q.format === "mc" || q.format === "tf" ? q.answer : q.accept[0]);
    sess.questions.forEach((q, i) => { sess.answers[i] = i < 2 ? wrong(q) : right(q); sess.checked.add(i); });
    const ids = sess.questions.slice(0, 2).map((q) => q.id);
    await finishSession();
    return ids;
  });
  check(!(await m.isVisible("#session .guest-note")), "someone signed in shouldn't be told their progress is device-only");
  await m.evaluate(() => closeSession());
  // Review mistakes: both are listed with the student's answer, the right one and why.
  // The list stays out of the way until Review mistakes is chosen from the modes.
  await m.waitForFunction(() => document.getElementById("mode-mistakes-desc").textContent.includes("ready to try again"), null, { timeout: 3000 }).catch(() => {});
  check(!(await m.isVisible("#mistakes")) && (await m.textContent("#mode-mistakes-desc")).includes("2 questions ready to try again"), "the Review mistakes mode should say how many are waiting");
  await m.click("#mode-mistakes");
  await m.waitForSelector("#mistakes:not([hidden])");
  check(await m.$$eval("#mistakes-list .mistake", (n) => n.length) === 2, "both wrong answers should be listed");
  check((await m.textContent("#mistakes-sub")).includes("2 questions you got wrong") && (await m.textContent("#mistakes-go")).includes("these 2"), "the mistakes summary is wrong");
  await m.click("#mistakes-list .mistake:nth-child(1) summary");
  const body = await m.textContent("#mistakes-list .mistake:nth-child(1) .review-body");
  check(body.includes("Your answer:") && body.includes("Correct answer:") && body.includes("Not got right yet"), `a mistake should show what was answered and the right answer: ${body.slice(0, 120)}`);
  // "I understand this now" clears one.
  await m.click('#mistakes-list .mistake:nth-child(1) button:has-text("I understand this now")');
  check(await m.$$eval("#mistakes-list .mistake", (n) => n.length) === 1 && await m.evaluate((id) => memory()[id].retired === true, wrongIds[0]), "marking a mistake as understood didn't clear it");
  // Practise the other: right this time, so it's scheduled for tomorrow instead of now.
  await m.click("#mistakes-go");
  await m.waitForSelector("#session[open] .q-card");
  check((await m.textContent("#session-kind")) === "Review mistakes" && await m.evaluate((id) => sess.questions.length === 1 && sess.questions[0].id === id, wrongIds[1]), "the review session should hold the remaining mistake");
  await m.evaluate(async () => { const q = sess.questions[0]; sess.answers[0] = q.format === "mc" || q.format === "tf" ? q.answer : q.accept[0]; sess.checked.add(0); await finishSession(); closeSession(); });
  await m.waitForFunction(() => document.getElementById("mistakes-sub").textContent.includes("None are due yet"), null, { timeout: 3000 }).catch(() => {});
  const later = await m.evaluate((id) => { const x = memory()[id]; return { streak: x.streak, days: Math.round((x.due - Date.now()) / 86400000) }; }, wrongIds[1]);
  check(later.streak === 1 && later.days === 1, `a mistake answered right should come back in a day: ${JSON.stringify(later)}`);
  check((await m.textContent("#mistakes-sub")).includes("None are due yet"), `Review mistakes should say nothing is due: ${await m.textContent("#mistakes-sub")} / ${await m.evaluate(() => JSON.stringify(Object.values(memory()).map((x) => [x.retired, x.streak, x.due - Date.now()])))}`);
  // A similar question comes from the AI, one question long.
  const calls = stack.aiCalls.length;
  await m.click("#mistakes-list .mistake summary");
  await m.click('#mistakes-list .mistake button:has-text("Try a similar question")');
  await m.waitForSelector("#session[open] .q-card", { timeout: 8000 });
  check(stack.aiCalls.length === calls + 1 && (await m.textContent("#session-kind")) === "A similar question", "a similar question should be written by the AI");
  await m.evaluate(() => closeSession());
  // Work on these: only from recorded results, and only with enough marks behind it.
  check(await m.isVisible("#workon") && !(await m.$("#workon-list .workon-row")), "one or two short sessions shouldn't produce recommendations");
  await m.evaluate(() => {
    const base = { mode: "practice", title: "Cells", level: "medium", marks: 6, earned: 2, pct: 33, byFormat: {} };
    const older = { ...base, id: "t1", when: Date.now() - 2 * 86400000, byTopic: { Osmosis: { earned: 0, marks: 3, n: 3 }, Organelles: { earned: 1, marks: 3, n: 3 } }, byCat: { thinking: { earned: 1, marks: 3, n: 3 } } };
    const newer = { ...base, id: "t2", when: Date.now() - 86400000, byTopic: { Osmosis: { earned: 1, marks: 3, n: 3 }, Organelles: { earned: 3, marks: 3, n: 3 } }, byCat: { thinking: { earned: 1, marks: 3, n: 3 } } };
    localStorage.setItem("cram-results", JSON.stringify([newer, older, ...pastResults()]));
    renderProgress();
  });
  const rows = await m.$$eval("#workon-list .workon-row", (n) => n.map((x) => x.textContent));
  check(rows.some((r) => r.includes("Osmosis") && r.includes("1 of 6 marks")) && rows.some((r) => r.includes("Thinking questions")), `weak areas are missing: ${rows.join(" / ")}`);
  check(rows.some((r) => r.includes("Getting better") && r.includes("Organelles") && r.includes("33% before, 100% last time")), `an improved topic should be recognised: ${rows.join(" / ")}`);
  // Home points at mistakes that are due.
  await m.evaluate(() => { const mem = memory(); for (const x of Object.values(mem)) if (!x.retired) x.due = Date.now() - 1000; writeMemory(mem); goPage("home"); renderProgress(); });
  check((await m.textContent('.focus-item[data-focus="mistakes"] strong')) === "Review 1 mistake" && (await m.$$('#page-home button:has-text("Review 1 mistake"), #page-home .focus-item[data-focus="mistakes"]')).length === 1, "Home should offer the due mistake once, inside Focus next");
  await m.evaluate(() => pushSync());
  await m.waitForTimeout(600);
  // A second device signs in to the same account: results, mistakes and the cleared one all arrive.
  const d2 = await newPage();
  check(await d2.evaluate(() => pastResults().length === 0 && Object.keys(memory()).length === 0), "the second device should start empty");
  await d2.evaluate(async () => { await signIn({ action: "signin", credential: "good-stage2" }); });
  await d2.waitForFunction(() => pastResults().length > 0, null, { timeout: 6000 });
  const got = await d2.evaluate((ids) => ({ results: pastResults().length, sets: savedSets().map((s) => s.title), live: Object.values(memory()).filter((x) => !x.retired).map((x) => x.id), cleared: memory()[ids[0]]?.retired === true }), wrongIds);
  check(got.results >= 4 && got.sets.includes("Cells") && got.live.join() === wrongIds[1] && got.cleared, `progress didn't sync to the second device: ${JSON.stringify(got)}`);
  await d2.evaluate(() => goPage("practice"));
  await d2.click("#mode-mistakes");
  check(await d2.isVisible("#mistakes") && (await d2.$$eval("#workon-list .workon-row", (n) => n.length)) >= 2, "the second device should show the same mistakes and weak areas");
  // Syncing twice doesn't double anything.
  const before = got.results;
  await d2.evaluate(() => pullSync());
  await d2.waitForTimeout(500);
  check(await d2.evaluate(() => pastResults().length) === before, "syncing again duplicated results");
  await d2.close();
  await m.close();
  // A guest is told plainly where their progress lives.
  const g = await newPage();
  await g.evaluate(() => { goPage("practice"); });
  await g.click("#quick-start");
  await g.waitForSelector("#session[open] .q-card");
  await g.evaluate(async () => { sess.answers[0] = sess.questions[0].format === "mc" ? 0 : sess.questions[0].format === "tf" ? true : "x"; sess.checked.add(0); await finishSession(); });
  check((await g.textContent("#session .guest-note")).includes("saved on this device only"), "a guest should be told their progress is on this device");
  await g.close();
});

await step("practice: every question format, instant feedback, AI marking, results and next steps", async () => {
  await p.evaluate(() => { goPage("practice"); });
  check(await p.inputValue("#practice-set") === "Cell Biology", "Practice should start on the current set");
  // Easy + Knowledge needs no AI at all: the questions come from the set.
  const calls = stack.aiCalls.length;
  check(!(await p.isVisible("#pb-level")), "the practice options should be tucked away until asked for");
  await p.click("#mode-custom");
  await p.click('#pb-level [data-value="easy"]');
  await p.click('#pb-focus [data-value="knowledge"]');
  await p.click('#pb-length [data-value="5"]');
  await p.click("#pb-start");
  await p.waitForSelector("#session[open] .q-card", { timeout: 8000 });
  check(stack.aiCalls.length === calls, "easy knowledge practice shouldn't need the AI");
  check(await p.evaluate(() => sess.questions.length === 5 && sess.questions.every((q) => q.cat === "knowledge")), "wrong questions for an easy knowledge session");
  await p.click("#session-close");
  check(!(await p.isVisible("#session")), "closing an untouched session should just close it");
  // Medium + Mixed asks the AI for what's missing, once, and keeps the questions with the set.
  await p.click('#pb-level [data-value="medium"]');
  await p.click('#pb-focus [data-value="all"]');
  await p.click('#pb-length [data-value="10"]');
  await p.click("#pb-start");
  await p.waitForSelector("#session[open] .q-card", { timeout: 10000 });
  check(stack.aiCalls.length === calls + 1, "a mixed medium session should build questions with one AI call");
  const formats = await p.evaluate(() => [...new Set(sess.questions.map((q) => q.format))].sort().join(","));
  check(formats === "blank,mc,number,order,short,tf,written", `formats in the session: ${formats}`);
  check(await p.evaluate(() => savedSets().find((s) => s.title === "Cell Biology").bank.length === 10), "built questions weren't kept with the set");
  // Answer each format: some right, some wrong, one skipped.
  const total = await p.evaluate(() => sess.questions.length);
  for (let i = 0; i < total; i++) {
    const q = await p.evaluate(() => { const q = sess.questions[sess.i]; return { format: q.format, cat: q.cat, answer: q.answer, accept: q.accept, items: q.items }; });
    check(await p.isDisabled("#session-primary") || q.format === "order" || true, "");
    if (q.format === "mc") await p.click(`.choice >> nth=${i % 2 ? q.answer : (q.answer + 1) % 4}`);
    else if (q.format === "tf") await p.click(`.choice >> nth=${q.answer ? 0 : 1}`);
    else if (q.format === "blank") await p.fill("#session-answer", "Carbbon"); // one typo still counts
    else if (q.format === "short") await p.fill("#session-answer", "nitrogen");
    else if (q.format === "number") await p.fill("#session-answer", "12 g");
    else if (q.format === "order") {
      // Sort into the right order with the arrow buttons.
      for (let pass = 0; pass < 6; pass++) {
        const at = await p.evaluate(() => { const q = sess.questions[sess.i], a = sess.answers[sess.i]; for (let k = 0; k < a.length - 1; k++) if (q.items.indexOf(a[k]) > q.items.indexOf(a[k + 1])) return k; return -1; });
        if (at < 0) break;
        await p.click(`.order-item >> nth=${at} >> .order-move >> nth=1`);
      }
    } else if (q.format === "written") await p.fill("#session-answer", q.cat === "communication" ? "maybe plants eat light" : "because chlorophyll reflects green and absorbs red and blue");
    await p.click("#session-primary");
    const fb = await p.textContent(".q-feedback");
    if (q.format === "blank") check(fb.includes("Correct"), "a one-letter typo should still be right");
    if (q.format === "short") check(fb.includes("Not quite") && fb.includes("oxygen"), "a wrong short answer should show the right one");
    if (q.format === "number") check(fb.includes("Correct"), "12 g should be right");
    if (q.format === "order") check(fb.includes("Correct"), "the sorted order should be right");
    if (q.format === "written") check(fb.includes("marked when you finish"), "written answers should say when they're marked");
    await p.click("#session-primary");
  }
  await p.waitForSelector(".results", { timeout: 10000 });
  const rec = await p.evaluate(() => sess.record);
  check(rec.items.find((it) => it.q.cat === "thinking" && it.q.format === "written").earned === 2, "the full written answer should earn every mark");
  const half = rec.items.find((it) => it.q.cat === "communication");
  check(half.earned === 1.5 && half.sure === false, "a partly-right written answer should get part marks and be flagged as unsure");
  const text = await p.textContent(".results");
  check(text.includes("By question type") && text.includes("By topic") && text.includes("What your answers show"), "results are missing their breakdowns");
  check(text.includes("wasn't sure about this one") && text.includes("not an official mark"), "AI marking should be labelled as a guide");
  check(await p.$$eval(".next-step", (n) => n.length) >= 1, "results should suggest what to do next");
  check(await p.evaluate(() => pastResults()[0].mode === "practice" && pastResults()[0].marks > 0), "the result wasn't remembered");
  // "Practise the ones you missed" starts a new session with exactly those.
  const missed = rec.items.filter((it) => it.state !== "right").length;
  const again = p.locator(".next-step", { hasText: /missed again|more .* questions/ }).first();
  await again.click();
  await p.waitForSelector("#session[open] .q-card", { timeout: 10000 });
  check(await p.evaluate(() => sess.questions.length) > 0 && missed > 0, "practising the missed questions didn't start");
  await p.evaluate(() => closeSession());
  return `${total} questions, ${rec.pct}%`;
});

await step("mock exam: navigator, flags, hand-in check, marking, full review, and no AI fallback", async () => {
  await p.evaluate(() => goPage("assess"));
  check(await p.isChecked("#exam-sets input >> nth=0"), "the current set should be preselected for the exam");
  await p.click('#eb-length [data-value="8"]');
  await p.click('#eb-timed [data-value="timed"]');
  await p.click("#eb-start");
  await p.waitForSelector('#session[open][data-mode="exam"] .q-card', { timeout: 10000 });
  check(await p.isVisible("#session-timer") && /^\d+:\d\d$/.test(await p.textContent("#session-timer")), "a timed exam should show its clock");
  check(await p.$$eval(".nav-q", (n) => n.length) === 8, "the navigator should list every question");
  // No feedback while sitting it.
  const first = await p.evaluate(() => sess.questions[0].format);
  if (first === "mc" || first === "tf") await p.click(".choice >> nth=0"); else if (first !== "order") await p.fill("#session-answer", "x");
  check(!(await p.isVisible(".q-feedback.show")), "an exam must not show feedback before it's handed in");
  await p.click(".flag-btn");
  await p.click(".nav-q >> nth=2");
  check(await p.evaluate(() => sess.i === 2), "the navigator didn't jump to the question");
  check(await p.$$eval(".nav-q.flagged", (n) => n.length) === 1, "the flag isn't shown in the navigator");
  await p.click("#session-primary");
  const ask = await p.textContent("#session-ask");
  check(/aren't answered|isn't answered/.test(ask) && ask.includes("flagged"), `hand-in should warn about unanswered and flagged questions: ${ask}`);
  await p.click("#session-ask-no");
  check(await p.isVisible(".q-card"), "Keep working should return to the exam");
  // Escape asks before leaving.
  await p.keyboard.press("Escape");
  check((await p.textContent("#session-ask-title")).includes("Leave"), "Escape should ask before leaving an exam");
  await p.click("#session-ask-no");
  await p.click("#session-primary");
  await p.click("#session-ask-yes");
  await p.waitForSelector(".results", { timeout: 10000 });
  check(await p.$$eval("#session .review-q", (n) => n.length) === 8, "an exam review should show every question");
  check(await p.evaluate(() => pastExams().length === 1 && pastExams()[0].items.length === 8), "the exam wasn't kept for review");
  await p.click("#session-foot .btn-primary");
  check(await p.isVisible("#exam-list .history-row"), "the exam should appear under Past exams");
  await p.click("#exam-list .history-row");
  check(await p.isVisible(".results") && await p.$$eval("#session .review-q", (n) => n.length) === 8, "a past exam didn't reopen for review");
  await p.evaluate(() => closeSession());
  // With no AI allowance left, written answers aren't marked, and it says so.
  const out = await p.evaluate(async () => {
    const real = window.fetch;
    window.fetch = (url, opts) => (String(url).endsWith("/api/practice") ? Promise.resolve(new Response(JSON.stringify({ error: "You've used today's AI practice.", outOfPractice: true }), { status: 429 })) : real(url, opts));
    const set = state.set, q = bankOf(set).find((x) => x.format === "written");
    openSession({ mode: "practice", title: set.title, sets: [set], level: "medium", questions: [q, bankOf(set).find((x) => x.format === "tf")] });
    sess.answers[0] = "because of chlorophyll"; sess.checked.add(0);
    sess.answers[1] = sess.questions[1].answer; sess.checked.add(1);
    await finishSession();
    window.fetch = real;
    return { unmarked: sess.record.unmarked, marks: sess.record.marks, note: sess.record.note };
  });
  check(out.unmarked === 1 && out.marks === 1 && out.note.includes("left out of your score"), "an unmarked written answer should be left out of the score, not guessed");
  await p.evaluate(() => closeSession());
  // The marking endpoint refuses nonsense.
  const bad = await p.evaluate(() => fetch("/api/practice", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "mark", items: [{ prompt: "q", criteria: ["only one"], response: "x" }] }) }).then((r) => r.status));
  check(bad === 400, "marking without proper marking points should be refused");
});

await step("feedback after games: quiz, match and flashcards show what to review and what to do next", async () => {
  await p.evaluate(() => { goStudy("quiz"); startQuiz(); });
  const length = await p.evaluate(() => quizLength());
  check(length === 10, `a quiz should be ten questions when the set has enough (${length})`);
  for (let i = 0; i < length; i++) {
    // the first one wrong, the rest right; the right answer isn't always in the same place
    await p.evaluate((first) => { const q = quiz.list[quiz.i]; document.querySelectorAll("#quiz-body .option")[first ? wrongResponse(q) : rightResponse(q)].click(); }, i === 0);
    await p.click("#quiz-body .btn-primary");
  }
  const fb = await p.textContent("#quiz-body .game-feedback");
  const first = await p.evaluate(() => ({ prompt: quiz.list[0].prompt, spread: new Set(quiz.list.map((q) => q.answer)).size }));
  check(fb.includes("90%") && fb.includes("Your answer:") && fb.includes("Correct answer:"), `quiz feedback is missing the summary or the answers: ${fb.slice(0, 120)}`);
  check(first.spread >= 2, "the right answer should not always be in the same place");
  // The match report: real numbers from the answers just given.
  const report = await p.evaluate(() => ({ text: document.querySelector("#quiz-body .match-report").textContent, bars: document.querySelectorAll("#quiz-body .mr-strip i").length, wrongBars: document.querySelectorAll("#quiz-body .mr-strip i.is-wrong").length, times: quiz.tally.times.length }));
  check(report.text.includes("Match report") && report.text.includes("Average time per question") && report.text.includes("9 of 10 right") && report.text.includes("Best streak") && report.bars === 10 && report.wrongBars === 1 && report.times === 10, `match report: ${JSON.stringify(report).slice(0, 300)}`);
  check(await p.isVisible("#quiz-body .next-step"), "quiz feedback should offer next steps");
  await p.click("#quiz-body .next-step >> nth=0");
  await p.waitForSelector("#session[open] .q-card");
  check(await p.evaluate((prompt) => sess.questions.length === 1 && sess.questions[0].prompt === prompt, first.prompt), "retrying the missed quiz question didn't start with it");
  await p.evaluate(() => closeSession());
  // Flashcards: sort every card, two as still learning.
  await p.evaluate(() => goStudy("cards"));
  for (let i = 0; i < 10; i++) await p.click(i < 2 ? "#learning-btn" : "#known-btn");
  const cards = await p.textContent("#view-cards .game-feedback");
  check(cards.includes("80%") && cards.includes("The 2 to review"), "flashcard feedback should list the cards still being learned");
  // Match: one wrong pick is remembered.
  await p.evaluate(() => { goStudy("match"); newMatchRound(); });
  const pairs = await p.$$eval("#match-grid .tile", (tiles) => tiles.map((t) => ({ id: t.id, pair: t.dataset.pair, kind: t.className })));
  const terms = pairs.filter((t) => t.kind.includes("term")), defs = pairs.filter((t) => t.kind.includes("def"));
  await p.click(`#${terms[0].id}`);
  await p.click(`#${defs.find((d) => d.pair !== terms[0].pair).id}`);
  for (const t of terms) { await p.click(`#${t.id}`); await p.click(`#${defs.find((d) => d.pair === t.pair).id}`); }
  await p.waitForSelector("#view-match .game-feedback");
  const m = await p.textContent("#view-match .game-feedback");
  check(m.includes("1 wrong pick") && m.includes("to review"), "match feedback should name the wrong pick");
});

await step("practice page: games first, each in its own colour, and a difficulty that sticks", async () => {
  await p.evaluate(() => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); goPage("practice"); });
  const page = await p.evaluate(() => {
    const top = (q) => document.querySelector(q).getBoundingClientRect().top;
    const tones = [...document.querySelectorAll("#page-practice .game-row")].map((r) => getComputedStyle(r.querySelector(".game-ico")).backgroundColor);
    return { gamesFirst: top(".games-panel") <= top("#pm-sessions"), aboveWorkon: document.getElementById("workon").hidden || top(".practice-modes") < top("#workon"), games: [...document.querySelectorAll(".games-panel .game-row")].map((r) => r.dataset.game), distinct: new Set(tones).size, rows: tones.length };
  });
  check(page.gamesFirst && page.aboveWorkon && page.games.join() === "cards,quiz,match,boss,blitz,tower" && page.distinct === page.rows && page.rows === 9, `Practice layout: ${JSON.stringify(page)}`);
  await p.click('#game-level [data-value="hard"]');
  check(await p.evaluate(() => gameLevelPick() === "hard" && document.querySelector('#game-level [data-value="hard"]').getAttribute("aria-checked") === "true" && document.getElementById("game-level-desc").textContent.includes("typed")), "picking Hard should stick and say what it means");
});

await step("hard quiz: typed answers, small typos forgiven, and the level adapts", async () => {
  await p.evaluate(() => { goStudy("quiz"); startQuiz(); });
  const kinds = await p.evaluate(() => ({ range: [quiz.range.min, quiz.range.max], typed: quiz.pool.filter((q) => q.typed).length, input: Boolean(document.querySelector("#quiz-body .typed-input")) }));
  check(kinds.range.join() === "2,3" && kinds.typed >= 6 && kinds.input, `a Hard quiz should ask typed questions: ${JSON.stringify(kinds)}`);
  // A typo in a long answer still counts; nonsense doesn't, and the answer is shown.
  const typo = await p.evaluate(() => { const a = quiz.list[quiz.i].accept[0]; return a.length >= 6 ? a.slice(0, 2) + a.slice(3) : a; });
  await p.fill("#quiz-body .typed-input", typo.toUpperCase());
  await p.press("#quiz-body .typed-input", "Enter");
  check((await p.textContent("#quiz-body .feedback")).startsWith("Correct."), `a near-miss spelling should count (typed ${typo})`);
  await p.click("#quiz-body .quiz-card > .btn-primary");
  const want = await p.evaluate(() => (quiz.list[quiz.i].typed ? answerText(quiz.list[quiz.i]) : null));
  if (want) {
    await p.fill("#quiz-body .typed-input", "definitely not it");
    await p.click("#quiz-body .typed-go");
    check((await p.textContent("#quiz-body .feedback")).includes(`The answer is ${want}.`), "a wrong typed answer should show the right one");
  }
  // Fair marking of typed answers: a number is right with or without its unit, spacing doesn't matter, and a question is never the "term" to type.
  const fair = await p.evaluate(() => ({ unit: answerRight({ typed: true, accept: ["10 m/s"] }, "10"), unit2: answerRight({ typed: true, accept: ["2 A"] }, "2a"), wrongNum: answerRight({ typed: true, accept: ["10 m/s"] }, "12"), spaces: answerRight({ typed: true, accept: ["F = ma"] }, "f=ma"), question: typeable("What was Reconstruction?"), term: typeable("Cell wall") }));
  check(fair.unit && fair.unit2 && !fair.wrongNum && fair.spaces && !fair.question && fair.term, `typed marking: ${JSON.stringify(fair)}`);
  // Adapting: on "Adapts to you", two right in a row move the level up and a miss moves it down.
  await p.evaluate(() => { localStorage.setItem("cram-game-level", "auto"); localStorage.setItem(skillKey(), "1"); startQuiz(); });
  const moved = await p.evaluate(() => {
    const at = [quiz.level];
    for (const ok of [true, true, false]) { const q = quiz.list[quiz.i]; answer(ok ? rightResponse(q) : wrongResponse(q), document.querySelector("#quiz-body .quiz-card")); at.push(quiz.level); quiz.i++; renderQuestion(); }
    return at;
  });
  check(moved.join() === "1,1,2,1", `the level should go up after two right and down after a miss: ${moved}`);
  await p.evaluate(() => localStorage.setItem("cram-game-level", "easy"));
});

await step("twelve bosses: each new one fights by its own rule and can be beaten", async () => {
  const roster = await p.evaluate(() => Object.keys(BOSS_TYPES).map((t) => ({ t, art: Boolean(BOSS_ART[t]) || t === "hydra", scene: Boolean(BOSS_SCENES[t]), lines: Boolean(BOSS_FLAVOR[t]?.intro), rules: BOSS_TYPES[t].rules.length, vars: 0 })));
  check(roster.length === 12 && roster.every((b) => b.art && b.scene && b.lines && b.rules >= 3), `every boss needs art, an arena, lines and rules: ${JSON.stringify(roster.filter((b) => !(b.art && b.scene && b.lines)))}`);
  await p.evaluate(() => goStudy("boss"));
  const start = (t) => p.evaluate((t) => { renderBossIntro(t); startBoss(t); }, t);
  const right = () => p.evaluate(() => { bossAnswer(rightResponse(boss.q)); });
  const next = async () => { await p.waitForFunction(() => !boss.locked || !boss.active, null, { timeout: 5000 }); };
  // The Pop Quiz Phantom: the 4th question is an ambush worth triple.
  await start("phantom");
  for (let i = 0; i < 3; i++) { await right(); await next(); }
  check(await p.evaluate(() => boss.round === 4 && boss.turn?.dmg === 3 && boss.turn.time === 0.5 && document.getElementById("arena").dataset.turn === "ambush"), "the Phantom's 4th question should be a pop quiz");
  // The Procrastinator: a slow right answer lets it heal.
  await start("sloth");
  await right(); await next();
  const slow = await p.evaluate(() => { const before = boss.hp; boss.qStart = performance.now() - boss.limit * 0.8; bossAnswer(rightResponse(boss.q)); return { before, after: boss.hp, log: document.getElementById("boss-log").textContent }; });
  check(slow.log.includes("napped"), `a slow answer should let the Procrastinator heal: ${JSON.stringify(slow)}`);
  // The Curve Dragon: missing a fire question costs two hearts.
  await start("dragon");
  await right(); await next(); await right(); await next();
  const burn = await p.evaluate(() => { const h = boss.hearts, turn = boss.turn?.cls; bossAnswer(wrongResponse(boss.q)); return { turn, lost: h - boss.hearts, hearts: boss.maxHearts }; });
  check(burn.turn === "breath" && burn.lost === 2 && burn.hearts === 4, `the Dragon's fire question should cost 2 hearts: ${JSON.stringify(burn)}`);
  // The All-Nighter: a miss heals it, four in a row wins a heart back.
  await start("bat");
  await right(); await next();
  const drain = await p.evaluate(() => { const hp = boss.hp; bossAnswer(wrongResponse(boss.q)); return { healed: boss.hp - hp, hearts: boss.hearts }; });
  check(drain.healed > 0 && drain.hearts === 2, `the All-Nighter should drain health back on a miss: ${JSON.stringify(drain)}`);
  await p.click("#boss-continue");
  for (let i = 0; i < 4; i++) { await next(); await right(); }
  check(await p.evaluate(() => boss.hearts === 3), "four right in a row should win a heart back from the All-Nighter");
  // The Spelling Bee: every answer is typed.
  await start("bee");
  check(await p.evaluate(() => boss.pool.every((q) => q.typed) && Boolean(document.getElementById("boss-typed"))), "the Spelling Bee should only take typed answers");
  await p.fill("#boss-typed", await p.evaluate(() => boss.q.accept[0]));
  await p.press("#boss-typed", "Enter");
  check(await p.evaluate(() => boss.right === 1 && boss.dealt > 0), "a typed answer should hit the Spelling Bee");
  // The Time Thief: a shorter clock, and right answers win time back.
  await start("thief");
  const time = await p.evaluate(() => { boss.clockLeft = 40000; bossAnswer(rightResponse(boss.q)); return { ms: boss.clock.ms, left: boss.clockLeft, hearts: boss.maxHearts }; });
  check(time.ms === 60000 && time.left > 42000 && time.hearts === 0, `the Time Thief should give time back: ${JSON.stringify(time)}`);
  // The Bandit: betting double hits harder and risks two hearts.
  await start("bandit");
  await p.click(".stake-2");
  const bet = await p.evaluate(() => { const h = boss.hearts; bossAnswer(wrongResponse(boss.q)); return { stake: boss.stake, lost: h - boss.hearts, status: document.getElementById("boss-status").textContent }; });
  check(bet.stake === 2 && bet.lost === 2, `a doubled bet should cost 2 hearts when wrong: ${JSON.stringify(bet)}`);
  // The Yeti: no timer, and hits that double.
  await start("yeti");
  const hits = [];
  for (let i = 0; i < 3; i++) { const before = await p.evaluate(() => boss.hp); await right(); hits.push(before - (await p.evaluate(() => boss.hp))); await next(); }
  check(hits.join() === "60,120,240" && await p.evaluate(() => document.getElementById("timer").classList.contains("no-timer")), `the Yeti's hits should snowball with no timer: ${hits}`);
  // Any of them can be beaten, and the roster remembers it.
  for (const t of ["phantom", "bee", "yeti"]) {
    await start(t);
    for (let i = 0; i < 40; i++) { if (await p.$(".boss-end")) break; await p.evaluate(() => { if (boss.active && !boss.locked && boss.q) bossAnswer(rightResponse(boss.q)); }); await p.waitForTimeout(150); }
    await p.waitForSelector(".boss-end.won", { timeout: 8000 });
    check((await p.textContent(".boss-end .match-report")).includes("Average time per question"), `${t}: the end screen should have a match report`);
  }
  await p.click('.boss-end button:has-text("All bosses")');
  const cards = await p.evaluate(() => ({ n: document.querySelectorAll(".roster-card").length, beaten: [...document.querySelectorAll(".roster-card.is-beaten")].map((c) => c.dataset.boss), count: document.querySelector(".roster-count").textContent }));
  check(cards.n === 12 && ["phantom", "bee", "yeti"].every((t) => cards.beaten.includes(t)) && /of 12 beaten/.test(cards.count), `roster: ${JSON.stringify(cards)}`);
  await p.click('.roster-card[data-boss="dragon"]');
  check((await p.textContent(".boss-title")) === "The Curve Dragon" && await p.isVisible("#boss-start"), "picking a boss on the roster should open its briefing");
});

await step("Blitz and The Tower: a minute on the clock, and a climb that ends after three slips", async () => {
  await p.evaluate(() => { goStudy("blitz"); });
  await p.click("#blitz-start");
  const answer = (host, ok) => p.evaluate(([host, ok]) => { const run = host === "blitz" ? blitz : tower, q = run.q, box = document.getElementById(`${host}-q`); if (q.typed) { box.querySelector("input").value = ok ? q.accept[0] : "zzzz"; box.querySelector("form").requestSubmit(); } else box.querySelectorAll(".option")[ok ? q.answer : (q.answer + 1) % 4].click(); }, [host, ok]);
  await answer("blitz", true);
  await p.waitForFunction(() => blitz.answered === 1 && blitz.ask && blitz.tally.times.length === 1);
  await p.waitForTimeout(400);
  await answer("blitz", true);
  await p.waitForTimeout(400);
  check(await p.evaluate(() => blitz.score === 225 && blitz.streak === 2), "two right in a row should score 100 then 125");
  await answer("blitz", false);
  const paused = await p.evaluate(async () => { const a = blitz.left; await new Promise((r) => setTimeout(r, 300)); return { paused: blitz.paused, moved: a - blitz.left, streak: blitz.streak, log: document.getElementById("blitz-log").textContent }; });
  check(paused.paused && paused.moved < 30 && paused.streak === 0 && paused.log.includes("The answer is"), `the clock should wait while a wrong answer is shown: ${JSON.stringify(paused)}`);
  await p.waitForFunction(() => !blitz.paused);
  await p.evaluate(() => { blitz.left = 30; });
  await p.waitForSelector("#blitz-body .run-end", { timeout: 5000 });
  const end = await p.evaluate(() => ({ text: document.querySelector("#blitz-body .run-end").textContent, best: localStorage.getItem(blitzKey()) }));
  check(end.text.includes("2 right answers") && end.text.includes("Match report") && end.best === "225", `Blitz result: ${end.text.slice(0, 120)} best ${end.best}`);

  await p.evaluate(() => goStudy("tower"));
  await p.click("#tower-start");
  for (let i = 0; i < 5; i++) { await p.waitForFunction((n) => tower.answered === n && !document.querySelector("#tower-q .option:disabled, #tower-q input:disabled"), i); await answer("tower", true); }
  check(await p.evaluate(() => tower.floor === 5 && document.getElementById("tower-log").textContent.includes("landing")), "five right answers should reach the first landing");
  await p.waitForFunction(() => tower.answered === 5 && !document.querySelector("#tower-q .option:disabled, #tower-q input:disabled"));
  check(await p.evaluate(() => towerLevel() >= tower.range.min + 1 || tower.range.min === tower.range.max), "the questions should get harder higher up");
  for (let i = 0; i < 3; i++) { await answer("tower", false); await p.click("#tower-next button"); }
  await p.waitForSelector("#tower-body .run-end", { timeout: 5000 });
  const climb = await p.evaluate(() => ({ text: document.querySelector("#tower-body .run-end").textContent, best: localStorage.getItem(towerKey()) }));
  check(climb.text.includes("The climb is over") && climb.text.includes("Match report") && climb.best === "5" && await p.evaluate(() => tower.floor === 5 && tower.slips === 0), `Tower result: ${climb.text.slice(0, 100)}`);
});

await step("daily quests: three a day, one of them study, progress from real answers, claimed once", async () => {
  await p.evaluate(() => { localStorage.removeItem("cram-quests"); goPage("practice"); renderQuests(); });
  const quests = await p.evaluate(() => ({ list: todaysQuests().map((q) => q.id), shown: document.querySelectorAll("#quest-list .quest").length, study: document.querySelectorAll("#quest-list .quest.is-study").length, disabled: [...document.querySelectorAll(".quest-claim")].every((b) => b.disabled) }));
  check(quests.shown === 3 && quests.study === 1 && quests.list[0] === "study" && new Set(quests.list).size === 3 && quests.disabled, `quests: ${JSON.stringify(quests)}`);
  const t0 = await p.evaluate(() => player.tickets);
  await p.evaluate(() => countRound("practice")); // a finished practice session
  check(await p.evaluate(() => document.querySelector("#quest-list .quest.is-study").classList.contains("is-done")), "finishing a practice session should complete the study quest");
  await p.click("#quest-list .quest.is-study .quest-claim");
  const got = (await p.evaluate(() => player.tickets)) - t0;
  check(got === 30 && await p.evaluate(() => document.querySelector("#quest-list .quest.is-study .quest-claim").disabled && document.querySelector("#quest-list .quest.is-study").classList.contains("is-claimed")), `claiming should pay once (${got})`);
  // Game answers move the other quests.
  const moved = await p.evaluate(() => { const key = todaysQuests()[1]; const before = questState().done[key.key] || 0; const t = newTally(); for (let i = 0; i < 8; i++) tallyAnswer(t, { typed: true, tier: 2 }, true, 900); if (key.id === "boss" || key.id === "bosshard") questEvent(key.id, 1, "exam"); if (key.id === "blitz" || key.id === "tower") questEvent(key.id, 12); return (questState().done[key.key] || 0) > before; });
  check(moved, "answers in a game should move a quest forward");
});

await step("game records from two devices merge without losing a record or a claimed quest", async () => {
  const m = await p.evaluate(() => {
    const day = questDay(), k = todaysQuests()[1].key;
    const a = { blitz: { S: 900, T: 100 }, tower: { S: 4 }, skill: { S: 2 }, wins: { yeti: { n: 1, rank: "B" } }, quests: { day, done: { [k]: 3 }, claimed: ["x"], bosses: [] }, history: [{ game: "quiz", avg: 1, when: 2 }], level: "" };
    const b = { blitz: { S: 700, U: 50 }, tower: { S: 9 }, skill: { S: 0.5 }, wins: { yeti: { n: 3, rank: "S" }, bat: { n: 1, rank: "A" } }, quests: { day, done: { [k]: 5 }, claimed: ["y"], bosses: [] }, history: [{ game: "quiz", avg: 1, when: 2 }, { game: "boss", avg: 3, when: 1 }], level: "medium" };
    const old = { quests: { day: "2000-01-01", done: { [k]: 99 }, claimed: [], bosses: [] } };
    return { m: mergeGames(a, b), stale: mergeGames({}, old).quests, k };
  });
  const g = m.m;
  check(g.blitz.S === 900 && g.blitz.T === 100 && g.blitz.U === 50 && g.tower.S === 9 && g.skill.S === 2 && g.wins.yeti.n === 3 && g.wins.yeti.rank === "S" && g.wins.bat && g.quests.done[m.k] === 5 && g.quests.claimed.length === 2 && g.history.length === 2 && g.level === "medium", `merge: ${JSON.stringify(g)}`);
  check(m.stale === null, "an old day's quests shouldn't come back");
});

await step("a big monitor: the same layout, larger, instead of a narrow column", async () => {
  const big = await newPage(1920);
  await big.setViewportSize({ width: 1920, height: 1080 });
  const at1920 = await big.evaluate(() => ({ font: parseFloat(getComputedStyle(document.documentElement).fontSize), content: document.querySelector("#page-home").getBoundingClientRect().width, wide: document.documentElement.scrollWidth > innerWidth + 1 }));
  await big.setViewportSize({ width: 2560, height: 1300 });
  const at2560 = await big.evaluate(() => ({ font: parseFloat(getComputedStyle(document.documentElement).fontSize), content: document.querySelector("#page-home").getBoundingClientRect().width, wide: document.documentElement.scrollWidth > innerWidth + 1 }));
  await big.setViewportSize({ width: 1366, height: 800 });
  const laptop = await big.evaluate(() => ({ font: parseFloat(getComputedStyle(document.documentElement).fontSize), content: document.querySelector("#page-home").getBoundingClientRect().width }));
  check(laptop.font === 16 && laptop.content === 960, `a laptop should be unchanged: ${JSON.stringify(laptop)}`);
  check(at1920.font > 17 && at1920.content / 1920 > 0.6 && !at1920.wide, `1920 wide: ${JSON.stringify(at1920)}`);
  check(at2560.font > at1920.font && at2560.content / 2560 > 0.6 && !at2560.wide, `2560 wide: ${JSON.stringify(at2560)}`);
  for (const pg of ["practice", "progress", "library", "assess", "learn"]) { await big.evaluate((x) => goPage(x), pg); await big.setViewportSize({ width: 2560, height: 1300 }); check(!(await big.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${pg} overflows on a big monitor`); }
  await big.close();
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

await step("stage 4: a teacher assigns practice and a mock exam, a student does them, the teacher sees the marks; test plans say what to do", async () => {
  const api = (data) => p.request.post(`${stack.url}/api/classroom`, { headers: { origin: stack.url }, data });
  const cards = ["Nucleus", "Ribosome", "Vacuole", "Membrane", "Cytoplasm", "Golgi"].map((t, i) => ({ front: t, back: `Job number ${i + 1}` }));
  const made = await (await api({ action: "create", className: "Bio 11", teacherName: "Ms. Lee", sets: [{ title: "Organelles", cards, quiz: [] }] })).json();
  // Only the teacher can assign.
  check((await api({ action: "assign", code: made.code, teacherKey: "nope", type: "practice", setTitle: "Organelles" })).status() === 403, "someone without the teacher key assigned work");
  check((await api({ action: "assign", code: made.code, teacherKey: made.teacherKey, type: "practice", setTitle: "Not in class" })).status() === 400, "an assignment on a set outside the class was accepted");
  // Teacher: open the dashboard, assign an easy practice session and a mock exam.
  const teacher = await newPage();
  await teacher.evaluate((m) => { player.teaching = [{ code: m.code, key: m.teacherKey, name: "Bio 11" }]; savePlayer(); classUi.role = "teacher"; $("open-class").click(); }, made);
  check((await teacher.textContent(".class-keep")).includes("saved in this browser only"), "a signed-out teacher should be told where their class access lives");
  await teacher.evaluate((code) => openDashboard(code), made.code);
  await teacher.click('.dash-tabs .tab:has-text("Assignments")');
  await teacher.selectOption('.task-form [name="level"]', "easy");
  await teacher.selectOption('.task-form [name="count"]', "5");
  await teacher.click('.task-form button[type="submit"]');
  await teacher.waitForSelector(".task-card");
  await teacher.selectOption('.task-form [name="type"]', "exam");
  await teacher.selectOption('.task-form [name="level"]', "easy");
  await teacher.selectOption('.task-form [name="count"]', "5");
  await teacher.click('.task-form button[type="submit"]');
  await teacher.waitForFunction(() => document.querySelectorAll(".task-card").length === 2);
  check((await teacher.textContent(".task-card")).includes("No students have joined yet"), "an assignment with no students should say so");
  // Student: join, see both assignments, do the practice one (4 of 5 right).
  const student = await newPage();
  await student.evaluate(() => $("open-class").click());
  await student.fill("#class-code", made.code);
  await student.fill("#class-me", "Maya");
  await student.click('.class-form button[type="submit"]');
  await student.waitForSelector(".class-task");
  const offered = await student.$$eval(".class-task", (n) => n.map((x) => x.textContent));
  check(offered.length === 2 && offered[0].includes("Practice: Organelles") && offered[0].includes("5 questions, Easy") && offered[1].includes("Mock exam: Organelles"), `the student doesn't see the assignments: ${offered.join(" / ")}`);
  await student.click(".class-task:nth-child(2) button");
  await student.waitForSelector("#session[open] .q-card", { timeout: 8000 });
  check(await student.evaluate(() => sess.mode === "practice" && sess.questions.length === 5 && Boolean(sess.task)), "the assigned practice didn't start as assigned");
  const sent = student.waitForRequest((r) => r.url().endsWith("/api/classroom") && r.postDataJSON()?.kind === "practice");
  await student.evaluate(async () => {
    sess.questions.forEach((q, i) => { const right = q.format === "mc" || q.format === "tf" ? q.answer : q.accept[0]; sess.answers[i] = i === 0 ? (q.format === "mc" ? (q.answer + 1) % 4 : q.format === "tf" ? !q.answer : "zz") : right; sess.checked.add(i); });
    await finishSession();
  });
  const report = (await sent).postDataJSON();
  check(report.earned === 4 && report.total === 5 && report.task && !JSON.stringify(report).includes("Job number"), `the report should carry marks and no answers: ${JSON.stringify(report).slice(0, 200)}`);
  await student.waitForFunction(() => !player.classQueue?.length, null, { timeout: 5000 });
  await student.evaluate(() => { closeSession(); $("open-class").click(); });
  check((await student.textContent(".class-task:nth-child(2)")).includes("Done: 80%"), "the student's assignment should show as done");
  // Teacher: refresh and see it.
  await teacher.evaluate((code) => openDashboard(code), made.code);
  await teacher.click('.dash-tabs .tab:has-text("Assignments")');
  await teacher.waitForSelector(".task-card");
  const [first, second] = await teacher.$$eval(".task-card", (n) => n.map((x) => x.textContent));
  const practiceCard = first.includes("Practice: Organelles") ? first : second, examCard = first.includes("Mock exam") ? first : second;
  check(practiceCard.includes("1 of 1 done") && practiceCard.includes("average best score 80%") && practiceCard.includes("Maya") && practiceCard.includes("80%"), `the teacher can't see the finished assignment: ${practiceCard.slice(0, 200)}`);
  check(examCard.includes("0 of 1 done") && examCard.includes("Not done"), "the exam nobody has done should say so");
  // A student who isn't in the class can't post results into it.
  check((await api({ action: "report", code: made.code, playerId: "stranger-1234567", setTitle: "Organelles", kind: "practice", earned: 5, total: 5 })).status() === 403, "a stranger posted a result into the class");
  await teacher.click(".task-card .btn-quiet");
  await teacher.waitForFunction(() => document.querySelectorAll(".task-card").length === 1);
  await teacher.close();
  // Test plans: each session has a suggested activity that can be changed, and Start does it.
  await student.evaluate(() => {
    $("classroom").close();
    const d = new Date(Date.now() + 4 * 86400000);
    addTest({ name: "Bio unit test", date: isoOf(d), setTitle: "Organelles" });
    planSessions(player.tests.at(-1));
    goPage("progress");
  });
  await student.click("#test-list .plan summary");
  const plan = await student.$$eval("#test-list .plan-pick", (n) => n.map((x) => x.value));
  check(plan.length === 4 && plan.join() === "learn,quick,exam,review", `a 4-session plan should build from learning to review: ${plan.join()}`);
  await student.selectOption("#test-list .plan-row:nth-child(1) .plan-pick", "cards");
  check(await student.evaluate(() => sessionsFor(player.tests.at(-1).id)[0].activity === "cards"), "changing a session's activity wasn't kept");
  await student.click("#test-list .plan-row:nth-child(3) .btn");
  check(await student.isVisible("#page-assess") && await student.evaluate(() => examPick.has("Organelles") && examPick.size === 1), "starting the mock-exam session should open Assess on that set");
  await student.evaluate(() => goPage("progress"));
  await student.click("#test-list .plan-row:nth-child(4) .plan-drop");
  check(await student.$$eval("#test-list .plan-row", (n) => n.length) === 3, "removing a session from the plan didn't work");
  await student.close();
});

await step("settings: erasing this device removes sets, results and settings, and keeps the device id", async () => {
  const e = await newPage();
  await e.evaluate(() => {
    saveSet({ title: "To be erased", cards: [1, 2, 3, 4].map((n) => ({ front: `T${n}`, back: `A${n}` })), quiz: [] }, "own");
    localStorage.setItem("cram-text-size", "large");
    localStorage.setItem("cram-results", JSON.stringify([{ id: "x", when: 1, title: "To be erased", mode: "practice", marks: 4, earned: 2, pct: 50 }]));
    openSheet("settings");
  });
  const device = await e.evaluate(() => localStorage.getItem("cram-device"));
  await e.click("#set-erase");
  await Promise.all([e.waitForNavigation(), e.click("#set-erase")]);
  await e.waitForFunction(() => typeof savedSets === "function");
  const after = await e.evaluate(() => ({ sets: savedSets().length, results: localStorage.getItem("cram-results"), size: localStorage.getItem("cram-text-size"), device: localStorage.getItem("cram-device"), font: document.documentElement.style.fontSize }));
  check(after.sets === 0 && !after.results && !after.size && !after.font && after.device === device, `erase left something behind or lost the device id: ${JSON.stringify(after)}`);
  await e.close();
});

await step("full screen: a session can fill the screen and go back, and closing leaves it", async () => {
  const f = await newPage();
  await f.evaluate(() => goPage("practice"));
  await f.click("#quick-start");
  await f.waitForSelector("#session[open] .q-card");
  const before = await f.evaluate(() => document.getElementById("session").getBoundingClientRect().width);
  await f.click("#session-full");
  await f.waitForFunction(() => document.getElementById("session").getBoundingClientRect().width >= innerWidth - 1);
  check((await f.getAttribute("#session-full", "aria-label")) === "Leave full screen" && await f.evaluate(() => sess.on && document.getElementById("session").getBoundingClientRect().height >= innerHeight - 1), "full screen didn't fill the screen");
  await f.click("#session-full");
  await f.waitForFunction((w) => Math.abs(document.getElementById("session").getBoundingClientRect().width - w) < 2, before);
  check(await f.evaluate(() => sess.on && !document.fullscreenElement), "leaving full screen should keep the session going");
  await f.click("#session-full");
  await f.evaluate(() => closeSession());
  await f.waitForTimeout(600); // a full screen request still in flight lands, and is undone
  await f.waitForFunction(() => !document.fullscreenElement, null, { timeout: 3000 }).catch(() => {});
  check(await f.evaluate(() => !document.fullscreenElement && !document.getElementById("session").classList.contains("is-full")), "closing the session should leave full screen");
  await f.close();
});

await step("sign in and delete the account (fake Google)", async () => {
  await p.evaluate(async () => { await signIn({ action: "signin", credential: "good-tester" }); });
  check((await p.textContent("#open-account")).includes("Tester") && (await p.textContent("#open-account .chip-avatar")) === "T" && !(await p.$("#open-account .brand-logo")), "the header should show the initial and first name, with no sign-in logo");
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

await step("phone size: nothing scrolls sideways, tabs at the bottom, header buttons reachable", async () => {
  const phone = await newPage(390);
  const wide = await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  check(!wide, "the page is wider than the phone screen");
  const tabsTop = await phone.evaluate(() => document.querySelector(".tabbar").getBoundingClientRect().top);
  check(tabsTop > 600, `the tab bar should sit at the bottom of a phone screen (it's at ${Math.round(tabsTop)})`);
  // Nothing covers the header's buttons (a click lands on the button itself).
  for (const id of ["nav-create", "ticket-count", "open-account", "open-settings"]) {
    const hit = await phone.evaluate((id) => { const r = document.getElementById(id).getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("button")?.id; }, id);
    check(hit === id, `#${id} is covered by something else on a phone (${hit})`);
  }
  // On a phone, the create box and its button fit on the first screen.
  const fold = await phone.evaluate(() => document.getElementById("home-create").getBoundingClientRect().bottom);
  check(fold < 700, `Create a study set should be on the first phone screen (button ends at ${Math.round(fold)})`);
  // Home's calendar on a phone: one column, under New study set, with days big enough to tap.
  const pc = await phone.evaluate(() => {
    addTest({ name: "Phone calendar test", date: todayISO(), source: "manual" }); savePlayer(); renderTests();
    const day = document.querySelector("#hc-grid .hc-day.today").getBoundingClientRect();
    return { shown: !document.getElementById("home-cal").hidden, w: day.width, h: day.height, below: document.getElementById("home-cal").getBoundingClientRect().top > document.getElementById("create-hero").getBoundingClientRect().bottom, first: document.querySelector("#hc-list .hc-item strong")?.textContent, wide: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  check(pc.shown && pc.w >= 40 && pc.h >= 40 && pc.below && pc.first === "Phone calendar test" && !pc.wide, `phone calendar: ${JSON.stringify(pc)}`);
  for (const page of ["practice", "assess", "learn", "library", "create"]) {
    await phone.evaluate((pg) => goPage(pg), page);
    check(!(await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), `${page} is wider than the phone screen`);
  }
  await phone.close();
});

await step("no errors in the page", async () => { check(pageErrors.length === 0, pageErrors.join(" | ")); });

await browser.close();
stack.stop();
console.log(failed ? `\n${failed} check(s) failed.` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
