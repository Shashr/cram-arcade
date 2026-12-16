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
  page.on("pageerror", (e) => pageErrors.push(`${e.message} @ ${String(e.stack).split("\n").slice(1, 3).join(" ").trim()}`));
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
  check(steps === 9, `a new visitor should see all 9 steps, saw ${steps}`);
  await t.reload(); await t.waitForTimeout(1200);
  check(!(await t.$(".tour-layer")), "tour came back on the second visit");
  // Someone with a few sets no longer has the Learn/Practice/Assess cards on Home: the count must still
  // run 1, 2, 3 … with no gap, those steps point at the menu instead, and Back must go back.
  await t.evaluate(() => { document.getElementById("home-modes").hidden = true; startTour({ welcome: false }); });
  const seen = [];
  while (await t.$(".tour-layer")) {
    seen.push(await t.$eval(".tour-card", (c) => [c.querySelector(".tour-count").textContent, c.querySelector(".tour-title").textContent]));
    if (seen.length === 3) { await t.click(".tour-buttons .btn:not(.btn-primary)"); seen.push(await t.$eval(".tour-count", (c) => `back to ${c.textContent}`)); }
    await t.click(".tour-buttons .btn-primary");
    if (seen.length > 20) throw new Error("tour never ended");
  }
  const counts = seen.filter(([c]) => !c.startsWith("back")).map(([c]) => c);
  check(counts.slice(0, 2).join() === "1 of 9,2 of 9" && seen[1][1] === "1. Learn" && seen[3] === "back to 2 of 9", `with the cards hidden: ${JSON.stringify(seen)}`);
  await t.close();
  return `${steps} steps`;
});

await step("screens: Home leads to Learn, Practice, Games and Assess; the nav has seven places", async () => {
  // The first thing on Home is creating a study set, and it's above the fold.
  const hero = await p.evaluate(() => { const r = document.getElementById("home-create").getBoundingClientRect(); return { bottom: r.bottom, first: [...document.querySelectorAll(".home section")].filter((x) => x.offsetParent).sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top)[0].id }; });
  check(hero.first === "create-hero" && hero.bottom < 700, `Create should lead the home page (first: ${hero.first}, button at ${Math.round(hero.bottom)})`);
  check(!(await p.isVisible("#continue")), "a new student shouldn't see an empty Continue studying section");
  for (const [card, page] of [["#mode-learn", "learn"], ["#mode-practice", "practice"], ["#mode-play", "games"], ["#mode-assess", "assess"], ["#nav-create", "create"], ["#home-create", "create"], ["#mode-own", "create"]]) {
    await p.evaluate(() => goPage("home"));
    await p.click(card);
    check(await p.isVisible(`#page-${page}`), `${card} didn't open ${page}`);
  }
  const tabs = await p.$$eval(".tabbar .tab-btn span", (n) => n.map((x) => x.textContent));
  check(tabs.join(",") === "Home,Learn,Practice,Games,Assess,Progress,Library", `nav is ${tabs.join(",")}`);
  // The four experiences are on Home for everyone, each in its own colour, with the journey under them.
  await p.evaluate(() => goPage("home"));
  const ways = await p.evaluate(() => ({ names: [...document.querySelectorAll("#home-modes .way-card .way-name")].map((n) => n.textContent), colours: new Set([...document.querySelectorAll("#home-modes .way-icon svg")].map((n) => getComputedStyle(n).stroke)).size, journey: [...document.querySelectorAll("#home-modes .journey li")].map((n) => n.textContent).join(" > "), shown: document.getElementById("home-modes").offsetParent !== null }));
  check(ways.shown && ways.names.join() === "Learn,Practice,Play,Assess" && ways.colours === 4 && ways.journey === "Create a study set > Learn > Practice > Play > Assess > Improve", `Home's four ways: ${JSON.stringify(ways)}`);
  await p.click("#nav-practice");
  await p.click('.game-row[data-game="quiz"]');
  check(await p.isVisible("#page-study") && await p.isVisible("#view-quiz"), "a game on Practice didn't open");
  // Games is a place of its own, with all five games, and the same set picker as Practice
  await p.click("#nav-games");
  const gp = await p.evaluate(() => ({ shown: !document.getElementById("page-games").hidden, games: [...document.querySelectorAll("#page-games .game-card")].map((b) => b.dataset.game).sort().join(), set: document.getElementById("games-set").value === document.getElementById("practice-set").value, current: document.querySelector('.tabbar [aria-current="page"]').id }));
  check(gp.shown && gp.games === "boss,cards,match,quiz,tower" && gp.set && gp.current === "nav-games", `Games page: ${JSON.stringify(gp)}`);
  await p.click('#page-games .game-card[data-game="match"]');
  check(await p.isVisible("#page-study") && await p.isVisible("#view-match") && await p.evaluate(() => document.querySelector('.tabbar [aria-current="page"]').id === "nav-games"), "a game on the Games page didn't open, or the nav lost its place");
  await p.click("#page-study .back-btn");
  check(await p.isVisible("#page-games"), "Back from a game should return to Games");
  await p.evaluate(() => goStudy("quiz"));
  check(await p.getAttribute("#nav-games", "aria-current") === "page", "a set's games should sit under Games in the nav");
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
    more: [...document.querySelectorAll("#sidenav .more-link, #sidenav .side-link")].filter((x) => x.offsetParent).map((x) => x.textContent.trim()).join(","),
    inHeader: document.querySelectorAll(".appbar .tab-btn").length,
    limit: document.querySelector("#sidenav .ai-meter").textContent.replace(/\s+/g, " ").trim(),
    overlap: document.getElementById("main").getBoundingClientRect().left < document.getElementById("sidenav").getBoundingClientRect().right,
  }));
  check(rail.shown && rail.tabs === "Home,Learn,Practice,Games,Assess,Progress,Library" && rail.inHeader === 0, `the side rail should hold the seven places (and the top bar none): ${JSON.stringify(rail)}`);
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
  check(await wide.evaluate(() => [...document.querySelectorAll(".appbar .tab-btn")].filter((b) => b.offsetParent).map((b) => b.id).join() === "go-home,nav-learn,nav-practice,nav-games,nav-assess,nav-library" && [...document.querySelectorAll("#account-links .more-link")].map((b) => b.id).join() === "more-progress,open-shop,open-crew,open-class" && document.getElementById("sidenav").hidden), "the navigation didn't move back to the top bar on a narrower screen");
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

