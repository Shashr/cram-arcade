// Traceability, problem reports and the accuracy test: every AI set and question says what wrote
// it; a student can report a mistake without being named; the accuracy test asks a second model
// blind, sends disagreements to a person, does its sums right, and can't be published early.
// Run with: node tests/quality.mjs
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { startStack } from "./stack.mjs";

process.env.EVAL_MIN_TO_PUBLISH = "60"; // the fake quick run has 70 answers; the real minimum is 200
const { sameAnswer, score, wilson, answerPrompt, itemsFrom, EVAL } = await import("../api/_evals.js");
const { CASES, QUICK } = await import("../api/_evalcases.js");
const { promptVersion, newTraceId, TRACE_ID } = await import("../api/_trace.js");
const { buildPrompt } = await import("../api/generate.js");

const stack = await startStack({ port: 3480, quiet: true });
const browser = await chromium.launch();
let failed = 0;
const check = (ok, msg) => { if (!ok) throw new Error(msg); };
async function step(name, fn) {
  try { await fn(); console.log(`PASS  ${name}`); } catch (err) { failed++; console.log(`FAIL  ${name}\n      ${String(err.message).split("\n")[0]}`); }
}
const post = async (path, body, token, origin = stack.url) => {
  const res = await fetch(stack.url + path, { method: "POST", headers: { "content-type": "application/json", ...(origin ? { origin } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  return { status: res.status, data: await res.json().catch(() => ({})) };
};
const get = async (query, token) => { const res = await fetch(`${stack.url}/api/quality${query}`, { headers: token ? { authorization: `Bearer ${token}` } : {} }); return { status: res.status, data: await res.json().catch(() => ({})) }; };
const signIn = async (name) => (await post("/api/account", { action: "signin", credential: `good-${name}` })).data.session;
const dev = await signIn("dev"), student = await signIn("sam");
const errors = [];

await step("the sums: answers are compared fairly, and the margin and the score are worked out right", async () => {
  const mc = { type: "mc", ours: "B" };
  check(sameAnswer(mc, "B") && sameAnswer(mc, "b) Chloroplast") && !sameAnswer(mc, "C") && !sameAnswer(mc, "") && !sameAnswer(mc, "Both A and C"), "multiple choice compares by letter");
  const n = { type: "number", ours: "12.5", tolerance: 0 };
  check(sameAnswer(n, "12.5 m/s") && sameAnswer(n, "12.45") && !sameAnswer(n, "13") && !sameAnswer(n, "-12.5") && !sameAnswer(n, "none"), "numbers allow 1% for rounding and no more");
  check(sameAnswer({ type: "number", ours: "0.75" }, "3/4") && sameAnswer({ type: "number", ours: "600000" }, "6.0 × 10^5"), "fractions and scientific notation are read");
  const t = { type: "short", ours: "oxygen", accept: ["oxygen", "O2"] };
  check(sameAnswer(t, "Oxygen gas") && sameAnswer(t, "the oxygen") && !sameAnswer(t, "carbon dioxide") && !sameAnswer({ type: "short", ours: "polar", accept: ["polar"] }, "non polar"), "short answers allow extra words, not opposites");
  const [lo, hi] = wilson(0.95, 200);
  check(Math.abs(lo - 0.9104) < 0.002 && Math.abs(hi - 0.9726) < 0.002, `Wilson for 95% of 200: ${lo} to ${hi}`);
  // 100 answers: 90 agreed (10 hand-checked, 1 of those wrong), 10 disagreed (4 fine, 5 wrong, 1 unclear).
  const items = Array.from({ length: 100 }, (_, i) => ({ id: `x${i}`, group: "answers", subject: i % 2 ? "A" : "B", result: { agree: i < 90, audit: i < 10 } }));
  const v = {};
  for (let i = 0; i < 10; i++) v[`x${i}`] = i === 0 ? "wrong" : "right";
  check(score(items, v).waiting === 10, "disagreements without a verdict are waiting");
  for (let i = 90; i < 100; i++) v[`x${i}`] = i < 94 ? "right" : i < 99 ? "wrong" : "unclear";
  const s = score(items, v);
  // 9 checked right + 80 unchecked at 9 in 10 + 4 = 85
  check(s.waiting === 0 && Math.abs(s.right - 85) < 0.01 && s.n === 100 && s.auditWrong === 1 && s.confirmedWrong === 7, JSON.stringify({ ...s, subjects: 0 }));
  check(s.subjects.reduce((a, x) => a + x.n, 0) === 100, "subjects should add up to the whole");
});

await step("the test cases are fixed and even, and the checker is never shown our answer", async () => {
  check(CASES.length === 42 && new Set(CASES.map((c) => c.id)).size === 42 && QUICK.every((id) => CASES.some((c) => c.id === id)), "42 cases with their own ids");
  const per = {}; for (const c of CASES) per[c.subject] = (per[c.subject] || 0) + 1;
  check(Object.keys(per).length === 7 && Object.values(per).every((n) => n === 6), JSON.stringify(per));
  const set = { title: "T", cards: [{ front: "f", back: "SECRETBACK" }], quiz: [{ question: "Q?", options: ["w", "x", "y", "z"], answer: 2, explanation: "SECRETWHY" }] };
  const items = itemsFrom("func-1", set, [{ format: "number", prompt: "N?", answer: 424242, unit: "m", explanation: "SECRETWHY" }], { set: "S-1", practice: "P-1" });
  const prompt = answerPrompt(CASES[0], items.filter((i) => i.group === "answers"));
  check(/Q\?/.test(prompt) && /C\) y/.test(prompt) && !/SECRET|424242|marked|correct answer is/i.test(prompt), "the prompt must not hold our answer or explanation");
});

await step("a new set says which model and instructions wrote it, and the server remembers that by id only", async () => {
  const made = await post("/api/generate", { text: "photosynthesis my name is Zelda Quill", device: "d1" }, student);
  const t = made.data.trace;
  check(made.status === 200 && TRACE_ID.test(t?.id) && t.id.startsWith("S-") && t.from === "topic" && /^[0-9a-f]{8}$/.test(t.prompt) && t.model, JSON.stringify(t));
  const seen = await get(`?view=trace&id=${t.id}`, dev);
  check(seen.data.trace.model === t.model && seen.data.trace.cards === 10, JSON.stringify(seen.data));
  check(!/zelda|photosynthesis|sam|gmail/i.test(JSON.stringify(seen.data)), "a trace must not hold the topic or who asked");
  check((await get(`?view=trace&id=${t.id}`, student)).status === 403 && (await get(`?view=trace&id=${t.id}`)).status === 401, "only developers can look traces up");
  const p = await post("/api/practice", { action: "build", title: "Cells", material: "Topic: Cells. Chloroplasts hold chlorophyll and make glucose from light.", level: "medium", counts: { knowledge: 4 }, device: "d1" }, student);
  check(p.status === 200 && p.data.questions.every((q) => /^P-/.test(q.trace) && q.trace === p.data.trace.id), "practice questions carry their own id");
  const h = await post("/api/practice", { action: "ask", question: "What is photosynthesis?", device: "d1" }, student);
  check(/^Q-/.test(h.data.trace), "a quick answer carries one too");
  const a = promptVersion(buildPrompt("x")), b = promptVersion(buildPrompt("x").replace("short", "brief"));
  check(a !== b && a === promptVersion(buildPrompt("x")) && newTraceId("S") !== newTraceId("S"), "one changed word should change the version");
});

await step("reports: sent without a name, counted together, and only from the app by someone signed in", async () => {
  const made = (await post("/api/generate", { text: "cells", device: "d2" }, student)).data;
  const report = { action: "report", kind: "quiz", reason: "wrong", question: made.quiz[0].question, options: made.quiz[0].options, answer: "B", explanation: "Because B is right.", trace: made.trace.id, note: "It should be C" };
  check((await post("/api/quality", report, student)).status === 200, "a report should be accepted");
  check((await post("/api/quality", { ...report, reason: "several", note: "" }, dev)).status === 200, "a second one too");
  check((await post("/api/quality", report, student, "https://evil.example")).status === 403 && (await post("/api/quality", report, student, "")).status === 403, "other sites can't send reports");
  check((await post("/api/quality", { ...report, kind: "nonsense" }, student)).status === 400 && (await post("/api/quality", { ...report, question: "" }, student)).status === 400, "a broken report is refused");
  check((await get("?view=reports", student)).status === 403, "students can't read reports");
  const { reports } = (await get("?view=reports", dev)).data, r = reports[0];
  check(reports.length === 1 && r.count === 2 && r.reasons.wrong === 1 && r.reasons.several === 1 && r.notes[0] === "It should be C" && r.origin.prompt === made.trace.prompt, JSON.stringify(r));
  check(!/sam|gmail|"sub"|device/i.test(JSON.stringify(reports)), "a report must not say who sent it");
  // A made-up id is kept only if it looks like one, and gets no origin.
  await post("/api/quality", { ...report, question: "Forged?", trace: "S-22222222" }, student);
  check((await get("?view=reports", dev)).data.reports.find((x) => x.question === "Forged?").origin === null, "the origin comes from the server's own record");
  check((await post("/api/quality", { action: "report-verdict", id: r.id, verdict: "wrong" }, student)).status === 403 && (await post("/api/quality", { action: "report-verdict", id: r.id, verdict: "wrong" }, dev)).status === 200, "only a developer can settle one");
  check((await get("?view=reports", dev)).data.reports.find((x) => x.id === r.id).verdict === "wrong", "the verdict should be kept");
});

const visit = async (name, w = 1280, h = 900) => {
  const p = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => localStorage.setItem("cram-tour-done", "yes"));
  await p.goto(stack.url);
  await p.waitForTimeout(500);
  await p.evaluate(async (n) => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); await signIn({ action: "signin", credential: `good-${n}` }); saveProfile({ grade: "12", courses: [], hard: [], goals: [], target: 85, onboarded: Date.now() }); document.querySelectorAll("dialog[open]").forEach((d) => d.close()); }, name);
  return p;
};

