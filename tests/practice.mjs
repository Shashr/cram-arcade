// Practice with Atlas: the student tries first. Nothing that equals the answer may be shown before they answer,
// hints must not give it away, a follow-up must not throw the exercise away, and a promised drawing or
// question must actually arrive. A stand-in plays the live tutor's part, as in tests/atlas.mjs.
//   node tests/practice.mjs
import { chromium } from "playwright";
import { startStack } from "./stack.mjs";

const stack = await startStack({ port: 3372, quiet: true, requireSignIn: true });
const browser = await chromium.launch();
let failed = 0;
const errors = [];
const p = await (await browser.newContext({ viewport: { width: 1400, height: 950 } })).newPage();
await p.addInitScript(() => { localStorage.setItem("cram-tour-done", "yes"); });
await p.route("**/accounts.google.com/**", (r) => r.abort());
p.on("pageerror", (e) => errors.push(e.message));
await p.goto(stack.url);
await p.waitForFunction(() => typeof isVisitor === "function" && account.config);
await p.evaluate(async () => { await signIn({ action: "signin", credential: "good-practice" }); saveProfile({ grade: "12", courses: [], hard: [], goals: [], target: 85, onboarded: Date.now() }); goPage("learn"); window.T = window.tutor._sim(); window.tutor.board.speed = 40; });