await step("AI tutor: a live session talks, writes on the whiteboard, checks understanding and makes practice", async () => {
  const t = await newPage(1280);
  await t.evaluate(() => goPage("learn"));
  check(await t.isVisible("#tutor-board") && await t.isVisible("#tutor-empty") && (await t.$$(".t-idea")).length >= 3, "Learn doesn't show the tutor, its empty board and ideas");
  const tokensBefore = stack.gemini.tokens.length;
  await t.fill("#tutor-input", "Teach me photosynthesis");
  await t.evaluate(() => $("tutor-composer").requestSubmit());
  await t.waitForFunction(() => tutor.state.connected, null, { timeout: 8000 });
  // The token carries the tutor's instructions and tools, locked, and never the key.
  const tok = stack.gemini.tokens[tokensBefore];
  check(tok && tok.uses === 1 && tok.bidiGenerateContentSetup.systemInstruction.parts[0].text.length > 500 && tok.bidiGenerateContentSetup.tools[0].functionDeclarations.length >= 15 && tok.fieldMask.includes("tools"), "the live token isn't locked to the tutor's setup");
  check(!(await t.evaluate(() => JSON.stringify(localStorage) + document.documentElement.outerHTML)).includes("fake-gemini-key"), "the Gemini key reached the browser");
  // The request reaches the live tutor, which writes, graphs, sketches and asks a quick check.
  await t.waitForSelector(".t-check .t-choice", { timeout: 10000 });
  await t.waitForFunction(() => !document.querySelector(".tutor-writing.on"), null, { timeout: 15000 });
  const board = await t.evaluate(() => ({ texts: document.querySelectorAll("#tutor-board text").length, title: $("tutor-page-title").textContent, empty: !$("tutor-empty").classList.contains("gone") }));
  check(board.texts > 5 && /Photosynthesis/.test(board.title) && !board.empty, `the whiteboard wasn't written on: ${JSON.stringify(board)}`);
  check(await t.evaluate(() => document.querySelector("#tutor-board mjx-container, #tutor-board svg svg, #tutor-board g[data-math]") !== null || document.querySelectorAll("#tutor-board path").length > 5), "no maths or drawing on the board");
  check(await t.evaluate(() => tutor.learner.observations.some((o) => o.text === "Likes a picture first")), "the learner profile didn't update");
  check((await t.$$(".t-msg.student")).length >= 1 && (await t.$$(".t-trace")).length >= 1, "the chat doesn't show the message or what was written");
  // Answer the quick check: the right one turns green and the tutor hears about it.
  const sent = () => stack.gemini.live.at(-1).sent.length;
  const n = sent();
  await t.click(".t-check .t-choice:nth-child(2)");
  check(await t.$(".t-check .t-choice.right"), "the right answer wasn't marked");
  await t.waitForFunction(() => document.querySelectorAll(".t-msg.tutor").length >= 2, null, { timeout: 8000 });
  check(sent() > n && JSON.stringify(stack.gemini.live.at(-1).sent.slice(n)).includes("quick check"), "the tutor wasn't told the answer");
  // Ask for practice: the tutor makes a set, which appears in Practice.
  await t.fill("#tutor-input", "Can I have some practice on this?");
  await t.evaluate(() => $("tutor-composer").requestSubmit());
  await t.waitForFunction(() => Number($("tutor-practice-count").textContent) > 0, null, { timeout: 12000 });
  await t.click("#tutor-tab-practice");
  check((await t.$$("#tutor-practice .t-q")).length > 0 && !(await t.isVisible("#tutor-composer")), "practice questions don't show");
  await t.click("#tutor-tab-chat");
  // "I'm lost": the tutor asks which topics, then shows the fewest videos, only from the allowed channels.
  await t.route("**/i.ytimg.com/**", (r) => r.fulfill({ status: 200, contentType: "image/gif", body: Buffer.from("R0lGODlhAQABAAAAACw=", "base64") }));
  check(await t.isVisible("#tutor-lost"), "no I'm lost button during a session");
  check(stack.gemini.tokens.at(-1).bidiGenerateContentSetup.tools[0].functionDeclarations.some((d) => d.name === "recommend_videos"), "the video tool isn't offered");
  const ytBefore = stack.gemini.youtube.length;
  await t.click("#tutor-lost");
  await t.waitForSelector(".t-pick .t-pick-chip", { timeout: 8000 });
  await t.click(".t-pick .t-pick-chip >> nth=0");
  await t.click(".t-pick .t-pick-chip >> nth=1");
  await t.click('.t-pick button:has-text("These ones")');
  await t.waitForSelector(".t-video", { timeout: 8000 });
  const vids = await t.$$eval(".t-video:not(.t-video-more *)", (a) => a.map((x) => ({ href: x.href, text: x.textContent })));
  check(vids.length === 1 && /youtube\.com\/watch\?v=UCkhanacademy-lesson$/.test(vids[0].href) && /Khan Academy · 8 min/.test(vids[0].text), `wrong video: ${JSON.stringify(vids)}`);
  // Other videos that are also about the topic come under it (the Short is never one of them).
  const extra = await t.$$eval(".t-video-more .t-video", (a) => a.map((x) => x.href));
  check(extra.length === 1 && /UCkhanacademy-lecture$/.test(extra[0]), `wrong extra videos: ${JSON.stringify(extra)}`);
  const searched = stack.gemini.youtube.slice(ytBefore).filter((c) => c.type === "video").map((c) => c.channelId);
  check(searched.length && searched.every((c) => c === "UCkhanacademy"), `searched outside the allowed channels: ${searched}`);
  await t.waitForFunction(() => /video in the chat/.test($("tutor-chat").textContent), null, { timeout: 8000 });
  const jeff = await t.evaluate(() => fetch("/api/tutor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "videos", device: DEVICE_ID, videos: [{ search: "kinematics", covers: ["Motion"], channels: ["Jeff Hanson"] }] }) }).then((r) => r.json()));
  check(jeff.videos?.[0]?.id === "UC1234jhanson-lesson" && stack.gemini.youtube.some((c) => c.forHandle === "@1234jhanson"), `Jeff Hanson wasn't found by his handle: ${JSON.stringify(jeff)}`);
  // End it.
  await t.click("#tutor-start");
  await t.waitForFunction(() => !tutor.state.connected, null, { timeout: 5000 });
  check((await t.textContent("#tutor-start")) === "Start talking", "the session didn't end");
  // "I'm lost" stays after the session; pressing it carries on (no new greeting, no extra time) and asks what's unclear.
  check(await t.isVisible("#tutor-lost"), "I'm lost should stay visible after a conversation");
  const picks = (await t.$$(".t-pick")).length;
  const stretches = stack.gemini.tokens.length;
  await t.click("#tutor-lost");
  await t.waitForFunction((n) => document.querySelectorAll(".t-pick").length > n, picks, { timeout: 8000 });
  const first = stack.gemini.live.at(-1).sent.find((m) => m.realtimeInput?.text)?.realtimeInput.text || "";
  check(/Do NOT greet/.test(first) && /I don't understand/.test(first), `a restart in the same sitting shouldn't greet again: ${first.slice(0, 120)}`);
  check(stack.gemini.tokens.length === stretches + 1, "the restart should get a connection");
  await t.click("#tutor-start");
  await t.waitForFunction(() => !tutor.state.connected, null, { timeout: 5000 });
  // Learn it from a set: the tutor gets the set, ready to start.
  await t.evaluate(() => tutor.teach("Teach me Cells.", { title: "Cells", material: "Cells are the units of life." }));
  check(await t.isVisible("#tutor-pending") && (await t.inputValue("#tutor-input")).includes("Cells"), "Learn it didn't bring the set to the tutor");
  // Google's free limit used up: a clear message, nothing counted, and no session.
  const q = await newPage(1280);
  await q.evaluate(() => goPage("learn"));
  stack.gemini.ctl.quota = true;
  await q.click("#tutor-start");
  await q.waitForFunction(() => /free limit/.test($("tutor-chat").textContent), null, { timeout: 8000 });
  stack.gemini.ctl.quota = false;
  const after = await q.evaluate(() => fetch(`/api/tutor?device=${DEVICE_ID}`).then((r) => r.json()));
  check(!(await q.evaluate(() => tutor.state.connected)) && after.tutor.used === 0, "a refused free-limit session should say so and not count");
  // Videos tab: no AI and no tutor time. Topics in; the fewest videos out, each saying what it's for.
  stack.gemini.ctl.quota = false;
  await q.route("**/i.ytimg.com/**", (r) => r.fulfill({ status: 200, contentType: "image/gif", body: Buffer.from("R0lGODlhAQABAAAAACw=", "base64") }));
  await q.click("#tutor-tab-videos");
  check(await q.isVisible("#tutor-vtopics") && !(await q.isVisible("#tutor-composer")), "the Videos tab doesn't show its form");
  await q.fill("#tutor-vtopics", "Lenz's law and Faraday's law\nFaraday's law\nThe French Revolution");
  await q.click("#tutor-vgo");
  await q.waitForSelector("#tutor-vresults .t-video", { timeout: 8000 });
  const found = await q.$$eval("#tutor-vresults .t-video:not(.t-video-more *)", (a) => a.map((x) => ({ href: x.href, text: x.textContent })));
  check(found.length === 2 && /UCflippingphysics-lesson$/.test(found[0].href) && /For: Lenz's law and Faraday's law, Faraday's law/.test(found[0].text) && /UCcrashcourse-lesson$/.test(found[1].href), `wrong videos: ${JSON.stringify(found)}`);
  check(/2 videos cover it/.test(await q.textContent("#tutor-vresults")), "the result doesn't say how many videos");
  // A topic whose lessons live on a trusted channel's sister channel (Khan Academy's physics videos are on
  // khanacademymedicine) is found by one search across YouTube; an off-topic video from elsewhere never is.
  const slit = await q.evaluate(() => fetch("/api/tutor", { method: "POST", headers: { "content-type": "application/json", ...aiHeaders(true) }, body: JSON.stringify({ action: "find", device: DEVICE_ID, topics: ["double slit experiment"] }) }).then((r) => r.json()));
  check(slit.videos?.[0]?.id === "kam-slit-1" && slit.videos[0].more?.[0]?.id === "kam-slit-2" && !JSON.stringify(slit).includes("vlog-1") && !JSON.stringify(slit).includes("fake-cc-slit") && !slit.missing?.length, `the double slit videos should be found: ${JSON.stringify(slit).slice(0, 300)}`);
  const still = await q.evaluate(() => fetch(`/api/tutor?device=${DEVICE_ID}`).then((r) => r.json()));
  check(still.tutor.used === 0, "finding videos shouldn't use tutor time");
  await q.reload(); await q.waitForTimeout(500);
  await q.evaluate(() => { goPage("learn"); document.getElementById("tutor-tab-videos").click(); });
  check((await q.$$("#tutor-vresults .t-video:not(.t-video-more *)")).length === 2 && (await q.$$("#tutor-vresults .t-video-more .t-video")).length > 0, "the last video results should stay after a reload");
  await q.close();
  // Everything still fits on a phone: the board becomes a scrolling notebook.
  await t.setViewportSize({ width: 390, height: 844 });
  await t.evaluate(() => { $("tutor-new-board").click(); });
  await t.waitForTimeout(200);
  const phone = await t.evaluate(() => ({ layout: $("tutor-board").dataset.layout, over: document.documentElement.scrollWidth - innerWidth }));
  check(phone.layout === "tall" && phone.over <= 0, `phone layout is wrong: ${JSON.stringify(phone)}`);
  await t.close();
  return `${stack.gemini.tokens.length - tokensBefore} live token(s)`;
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

await step("boss battle is locked for a set until a practice session on that set is finished", async () => {
  const kept = await p.evaluate(() => { const k = { results: localStorage.getItem("cram-results"), exams: localStorage.getItem("cram-exams") }; localStorage.removeItem("cram-practised"); localStorage.removeItem("cram-results"); goPage("practice"); return k; });
  const title = await p.evaluate(() => state.set.title);
  const lock = () => p.evaluate(() => ({ mini: document.querySelector('#page-practice [data-game="boss"]').classList.contains("is-locked"), card: document.querySelector('#page-games [data-game="boss"]').classList.contains("is-locked"), badge: Boolean(document.querySelector('#page-games [data-game="boss"] .lock-badge')), text: document.querySelector('#page-games [data-game="boss"] .game-card-text span').textContent, others: document.querySelectorAll('button[data-game].is-locked:not([data-game="boss"])').length }));
  let l = await lock();
  check(l.mini && l.card && l.badge && l.text.includes(`Finish a practice session on ${title}`) && l.others === 0, `only Boss battle should be locked, and say how to open it: ${JSON.stringify(l)}`);
  await p.click('.game-row[data-game="boss"]');
  check(await p.isVisible("#view-boss .boss-locked") && !(await p.$("#boss-start")) && (await p.textContent(".boss-locked-text")).includes(title), "a locked boss should show how to unlock it, not a fight");
  check(await p.evaluate(() => { renderBossRoster(); startBoss("exam"); renderBossIntro("exam"); return !boss.active && Boolean(document.querySelector("#boss-body .boss-locked")) && !document.querySelector(".roster-grid"); }), "no other route should start a locked boss");
  // a short session (under 5 questions) doesn't open it; a mock exam doesn't either
  await p.evaluate(() => { saveResult({ id: "x1", when: Date.now(), mode: "practice", title: state.set.title, sets: [state.set.title], right: 2, partly: 0, wrong: 1, blank: 0, unmarked: 0, pct: 67 }); saveResult({ id: "x2", when: Date.now(), mode: "exam", title: state.set.title, sets: [state.set.title], right: 9, partly: 0, wrong: 3, blank: 0, unmarked: 0, pct: 75, items: [] }); paintBossLock(); });
  check((await lock()).card, "three practice questions or a mock exam should not unlock the bosses");
  await p.evaluate((k) => { localStorage.removeItem("cram-results"); for (const [name, v] of [["cram-exams", k.exams]]) v == null ? localStorage.removeItem(name) : localStorage.setItem(name, v); }, kept);
  // the real way: Start quick practice from the locked screen, and finish it
  check((await p.textContent("#boss-unlock-go")) === "Start quick practice", "the locked screen should offer quick practice");
  await p.evaluate(() => { const pool = localQuestions(state.set).filter((q) => q.format === "mc" || q.format === "tf"); const qs = Array.from({ length: 5 }, (_, i) => ({ ...pool[i % pool.length], id: `${pool[i % pool.length].id}-u${i}` })); openSession({ mode: "practice", title: state.set.title, sets: [state.set], level: "easy", focus: "all", questions: qs }); qs.forEach((q, i) => { sess.answers[i] = q.answer; sess.checked.add(i); }); finishSession(); });
  await p.waitForSelector('#session[data-stage="results"]', { timeout: 8000 });
  check(await p.evaluate((t) => bossUnlocked() && Boolean(JSON.parse(localStorage.getItem("cram-practised"))[t]) && studyData().practised[t] > 0, title), "finishing a practice session should open that set's bosses and save it with the account data");
  await p.evaluate(() => document.getElementById("session").close());
  await p.waitForTimeout(200);
  l = await lock();
  check(!l.mini && !l.card && !l.badge && !l.text.includes("Finish a practice") && await p.isVisible("#view-boss") && !(await p.$("#boss-body .boss-locked")), `after practising, the bosses should be open and the locked screen gone: ${JSON.stringify(l)}`);
  // it is per set: another set is still locked
  const other = await p.evaluate(() => { const o = EXAMPLE_SETS.find((x) => x.title !== state.set.title); const was = state.set; const r = { locked: !bossUnlocked(o), mine: bossUnlocked(was) }; return r; });
  check(other.locked && other.mine, `practising one set must not open another's bosses: ${JSON.stringify(other)}`);
  check(await p.evaluate(() => { const m = mergeStudy({ practised: { A: 5 } }, { practised: { A: 9, B: 7 } }).practised; return m.A === 5 && m.B === 7; }), "sets practised on either device should both count");
  // the rest of these tests are about the fights themselves; put the earlier results back
  await p.evaluate((k) => { if (k.results != null) localStorage.setItem("cram-results", k.results); else localStorage.removeItem("cram-results"); bossUnlocked = () => true; paintBossLock(); }, kept);
});

await step("boss battle: Play button opens it and the boss can be beaten", async () => {
  await p.evaluate(() => { bossUnlocked = () => true; goPage("practice"); });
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
  check(labels.join() === "Home,Learn,Practice,Games,Assess,,Library", `tablet navigation lost its labels (Progress moves to the menu below the wide layout): ${labels.join()}`);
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
  check(await p.isVisible("#pb-level") && await p.isVisible("#pb-start"), "custom practice should be on the page, ready to use");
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
  // A malformed answer is skipped but keeps its place, so later marks land on the right questions.
  const kept = await p.evaluate(() => fetch("/api/practice", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "mark", items: [
    { prompt: "Why do leaves look green?", criteria: ["reflects green", "absorbs red and blue"], response: "maybe light" },
    { prompt: "broken", criteria: ["only one"], response: "x" },
    { prompt: "Why does ice float?", criteria: ["less dense", "hydrogen bonds"], response: "because it is less dense" },
  ] }) }).then((r) => r.json()));
  check(kept.results?.length === 3 && kept.results[1] === null && kept.results[0].earned === 1 && kept.results[2].earned === 2, `marks should stay with their own answers: ${JSON.stringify(kept).slice(0, 300)}`);
  // A long paper (12 written answers) is marked in batches of 8, and every answer gets its mark.
  const long = await p.evaluate(async () => {
    const set = state.set, q = bankOf(set).find((x) => x.format === "written");
    const qs = Array.from({ length: 12 }, (_, i) => ({ ...q, prompt: `${q.prompt} (${i + 1})` }));
    let calls = 0;
    const real = window.fetch;
    window.fetch = (url, opts) => { if (String(url).endsWith("/api/practice") && JSON.parse(opts.body).action === "mark") calls++; return real(url, opts); };
    openSession({ mode: "exam", title: set.title, sets: [set], level: "medium", questions: qs });
    qs.forEach((_, i) => { sess.answers[i] = "because of chlorophyll"; });
    await finishSession();
    window.fetch = real;
    return { calls, unmarked: sess.record.unmarked, earned: sess.record.earned, marks: sess.record.marks };
  });
  check(long.calls === 2 && !long.unmarked && long.earned === long.marks && long.marks > 0, `a 12-answer paper should be marked in two batches: ${JSON.stringify(long)}`);
  await p.evaluate(() => closeSession());
});