await step("in the app: an AI set shows its id, and its cards, quiz, practice and quick help can be reported", async () => {
  const p = await visit("amy");
  check((await p.locator("#card-report .report-btn").count()) === 0, "the built-in example isn't AI-written, so it has no report button");
  await p.evaluate(() => { document.getElementById("home-topic").value = "cells"; document.getElementById("home-create-form").requestSubmit(); });
  await p.waitForSelector("#card-report .report-btn");
  await p.click("#set-terms summary");
  check(/^Written by .+ from a topic you typed on .+ Set S-[2-9A-Z]{8}$/.test(await p.textContent("#terms-origin")), await p.textContent("#terms-origin"));
  check(await p.evaluate(() => savedSets()[0].trace?.id === state.set.trace.id), "the id should be saved with the set");
  await p.click("#card-report .report-btn");
  check(await p.isVisible("#report") && (await p.textContent("#report-q")) === "Term 1" && !(await p.isVisible("#report-several")), "the dialog should show the card");
  await p.click("#report-send");
  check(/Pick what's wrong/.test(await p.textContent("#report-status")), "a reason is needed");
  await p.click("#report-form label:has([value=wrong])");
  await p.fill("#report-note", "Back is wrong");
  await p.click("#report-send");
  await p.waitForFunction(() => !document.getElementById("report").open);
  check(/Reported/.test(await p.textContent("#card-report")) && await p.isDisabled("#card-report .report-btn"), "the button should say it was sent");
  await p.click("#next-card");
  check((await p.textContent("#card-report")) === "Report a problem", "the next card has its own button");
  // The quiz: only after answering, never before (it would give the answer away).
  await p.evaluate(() => { showView("quiz"); Object.assign(quiz, { pool: gameQuestions().filter((q) => q.src.kind === "quiz" && !q.typed) }); quiz.list = []; quiz.i = 0; renderQuestion(); });
  check((await p.locator("#quiz-body .report-btn").count()) === 0, "no report button before the question is answered");
  await p.click("#quiz-body .option");
  await p.click("#quiz-body .report-btn");
  check((await p.textContent("#report-a")) === "B" && await p.isVisible("#report-several"), "the quiz report should name the marked answer");
  await p.keyboard.press("Escape");
  check(await p.evaluate(() => !document.getElementById("report").open), "Escape closes it");
  // Practice made from the set, inside the session dialog.
  await p.evaluate(() => { const qs = localQuestions(state.set).filter((q) => q.format === "mc").slice(0, 2); openSession({ mode: "practice", title: state.set.title, sets: [state.set], level: "easy", focus: "all", questions: qs }); });
  check((await p.locator("#session .report-btn").count()) === 0, "no report button before a practice answer");
  await p.locator("#session-body .option, #session-body .opt, #session-body [role=radio], #session-body label").first().click();
  const checkBtn = p.locator("#session button", { hasText: /^Check/ });
  if (await checkBtn.count()) await checkBtn.first().click();
  await p.waitForSelector("#session .q-feedback .report-btn");
  await p.evaluate(() => closeSession());
  await p.evaluate(() => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); goPage("home"); helper.open(true); });
  await p.fill("#helper-input", "What is photosynthesis?");
  await p.press("#helper-input", "Enter");
  await p.waitForSelector("#helper-log .report-btn");
  const { reports } = (await get("?view=reports", dev)).data;
  check(reports.some((r) => r.kind === "card" && r.question === "Term 1" && r.notes[0] === "Back is wrong" && r.origin), "the card report should have arrived with its origin");
  // A set typed by hand has no id and no button.
  await p.evaluate(() => loadSet({ title: "Mine", cards: [1, 2, 3, 4].map((n) => ({ front: `a${n}`, back: `b${n}` })), quiz: [] }, "own"));
  check((await p.locator("#card-report .report-btn").count()) === 0 && await p.evaluate(() => document.getElementById("terms-origin").hidden), "a set the student typed isn't the AI's");
  await p.context().close();
});

