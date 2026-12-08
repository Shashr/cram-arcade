// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// The sign-in wall, email accounts, setting up and real results, in a real (headless) browser
// with sign-in required, the way the live site runs. Run with: node tests/gate.mjs
import { chromium } from "playwright";
import { startStack } from "./stack.mjs";

const stack = await startStack({ port: 3312, quiet: true, requireSignIn: true });
const browser = await chromium.launch();
let failed = 0;
const pageErrors = [];
async function newPage(width = 1200, height = 900) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.addInitScript(() => { localStorage.setItem("cram-tour-done", "yes"); if (!localStorage.getItem("cram-game-level")) localStorage.setItem("cram-game-level", "easy"); });
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("console", (m) => { if (/Content Security Policy|Refused to/.test(m.text())) pageErrors.push(m.text()); });
  await page.route("**/accounts.google.com/**", (r) => r.abort());
  await page.goto(stack.url);
  await page.waitForFunction(() => document.documentElement.hasAttribute("data-visitor"), null, { timeout: 5000 });
  return page;
}
let p = await newPage();
async function step(name, fn) {
  try { const note = await fn(); console.log(`PASS  ${name}${note ? `  (${note})` : ""}`); }
  catch (e) {
    failed++;
    console.log(`FAIL  ${name}\n      ${String(e.message || e).split("\n")[0]}`);
    if (process.env.DEBUG) {
      console.log(String(e.stack).split("\n").filter((l) => l.includes("gate.mjs")).slice(0, 2).join("\n"));
      console.log(await p.evaluate(() => JSON.stringify({ page: document.body.dataset.page, dialogs: [...document.querySelectorAll("dialog[open]")].map((d) => d.id), status: [...document.querySelectorAll(".status")].map((x) => x.textContent).filter(Boolean).slice(0, 4) })).catch(() => ""));
    }
  }
}
const check = (ok, msg) => { if (!ok) throw new Error(msg); };
const gateText = async () => (await p.isVisible("#account[open] #gate-why")) ? p.textContent("#gate-why") : "";
const closeGate = async () => { await p.click("#account [data-close]"); await p.waitForSelector("#account", { state: "hidden" }); };
// Made up for this run: not a real person's address or password.
const email = `tester${Date.now()}@example.test`;
const password = "maple-rocket-58", password2 = "copper-island-93";
let recoveryCode = "";
const inDays = (n) => { const d = new Date(Date.now() + n * 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

await step("a visitor sees a line about signing in instead of the AI counter", async () => {
  check(await p.isVisible("#create-hero .guest-only"), "no note for visitors on Home");
  check(!(await p.isVisible("#home-limit")), "the AI counter should be hidden for visitors");
  check((await p.textContent("#open-account")).trim() === "Sign in", "the header should offer Sign in");
  check(await p.evaluate(() => document.getElementById("home-cal").hidden), "a visitor has no tests, so Home shouldn't show the calendar");
});

await step("a visitor can play the example set: quick practice, flashcards and the quiz, with no AI", async () => {
  const calls = stack.aiCalls.length;
  await p.click("#try-example");
  check(await p.evaluate(() => document.body.dataset.page === "practice"), "the example link should go to Practice");
  await p.click("#quick-start");
  await p.waitForSelector("#session[open] .q-card", { timeout: 8000 });
  await p.waitForTimeout(1200); // long enough for a background AI request to have gone out, if one were made
  await p.click("#session-close");
  if (await p.isVisible("#session-ask[open]")) await p.click("#session-ask-yes");
  await p.waitForSelector("#session", { state: "hidden" });
  await p.evaluate(() => { goStudy("cards"); });
  await p.click("#flashcard");
  await p.click("#tab-quiz");
  await p.waitForSelector(".quiz-option, .option, #quiz button", { timeout: 5000 });
  check(!(await p.isVisible("#account[open]")), "playing the example shouldn't ask a visitor to sign in");
  check(stack.aiCalls.length === calls, "playing the example as a visitor shouldn't use the AI");
});

await step("a visitor who tries to create, learn, build practice, sit an exam, add a test or join a class gets the sign-in popup", async () => {
  const calls = stack.aiCalls.length;
  await p.evaluate(() => goPage("home"));
  await p.click("#home-topic");
  check((await gateText()) === "You need to sign in to create study sets.", `Home topic box: "${await gateText()}"`);
  check((await p.textContent("#account-title")) === "Sign in", "the popup should be titled Sign in");
  check(await p.isVisible("#email-form"), "the popup should offer email sign-in");
  await closeGate();
  await p.fill("#home-topic", "photosynthesis").catch(() => {});
  await p.evaluate(() => { document.getElementById("home-topic").value = "photosynthesis"; document.getElementById("home-create-form").requestSubmit(); });
  check((await gateText()).includes("create study sets"), "submitting the Home form from the keyboard should also ask");
  await closeGate();
  await p.evaluate(() => goPage("create"));
  await p.click("#make-btn");
  check((await gateText()).includes("create study sets"), `Create button: "${await gateText()}"`);
  await closeGate();
  await p.click('.mode-switch [data-mode="own"]');
  await p.click("#own-title");
  check((await gateText()).includes("create study sets"), "typing your own set should ask too");
  await closeGate();
  await p.evaluate(() => goPage("learn"));
  await p.click("#tutor-start");
  check((await gateText()) === "You need to sign in to talk with the AI tutor.", `Start talking: "${await gateText()}"`);
  await closeGate();
  await p.click(".t-idea");
  check((await gateText()).includes("AI tutor"), `An idea to start with: "${await gateText()}"`);
  await closeGate();
  await p.evaluate(() => goPage("practice"));
  await p.click("#mode-custom");
  check((await gateText()).includes("build your own practice"), `Custom practice: "${await gateText()}"`);
  await closeGate();
  await p.evaluate(() => goPage("assess"));
  await p.click("#eb-start");
  check((await gateText()).includes("sit a mock exam"), `Mock exam: "${await gateText()}"`);
  await closeGate();
  await p.click("#nav-progress");
  check(await p.isVisible("#progress-setup") && !(await p.isVisible("#my-progress")), "Progress should tell a visitor it needs an account, not show empty charts");
  await p.click("#progress-setup .btn");
  check((await gateText()).includes("track your progress"), `Progress sign-in button: "${await gateText()}"`);
  await closeGate();
  await p.click("#test-add-toggle");
  check((await gateText()).includes("track your tests"), `Add a test: "${await gateText()}"`);
  check(!(await p.isVisible("#test-add")), "the add-a-test form shouldn't open for a visitor");
  await closeGate();
  await p.evaluate(() => goPage("home"));
  await p.click("#open-class");
  check((await gateText()).includes("class") && !(await p.isVisible("#classroom[open]")), "Class should ask to sign in");
  // The way out for someone just looking.
  await p.click(".signin-look .link-btn");
  check(!(await p.isVisible("#account[open]")) && await p.evaluate(() => document.body.dataset.page === "practice"), "the example link in the popup should close it and open Practice");
  check(stack.aiCalls.length === calls, "none of that should have reached the AI");
  check(!(await p.isVisible("#results")), "visitors shouldn't see an empty results block");
});

await step("creating an account with email: mistakes are explained, then a recovery code is shown once", async () => {
  await p.evaluate(() => goPage("home"));
  await p.click("#home-topic");
  await p.click('[data-auth-mode="signup"]');
  await p.click(".auth-go");
  check((await p.textContent("#account-status")).includes("first name"), "an empty form should ask for a name first");
  await p.fill("#auth-name", "Riley");
  await p.fill("#auth-email", "not-an-email");
  await p.click(".auth-go");
  check((await p.textContent("#account-status")).includes("email address"), "a bad email should be explained");
  await p.fill("#auth-email", email);
  await p.fill("#auth-password", "short");
  await p.click(".auth-go");
  check((await p.textContent("#account-status")).includes("8 characters"), "a short password should be explained");
  check(await p.getAttribute("#auth-password", "type") === "password", "the password should be hidden by default");
  await p.click(".pw-show");
  check(await p.getAttribute("#auth-password", "type") === "text", "Show should reveal the password");
  await p.fill("#auth-password", password);
  await p.click(".auth-go");
  await p.waitForSelector("#recovery-code", { timeout: 8000 });
  recoveryCode = (await p.textContent("#recovery-code")).trim();
  check(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/.test(recoveryCode), `odd recovery code: ${recoveryCode}`);
  check(!(await p.evaluate(() => document.documentElement.hasAttribute("data-visitor"))), "should no longer count as a visitor");
  // A background sync mustn't wipe the code off the screen before it's been saved.
  await p.waitForTimeout(2200);
  check(await p.isVisible("#recovery-code"), "the recovery code disappeared before it was acknowledged");
  check(!(await p.evaluate(() => JSON.stringify(localStorage).includes("maple-rocket"))), "the password must never be stored in the browser");
  await p.click("#recovery-done");
  await p.waitForSelector("#onboard[open]", { timeout: 5000 });
  check(!(await p.isVisible("#account[open]")), "the sign-in popup should close once the account is made");
});

await step("setting up: grade, subjects, focus, what's coming up and a recent result", async () => {
  check((await p.textContent(".ob-count")) === "Step 1 of 5", "should start on step 1");
  await p.click("#ob-next");
  check((await p.textContent("#ob-status")).includes("grade"), "grade should be required");
  await p.click('[data-grade="10"]');
  check(await p.getAttribute('[data-grade="10"]', "aria-checked") === "true", "the grade isn't marked as picked");
  await p.click("#ob-next");
  check((await p.textContent("#ob-title")).includes("subjects"), "step 2 should be subjects");
  await p.click("#ob-next");
  check((await p.textContent("#ob-status")).includes("at least one"), "a subject should be required");
  await p.click('[data-course="Biology"]');
  await p.click('[data-course="Math"]');
  await p.fill("#ob-course-name", "AP World History");
  await p.press("#ob-course-name", "Enter");
  check(await p.isVisible("#onboard[open]"), "Enter in the subject box shouldn't submit the step");
  check(await p.getAttribute('[data-course="AP World History"]', "aria-pressed") === "true", "the typed subject wasn't added");
  await p.fill("#ob-course-name", "biology");
  await p.click("#ob-course-add");
  check((await p.textContent("#ob-status")).includes("already"), "a duplicate subject should be refused");
  await p.click("#ob-back");
  check(await p.getAttribute('[data-grade="10"]', "aria-checked") === "true", "going back lost the grade");
  await p.click("#ob-next");
  check(await p.getAttribute('[data-course="Math"]', "aria-pressed") === "true", "going back lost the subjects");
  await p.click("#ob-next");
  const bio = await p.evaluate(() => player.profile.courses.find((c) => c.name === "Biology").id);
  await p.click(`[data-hard="${bio}"]`);
  await p.click('[data-goal="grades"]');
  await p.fill("#ob-target", "850");
  await p.click("#ob-next");
  check((await p.textContent("#ob-status")).includes("between 1 and 100"), "an impossible target should be refused");
  await p.fill("#ob-target", "85");
  await p.click("#ob-next");
  await p.click("#ob-test-add");
  check((await p.textContent("#ob-status")).includes("name"), "an upcoming test needs a name");
  await p.fill("#ob-test-name", "Cells quiz");
  await p.selectOption("#ob-test-type", "quiz");
  await p.selectOption("#ob-test-course", bio);
  await p.fill("#ob-test-date", inDays(5));
  await p.click("#ob-test-add");
  check((await p.textContent(".ob-list")).includes("Cells quiz") && (await p.textContent(".ob-list")).includes("Quiz in Biology"), "the upcoming quiz isn't listed");
  await p.click("#ob-next");
  await p.click("#ob-result-add");
  check((await p.textContent("#ob-status")).includes("mark"), "a result needs a mark");
  await p.selectOption("#ob-result-course", bio);
  await p.fill("#ob-result-score", "60");
  await p.fill("#ob-result-total", "50");
  await p.click("#ob-result-add");
  check((await p.textContent("#ob-status")).includes("more than the total"), "a mark above the total should be refused");
  await p.fill("#ob-result-score", "42");
  await p.click("#ob-result-add");
  check((await p.textContent(".ob-list")).includes("84%"), "42 out of 50 should show as 84%");
  check((await p.textContent("#ob-next")) === "Finish", "the last step's button should say Finish");
  await p.click("#ob-next");
  await p.waitForSelector("#onboard", { state: "hidden" });
  const profile = await p.evaluate(() => player.profile);
  check(profile.grade === "10" && profile.courses.length === 3 && profile.hard.length === 1 && profile.goals[0] === "grades" && profile.target === 85 && profile.onboarded > 0, `profile not saved: ${JSON.stringify(profile)}`);
  check(await p.evaluate(() => document.body.dataset.page === "home") && !(await p.$("#setup-nudge")), "should land on Home with no reminder to set up");
  check((await p.textContent("#test-list")).includes("Cells quiz") && (await p.textContent("#test-list .test-kind")) === "Quiz in Biology", `the quiz isn't on Home with its type and subject: ${(await p.textContent("#test-list")).slice(0, 200)}`);
  check((await p.textContent("#result-list")).includes("84%") && (await p.textContent("#result-list")).includes("42 / 50"), "the result isn't on Home");
  check((await p.textContent(".results-note")).includes("not official"), "results should say they're self-reported");
});

await step("signed in: creating works and the AI is told the student's grade", async () => {
  const calls = stack.aiCalls.length;
  check(await p.isVisible("#home-limit") && !(await p.isVisible("#create-hero .guest-only")), "the AI counter should be back once signed in");
  await p.fill("#home-topic", "cell biology");
  await p.click("#home-create");
  await p.waitForFunction(() => document.body.dataset.page === "study", null, { timeout: 15000 });
  const made = stack.aiCalls.slice(calls).filter((c) => !c.url.includes("count_tokens"));
  check(made.length === 1 && made[0].grade === "grade 10 (high school)", `the grade wasn't passed on: ${JSON.stringify(made)}`);
});

await step("a test whose date has passed asks how it went, and the answer becomes a result", async () => {
  await p.evaluate((dates) => {
    addTest({ name: "Algebra unit test", date: dates[0], source: "manual", type: "test", course: player.profile.courses.find((c) => c.name === "Math").id });
    addTest({ name: "Essay draft", date: dates[1], source: "manual", type: "assignment", course: "" });
    savePlayer(); goPage("progress");
  }, [inDays(-1), inDays(-2)]);
  check((await p.$$(".due-card")).length === 2, "both past tests should ask how they went");
  const first = p.locator(".due-card", { hasText: "Algebra unit test" });
  await first.locator("button", { hasText: "Save" }).click();
  check((await first.locator(".status").textContent()).includes("mark"), "saving with no mark should explain");
  await first.locator('input[aria-label="Your mark"]').fill("18");
  await first.locator('input[aria-label="Out of"]').fill("20");
  await first.locator("button", { hasText: "Save" }).click();
  await p.waitForFunction(() => document.querySelectorAll(".due-card").length === 1);
  check((await p.textContent("#result-list")).includes("90%") && (await p.textContent("#result-list")).includes("Test in Math"), "the saved result isn't listed");
  await p.locator(".due-card", { hasText: "Essay draft" }).locator("button", { hasText: "No mark" }).click();
  await p.waitForFunction(() => document.querySelectorAll(".due-card").length === 0);
  check(!(await p.textContent("#result-list")).includes("Essay"), "a skipped one shouldn't become a result");
  // Add one directly, then remove it.
  await p.click("#result-add-toggle");
  await p.fill("#home-result-name", "Vocab quiz");
  await p.fill("#home-result-score", "7.5");
  await p.fill("#home-result-total", "10");
  await p.click("#home-result-add");
  check((await p.textContent("#result-list")).includes("Vocab quiz") && (await p.textContent("#result-list")).includes("75%"), "a result added directly isn't listed");
  await p.click('#result-list [aria-label="Remove the result for Vocab quiz"]');
  check(!(await p.textContent("#result-list")).includes("Vocab quiz"), "the result wasn't removed");
  check(await p.evaluate(() => player.testsGone.length === 1), "a removed result should be remembered so sync doesn't bring it back");
});

await step("Home says what to do next from real data, and Progress charts every subject", async () => {
  await p.evaluate(() => goPage("home"));
  check(await p.isVisible("#my-top") && (await p.textContent("#my-hello")).includes("Riley"), "Home should greet a set-up student by name");
  check((await p.textContent("#my-next")) === "Cells quiz is in 5 days.", `next line: ${await p.textContent("#my-next")}`);
  const focus = await p.$$eval(".focus-item", (n) => n.map((x) => ({ id: x.dataset.focus, title: x.querySelector("strong").textContent, why: x.querySelector(".focus-text span").textContent })));
  check(focus[0]?.id === "make" && focus[0].title === "Make a study set for Cells quiz" && focus[0].why.includes("5 days"), `first focus item: ${JSON.stringify(focus[0])}`);
  check(focus.some((f) => f.id === "exam") && focus.every((f) => f.why.length > 20), `every item should say why: ${JSON.stringify(focus)}`);
  // Progress: all marks together, with the target the student set.
  await p.click("#home-progress");
  check(await p.evaluate(() => document.body.dataset.page === "progress") && await p.isVisible("#my-progress"), "the link should open Progress");
  check((await p.$$("#mp-plot .mp-dot")).length === 2 && (await p.$$("#mp-plot .mp-line")).length === 1, "two marks should draw two dots and a line");
  check((await p.textContent("#mp-plot .mp-target-text")) === "Your target 85%" && (await p.textContent("#mp-target")) === "Aiming for 85%", "the target isn't on the chart");
  check((await p.textContent("#mp-note")).startsWith("Average 87% over 2 marks. Latest 84%, 2 points above"), `chart note: ${await p.textContent("#mp-note")}`);
  await p.hover("#mp-plot .mp-hit >> nth=0");
  check(await p.isVisible("#mp-plot .mp-tip") && (await p.textContent("#mp-plot .mp-tip")).includes("90%") && (await p.textContent("#mp-plot .mp-tip")).includes("Algebra unit test"), "hovering a dot should say which mark it is");
  await p.focus("#mp-plot .mp-hit >> nth=1");
  check((await p.textContent("#mp-plot .mp-tip")).includes("84%"), "the dots should work from the keyboard too");
  const chips = await p.$$eval("#mp-filter .chip", (n) => n.map((x) => x.textContent));
  check(chips.join() === "All,Biology,Math", `subject filter: ${chips}`);
  // One mark isn't a trend: say what's needed instead of drawing a chart of one dot.
  await p.click('#mp-filter .chip >> text="Biology"');
  check((await p.$$("#mp-plot .mp-dot")).length === 0 && (await p.textContent("#mp-plot")).includes("Add 2 marks to see your trend.") && (await p.textContent("#mp-plot")).includes("You have one so far: 84%"), `one mark should show the empty state: ${await p.textContent("#mp-plot")}`);
  await p.click('#mp-filter .chip >> text="All"');
  // One block per subject. A subject with nothing recorded is a single line that opens.
  const subjects = await p.$$eval("#mp-subject-list .subj", (n) => n.map((x) => ({ name: x.dataset.course, text: x.textContent, dots: x.querySelectorAll(".mp-dot").length, folded: x.tagName === "DETAILS" })));
  check(subjects.map((x) => x.name).join() === "Biology,Math,AP World History", `subjects: ${subjects.map((x) => x.name)}`);
  check(subjects[0].text.includes("84%") && subjects[0].text.includes("You marked this as hard") && subjects[0].text.includes("Cells quiz") && subjects[0].text.includes("in 5 days") && subjects[0].text.includes("One mark so far") && subjects[0].dots === 0, `Biology block: ${subjects[0].text}`);
  check(subjects[1].text.includes("90%") && !subjects[1].folded, `Math block: ${subjects[1].text}`);
  check(subjects[2].folded && subjects[2].text.includes("Nothing recorded yet") && !(await p.isVisible('.subj-empty[data-course="AP World History"] .subj-facts')), `a subject with nothing recorded should be one line: ${subjects[2].text}`);
  await p.click('.subj-empty[data-course="AP World History"] summary');
  check(await p.isVisible('.subj-empty[data-course="AP World History"] .subj-facts'), "the folded subject should open");
  // "Hard" is never shown against marks that say otherwise (it used to appear beside 100%).
  await p.evaluate(() => { const bio = player.profile.courses.find((c) => c.name === "Biology").id; addTest({ name: "Bio retest", date: todayISO(), source: "result", type: "test", course: bio, result: { score: 100, total: 100, pct: 100, at: Date.now() } }); savePlayer(); renderTests(); });
  const bioNow = await p.$eval('.subj[data-course="Biology"]', (x) => ({ text: x.textContent, dots: x.querySelectorAll(".mp-dot").length }));
  check(bioNow.text.includes("92%") && !bioNow.text.includes("hard") && bioNow.dots === 2, `a subject averaging above the target shouldn't be called hard: ${bioNow.text}`);
  await p.evaluate(() => { const t = player.tests.find((x) => x.name === "Bio retest"); removeTest(t.id); savePlayer(); renderTests(); });
  check(await p.isVisible("#tests") && await p.isVisible("#result-list"), "tests and results should live on Progress now");
  check(await p.evaluate(() => !document.getElementById("page-home").contains(document.getElementById("tests"))), "tests shouldn't still be on Home");
});

await step("games earn tickets only alongside real study, and the week's mix is counted", async () => {
  // Three game rounds earn; the fourth doesn't until something is practised.
  const got = await p.evaluate(() => { localStorage.removeItem("cram-plays"); localStorage.removeItem("cram-activity"); return [award(20, "", "quiz"), award(20, "", "match"), award(20, "", "boss"), award(20, "", "cards")]; });
  check(got[0] > 0 && got[1] > 0 && got[2] > 0 && got[3] === 0, `the fourth game round of the day shouldn't earn tickets: ${got}`);
  await p.evaluate(() => goPage("practice"));
  check((await p.textContent("#rounds-note")).includes("stopped earning tickets"), `rounds note: ${await p.textContent("#rounds-note")}`);
  await p.evaluate(() => goPage("home"));
  const focus = await p.$$eval(".focus-item", (n) => n.map((x) => x.dataset.focus));
  check(focus.includes("balance"), `after only games, Home should suggest real practice: ${focus}`);
  check((await p.textContent('.focus-item[data-focus="balance"]')).includes("4 game rounds"), "the suggestion should quote the real count");
  const after = await p.evaluate(() => [award(10, "", "practice"), award(20, "", "quiz"), gameRoundsLeft()]);
  check(after[0] > 0 && after[1] > 0 && after[2] === 2, `a practice session should unlock three more game rounds: ${after}`);
  await p.evaluate(() => goPage("progress"));
  const week = await p.$$eval(".mp-week-row", (n) => Object.fromEntries(n.map((x) => [x.querySelector("dt").textContent, x.querySelector("dd").textContent])));
  check(week["Practice sessions"] === "1" && week["Game rounds"] === "5" && week["Mock exams"] === "0" && week.Lessons === "0", `week: ${JSON.stringify(week)}`);
  check((await p.textContent("#mp-week-note")).includes("No mock exam this week"), `week note: ${await p.textContent("#mp-week-note")}`);
  await p.evaluate(() => goPage("home"));
  check(!(await p.$('.focus-item[data-focus="balance"]')), "once there's real practice the suggestion should go");
});

await step("subjects: a new set goes under the subject you pick, and Practice and Assess list sets by subject", async () => {
  // The AI was offered the student's own subjects, and the first set landed in one of them.
  const offered = stack.aiCalls.filter((c) => c.subjects).at(-1).subjects;
  check(["Biology", "Math", "AP World History"].every((n) => offered.includes(n)), `the AI should be offered the student's subjects: ${offered}`);
  check(await p.evaluate(() => subjectOf(savedSets().find((x) => x.title === "Cell Biology")) === "Biology"), "the first set should be filed under Biology");
  // Picking a subject yourself beats the AI's choice.
  await p.evaluate(() => goPage("create"));
  const options = await p.$$eval("#make-subject option", (n) => n.map((o) => o.textContent));
  check(options[0].toLowerCase().includes("pick for me") && options.includes("Math") && options.includes("AP World History"), `subject menu: ${options}`);
  await p.selectOption("#make-subject", { label: "AP World History" });
  await p.fill("#source", "the silk road");
  await p.click("#make-btn");
  await p.waitForFunction(() => document.body.dataset.page === "study" && subjectOf(savedSets()[0]) === "AP World History", null, { timeout: 15000 });
  // A few more sets, so there is something to group.
  await p.evaluate(() => {
    const cards = (w) => [1, 2, 3, 4, 5, 6].map((i) => ({ front: `${w} term ${i}`, back: `Meaning ${i}` }));
    for (const [title, subject] of [["Fractions", "Math"], ["Quadratics", "Math"], ["Photosynthesis", "Biology"], ["Enzymes", "Biology"], ["Loose notes", ""]]) saveSet({ title, subject, cards: cards(title), quiz: [] }, "own");
    goPage("practice");
  });
  const groups = await p.$$eval("#practice-set optgroup", (n) => n.map((g) => `${g.label}:${g.children.length}`));
  check(groups.join() === "Biology:2,Math:2,AP World History:1,No subject:1,Example sets:4", `Practice menu groups: ${groups}`);
  check(await p.evaluate(() => { const w = document.getElementById("workon"), m = document.querySelector("#page-practice .practice-modes"); return Boolean(w.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_PRECEDING); }), "the games and sessions should come first, with what to work on under them");

  // Assess: what's chosen, a search box, and subjects that fold. No box that scrolls inside the page.
  await p.evaluate(() => goPage("assess"));
  const picker = await p.evaluate(() => ({ groups: [...document.querySelectorAll("#exam-sets .exam-group")].map((g) => g.dataset.subject), scroll: getComputedStyle(document.getElementById("exam-sets")).overflowY, search: !document.getElementById("exam-search-wrap").hidden, chips: [...document.querySelectorAll("#exam-chosen .chosen-chip")].map((c) => c.firstChild.textContent) }));
  check(picker.groups.join() === "Biology,Math,AP World History,No subject" && picker.scroll === "visible" && picker.search && picker.chips.length === 1, `Assess picker: ${JSON.stringify(picker)}`);
  await p.click("#exam-chosen .chosen-chip");
  check((await p.textContent("#exam-chosen")).includes("Nothing chosen yet"), "taking the last set off should say nothing is chosen");
  await p.fill("#exam-search", "math");
  check((await p.$$eval("#exam-sets .check-name", (n) => n.map((x) => x.textContent))).sort().join() === "Fractions,Quadratics", "searching a subject's name should leave that subject's sets");
  await p.fill("#exam-search", "zzz");
  check((await p.textContent("#exam-sets")).includes("No set matches"), "a search with no match should say so");
  await p.fill("#exam-search", "");
  for (const title of ["Fractions", "Quadratics", "Photosynthesis"]) await p.check(`#exam-sets .check-row:has-text("${title}") input`);
  check((await p.$$eval("#exam-chosen .chosen-chip", (n) => n.length)) === 3 && (await p.textContent('.exam-group[data-subject="Math"] .exam-group-count')) === "2 chosen of 2", "three chosen sets should show as chips and be counted under their subject");
  await p.click('#exam-sets .check-row:has-text("Enzymes")');
  check(!(await p.isChecked('#exam-sets .check-row:has-text("Enzymes") input')) && (await p.textContent("#eb-status")).includes("up to 3 sets"), "a fourth set should be refused with a reason");
  await p.click('.exam-group[data-subject="Biology"] summary');
  check(!(await p.isVisible('#exam-sets .check-row:has-text("Enzymes")')), "a subject should fold away");
  await p.evaluate(() => { examPick.clear(); goPage("home"); });

  // Home: greeting, focus next, the new-set bar, then recent sets last; the bar has shrunk now there's a library.
  const home = await p.evaluate(() => ({ order: [...document.querySelectorAll("#home-head, #my-top, #continue, #create-hero")].filter((x) => x.offsetParent).sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top).map((x) => x.id), bar: document.getElementById("create-hero").classList.contains("is-bar"), modes: document.getElementById("home-modes").hidden, title: document.querySelector("#create-hero h2, #create-hero .create-title")?.textContent || "" }));
  check(home.order.join() === "home-head,my-top,create-hero,continue" && home.bar && home.modes, `Home order: ${JSON.stringify(home)}`);
  // Home's calendar sits beside Focus next, and the two columns line up: headings on one line,
  // the list and the calendar card starting together, and both columns ending together.
  const hc = await p.evaluate(() => {
    const top = (q) => Math.round(document.querySelector(q).getBoundingClientRect().top), bottom = (q) => Math.round(document.querySelector(q).getBoundingClientRect().bottom), mid = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return Math.round(r.top + r.height / 2); };
    return { shown: !document.getElementById("home-cal").hidden, wide: innerWidth,
      heads: [mid("#focus-title"), mid("#hc-month")], starts: [top("#focus-list"), top(".hc-card")], ends: [bottom("#create-hero"), bottom(".hc-card")],
      right: [Math.round(document.querySelector(".hc-card").getBoundingClientRect().right), Math.round(document.getElementById("home-head").getBoundingClientRect().right)],
      focus: document.querySelectorAll("#focus-list .focus-item").length,
      month: document.getElementById("hc-month").textContent, today: document.querySelectorAll("#hc-grid .hc-day.today").length,
      marked: [...document.querySelectorAll("#hc-grid .hc-day.has-test")].map((d) => d.dataset.date).sort().join(), wanted: [...new Set((player.tests || []).map((t) => t.date))].filter((d) => document.querySelector(`.hc-day[data-date="${d}"]`)).sort().join(),
      coming: [...document.querySelectorAll("#hc-list .hc-item strong")].map((x) => x.textContent), upcoming: upcomingTests().slice(0, 3).map((t) => t.name), empty: document.querySelector("#hc-list .hc-empty")?.textContent || "" };
  });
  const near = ([a, b]) => Math.abs(a - b) <= 2;
  check(hc.shown && hc.wide >= 900 && near(hc.heads) && near(hc.starts) && near(hc.ends) && near(hc.right), `the two columns on Home should line up: ${JSON.stringify(hc)}`);
  check(hc.focus >= 1 && hc.focus <= 3, `Focus next should hold at most three things (${hc.focus})`);
  check(hc.month === new Date().toLocaleDateString([], { month: "long", year: "numeric" }) && hc.today === 1 && hc.marked === hc.wanted && hc.coming.join() === hc.upcoming.join(), `Home calendar: ${JSON.stringify(hc)}`);
  if (hc.coming.length) {
    await p.click("#hc-list .hc-item >> nth=0");
    check(await p.isVisible("#calendar[open]") && (await p.evaluate(() => cal.selected)) === (await p.evaluate(() => upcomingTests()[0].date)), "a test under Coming up should open the full calendar on its day");
    await p.click("#calendar [data-close]");
  } else check(hc.empty.includes("No tests coming up"), `with no tests the calendar should say so: ${hc.empty}`);
  await p.click("#hc-next");
  check((await p.textContent("#hc-month")) !== hc.month && await p.isVisible("#hc-today"), "the arrows should change the month and offer a way back");
  await p.click("#hc-today");
  check((await p.textContent("#hc-month")) === hc.month && !(await p.isVisible("#hc-today")), "Today should come back to this month");
  // However much there is to do, Focus next never lists more than three.
  const most = await p.evaluate(() => {
    const day = (k) => isoOf(new Date(Date.now() + k * 86400000));
    const ids = [1, 2, 3, 4].map((k) => addTest({ name: `Crowded week ${k}`, date: day(k), source: "manual" })?.id);
    renderTests();
    const n = document.querySelectorAll("#focus-list .focus-item").length;
    for (const t of [...player.tests]) if (/^Crowded week/.test(t.name)) removeTest(t.id);
    savePlayer(); renderTests();
    return n;
  });
  check(most <= 3, `Focus next showed ${most} things`);
  // The ticket chip says what the number is and shows the level.
  const chip = await p.evaluate(() => ({ text: document.getElementById("ticket-count").textContent.replace(/\s+/g, " ").trim(), title: document.getElementById("ticket-count").title, bar: document.getElementById("chip-xp").style.width }));
  check(/^\d+ ?tickets Level \d+$/.test(chip.text) && chip.title.includes("Tickets") && /%$/.test(chip.bar), `ticket chip: ${JSON.stringify(chip)}`);
});