async function settle() {
  await p.evaluate(() => { window.tutor.board.skip(); });
  await p.waitForFunction(() => ![...window.tutor.figures.values()].some((f) => f.state === "drawing"), null, { timeout: 20000 }).catch(() => {});
}
async function test(name, fn) {
  try { await settle(); await fn(); console.log(`PASS  ${name}`); }
  catch (e) { failed++; console.log(`FAIL  ${name}\n      ${String(e.message).split("\n")[0]}`); if (process.env.DEBUG) console.log(e.stack); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const call = (name, args) => p.evaluate(([name, args]) => { T.emit("tool-calls", [{ id: String(Math.random()), name, args }]); return T.responses.at(-1).response; }, [name, args]);
const student = (text) => p.evaluate((text) => { T.emit("student-text", text); }, text);
const tutorSays = (text) => p.evaluate((text) => { T.emit("tutor-text", text); T.emit("turn-complete"); }, text);
// Everything a student can read: the chat, and every label on the current board page.
const seen = () => p.evaluate(() => ({ chat: document.getElementById("tutor-chat").innerText, board: [...document.querySelectorAll("#tutor-board text, #tutor-board .board-note, #tutor-board foreignObject")].map((n) => n.textContent).join(" | "), figure: [...document.querySelectorAll("#tutor-board .board-checked")].at(-1)?.textContent || "" }));
// Wait for whatever is being drawn to finish; the step-by-step pacing is skipped, since no voice is playing here.
const drawn = () => p.waitForFunction(() => { window.tutor.board.skip(); return ![...window.tutor.figures.values()].some((f) => f.state === "drawing"); }, null, { timeout: 20000, polling: 150 });

const SNELL = {
  topic: "Snell's law", subject: "Physics", question: "A ray of light travels from air (n₁ = 1.00) into water (n₂ = 1.33). The angle of incidence is 30.0°. Calculate the angle of refraction.",
  given: ["n₁ = 1.00", "n₂ = 1.33", "θ₁ = 30.0°"], find: "the angle of refraction θ₂", formula: "n₁ sin θ₁ = n₂ sin θ₂",
  steps: [{ title: "Substitute", work: "1.00 × sin 30.0° = 1.33 × sin θ₂" }, { title: "Isolate sin θ₂", work: "sin θ₂ = 0.500 ÷ 1.33 = 0.3759" }, { title: "Take the inverse sine", work: "θ₂ = sin⁻¹(0.3759) = 22.1°" }],
  answer: "θ₂ = 22.1°", answer_values: [22.1], check: "Water has the higher index, so the ray bends towards the normal: 22.1° is less than 30.0°.",
  diagram_json: JSON.stringify({ kind: "ray", optic: "refraction", incident_deg: 30, n1: 1, n2: 1.33 }),
};

await test("Snell's law practice: before an attempt the board and chat show the question, the givens and θ = ?, never 22.1°", async () => {
  await student("give me a practice question on Snell's law");
  const r = await call("pose_problem", SNELL);
  ok(r.ok && r.published && /left off/.test(r.shown.diagram), `not published with the answer hidden: ${JSON.stringify(r).slice(0, 300)}`);
  await drawn();
  const s = await seen();
  ok(!/22\.1|22\.08|0\.3759/.test(s.chat + s.board), `the answer or its working is visible: ${(s.chat + s.board).match(/.{40}(22\.1|22\.08|0\.3759).{20}/)?.[0]}`);
  ok(/i = 30°/.test(s.figure) && /1\.33/.test(s.figure) && /n₁ = 1/.test(s.figure) && /normal/.test(s.figure) && /R = \?/.test(s.figure), `the question's diagram is missing a given or the unknown: ${s.figure}`);
  const geo = await p.evaluate(() => { const f = [...window.tutor.figures.values()].at(-1), prob = [...window.tutor.problems.values()].at(-1); return { concealed: f.concealed, phase: prob.phase, history: prob.history, rays: [...document.querySelectorAll("#tutor-board .board-checked")].at(-1).querySelectorAll('[stroke="#1f4fd8"], [data-c="blue"]').length, form: !document.querySelector(".t-problem:last-of-type .pq-answer").hidden, working: document.querySelector(".t-problem:last-of-type .pq-working").hidden }; });
  ok(geo.concealed && geo.phase === "displayed" && geo.history.join() === "generated,validated,displayed" && geo.form && geo.working, `state before an attempt: ${JSON.stringify(geo)}`);
});

await test("while the question is open, the tutor cannot write, draw or reveal the answer; hints help without giving it", async () => {
  ok((await call("write", { text: "θ₂ = 22.1°" })).ok === false, "the answer could be written on the board");
  ok((await call("write_math", { latex: "\\theta_2 = 22.1^\\circ" })).ok === false, "the answer could be written as maths");
  const d = await call("draw_diagram", { kind: "ray", optic: "refraction", incident_deg: 30, n1: 1, n2: 1.33 });
  await drawn();
  ok(d.ok && d.hidden_from_student && !/22\.1/.test((await seen()).figure), `a second diagram showed the answer: ${JSON.stringify(d).slice(0, 200)}`);
  ok((await call("show_working", {})).shown === false, "the tutor opened the solution without being asked");
  await student("can I get a hint?");
  const h1 = await call("give_hint", {}), h2 = await call("give_hint", {}), h3 = await call("give_hint", {}), h4 = await call("give_hint", {});
  ok(h1.shown && h2.shown && h3.shown && h4.shown === false, `hints: ${JSON.stringify([h1, h2, h3, h4]).slice(0, 300)}`);
  ok(/sin/.test(h1.hint) && ![h1, h2, h3].some((h) => /22\.1|0\.3759/.test(h.hint)), `a hint gave the answer away: ${[h1.hint, h2.hint, h3.hint].join(" / ")}`);
  const s = await seen();
  ok(!/22\.1/.test(s.chat + s.board) && (await p.$$eval(".t-problem .pq-hints li", (n) => n.length)) === 3, "three hints should be in the chat, with no answer");
  ok((await p.evaluate(() => [...window.tutor.problems.values()].at(-1).phase)) === "hint", "the problem should be in its hint phase");
});

await test("a follow-up about the exercise keeps it; asking for another replaces it", async () => {
  const id = await p.evaluate(() => [...window.tutor.problems.values()].at(-1).id);
  await student("wait, which angle is the angle of incidence measured from?");
  const again = await call("pose_problem", { ...SNELL, question: "Light goes from air (n = 1.00) into glass (n = 1.50) at 45.0°. Find the angle of refraction.", answer: "28.1°", answer_values: [28.1], diagram_json: JSON.stringify({ kind: "ray", optic: "refraction", incident_deg: 45, n1: 1, n2: 1.5 }) });
  ok(again.published === false && again.current_problem === id, `the exercise was replaced on a follow-up: ${JSON.stringify(again).slice(0, 200)}`);
  ok((await p.evaluate(() => window.tutor.state.problem)) === id && !(await p.evaluate((id) => window.tutor.problems.get(id).card.host.classList.contains("retired"), id)), "the open problem should be untouched");
});

await test("after the student answers: marked, full working shown, and the solved ray drawn in place of the question's", async () => {
  await p.locator(".t-problem").last().locator(".pq-answer input").fill("22.1");
  await p.locator(".t-problem").last().getByRole("button", { name: "Check" }).click();
  await p.waitForFunction(() => /Correct/.test([...document.querySelectorAll(".t-problem .pq-feedback")].at(-1).textContent));
  await drawn();
  const s = await seen(), prob = await p.evaluate(() => { const x = [...window.tutor.problems.values()].find((q) => q.status); return { status: x.status, history: x.history, revealed: x.revealed }; });
  ok(prob.status === "correct" && prob.revealed && prob.history.slice(-4).join() === "submitted,evaluated,solution,completed", `after answering: ${JSON.stringify(prob)}`);
  ok(/R = 22\.1°/.test(s.board) && /Final answer/.test(s.chat) && /sin⁻¹/.test(s.chat) && /bends towards the normal/.test(s.chat), `the solution is incomplete: ${s.chat.slice(-400)}`);
  const told = await p.evaluate(() => T.sent.at(-1));
  ok(/CORRECT/.test(told), "the tutor wasn't told the result");
});

await test("vectors and a circuit: the resultant and the current stay hidden until answered; a worked example shows everything", async () => {
  await student("another question please");
  const v = await call("pose_problem", { topic: "Adding Cartesian vectors", question: "Add a = [2, 3] and b = [4, 1].", answer: "[6, 4]", steps: ["2 + 4 = 6", "3 + 1 = 4"], diagram_json: JSON.stringify({ kind: "vectors", vectors: [{ label: "a", components: [2, 3] }, { label: "b", components: [4, 1] }] }) });
  await drawn();
  let s = await seen();
  ok(v.published && /a = \[2, 3\]/.test(s.figure) && /b = \[4, 1\]/.test(s.figure) && !/\(6, 4\)|\[6, 4\]/.test(s.figure + s.chat), `the resultant is visible: ${s.figure}`);
  // each vector starts at the origin, so the second arrow's tip does not land on the answer
  ok(/\(4, 1\)/.test(s.figure) && /\(2, 3\)/.test(s.figure), `in practice both vectors should start at the origin: ${s.figure}`);
  await p.locator(".t-problem").last().getByRole("button", { name: "Show the working" }).click();
  await drawn();
  s = await seen();
  ok(/\[6, 4\]/.test(s.board), `the resultant should be drawn once the working is opened: ${s.figure}`);
  await student("give me another question");
  const c = await call("pose_problem", { topic: "Series circuit", question: "A 12 V battery is connected to R1 = 4 Ω and R2 = 2 Ω in series. Find the total resistance and the current.", answer: "6 Ω, 2 A", steps: ["4 + 2 = 6 Ω", "12 ÷ 6 = 2 A"], diagram_json: JSON.stringify({ kind: "circuit", voltage: 12, layout: "R1=4 + R2=2" }) });
  await drawn();
  s = await seen();
  ok(c.published && /I = \?/.test(s.figure) && !/2 A|6 Ω/.test(s.figure), `the circuit shows its answer: ${s.figure}`);
  await student("show me a worked example instead, a new question");
  const w = await call("pose_problem", { ...SNELL, mode: "worked_example", replace_current: true });
  await drawn();
  s = await seen();
  ok(w.published && /R = 22\.1°/.test(s.figure) && /Final answer/.test(s.chat), "a worked example should show the whole solution at once");
});

await test("a promised drawing arrives without the student asking again: one reminder, then the app draws it itself", async () => {
  await student("why does light bend when it goes into water?");
  const before = await p.evaluate(() => ({ figs: window.tutor.figures.size, sent: T.sent.length }));
  await tutorSays("Good question. Let me draw a diagram to explain this.");
  const nudged = await p.evaluate((n) => T.sent.slice(n).join(" "), before.sent);
  ok(/on the board that is not there/.test(nudged) && /as far as: "Good question\."/.test(nudged) && /draw_diagram/.test(nudged), `no reminder was sent: ${nudged.slice(0, 200)}`);
  await tutorSays("Sure, I'm drawing it now.");
  await p.waitForFunction((n) => window.tutor.figures.size > n, before.figs, { timeout: 8000 });
  await drawn();
  const after = await p.evaluate(() => ({ kind: [...window.tutor.figures.values()].at(-1).kind, told: T.sent.at(-1), notes: document.getElementById("tutor-chat").innerText }));
  ok(after.kind === "ray" && /the app has drawn one for you/.test(after.told) && !/said it would put something on the board but didn't/.test(after.notes), `the rescue didn't draw: ${JSON.stringify(after).slice(0, 300)}`);
});

await test("writing a note does not count as drawing; and a tool call just after the words is not treated as a broken promise", async () => {
  await student("explain refraction again");
  const n0 = await p.evaluate(() => T.sent.length);
  await p.evaluate(() => { T.emit("tool-calls", [{ id: "w1", name: "write", args: { text: "Refraction: light changes speed" } }]); T.emit("tutor-text", "I'll sketch the ray for you."); T.emit("turn-complete"); });
  ok(/draw_diagram/.test(await p.evaluate((n) => T.sent.slice(n).join(" "), n0)), "a written note was accepted in place of the promised drawing");
  await call("draw_diagram", { kind: "ray", optic: "reflection", incident_deg: 35 });
  await drawn();
  const n1 = await p.evaluate(() => T.sent.length);
  await tutorSays("There it is.");
  ok(!/did not call|without doing it/.test(await p.evaluate((n) => T.sent.slice(n).join(" "), n1)), "the tutor was reminded after it had drawn");
  // the real connection waits a moment before judging, so words-then-tool is fine
  await student("show me reflection at 50 degrees");
  const n2 = await p.evaluate(() => { T.instant = false; return T.sent.length; });
  await p.evaluate(() => { T.emit("tutor-text", "Let me draw that."); T.emit("turn-complete"); setTimeout(() => T.emit("tool-calls", [{ id: "late", name: "draw_diagram", args: { kind: "ray", optic: "reflection", incident_deg: 50 } }]), 250); });
  await p.waitForTimeout(1400);
  ok(!/did not call|without doing it/.test(await p.evaluate((n) => { T.instant = true; return T.sent.slice(n).join(" "); }, n2)), "a tool call that came just after the words was treated as a broken promise");
});

await test("a promised practice question arrives too, with its answer hidden", async () => {
  await student("ok I think I get it");
  const before = await p.evaluate(() => window.tutor.problems.size);
  await tutorSays("Great. I'll give you a practice problem to try.");
  await tutorSays("Here's a question for you.");
  await p.waitForFunction((n) => window.tutor.problems.size > n, before, { timeout: 8000 });
  await drawn();
  const s = await seen();
  ok(/angle of refraction/.test(s.chat) && /R = \?/.test(s.figure) && !/25\.4/.test(s.chat + s.board), `the rescued question is wrong or shows its answer: ${s.figure}`);
});

await test("'I have a question' is not a request for a practice problem", async () => {
  const kinds = await p.evaluate(() => ["I have a question about this step", "can I ask a question", "give me a practice question", "another one please, one more problem", "what's the answer?"].map((t) => { T.emit("student-text", t); T.emit("tool-calls", []); return window.tutor.state.turn.expect; }));
  ok(kinds[0] !== "practice" && kinds[1] !== "practice" && kinds[2] === "practice" && kinds[3] === "practice" && kinds[4] === "working", `intents: ${kinds}`);
  ok(!errors.length, `errors in the page: ${errors.join(" | ")}`);
});

await browser.close();
stack.stop();
console.log(failed ? `\n${failed} practice check(s) failed.` : "\nAll practice checks passed.");
process.exit(failed ? 1 : 0);