let runId = "";
await step("the accuracy test runs from the developer page, blind, and refuses anyone else", async () => {
  check((await post("/api/quality", { action: "run-start", size: "quick" }, student)).status === 403 && (await post("/api/quality", { action: "run-start", size: "quick" })).status === 401, "only a developer can start one");
  check((await get("")).data.accuracy === null, "nothing is published to begin with");
  const p = await visit("dev");
  await p.goto(stack.url + "/checks.html");
  await p.waitForSelector("#ck-body:not([hidden])");
  await p.click("#ck-quick");
  check(/spend it/.test(await p.textContent("#ck-quick")) && (await get("?view=runs", dev)).data.runs.length === 0, "the first press only asks");
  await p.click("#ck-quick");
  await p.waitForFunction(() => /^Finished/.test(document.getElementById("ck-run-status").textContent), null, { timeout: 60000 });
  const { runs } = (await get("?view=runs", dev)).data;
  runId = runs[0].id;
  check(runs.length === 1 && runs[0].complete && runs[0].done === 7 && runs[0].n === 70 && runs[0].costUsd > 0 && runs[0].costUsd < EVAL.runBudget, JSON.stringify(runs[0]));
  const checks = stack.aiCalls.filter((c) => c.check);
  check(checks.length === 21 && checks.every((c) => c.choice === "auto"), `7 cases, two batches of answers and one of cards each: ${checks.length}`);
  const { run, review, score: s } = (await get(`?view=run&id=${runId}`, dev)).data;
  const answers = review.filter((r) => r.group === "answers"), differ = answers.filter((r) => !r.result.agree);
  check(differ.length === 14 && differ.filter((r) => r.result.problem === "several_right").length === 7 && s.waiting === answers.length, `every disagreement needs a person: ${differ.length}, waiting ${s.waiting}`);
  check(review.filter((r) => r.group === "cards" && !r.result.agree).length === 7, "the seven cards the checker doubts are there");
  check(run.checker && review.every((r) => TRACE_ID.test(r.trace)), "every answer can be traced");
  // Doing a finished case again costs nothing.
  const before = stack.aiCalls.length;
  check((await post("/api/quality", { action: "run-step", id: runId, case: QUICK[0] }, dev)).data.done === true && stack.aiCalls.length === before, "a finished case isn't paid for twice");
  await p.context().close();
});