await step("Settings opens the same screens to change grade and subjects later", async () => {
  await p.evaluate(() => openSheet("settings"));
  check((await p.textContent("#set-school-hint")) === "Grade 10, 3 subjects", `summary: ${await p.textContent("#set-school-hint")}`);
  await p.click("#set-school");
  await p.waitForSelector("#onboard[open]");
  check((await p.textContent("#ob-later")) === "Close", "editing should offer Close, not Finish later");
  await p.click('[data-grade="11"]');
  await p.click("#ob-next");
  await p.click("#ob-later");
  check(await p.evaluate(() => player.profile.grade === "11" && player.profile.courses.length === 3), "the change of grade wasn't saved");
});

await step("the account shows it's an email account, with a way to change the password", async () => {
  await p.waitForTimeout(1800); // let the profile sync
  await p.click("#open-account");
  check((await p.textContent("#account-body")).includes("Signed in with email") && (await p.textContent("#account-body")).includes(email), "the account sheet doesn't show the email account");
  await p.click(".pw-change summary");
  await p.fill("#pw-current", "not-my-password");
  await p.fill("#pw-new", password2);
  await p.click('.pw-change button[type="submit"]');
  await p.waitForFunction(() => /isn't right/.test(document.querySelector(".pw-change .status").textContent), null, { timeout: 5000 });
  check(await p.evaluate(() => Boolean(localStorage.getItem("cram-session"))), "a wrong current password shouldn't sign you out");
  await p.fill("#pw-current", password);
  await p.click('.pw-change button[type="submit"]');
  await p.waitForFunction(() => /Password changed/.test(document.querySelector(".pw-change .status").textContent), null, { timeout: 5000 });
});

await step("signing out and back in with email brings everything back, without setting up again", async () => {
  // Game records made on this device are saved to the account too.
  await p.evaluate(async () => {
    localStorage.setItem("cram-blitz:Cell Biology", "1450");
    localStorage.setItem("cram-tower:Cell Biology", "12");
    localStorage.setItem("cram-skill:Cell Biology", "2.5");
    localStorage.setItem("cram-game-level", "hard");
    noteBossWin("dragon", "A");
    const q = questState(); q.claimed.push(todaysQuests()[0].key); q.done[todaysQuests()[0].key] = 1; localStorage.setItem("cram-quests", JSON.stringify(q));
    localStorage.setItem("cram-game-stats", JSON.stringify([{ game: "blitz", avg: 2100, acc: 80, n: 15, when: 1700000000000 }]));
    await pushSync();
  });
  await Promise.all([p.waitForNavigation(), p.click("#account-body .btn-quiet")]);
  await p.waitForFunction(() => document.documentElement.hasAttribute("data-visitor"), null, { timeout: 5000 });
  check(await p.evaluate(() => !player.profile && !(player.tests || []).length), "signing out should clear this device");
  check(await p.evaluate(() => Object.keys(localStorage).every((k) => !/^cram-(blitz|tower|skill):|^cram-(boss-wins|quests|game-stats)$/.test(k))), "signing out should clear this device's game records");
  await p.click("#open-account");
  check(!(await p.$("#gate-why")), "opening Sign in from the header shouldn't say you tried to do something");
  await p.fill("#auth-email", email);
  await p.fill("#auth-password", password);
  await p.click(".auth-go");
  await p.waitForFunction(() => /don't match/.test(document.getElementById("account-status")?.textContent || ""), null, { timeout: 5000 });
  check(await p.evaluate(() => document.documentElement.hasAttribute("data-visitor")), "the old password shouldn't sign in");
  await p.fill("#auth-password", password2);
  await p.click(".auth-go");
  await p.waitForFunction(() => !document.documentElement.hasAttribute("data-visitor"), null, { timeout: 8000 });
  check(await p.evaluate(() => player.profile?.grade === "11" && player.tests.some((t) => t.name === "Cells quiz") && player.tests.some((t) => t.result?.pct === 90)), "grade, tests and results didn't come back");
  check(!(await p.isVisible("#onboard[open]")) && !(await p.$("#recovery-code")), "signing in again shouldn't set up again or show a recovery code");
  check(await p.evaluate(() => savedSets().some((s) => /cell/i.test(s.title))), "the study set didn't come back");
  const games = await p.evaluate(() => ({ blitz: localStorage.getItem("cram-blitz:Cell Biology"), tower: localStorage.getItem("cram-tower:Cell Biology"), skill: localStorage.getItem("cram-skill:Cell Biology"), level: gameLevelPick(), wins: bossWins().dragon, claimed: questState().claimed.includes(todaysQuests()[0].key), history: gameHistory().length }));
  check(games.blitz === "1450" && games.tower === "12" && games.skill === "2.5" && games.level === "hard" && games.wins?.rank === "A" && games.claimed && games.history >= 1, `game records didn't come back with the account: ${JSON.stringify(games)}`);
  await closeGate();
});

await step("a forgotten password is reset with the recovery code, which is then replaced", async () => {
  await p.click("#open-account");
  await Promise.all([p.waitForNavigation(), p.click("#account-body .btn-quiet")]);
  await p.waitForFunction(() => document.documentElement.hasAttribute("data-visitor"), null, { timeout: 5000 });
  await p.click("#open-account");
  await p.click("#auth-forgot");
  check((await p.textContent(".email-auth")).includes("doesn't send emails"), "the reset form should be honest that there's no email");
  await p.fill("#auth-email", email);
  await p.fill("#auth-code", "AAAA-BBBB-CCCC-DDDD");
  await p.fill("#auth-password", password);
  await p.click(".auth-go");
  await p.waitForFunction(() => /recovery code don't match/.test(document.getElementById("account-status")?.textContent || ""), null, { timeout: 5000 });
  await p.fill("#auth-code", recoveryCode);
  await p.click(".auth-go");
  await p.waitForSelector("#recovery-code", { timeout: 8000 });
  const fresh = (await p.textContent("#recovery-code")).trim();
  check(fresh !== recoveryCode && /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/.test(fresh), "a reset should hand over a new recovery code");
  await p.click("#recovery-done");
  check((await p.textContent("#account-body")).includes("Signed in with email"), "after saving the code the account should show");
  check(!(await p.isVisible("#onboard[open]")), "an account that's already set up shouldn't be asked again");
  await closeGate();
});

await step("a sign-in that has run out sends you back to the popup instead of failing silently", async () => {
  await p.evaluate(() => { localStorage.setItem("cram-session", "expired.token"); });
  await p.evaluate(() => goPage("home"));
  await p.fill("#home-topic", "volcanoes");
  await p.click("#home-create");
  await p.waitForSelector("#account[open] #gate-why", { timeout: 8000 });
  check((await gateText()).includes("keep going"), `expired popup: "${await gateText()}"`);
  check(await p.evaluate(() => !localStorage.getItem("cram-session")), "the dead sign-in should be cleared");
  await closeGate();
});

await step("a signed-in student who hasn't set up is asked on their next visit, and can put it off", async () => {
  const q = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  await q.addInitScript(() => { localStorage.setItem("cram-tour-done", "yes"); localStorage.setItem("cram-game-level", "easy"); });
  q.on("pageerror", (e) => pageErrors.push(e.message));
  await q.route("**/accounts.google.com/**", (r) => r.abort());
  await q.goto(stack.url);
  await q.waitForFunction(() => document.documentElement.hasAttribute("data-visitor"));
  // Signed in another way (Google, here), with the popup closed: no surprise dialog, just a reminder on Home.
  await q.evaluate(async () => { await signIn({ action: "signin", credential: "good-newbie" }); });
  check(!(await q.isVisible("#onboard[open]")) && await q.isVisible("#setup-nudge"), "signing in outside the popup should leave a reminder, not open a dialog");
  await q.waitForTimeout(1800);
  await q.reload();
  await q.waitForSelector("#onboard[open]", { timeout: 6000 });
  await q.click("#ob-later");
  check(!(await q.isVisible("#onboard[open]")) && await q.isVisible("#setup-nudge"), "Finish later should close it and leave the reminder");
  await q.reload();
  await q.waitForTimeout(1500);
  check(!(await q.isVisible("#onboard[open]")), "after Finish later it shouldn't pop up again on the next load");
  await q.click("#setup-nudge .btn");
  await q.waitForSelector("#onboard[open]");
  await q.close();
});

await step("plans are shown as they are on the server, and nothing is for sale", async () => {
  await p.evaluate(() => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); goPage("home"); });
  // Signed out: Settings still shows what the plans are.
  await p.evaluate(() => openSheet("settings"));
  await p.click("#set-plans");
  await p.waitForSelector("#plans[open] .plans-table");
  const text = await p.textContent("#plans-body");
  check(text.includes("isn't on sale yet") && text.includes("5 a day") && text.includes("25 a day") && text.includes("$15 a month is being considered"), `plans screen: ${text.slice(0, 300)}`);
  check(!(await p.$("#plans-body button, #plans-body a")), "there should be nothing to buy or click through to");
  check(!(await p.$(".plans-mine")), "a visitor has no plan to highlight");
  await p.click("#plans [data-close]");
});

await step("the developer dashboard shows totals to a developer and one sentence to everyone else", async () => {
  // A student (signed in with email) opens the address directly.
  await p.click("#open-account");
  await p.fill("#auth-email", email);
  await p.fill("#auth-password", password);
  await p.click(".auth-go");
  await p.waitForFunction(() => !document.documentElement.hasAttribute("data-visitor"), null, { timeout: 8000 });
  check((await p.textContent("#open-plans")).includes("Free") && !(await p.$("#open-admin")), "a student should see their plan and no developer link");
  await p.evaluate(() => { trackEvent("practice"); trackEvent("game_boss"); });
  await p.waitForTimeout(600);
  const s = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  s.on("pageerror", (e) => pageErrors.push(e.message));
  const sessionToken = await p.evaluate(() => localStorage.getItem("cram-session"));
  await s.addInitScript((t) => localStorage.setItem("cram-session", t), sessionToken);
  await s.goto(stack.url + "/admin.html");
  await s.waitForFunction(() => document.getElementById("admin-status").textContent.includes("for the developers"), null, { timeout: 8000 });
  check(!(await s.isVisible("#admin-body")) && (await s.textContent("#ad-tiles")) === "", "a student must see no numbers on the developer page");
  // Pretending in the browser changes nothing: the server still refuses.
  await s.evaluate(() => { localStorage.setItem("cram-profile", JSON.stringify({ name: "Dev", email: "dev@gmail.com", provider: "google", verified: true })); document.getElementById("admin-body").hidden = false; });
  await s.reload();
  await s.waitForFunction(() => document.getElementById("admin-status").textContent.includes("for the developers"), null, { timeout: 8000 });
  check(!(await s.isVisible("#admin-body")), "editing what the browser stores shouldn't open the developer page");
  await s.close();
  // The developer (fake Google account "dev").
  const d = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  d.on("pageerror", (e) => pageErrors.push(e.message));
  await d.addInitScript(() => { localStorage.setItem("cram-tour-done", "yes"); localStorage.setItem("cram-game-level", "easy"); });
  await d.route("**/accounts.google.com/**", (r) => r.abort());
  await d.goto(stack.url);
  await d.waitForFunction(() => document.documentElement.hasAttribute("data-visitor"));
  await d.evaluate(async () => { await signIn({ action: "signin", credential: "good-dev" }); });
  await d.click("#open-account");
  check(await d.isVisible("#open-admin"), "a developer should get the link in their account");
  await Promise.all([d.waitForNavigation(), d.click("#open-admin")]);
  await d.waitForSelector("#admin-body:not([hidden]) .ad-tiles div", { timeout: 8000 });
  const tiles = await d.$$eval(".ad-tiles > div", (n) => Object.fromEntries(n.map((x) => [x.querySelector("dt").textContent, x.querySelector("dd").textContent])));
  check(Number(tiles["Active students"]) >= 2 && Number(tiles["New sign-ups"]) >= 1 && tiles["AI cost this month"].startsWith("$"), `tiles: ${JSON.stringify(tiles)}`);
  const kpis = await d.$$eval(".ad-kpi h3", (n) => n.map((x) => x.textContent));
  check(kpis.join() === "Day-1 retention,Day-7 retention,Day-30 retention,Activation,Stickiness,Growth,Marks after using it,Studying, not just playing", `buyer numbers: ${kpis}`);
  check((await d.textContent(".ad-kpis")).includes("No account is 7 days old yet"), "retention should say why there's no rate yet");
  const download = d.waitForEvent("download");
  await d.click("#ad-csv");
  check((await download).suggestedFilename().startsWith("cram-arcade-usage-"), "the CSV should download");
  check((await d.$$("#ad-active .ad-line")).length === 1 && (await d.$$("#ad-mix .ad-line")).length === 2 && (await d.$$("#ad-signups .ad-line")).length === 2, "the charts didn't draw");
  const used = await d.$$eval("#ad-feature-table tbody tr", (n) => Object.fromEntries(n.map((x) => [x.cells[0].textContent, Number(x.cells[3].textContent)])));
  check(used["Practice sessions"] >= 1 && used["Boss battles"] >= 1 && used["AI study sets"] >= 1, `feature counts: ${JSON.stringify(used)}`);
  check((await d.$$("#ad-heat .ad-heat-cell")).length === 168 && /Busiest:/.test(await d.textContent("#ad-heat-sum")), "the day-by-hour heatmap should draw, with the busiest times written out");
  check((await d.$$("#ad-logins .ad-line")).length === 2, "sign-ins and app opens per day should draw");
  const views = await d.$$eval("#ad-views .ad-bar", (n) => n.map((x) => x.firstChild.textContent));
  check(views.length === 8 && views.includes("Home"), `pages opened: ${views}`);
  check((await d.$$("#ad-funnel .ad-step")).length === 5 && /Started an account/.test(await d.textContent("#ad-funnel")), "the new-student funnel should show five steps");
  check((await d.$$("#ad-insights .ad-insight")).length >= 1 && (await d.$$("#ad-market li")).length >= 1, "there should be findings, and campaign advice");
  check((await d.$$("#ad-sources tbody tr")).length >= 1, "the sources table should list at least one source");
  // The developers see each student's email, and can search for one.
  await d.waitForSelector("#ad-users .ad-who", { timeout: 8000 });
  check((await d.textContent("#ad-users")).includes(email), "the students table should list the student's email");
  await d.fill("#ad-acct-search", email);
  check((await d.$$("#ad-users tbody tr")).length === 1, "searching should narrow the students table");
  await d.fill("#ad-acct-search", "");
  const usersCsv = d.waitForEvent("download");
  await d.click("#ad-acct-csv");
  check((await usersCsv).suggestedFilename().startsWith("cram-arcade-students-"), "the students CSV should download");
  await d.hover("#ad-mix .ad-hit");
  check(await d.isVisible("#ad-mix .ad-tip") && (await d.textContent("#ad-mix .ad-tip")).includes("Game rounds"), "hovering the chart should read out the day");
  // Give the student Premium, and their limits change.
  await d.fill("#ad-email", email);
  await d.click('#ad-plan button[type="submit"]');
  await d.waitForFunction(() => /now on Premium/.test(document.getElementById("ad-plan-status").textContent), null, { timeout: 8000 });
  await d.close();
  await p.reload();
  // The practice session finished earlier today started a streak, shown on Home with a place on the board.
  await p.waitForFunction(() => !document.getElementById("home-streak").hidden && document.getElementById("streak-num").textContent === "1", null, { timeout: 8000 });
  check(/1-day streak/.test(await p.textContent("#home-streak")) && /#\d+ on the leaderboard/.test(await p.textContent("#streak-sub")), `streak chip: ${await p.textContent("#home-streak")}`);
  await p.waitForFunction(() => typeof account !== "undefined" && account.plan === "premium", null, { timeout: 8000 });
  await p.waitForFunction(() => document.querySelector("#home-limit .ai-meter-num")?.textContent.includes("of 25"), null, { timeout: 8000 });
  await p.evaluate(() => openSheet("settings"));
  await p.click("#set-plans");
  check((await p.textContent(".plans-mine")) === "Your plan" && (await p.textContent("#plans-body")).includes("Nothing was charged"), "the Plans screen should mark Premium as theirs and say nothing was charged");
  await p.click("#plans [data-close]");
});

await step("everything that opens over the page shares one dimmed, blurred backdrop, and the page behind stays put", async () => {
  await p.evaluate(() => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); goPage("home"); });
  const backdrop = (id) => p.evaluate((i) => { const c = getComputedStyle(document.getElementById(i), "::backdrop"); return { blur: c.backdropFilter || c.webkitBackdropFilter, bg: c.backgroundColor, lock: getComputedStyle(document.documentElement).overflowY }; }, id);
  const seen = {};
  for (const id of ["settings", "account", "plans", "shop", "calendar"]) {
    await p.evaluate((i) => openSheet(i), id);
    seen[id] = await backdrop(id);
    await p.evaluate((i) => document.getElementById(i).close(), id);
  }
  await p.evaluate(() => openOnboarding(true));
  seen.onboard = await backdrop("onboard");
  await p.evaluate(() => document.getElementById("onboard").close());
  await p.evaluate(() => openEditor(savedSets()[0].title));
  seen.editor = await backdrop("editor");
  await p.evaluate(() => closeEditor(true));
  for (const [id, b] of Object.entries(seen)) check(/blur\(6px\)/.test(b.blur) && /rgba\(7, 5, 26/.test(b.bg) && b.lock === "hidden", `${id}: backdrop ${JSON.stringify(b)}`);
  check(seen.editor.bg !== seen.settings.bg, "work screens should sit on a darker backdrop than sheets");
  check(await p.evaluate(() => getComputedStyle(document.documentElement).overflowY !== "hidden"), "the page should scroll again once everything is closed");
});

await step("seasons: the holidays in December, plain winter after, only on Home, and it can be switched off", async () => {
  // The dates, whatever today is.
  const when = await p.evaluate(() => [[2026, 11, 1], [2026, 11, 25], [2027, 0, 15], [2027, 1, 28], [2027, 2, 1], [2026, 6, 4], [2026, 10, 30]].map(([y, m, d]) => seasonOn(new Date(y, m, d))?.id || "none"));
  check(when.join() === "holidays,holidays,winter,winter,none,none,none", `season dates: ${when}`);
  // Pretend it's winter, then pretend it isn't.
  await p.evaluate(() => { window.seasonOn = () => SEASONS[0]; localStorage.removeItem("cram-season"); applySeason(); goPage("home"); });
  check(await p.evaluate(() => document.documentElement.dataset.season === "holidays"), "the holiday look wasn't applied");
  const festive = await p.evaluate(() => ({ lights: document.querySelectorAll(".appbar .season-lights i").length, hat: Boolean(document.querySelector(".brand .season-hat")), tree: getComputedStyle(document.querySelector("#home-head .season-scene")).display, clicks: getComputedStyle(document.querySelector(".season-lights")).pointerEvents }));
  check(festive.lights === 2 && festive.hat && festive.tree === "block" && festive.clicks === "none", `the holidays should add lights, a hat and a tree: ${JSON.stringify(festive)}`);
  const snow = await p.evaluate(() => ({ flakes: document.querySelectorAll(".season-layer i").length, shown: getComputedStyle(document.querySelector(".season-layer")).display, events: getComputedStyle(document.querySelector(".season-layer")).pointerEvents, cap: getComputedStyle(document.querySelector(".brand"), "::after").content }));
  check(snow.flakes === 26 && snow.shown === "block" && snow.events === "none" && snow.cap !== "none", `winter on Home: ${JSON.stringify(snow)}`);
  await p.evaluate(() => goPage("practice"));
  check(await p.evaluate(() => getComputedStyle(document.querySelector(".season-layer")).display === "none"), "study screens should stay still: no snow on Practice");
  for (const page of ["progress", "assess", "library"]) {
    await p.evaluate((pg) => goPage(pg), page);
    check(await p.evaluate(() => getComputedStyle(document.querySelector(".season-layer")).display === "none"), `no snow behind ${page}`);
  }
  await p.evaluate(() => { document.documentElement.dataset.motion = "reduce"; goPage("home"); });
  check(await p.evaluate(() => getComputedStyle(document.querySelector(".season-layer")).display === "none"), "reduced motion should stop the snow");
  await p.evaluate(() => { delete document.documentElement.dataset.motion; });
  await p.evaluate(() => openSheet("settings"));
  check((await p.textContent("#set-season-hint")).startsWith("Holiday look until the end of December") && await p.getAttribute("#set-season", "aria-pressed") === "true", "Settings should say what the seasonal look is");
  await p.click("#set-season");
  check(await p.evaluate(() => !document.documentElement.dataset.season && !document.querySelector(".season-layer, .season-lights, .season-hat, .season-scene") && localStorage.getItem("cram-season") === "off"), "switching it off should remove every part of it and remember that");
  await p.click("#set-season");
  check(await p.evaluate(() => document.documentElement.dataset.season === "holidays"), "switching it back on should bring it back");
  await p.evaluate(() => { window.seasonOn = () => SEASONS[1]; applySeason(); });
  check(await p.evaluate(() => document.documentElement.dataset.season === "winter" && document.querySelectorAll(".season-layer i").length === 16 && !document.querySelector(".season-lights, .season-hat, .season-scene")), "plain winter keeps the snow and drops the lights, hat and tree");
  await p.evaluate(() => { window.seasonOn = () => null; applySeason(); renderSeasonSetting(); });
  check(await p.evaluate(() => !document.documentElement.dataset.season && !document.querySelector(".season-layer")) && (await p.textContent("#set-season-hint")).startsWith("Nothing seasonal right now"), "outside a season nothing should change");
  await p.click("#settings [data-close]");
});

await step("phone size: the sign-in popup and setup screens fit, with nothing scrolling sideways", async () => {
  const m = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await m.addInitScript(() => { localStorage.setItem("cram-tour-done", "yes"); localStorage.setItem("cram-game-level", "easy"); });
  m.on("pageerror", (e) => pageErrors.push(e.message));
  await m.route("**/accounts.google.com/**", (r) => r.abort());
  await m.goto(stack.url);
  await m.waitForFunction(() => document.documentElement.hasAttribute("data-visitor"));
  await m.click("#home-topic");
  await m.click('[data-auth-mode="signup"]');
  const fits = () => m.evaluate(() => {
    const d = document.querySelector("dialog[open]");
    const wide = [...d.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1).map((e) => e.className || e.tagName).slice(0, 3);
    return { ok: d.scrollWidth <= d.clientWidth + 1 && !wide.length, wide };
  });
  let f = await fits();
  check(f.ok, `the sign-in popup overflows on a phone: ${f.wide}`);
  const small = await m.evaluate(() => [...document.querySelectorAll("#account input")].filter((i) => parseFloat(getComputedStyle(i).fontSize) < 16).length);
  check(small === 0, "inputs under 16px make iPhones zoom in");
  await m.fill("#auth-name", "Sam");
  await m.fill("#auth-email", `phone${Date.now()}@example.test`);
  await m.fill("#auth-password", "harbor-violet-27");
  await m.click(".auth-go");
  await m.waitForSelector("#recovery-code");
  f = await fits();
  check(f.ok, `the recovery code overflows on a phone: ${f.wide}`);
  await m.click("#recovery-done");
  await m.waitForSelector("#onboard[open]");
  await m.waitForTimeout(450); // the opening animation scales it slightly
  const box = await m.evaluate(() => { const r = document.getElementById("onboard").getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  check(box[0] === 390 && box[1] === 844, `setup should fill a phone screen: ${box}`);
  for (let i = 0; i < 5; i++) {
    f = await fits();
    check(f.ok, `setup step ${i + 1} overflows on a phone: ${f.wide}`);
    const tiny = await m.evaluate(() => [...document.querySelectorAll("#onboard button, #onboard input, #onboard select")].filter((e) => e.offsetParent && (e.getBoundingClientRect().height < 32)).map((e) => e.id || e.textContent.trim().slice(0, 12)));
    check(!tiny.length, `step ${i + 1} has controls too small to tap: ${tiny}`);
    if (i === 0) await m.click('[data-grade="9"]');
    if (i === 1) await m.click('[data-course="Chemistry"]');
    if (i < 4) await m.click("#ob-next");
  }
  await m.click("#ob-next");
  await m.waitForSelector("#onboard", { state: "hidden" });
  check(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Home scrolls sideways on a phone after setting up");
  await m.close();
});

await step("no errors in the page", async () => { check(pageErrors.length === 0, pageErrors.slice(0, 3).join(" | ")); });

await browser.close();
stack.stop();
console.log(failed ? `\n${failed} check(s) failed.` : "\nAll checks passed.");
process.exit(failed ? 1 : 0);