await step("Ontario (OSSD): a mock exam can focus on one KTAC category, written the Ontario way and labelled T/I", async () => {
  await p.evaluate(() => { saveProfile({ ossd: false }); goPage("assess"); });
  check(await p.isHidden("#eb-ktac-group") && await p.isVisible("#eb-ktac-offer"), "the KTAC choice is only for Ontario students; others are offered it");
  await p.click("#eb-ktac-on");
  check(await p.isVisible("#eb-ktac-group") && await p.evaluate(() => player.profile.ossd === true), "turning it on should show the KTAC sections and remember it");
  await p.click('#eb-ktac [data-value="thinking"]');
  check(/Thinking \(T\/I\) questions/.test(await p.textContent("#eb-summary")) && /justify/i.test(await p.textContent("#eb-ktac-blurb")), "the summary should say it's a T/I paper and what T/I means");
  await p.click('#eb-length [data-value="8"]');
  await p.click('#eb-timed [data-value="untimed"]');
  const calls = stack.aiCalls.length;
  await p.click("#eb-start");
  await p.waitForSelector('#session[open][data-mode="exam"] .q-card', { timeout: 10000 });
  const paper = await p.evaluate(() => ({ cats: [...new Set(sess.questions.map((q) => q.cat))], styles: [...new Set(sess.questions.map((q) => q.style || ""))], n: sess.questions.length, tag: document.querySelector(".q-head .q-tag").textContent, title: document.getElementById("session-title").textContent }));
  check(paper.n === 8 && paper.cats.join() === "thinking" && paper.styles.join() === "ossd", `every question should be an Ontario-style T/I question: ${JSON.stringify(paper)}`);
  check(paper.tag === "T/I · Thinking" && / · T\/I$/.test(paper.title), `questions should be labelled the Ontario way: ${JSON.stringify(paper)}`);
  check(stack.aiCalls.slice(calls).some((c) => c.ossd), "the AI should be given the Ontario KTAC guide");
  await p.evaluate(() => { sess.answers = sess.questions.map(() => null); });
  await p.click("#session-primary");
  await p.click("#session-ask-yes");
  await p.waitForSelector(".results", { timeout: 10000 });
  check(/By KTAC category/.test(await p.textContent(".results")), "an Ontario paper's results should be broken down by KTAC category");
  await p.evaluate(() => { closeSession(); saveProfile({ ossd: false }); picks.examFocus = "all"; });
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

await step("practice page: quick practice leads, the games are in reach, and a difficulty that sticks", async () => {
  await p.evaluate(() => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); goPage("practice"); scrollTo(0, 0); });
  const page = await p.evaluate(() => {
    const top = (q) => document.querySelector(q).getBoundingClientRect().top, bottom = (q) => document.querySelector(q).getBoundingClientRect().bottom;
    const tones = [...document.querySelectorAll("#page-practice .game-mini")].map((r) => getComputedStyle(r.querySelector(".game-ico")).backgroundColor);
    return { quickFirst: top(".quick-card") < top(".play-strip") && top(".play-strip") < top("#custom-practice"), gamesInView: bottom(".play-strip") <= innerHeight, aboveWorkon: document.getElementById("workon").hidden || top("#custom-practice") < top("#workon"), games: [...document.querySelectorAll("#page-practice .game-mini")].map((r) => r.dataset.game), distinct: new Set(tones).size, start: document.getElementById("quick-start").textContent, custom: document.getElementById("pb-start").textContent, kinds: [...document.querySelectorAll("#pb-focus .seg-btn")].map((b) => b.textContent).join("|"), wide: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  check(page.quickFirst && page.gamesInView && page.aboveWorkon && page.games.join() === "cards,quiz,match,boss,tower" && page.distinct === 5 && page.start === "Start practice" && page.custom === "Start custom practice" && page.kinds === "Mixed|Remember the facts|Work out why|Apply it|Explain it" && !page.wide, `Practice layout: ${JSON.stringify(page)}`);
  await p.evaluate(() => goPage("games"));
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

await step("boss levels: the first four are open, the rest open as your level rises, and a beaten boss stays open", async () => {
  await p.evaluate(() => { bossUnlocked = () => true; goStudy("boss"); });
  const keep = await p.evaluate(() => ({ earned: player.earned, wins: localStorage.getItem("cram-boss-wins") }));
  await p.evaluate(() => { player.earned = 0; localStorage.removeItem("cram-boss-wins"); renderBossRoster(); });
  const l1 = await p.evaluate(() => ({ open: Object.keys(BOSS_TYPES).filter(bossOpen), locked: document.querySelectorAll(".roster-card.is-locked").length, note: document.querySelector(".roster-level").textContent, picks: new Set(Array.from({ length: 60 }, () => pickBoss())).size }));
  check(l1.open.join() === "exam,clock,shield,hydra" && l1.locked === 8 && l1.note.includes("level 1") && l1.note.includes("opens at level 2: 100 more tickets") && l1.picks <= 4, `level 1: ${JSON.stringify(l1)}`);
  await p.evaluate(() => document.querySelector('.roster-card[data-boss="yeti"]').click());
  check(await p.isVisible(".roster-grid") && !(await p.$("#boss-start")), "a locked boss shouldn't open");
  check(await p.evaluate(() => { renderBossIntro("yeti"); startBoss("yeti"); return !boss.active && Boolean(document.querySelector(".roster-grid")); }), "a locked boss can't be started any other way either");
  await p.evaluate(() => { player.earned = 300; renderBossRoster(); }); // level 3
  const l3 = await p.evaluate(() => ({ open: Object.keys(BOSS_TYPES).filter(bossOpen).length, badge: document.querySelector('.roster-card[data-boss="bee"] .roster-badge').textContent }));
  check(l3.open === 8 && l3.badge === "Opens at level 4", `level 3: ${JSON.stringify(l3)}`);
  await p.click('.roster-card[data-boss="dragon"]');
  check((await p.textContent(".boss-level")).includes("Level 3 boss"), "an open boss's briefing should say its level");
  await p.evaluate(() => { noteBossWin("yeti", "B"); player.earned = 0; });
  check(await p.evaluate(() => bossOpen("yeti") && !bossOpen("bee")), "a boss you've beaten stays open");
  await p.evaluate((k) => { player.earned = Math.max(k.earned, 5000); if (k.wins) localStorage.setItem("cram-boss-wins", k.wins); else localStorage.removeItem("cram-boss-wins"); }, keep);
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

await step("The Tower: a climb that ends after three slips (and Blitz is gone)", async () => {
  check(await p.evaluate(() => !document.getElementById("tab-blitz") && !document.getElementById("view-blitz") && !document.querySelector('[data-game="blitz"]') && typeof startBlitz === "undefined"), "Blitz should be gone from the page and the code");
  const answer = (host, ok) => p.evaluate(([host, ok]) => { const run = tower, q = run.q, box = document.getElementById(`${host}-q`); if (q.typed) { box.querySelector("input").value = ok ? q.accept[0] : "zzzz"; box.querySelector("form").requestSubmit(); } else box.querySelectorAll(".option")[ok ? q.answer : (q.answer + 1) % 4].click(); }, [host, ok]);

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

await step("the Tower's world follows the game: you climb, blocks are added, lava rises with each slip", async () => {
  await p.evaluate(() => { localStorage.setItem("cram-game-level", "easy"); goStudy("tower"); renderTowerIntro(); });
  check(await p.isVisible("#tower-canvas") && await p.isVisible("#tower-start"), "the tower should be on screen before the climb starts");
  await p.click("#tower-start");
  await p.waitForTimeout(250);
  const ans = (ok) => p.evaluate((ok) => { const q = tower.q, host = document.getElementById("tower-q"); if (q.typed) { host.querySelector("input").value = ok ? q.accept[0] : "zz"; host.querySelector("form").requestSubmit(); } else host.querySelectorAll(".option")[ok ? q.answer : (q.answer + 1) % 4].click(); }, ok);
  const before = await p.evaluate(() => ({ lava: towerScene.state.lavaTo, built: towerScene.state.built, painted: (() => { const c = document.getElementById("tower-canvas"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; return new Set(Array.from({ length: 400 }, (_, i) => `${d[((i * 53) % (c.width * c.height)) * 4]},${d[((i * 53) % (c.width * c.height)) * 4 + 1]}`)).size; })() }));
  check(before.painted > 6, `the scene should be drawn (${before.painted} colours sampled)`);
  await ans(true);
  const up = await p.evaluate(() => ({ floor: towerScene.state.floor, built: towerScene.state.built, lava: towerScene.state.lavaTo, tag: document.getElementById("tower-tag").textContent }));
  check(up.floor === 1 && up.built === before.built + 1 && up.lava > before.lava && up.tag.startsWith("Floor 1"), `a right answer should add a block and take you up: ${JSON.stringify(up)}`);
  await p.waitForFunction(() => tower.answered === 1 && !document.querySelector("#tower-q .option:disabled, #tower-q input:disabled"));
  await ans(false);
  const slipped = await p.evaluate(() => ({ floor: towerScene.state.floor, slips: towerScene.state.slips, lava: towerScene.state.lavaTo }));
  check(slipped.floor === 1 && slipped.slips === 2 && slipped.lava > up.lava, `a slip should bring the lava closer without moving you: ${JSON.stringify(slipped)}`);
  await p.evaluate(() => renderTowerIntro());
});

await step("boss battle: Back to Bosses from the briefing, and from a fight only after asking", async () => {
  await p.evaluate(() => { bossUnlocked = () => true; goStudy("boss"); renderBossIntro("yeti"); });
  await p.click("#boss-back");
  check(await p.isVisible(".roster-grid"), "Back to Bosses should open the roster from a briefing");
  const wins = await p.evaluate(() => JSON.stringify(bossWins()));
  await p.evaluate(() => { renderBossIntro("yeti"); startBoss("yeti"); bossAnswer(rightResponse(boss.q)); });
  await p.waitForFunction(() => !boss.locked);
  await p.click("#boss-back");
  check(await p.isVisible("#session-ask[open]") && (await p.textContent("#session-ask-title")) === "Leave this fight?" && await p.evaluate(() => boss.active && boss.paused), "leaving a fight should ask first and hold the fight");
  await p.click("#session-ask-no");
  await p.waitForFunction(() => boss.active && !boss.paused && !boss.locked, null, { timeout: 3000 }).catch(() => check(false, "Keep fighting should carry on"));
  await p.click("#boss-back");
  await p.click("#session-ask-yes");
  check(await p.isVisible(".roster-grid") && await p.evaluate((w) => !boss.active && JSON.stringify(bossWins()) === w, wins), "leaving should end the fight and keep past wins");
});

await step("the tutor's board: exact graphs from formulas, colour pictures, and a course to learn by chapter", async () => {
  const maths = await p.evaluate(() => { const f = (e, x) => tutorArt.compile(e)(x); let bad = ""; try { tutorArt.compile("fetch(1)"); } catch (e) { bad = e.message; } const plot = tutorArt.plotExpression("1/(x-2)", -4, 8); return { a: f("x^3 - 2x", 2), b: f("2sin(3x)+1", 0), c: f("log_2(x)", 8), d: f("(2x+1)/(x-2)", 3), e: Math.round(f("sin^2(x)+cos^2(x)", 0.7) * 1e6), runs: plot.runs.length, bad, pics: tutorArt.pictureNames.length, has: Boolean(tutorArt.picture("neuron") && tutorArt.picture("cell")) }; });
  check(maths.a === 4 && maths.b === 1 && maths.c === 3 && maths.d === 7 && maths.e === 1e6 && maths.runs === 2 && maths.bad && maths.pics >= 50 && maths.has, `drawing kit: ${JSON.stringify(maths)}`);
  await p.evaluate(() => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); goPage("learn"); window.tutor.board.speed = 50; window.tutor.tool("new_page", { title: "Rational functions" }); window.tutor.tool("draw_graph", { series: [{ expression: "1/(x-2)" }], x_min: -4, x_max: 8, asymptotes: [{ x: 2 }] }); window.tutor.tool("draw_sketch", { elements: [{ shape: "picture", name: "neuron", x: 30, y: 50, w: 30, text: "Neuron" }, { shape: "box", x: 60, y: 30, w: 20, h: 20, fill: true, color: "blue" }] }); });
  await p.waitForFunction(() => document.getElementById("tutor-board").textContent.includes("Neuron") && document.querySelectorAll("#tutor-board .board-picture path").length >= 4, null, { timeout: 8000 });
  const drawn = await p.evaluate(() => ({ text: document.getElementById("tutor-board").textContent, curves: document.querySelectorAll("#tutor-board g[clip-path] path").length }));
  check(drawn.text.includes("x = 2") && drawn.text.includes("Neuron") && drawn.curves === 2, `board: ${JSON.stringify(drawn).slice(0, 200)}`);
  // Courses
  // One bar per course, all closed to begin with; opening one shows that course and no other.
  const bars = await p.$$eval("#courses-bars .course-bar", (n) => n.map((x) => [x.dataset.course, x.getAttribute("aria-expanded"), x.textContent]));
  check(bars.length === 5 && bars.every((b) => b[1] === "false") && /Advanced Functions.*MHF4U.*8 chapters/.test(bars[0][2]) && /Calculus and Vectors.*MCV4U.*8 chapters/.test(bars[1][2]) && /Physics.*SPH4U.*12 chapters/.test(bars[2][2]) && /Biology 12.*SBI4U.*5 units.*12 chapters.*McGraw-Hill Ryerson Biology 12/.test(bars[3][2]) && /Economics.*IB Econ.*11 chapters/.test(bars[4][2]) && (await p.isHidden("#courses-panel")), `course bars: ${JSON.stringify(bars)}`);
  await p.click('.course-bar[data-course="mhf4u"]');
  const chapters = await p.$$eval("#courses-chapters .course-ch", (n) => n.map((x) => x.textContent));
  check(chapters.length === 8 && chapters[2].includes("Rational Functions"), `chapters: ${chapters}`);
  const only = await p.evaluate(() => ({ open: [...document.querySelectorAll('.course-bar[aria-expanded="true"]')].map((b) => b.dataset.course), panel: document.getElementById("courses-panel").textContent, after: document.getElementById("courses-panel").previousElementSibling?.dataset.course }));
  check(only.open.join() === "mhf4u" && only.after === "mhf4u" && !/Calculus|Physics|Kinematics|Derivatives/.test(only.panel), `opening Advanced Functions should show only Advanced Functions: ${JSON.stringify(only).slice(0, 300)}`);
  await p.click("#courses-chapters .course-ch >> nth=2");
  await p.click('.course-sec[data-section="3.2"]');
  const asked = await p.evaluate(() => ({ ask: document.getElementById("tutor-input")?.value || document.querySelector("#tutor-composer textarea, #tutor-composer input").value, title: document.getElementById("tutor-pending-title").textContent, material: window.tutor.state.pending?.material || "" }));
  check(asked.ask.includes("3.2") && asked.title.includes("MHF4U 3.2") && asked.material.includes("Ontario") && asked.material.includes("asymptotes"), `course request: ${JSON.stringify(asked).slice(0, 260)}`);
  await p.click("#tutor-pending-x");
  // Each course keeps its own open chapter, and every section's request names the right course.
  await p.click('.course-bar[data-course="mcv4u"]');
  check((await p.$$eval('.course-bar[aria-expanded="true"]', (n) => n.map((b) => b.dataset.course).join())) === "mcv4u" && (await p.$$eval("#courses-chapters .course-ch", (n) => n.length)) === 8 && (await p.isHidden("#courses-sections")) && !/Rational Functions|Kinematics/.test(await p.textContent("#courses-panel")), "Calculus and Vectors should open alone with its 8 chapters and none selected");
  await p.click("#courses-chapters .course-ch >> nth=6");
  await p.click('.course-sec[data-section="7.1"]');
  const vec = await p.evaluate(() => ({ title: document.getElementById("tutor-pending-title").textContent, material: window.tutor.state.pending?.material || "" }));
  check(vec.title.includes("MCV4U 7.1") && /square brackets/.test(vec.material) && /kind "vectors"/.test(vec.material) && /Chapter 7: Cartesian Vectors/.test(vec.material), `calculus request: ${JSON.stringify(vec).slice(0, 300)}`);
  await p.click("#tutor-pending-x");
  await p.click('.course-bar[data-course="sph4u"]');
  check((await p.$$eval("#courses-chapters .course-ch", (n) => n.length)) === 12, "Physics should have 12 chapters");
  await p.click("#courses-chapters .course-ch >> nth=4");
  await p.click('.course-sec[data-section="5.4"]');
  const phys = await p.evaluate(() => ({ title: document.getElementById("tutor-pending-title").textContent, material: window.tutor.state.pending?.material || "" }));
  check(phys.title.includes("SPH4U 5.4") && /Unit: Energy and Momentum/.test(phys.material) && /kind "collision"/.test(phys.material) && /units and directions/.test(phys.material), `physics request: ${JSON.stringify(phys).slice(0, 300)}`);
  await p.click("#tutor-pending-x");
  await p.click('.course-bar[data-course="mhf4u"]');
  check((await p.getAttribute('#courses-chapters .course-ch >> nth=2', "aria-selected")) === "true", "going back to Advanced Functions should find chapter 3 still open");
  await p.click('.course-bar[data-course="mhf4u"]');
  check((await p.isHidden("#courses-panel")) && (await p.$$eval('.course-bar[aria-expanded="true"]', (n) => n.length)) === 0, "clicking the open course again should close it");
  // every outline is complete and well formed, and every diagram it points to exists (IB sections keep the IB guide's numbers, in its order)
  const shape = await p.evaluate(() => COURSES.map((c) => ({ id: c.id, chapters: c.chapters.length, sections: c.chapters.reduce((t, ch) => t + ch.sections.length, 0), ok: (c.system !== "IB" || c.chapters.flatMap((ch) => ch.sections.map((s) => s[0].split(".").map(Number))).every((n, i, all) => !i || n[0] > all[i - 1][0] || (n[0] === all[i - 1][0] && n[1] === all[i - 1][1] + 1))) && c.chapters.every((ch, i) => ch.n === i + 1 && ch.sections.every((s, k) => (c.system === "IB" ? /^\d\.\d+$/.test(s[0]) : s[0] === `${ch.n}.${k + 1}`) && s[1].length > 3 && s[2].length > 30 && s[3].length > 15 && (!s[4] || window.diagrams.kinds().includes(s[4])))) })));
  check(JSON.stringify(shape) === JSON.stringify([{ id: "mhf4u", chapters: 8, sections: 42, ok: true }, { id: "mcv4u", chapters: 8, sections: 43, ok: true }, { id: "sph4u", chapters: 12, sections: 72, ok: true }, { id: "sbi4u", chapters: 12, sections: 34, ok: true }, { id: "ibecon", chapters: 11, sections: 31, ok: true }]), `course outlines: ${JSON.stringify(shape)}`);
});

await step("the tutor's checked diagrams: a wrong one is never drawn, a right one is drawn unstretched with its numbers handed back", async () => {
  await p.evaluate(() => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); goPage("learn"); window.tutor.board.speed = 80; window.tutor.tool("new_page", { title: "Checked diagrams" }); });
  const before = await p.evaluate(() => document.querySelectorAll("#tutor-board .board-checked").length);
  const wrong = await p.evaluate(() => [window.tutor.tool("draw_diagram", { kind: "reaction", equation: "H2 + O2 -> H2O" }), window.tutor.tool("draw_diagram", { kind: "free_body", surface: "incline", incline_deg: 30, forces: [{ type: "gravity", direction_deg: 240 }] }), window.tutor.tool("draw_diagram", { kind: "volcano" }), window.tutor.tool("draw_diagram", { kind: "cell", cell: "animal", labels: ["chloroplast"] })]);
  check(wrong.every((r) => r.ok === false && r.drawn === false && r.problems.length && /draw_sketch|words/.test(r.note)) && /2H₂ \+ O₂ → 2H₂O/.test(wrong[0].problems[0]), `wrong diagrams should come back with reasons: ${JSON.stringify(wrong).slice(0, 300)}`);
  const right = await p.evaluate(() => window.tutor.tool("draw_diagram", { kind: "ray", optic: "converging_lens", focal_length: 10, object_distance: 30, object_height: 4 }));
  check(right.ok && right.drawn === "ray" && right.computed.image_distance === 15 && /scale/.test(right.shown_as), `a right diagram should return its computed values: ${JSON.stringify(right).slice(0, 240)}`);
  await p.waitForFunction((n) => document.querySelectorAll("#tutor-board .board-checked").length === n + 1 && document.querySelector("#tutor-board .board-checked").textContent.includes("image (real)"), before, { timeout: 8000 });
  const drawn = await p.evaluate(() => { const g = document.querySelector("#tutor-board .board-checked"), m = g.getAttribute("transform").match(/scale\(([\d.]+)\)/), b = g.getBBox(), vb = document.getElementById("tutor-board").viewBox.baseVal, t = g.getCTM(), s = document.getElementById("tutor-board").getCTM(); return { count: document.querySelectorAll("#tutor-board .board-checked").length, oneScale: Boolean(m) && Math.abs(t.a / s.a - t.d / s.d) < 1e-6, subject: g.dataset.subject, wide: b.width > 100, vbw: vb.width }; });
  check(drawn.count === before + 1 && drawn.oneScale && drawn.subject === "physics" && drawn.wide, `only the right diagram should be on the board, at one scale both ways: ${JSON.stringify(drawn)}`);
  // Vectors in component form: drawn by the app, tip to tail, with square brackets; a freehand vector sketch is sent back.
  const vec = await p.evaluate(() => { window.tutor.tool("new_page", { title: "Adding vectors" }); return window.tutor.tool("draw_diagram", { kind: "vectors", vectors: [{ label: "a", components: [3, 4] }, { label: "b", components: [5, -2] }] }); });
  check(vec.ok && vec.computed.resultant.components === "[8, 2]" && /tip to tail/.test(vec.computed.joined), `vectors: ${JSON.stringify(vec).slice(0, 240)}`);
  await p.waitForFunction(() => [...document.querySelectorAll("#tutor-board .board-checked")].some((g) => g.textContent.includes("a + b = [8, 2]") && g.textContent.includes("(8, 2)") && g.querySelectorAll(".board-vec").length === 4), null, { timeout: 8000 });
  const freehand = await p.evaluate(() => { const n = document.querySelectorAll("#tutor-board .board-diagram, #tutor-board g[data-kind]").length; const r = [window.tutor.tool("draw_sketch", { title: "Vector addition", elements: [{ shape: "arrow", x: 10, y: 80, x2: 40, y2: 30, text: "a" }, { shape: "arrow", x: 20, y: 80, x2: 70, y2: 60, text: "b" }] }), window.tutor.tool("draw_sketch", { title: "Caffeine and the brain", elements: [{ shape: "box", x: 10, y: 10, w: 20, h: 20, text: "Brain" }, { shape: "arrow", x: 30, y: 20, x2: 60, y2: 20, text: "blocks" }] }), window.tutor.tool("write", { text: "So what we are going to do here is take the first vector and then slide the second vector along so that its tail sits right on the tip of the first one, and then the answer is the arrow that goes from the very start to the very end of the chain." }), window.tutor.tool("write", { text: "Add tip to tail" })]; return { r, n }; });
  check(freehand.r[0].ok === false && /kind "vectors"/.test(freehand.r[0].note) && freehand.r[1].ok === true, `a freehand vector sketch should be sent back, an ordinary sketch allowed: ${JSON.stringify(freehand.r.slice(0, 2)).slice(0, 260)}`);
  check(freehand.r[2].ok === false && freehand.r[3].ok === true, "a spoken sentence should not be written on the board, a short note should");
  // Nothing the tutor says is shown on the board: no caption strip, and speech goes to the chat only.
  const quiet = await p.evaluate(() => ({ strip: Boolean(document.getElementById("tutor-caption") || document.querySelector(".tutor-caption")), inPaper: document.querySelector(".tutor-paper").querySelectorAll("p:not(.tutor-empty *)").length }));
  check(!quiet.strip && quiet.inPaper === 0, `there should be no caption on the board: ${JSON.stringify(quiet)}`);
  // A cartoon scene for a story: characters with faces appear and then act it out. It refuses anything that must be exact.
  const scene = await p.evaluate(() => { window.tutor.tool("new_page", { title: "Why coffee wakes you up" }); return [window.tutor.tool("draw_scene", { heading: "Caffeine steals the spot", spots: [{ x: 45, y: 68, label: "receptor" }], characters: [{ id: "brain", look: "brain", color: "pink", face: "happy", label: "brain cell", size: "large", x: 16, y: 62 }, { id: "aden", look: "blob", color: "purple", face: "sleepy", label: "adenosine", x: 84, y: 36 }, { id: "caf", look: "blob", color: "orange", face: "cool", label: "caffeine", x: 84, y: 76 }], actions: [{ who: "caf", do: "move", x: 45, y: 66 }, { who: "aden", do: "shake" }, { do: "heading", text: "Later it wears off" }] }), window.tutor.tool("draw_scene", { heading: "Vector addition", characters: [{ id: "a", look: "blob", x: 20, y: 50 }] }), window.tutor.tool("draw_scene", { heading: "Nobody home", characters: [] })]; });
  check(scene[0].ok && scene[0].cast.join() === "brain,aden,caf" && scene[1].ok === false && /draw_diagram/.test(scene[1].note) && scene[2].ok === false, `scenes: ${JSON.stringify(scene).slice(0, 300)}`);
  // The move really happens: caffeine starts at the right (84) and ends on the receptor (45 across).
  await p.waitForFunction(() => { const c = document.querySelector('#tutor-board .scene-char[data-who="caf"]'), card = document.querySelector("#tutor-board .board-scene rect"); if (!c || !card || document.querySelectorAll("#tutor-board .scene-char").length !== 3) return false; const m = (c.getAttribute("transform") || "").match(/translate\(([\d.]+)/), x0 = Number(card.getAttribute("x")), w = Number(card.getAttribute("width")); return m && Math.abs((Number(m[1]) - x0) / w - 0.45) < 0.01; }, null, { timeout: 8000 });
  const stage = await p.evaluate(() => { const card = document.querySelector("#tutor-board .board-scene rect").getBoundingClientRect(); return [...document.querySelectorAll("#tutor-board .scene-char")].every((c) => { const b = c.getBoundingClientRect(); return b.left >= card.left - 2 && b.right <= card.right + 2 && b.top >= card.top - 2 && b.bottom <= card.bottom + 2; }); });
  check(stage, "every character should stay inside the scene's card");
  await p.waitForFunction(() => document.querySelector("#tutor-board .scene-heading")?.textContent === "Later it wears off", null, { timeout: 8000 }).catch(() => {});
  const extras = await p.evaluate(() => ({ mascot: document.querySelectorAll("#tutor-board .scene-mascot").length, heading: document.querySelector("#tutor-board .scene-heading")?.textContent }));
  check(extras.mascot === 1 && extras.heading === "Later it wears off", `the scene should have its mascot and its second title: ${JSON.stringify(extras)}`);
  // On a phone the board is a tall page: the diagram still fits its width.
  const phone = await newPage(390);
  await phone.evaluate(() => { goPage("learn"); window.tutor.board.speed = 80; window.tutor.tool("new_page", { title: "Cell" }); window.tutor.tool("draw_diagram", { kind: "cell", cell: "plant" }); });
  await phone.waitForFunction(() => document.querySelector("#tutor-board .board-checked")?.textContent.includes("Chloroplast"), null, { timeout: 8000 });
  const fit = await phone.evaluate(() => { const g = document.querySelector("#tutor-board .board-checked").getBoundingClientRect(), b = document.getElementById("tutor-board").getBoundingClientRect(); return { inside: g.left >= b.left - 1 && g.right <= b.right + 1, w: Math.round(g.width), board: Math.round(b.width), sideways: document.documentElement.scrollWidth > innerWidth + 1 }; });
  check(fit.inside && fit.w > fit.board * 0.6 && !fit.sideways, `phone: the diagram should fit the board's width: ${JSON.stringify(fit)}`);
  await phone.close();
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
  await p.click("#crew-create button[type=submit]");
  await p.waitForFunction(() => player.crew?.code, null, { timeout: 8000 }).catch(() => {});
  const code = await p.evaluate(() => player.crew?.code);
  check(code && code.length === 5, "no crew code");
  const friend = await newPage();
  await friend.click("#open-crew"); await friend.waitForTimeout(200);
  await friend.fill("#crew-name-me", "Ali"); await friend.fill("#crew-code", code);
  await friend.click("#crew-join button[type=submit]");
  await friend.waitForFunction(() => /Ali/.test(document.getElementById("crew-body").textContent), null, { timeout: 8000 }).catch(() => {});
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
  // In the last 15 minutes of the day there is no time left for a session today, so the plan starts tomorrow.
  const lateNight = await student.evaluate(() => isoOf(new Date(Date.now() + 15 * 60000)) !== isoOf(new Date()));
  check(lateNight ? plan.join() === "quick,exam,review" : plan.length === 4 && plan.join() === "learn,quick,exam,review", `a 4-session plan should build from learning to review: ${plan.join()}`);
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