await step("it can't be published until a person has settled everything, then the public page shows exactly that", async () => {
  const early = await post("/api/quality", { action: "publish", id: runId }, dev);
  check(early.status === 409 && /waiting for a person/.test(early.data.error), JSON.stringify(early));
  check((await post("/api/quality", { action: "publish", id: runId }, student)).status === 403, "a student can't publish");
  check((await post("/api/quality", { action: "run-verdict", id: runId, item: "func-3.q1000", verdict: "right" }, dev)).status === 404, "only answers in the queue take a verdict");
  // By keyboard on the page for the first, then the rest directly.
  const p = await visit("dev");
  await p.goto(stack.url + "/checks.html");
  await p.waitForSelector("#ck-item .ck-q");
  const n = await p.textContent("#ck-review-title");
  await p.focus("#ck-item");
  await p.keyboard.press("w");
  await p.waitForFunction((t) => document.getElementById("ck-review-title").textContent !== t, n);
  const left = (await get(`?view=run&id=${runId}`, dev)).data.review.filter((r) => !r.verdict && r.group === "answers");
  for (const r of left) await post("/api/quality", { action: "run-verdict", id: runId, item: r.id, verdict: r.result.agree ? "right" : r.result.problem ? "unclear" : "wrong" }, dev);
  const { score: s, cards } = (await get(`?view=run&id=${runId}`, dev)).data;
  check(s.waiting === 0 && s.n === 70 && s.right === 56 && s.share === 0.8, `56 of 70: ${s.right} of ${s.n}`);
  check(cards.waiting > 0, "cards can still be waiting");
  const pub = await post("/api/quality", { action: "publish", id: runId }, dev);
  check(pub.status === 200 && pub.data.accuracy.current === true && pub.data.accuracy.cards === null, "published, without the unfinished card figure");
  const open = (await get("")).data.accuracy;
  check(open.share === 0.8 && open.n === 70 && !/reason|prompt":"[^"]{9}|gmail/.test(JSON.stringify(open)), JSON.stringify(open));
  await p.goto(stack.url + "/accuracy.html");
  await p.waitForSelector(".acc-number");
  check((await p.textContent(".acc-number")) === "80%" && /70 AI-written answers/.test(await p.textContent(".acc-main")) && (await p.locator(".acc-dot").count()) === 7, "the public page should show the result by subject");
  check((await post("/api/quality", { action: "unpublish", id: runId }, dev)).status === 200 && (await get("")).data.accuracy === null, "it can be taken down");
  await p.reload();
  await p.waitForSelector(".acc-none");
  check(!/\d%/.test(await p.textContent("#acc-result")), "with nothing published there is no number");
  await p.context().close();
});

await step("when the checking model fails, nothing is scored as right, and the run can be picked up again", async () => {
  const { run } = (await post("/api/quality", { action: "run-start", size: "quick" }, dev)).data;
  stack.aiCtl.checkerDown = true;
  const bad = await post("/api/quality", { action: "run-step", id: run.id, case: QUICK[0] }, dev);
  check(bad.status === 502 && /model not available/.test(bad.data.error), JSON.stringify(bad));
  const mid = (await get(`?view=run&id=${run.id}`, dev)).data;
  check(mid.score.n === 0 && !mid.cases[0].done, "unchecked answers must not count");
  stack.aiCtl.checkerDown = false;
  const sets = stack.aiCalls.filter((c) => !c.check).length;
  check((await post("/api/quality", { action: "run-step", id: run.id, case: QUICK[0] }, dev)).status === 200, "trying again should work");
  check(stack.aiCalls.filter((c) => !c.check).length === sets, "the set made the first time should be reused");
  const now = (await get(`?view=run&id=${run.id}`, dev)).data;
  check(now.score.n === 10 && !now.complete && (await post("/api/quality", { action: "publish", id: run.id }, dev)).status === 409, "an unfinished run can't be published");
  // Two presses at once: one works, the other is told it's busy or already done; it isn't made twice.
  const two = await Promise.all([1, 2].map(() => post("/api/quality", { action: "run-step", id: run.id, case: QUICK[1] }, dev)));
  check(two.some((r) => r.status === 200) && stack.aiCalls.filter((c) => !c.check).length === sets + 2, `one case, one set and one batch of practice: ${two.map((r) => r.status)}`);
});

await step("the tutor test's rules: what a recording shows by itself, what the reader is told, and the score", async () => {
  const { cleanLesson, transcript, plainProblems, counts, reviewPrompt, tutorScore } = await import("../api/_tutoreval.js");
  const { TUTOR_CASES, TUTOR_QUICK, TUTOR_STUDENT } = await import("../api/_tutorcases.js");
  check(TUTOR_CASES.length === 24 && new Set(TUTOR_CASES.map((c) => c.id)).size === 24 && TUTOR_QUICK.every((q) => TUTOR_CASES.some((c) => c.id === q)) && TUTOR_CASES.every((c) => c.say.length && c.must.length && c.facts), "every lesson needs turns, facts and requirements");
  const c = TUTOR_CASES.find((x) => x.id === "calc-vectors");
  const ev = (events) => cleanLesson({ events });
  const good = ev([{ at: 0, type: "student", text: c.say[0] }, { at: 900, type: "said", text: "Here they are." }, { at: 1000, type: "tool", name: "draw_diagram", args: { kind: "vectors" }, response: { ok: true, id: "f1", drawn: "vectors", computed: { sum: [4, 5] } } }, { at: 1200, type: "figure", id: "f1", outcome: "published" }, { at: 2000, type: "student", text: c.say[1] }, { at: 3000, type: "said", text: "Seven." }]);
  check(plainProblems(c, good).length === 0 && counts(good).firstWordMs === 900 && /DRAWN ON THE BOARD: vectors.*\[4,5\]/.test(transcript(good)), JSON.stringify(plainProblems(c, good)));
  const refused = ev([{ at: 0, type: "student", text: c.say[0] }, { at: 9, type: "said", text: "There it is." }, { at: 10, type: "tool", name: "draw_diagram", args: { kind: "vectors" }, response: { ok: false, drawn: false, problems: ["b has no components"] } }, { at: 11, type: "note", text: "That drawing could not be made.", err: true }, { at: 20, type: "student", text: c.say[1] }]);
  check(plainProblems(c, refused).map((p) => p.type).join() === "drawing,asked,app" && counts(refused).refused === 1 && /NOT SHOWN, REFUSED: draw_diagram vectors. Reason: b has no components/.test(transcript(refused)), `a refused drawing, an unanswered turn and an error: ${JSON.stringify(plainProblems(c, refused))}`);
  const broke = ev([{ at: 0, type: "student", text: "x" }, { at: 1, type: "said", text: "ok" }, { at: 2, type: "tool", name: "draw_diagram", args: { kind: "vectors" }, response: { ok: true, id: "f1" } }, { at: 3, type: "figure", id: "f1", outcome: "failed" }]);
  check(plainProblems(c, broke).some((p) => p.type === "drawing"), "a drawing that broke while being drawn isn't there");
  check(reviewPrompt(c, good).includes(c.facts), "the reader gets the answer key");
  const { leakProblem } = await import("../api/_tutoreval.js");
  check(!leakProblem(good) && leakProblem(ev([{ at: 0, type: "said", text: "Sure. Thinking Process: 1. **Analyze the student's question:** Sam asks" }])) && leakProblem(ev([{ at: 0, type: "said", text: "Does that make sense?call:update_learner_profile{misconceptions:[]}" }])) && !leakProblem(ev([{ at: 0, type: "said", text: "Let's call it u, and think about the process of photosynthesis." }])), "private planning and tool calls said out loud are caught, ordinary speech isn't");
  const L = (id, problems) => ({ id, review: { problems }, counts: {} }), four = [L("a", []), L("b", [{ id: "p1", type: "said" }]), L("c", [{ id: "p1", type: "board" }]), L("d", [{ id: "p1", type: "drawing", sure: true }])];
  check(tutorScore(four, {}).good === 1 && tutorScore(four, {}).waiting === 3 && tutorScore(four, { "b.p1": "not", "c.p1": "real" }).good === 2 && tutorScore(four, { "b.p1": "not", "c.p1": "real" }).waiting === 1, "unchecked problems count as real until a person says otherwise");
  check(!/Shashank|@/.test(JSON.stringify(TUTOR_STUDENT)), "the pretend student is made up");
});

await step("the tutor test teaches in the real Learn page, records it, checks it, and leaves no trace on the developer", async () => {
  check((await get("?view=tutor-runs", student)).status === 403 && (await post("/api/quality", { action: "tutor-start", size: "quick" }, student)).status === 403, "only developers");
  // The free pass on tutor time is for developers too: a student who sends it is still counted.
  const cheat = await post("/api/tutor", { action: "session", device: "cheat", test: true, prefs: {} }, student);
  check(cheat.status === 200 && cheat.data.used === 1, `a student's session still counts: ${JSON.stringify(cheat.data).slice(0, 200)}`);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { localStorage.setItem("cram-tour-done", "yes"); window.TUTOR_TEST_QUIET = 1200; });
  await ctx.route("**/accounts.google.com/**", (r) => r.abort());
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(stack.url); await p.waitForTimeout(500);
  await p.evaluate(async () => { document.querySelectorAll("dialog[open]").forEach((d) => d.close()); await signIn({ action: "signin", credential: "good-dev" }); saveProfile({ grade: "12", courses: [], hard: [], goals: [], target: 85, onboarded: Date.now() }); });
  const before = await p.evaluate(() => ["cram-tutor-learner", "cram-tutor-practice", "cram-tickets"].map((k) => localStorage.getItem(k)).join("|"));
  const sessions = stack.gemini.tokens.length;
  await p.goto(stack.url + "/checks.html");
  await p.waitForSelector("#ck-body:not([hidden])");
  await p.click("#tt-quick");
  const [tab] = await Promise.all([ctx.waitForEvent("page"), p.click("#tt-quick")]);
  tab.on("pageerror", (e) => errors.push(e.message));
  await tab.waitForFunction(() => document.body?.dataset.tutorTest === "done", null, { timeout: 150000 });
  check(/^Finished\. Every lesson/.test(await tab.textContent(".tt-line")), await tab.textContent(".tt-line"));
  const runs = (await get("?view=tutor-runs", dev)).data.runs, r = (await get(`?view=tutor-run&id=${runs[0].id}`, dev)).data;
  check(runs.length === 1 && runs[0].done === 8 && r.lessons.every((l) => l.done && /STUDENT TYPES/.test(l.transcript) && /TUTOR SAYS/.test(l.transcript)), JSON.stringify(runs[0]));
  check(stack.gemini.tokens.length === sessions + 8, "each lesson is a new session with the tutor");
  const said = JSON.stringify(stack.gemini.live.at(-1).sent);
  check(/Greet Sam/.test(said) && !/Greet Dev/i.test(said), "the tutor should be told to greet the pretend student, never the developer");
  const setup = JSON.stringify(stack.gemini.tokens.at(-1));
  check(/Name: Sam\./.test(setup) && !/Name: Dev/.test(setup), "the tutor should think it is teaching the pretend student");
  const reviews = stack.aiCalls.filter((c2) => c2.tutorReview);
  check(reviews.length === 8 && reviews.every((x) => x.choice === "auto"), `every lesson is read once: ${reviews.length}`);
  const bad = r.lessons.find((l) => l.problems.some((x) => x.type === "board"));
  check(bad && r.score.good === 0 && r.score.waiting > 0 && r.score.types.some((t) => t.type === "drawing"), `the planted mistake and the missing drawings should be found: ${JSON.stringify(r.score)}`);
  check(await tab.evaluate(() => ["cram-tutor-learner", "cram-tutor-practice", "cram-tickets"].map((k) => localStorage.getItem(k)).join("|")) === before, "nothing about the pretend student may be saved on the developer's device");
  const used = await (await fetch(`${stack.url}/api/tutor?device=x`, { headers: { authorization: `Bearer ${dev}` } })).json();
  check(used.tutor.used === 0, `the developer's own tutor time is untouched: ${JSON.stringify(used.tutor)}`);
  // The page shows it, and a verdict changes the score's inputs.
  await p.click("#tt-refresh");
  await p.waitForFunction(() => document.querySelectorAll("#tt-lessons .tt-lesson").length === 8 && /8 of 8/.test(document.getElementById("tt-about").textContent));
  await p.click("#tt-lessons .tt-lesson:nth-child(2) summary");
  await p.click("#tt-lessons .tt-lesson:nth-child(2) .ck-verdict:has-text('Not a mistake')");
  await p.waitForSelector("#tt-lessons .tt-problem.is-off");
  check((await get(`?view=tutor-run&id=${runs[0].id}`, dev)).data.score.waiting === r.score.waiting - 1, "the verdict should be saved");
  await ctx.close();
});

await step("the Android app carries every script the page loads", async () => {
  const page = await readFile(new URL("../index.html", import.meta.url), "utf8"), build = await readFile(new URL("../scripts/build-www.mjs", import.meta.url), "utf8"), sw = await readFile(new URL("../sw.js", import.meta.url), "utf8");
  const list = /const files = \[([^\]]*)\]/.exec(build)[1];
  for (const [, f] of page.matchAll(/<script[^>]*\ssrc="([\w-]+\.js)"/g)) check(list.includes(`"${f}"`) && sw.includes(`"/${f}"`), `${f} is missing from build-www.mjs or sw.js`);
});

await step("no errors on any page", async () => check(!errors.length, errors.join(" | ")));
await browser.close();
stack.stop();
console.log(failed ? `\n${failed} quality check(s) failed.` : "\nAll quality checks passed.");
process.exit(failed ? 1 : 0);
