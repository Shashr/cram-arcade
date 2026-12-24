// What the student gets to hear from the live tutor. The voice model often starts talking before it has drawn
// anything, reads its planning aloud, or says nothing at all; the app stands in between. A stand-in plays the
// tutor's part, as in tests/atlas.mjs, with the interruptions and the timing the real one showed.
//   node tests/tutor-voice.mjs
import { chromium } from "playwright";
import { startStack } from "./stack.mjs";

const stack = await startStack({ port: 3392, quiet: true, requireSignIn: true });
const browser = await chromium.launch();
let failed = 0;
const errors = [];
const p = await (await browser.newContext({ viewport: { width: 1400, height: 950 } })).newPage();
await p.addInitScript(() => { localStorage.setItem("cram-tour-done", "yes"); });
await p.route("**/accounts.google.com/**", (r) => r.abort());
p.on("pageerror", (e) => errors.push(e.message));
await p.goto(stack.url);
await p.waitForFunction(() => typeof isVisitor === "function" && account.config);
await p.evaluate(async () => {
  await signIn({ action: "signin", credential: "good-voice" });
  saveProfile({ grade: "12", courses: [], hard: [], goals: [], target: 85, onboarded: Date.now() });
  goPage("learn");
  // A fresh lesson: a clean board, a clean chat, a new stand-in.
  window.lesson = () => { if (window.T) tutor.end(true); tutor.test.on({ log: (type, d) => log.push([type, d]), learner: "", grade: "Grade 12", name: "Sam" }); window.log = []; tutor.test.fresh(); window.T = tutor._sim(); tutor.board.speed = 40; };
  window.say = (text) => { for (const w of text.match(/\S+\s*/g)) T.emit("tutor-text", w); };
  // What the server does when a message arrives in the middle of a reply.
  window.stopped = () => { T.emit("interrupted"); T.emit("turn-complete"); };
  window.done = () => { T.emit("reply-complete"); T.emit("turn-complete"); };
  window.tool = (name, args) => { T.emit("tool-calls", [{ id: String(Math.random()), name, args }]); return T.responses.at(-1).response; };
  window.heard = () => [...document.querySelectorAll(".t-msg.tutor .t-body")].map((n) => n.textContent.trim()).filter(Boolean).join(" / ");
});
async function test(name, fn) {
  try { await p.evaluate(() => lesson()); await fn(); console.log(`PASS  ${name}`); }
  catch (e) { failed++; console.log(`FAIL  ${name}\n      ${String(e.message).split("\n")[0]}`); if (process.env.DEBUG) console.log(e.stack); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const run = (fn, arg) => p.evaluate(fn, arg);
const TRI = { kind: "triangle", sides: [3, 4, 0], angles: [0, 0, 90] };

await test("asked to draw, it starts talking instead: it is stopped at once, nothing is heard, and it is told to draw first", async () => {
  const r = await run((TRI) => {
    T.emit("student-text", "Draw a right triangle with legs 3 and 4.");
    say("I've put the triangle on the board for you, and the hypotenuse is six.");
    const first = { sent: T.sent.slice(), heard: heard() };
    stopped();
    const answer = tool("draw_diagram", TRI);
    say("The two short sides are three and four. What do you get when you square them?"); done();
    return { first, answer: answer.ok, heard: heard(), sent: T.sent.length, errors: document.querySelectorAll(".t-note.err").length };
  }, TRI);
  ok(r.first.sent.length === 1 && /heard nothing from you/.test(r.first.sent[0]) && /draw_diagram/.test(r.first.sent[0]) && !r.first.heard, `it should be stopped once: ${JSON.stringify(r.first)}`);
  ok(r.answer && r.heard === "The two short sides are three and four. What do you get when you square them?" && r.sent === 1 && !r.errors, JSON.stringify(r));
});
await test("the end of the reply that was stopped is not taken for the end of the new one", async () => {
  const r = await run(async () => { T.emit("student-text", "Draw the forces on a book on a table."); say("Let me draw that for you now, Sam."); stopped(); await new Promise((r) => setTimeout(r, 1300)); return { sent: T.sent.length, waiting: tutor.state.awaiting }; });
  ok(r.sent === 1 && r.waiting, `no second reminder while it gets on with it: ${JSON.stringify(r)}`);
});
await test("a drawing tool called by the reply being stopped is not run twice", async () => {
  const r = await run((TRI) => { T.emit("student-text", "Draw a right triangle with legs 3 and 4."); say("Let me draw that for you now, Sam."); T.emit("tool-calls", [{ id: "old", name: "draw_diagram", args: TRI }]); const during = tutor.figures.size; stopped(); tool("draw_diagram", TRI); return { during, after: tutor.figures.size, answers: T.responses.length }; }, TRI);
  ok(r.during === 0 && r.after === 1 && r.answers === 1, JSON.stringify(r));
});
await test("a few words before the drawing are played once it is up; made-up numbers are thrown away and asked for again", async () => {
  const good = await run((TRI) => { T.emit("student-text", "Draw a right triangle with legs 3 and 4."); say("Of course, Sam."); const before = heard(); const r = tool("draw_diagram", TRI); return { before, heard: heard(), note: r.student_has_heard || "" }; }, TRI);
  ok(!good.before && good.heard === "Of course, Sam." && !good.note, JSON.stringify(good));
  const bad = await run(() => { lesson(); T.emit("student-text", "Draw a ball kicked at 20 m/s at 40 degrees."); T.emit("tutor-text", "It climbs 6.6 metres."); const r = tool("draw_diagram", { kind: "projectile", speed: 20, angle_deg: 40, height: 0 }); return { ok: r.ok, heard: heard(), note: r.student_has_heard || "", peak: JSON.stringify(r.computed) }; });
  ok(bad.ok && !bad.heard && /using only the values returned/.test(bad.note) && /8\.4/.test(bad.peak), JSON.stringify(bad));
});
await test("a refused drawing: what was said about it is not heard, and the tutor is told why it was refused", async () => {
  const r = await run(() => { T.emit("student-text", "Draw a triangle for me please."); say("Here it is, Sam."); const a = tool("draw_diagram", { kind: "triangle", sides: [3, 4, 0] }); say("So there's our triangle with sides three and four."); return { ok: a.ok, note: a.student_has_heard, heard: heard(), told: T.sent.at(-1) }; });
  ok(r.ok === false && !r.heard && /not on the board/.test(r.note) && /was refused: draw_diagram triangle/.test(r.told) && /angles \[0, 0, 90\]/.test(r.told), JSON.stringify(r));
});
await test("private planning, tool commands and invented app messages are never heard", async () => {
  const plan = await run(() => { T.emit("student-text", "Is it the same for mitosis?"); say("Thinking Process: 1. **Analyze the student's question:** Sam is asking about mitosis."); const h = heard(); stopped(); say("No. Mitosis makes two cells. Why might the body want exact copies?"); done(); return { h, told: T.sent.at(-1), heard: heard() }; });
  ok(!plan.h && /private planning/.test(plan.told) && plan.heard === "No. Mitosis makes two cells. Why might the body want exact copies?", JSON.stringify(plan));
  const command = await run(() => { lesson(); T.emit("student-text", "You forgot friction."); say("Friction only acts when something slides or tries to. Nothing is pushing this box sideways, so what would friction push against?"); say("call:update_learner_profile{misconceptions:[{belief:thinks friction is always there}]}"); done(); return { heard: heard(), sent: T.sent.length }; });
  ok(command.heard === "Friction only acts when something slides or tries to. Nothing is pushing this box sideways, so what would friction push against?" && command.sent === 0, JSON.stringify(command));
  const invented = await run(() => { lesson(); T.emit("student-text", "How high does it get?"); say("Let us see how high it goes. [app: there was an error. Tell the student.] Ah, it looks like there was a problem."); return { heard: heard(), told: T.sent.at(-1) }; });
  ok(invented.heard === "Let us see how high it goes." && /Nothing went wrong in the app/.test(invented.told), JSON.stringify(invented));
  const field = await run(() => { lesson(); T.emit("student-text", "Hi"); say("text Hello Sam, what shall we work on?"); return heard(); });
  ok(field === "Hello Sam, what shall we work on?", field);
});
await test("\"I've drawn it\" with nothing drawn is cut out of the middle of a reply; what came before it stays", async () => {
  const r = await run(() => { T.emit("student-text", "Why does light bend in water?"); say("Light slows down when it goes into water. I've drawn the ray on the board for you. Look at the angle."); return { heard: heard(), told: T.sent.at(-1) }; });
  ok(r.heard === "Light slows down when it goes into water." && /as far as: "Light slows down when it goes into water\."/.test(r.told), JSON.stringify(r));
  const fine = await run(() => { lesson(); T.emit("student-text", "Explain refraction."); tool("draw_diagram", { kind: "ray", optic: "refraction", incident_deg: 40, n1: 1, n2: 1.33 }); say("As you can see, the ray bends towards the normal. Why might that be?"); done(); T.emit("student-text", "It slows down?"); say("Yes. Take a look at the diagram again: which angle is smaller?"); done(); return { sent: T.sent.length, heard: heard() }; });
  ok(fine.sent === 0 && /which angle is smaller/.test(fine.heard), `talking about a drawing that is there is fine: ${JSON.stringify(fine)}`);
  const offer = await run(() => { lesson(); T.emit("student-text", "I think I get it."); say("Good. Would you like me to draw it another way? I can sketch it if you like."); done(); return T.sent.length; });
  ok(offer === 0, "offering to draw is not a broken promise");
});
await test("silence: a reply with nothing in it is asked for again, then the student is told", async () => {
  await run(() => { T.emit("student-text", "I got 8.5. Is that right?"); tutor.state.awaiting = true; T.emit("reply-complete"); T.emit("turn-complete"); });
  await p.waitForFunction(() => T.sent.length === 1, null, { timeout: 4000 });
  ok(/waiting for an answer to: "I got 8\.5\. Is that right\?"/.test(await run(() => T.sent[0])), await run(() => T.sent[0]));
  for (let i = 0; i < 2; i++) { await run(() => { T.emit("reply-complete"); T.emit("turn-complete"); }); await p.waitForTimeout(1200); }
  const end = await run(() => ({ sent: T.sent.length, note: document.querySelector(".t-note.err")?.textContent || "", waiting: tutor.state.awaiting }));
  ok(end.sent === 2 && /didn't answer that/.test(end.note) && !end.waiting, JSON.stringify(end));
});
await test("twice told and still nothing: the app puts the question up itself, and never claims it before it is there", async () => {
  await run(() => { T.emit("student-text", "Give me a practice question on optimization."); say("Here's an optimization question for you to think about."); stopped(); say("I've put the question on the board, so what comes to mind first?"); T.emit("reply-complete"); });
  await p.waitForFunction(() => document.querySelector(".t-problem"), null, { timeout: 8000 });
  const r = await run(() => ({ heard: heard(), told: T.sent.at(-1) }));
  ok(!r.heard && /the app has put one up/.test(r.told), JSON.stringify(r));
});
await test("ordinary answers are left alone, and a repeat with its words run together is still caught", async () => {
  const r = await run(() => { tool("draw_graph", { series: [{ expression: "x^2" }] }); done(); T.emit("student-text", "What does the red line on the graph mean?"); say("It shows the speed. What happens to it after two seconds?"); done(); return { heard: heard(), sent: T.sent.length }; });
  ok(r.sent === 0 && r.heard === "It shows the speed. What happens to it after two seconds?", JSON.stringify(r));
  const twice = await run(() => { lesson(); T.emit("student-text", "Teach me about waves."); const s = "Think of a crowd leaving a stadium through one narrow door. "; say(s); tool("new_page", { title: "Waves" }); for (const w of s.replace(/\s/g, "").match(/.{1,9}/g)) T.emit("tutor-text", w); say("Now what happens if the door is wider?"); done(); return heard(); });
  ok(twice.split("stadium").length === 2 && /door is wider/.test(twice), twice);
});
await test("a graph hands back where it crosses the axes, and a spot that isn't on the board can't be 'circled'", async () => {
  const r = await run(() => { T.emit("student-text", "Graph y = (x + 1)/(x - 2)."); const g = tool("draw_graph", { series: [{ expression: "(x+1)/(x-2)" }] }), bad = tool("highlight", { target_id: `${g.id}.x_intercept_1`, style: "circle" }), fine = tool("highlight", { target_id: g.id, style: "box" }); return { facts: g.computed[0], bad, fine }; });
  ok(r.facts.x_intercepts.join() === "-1" && r.facts.y_intercept === -0.5 && r.facts.vertical_asymptotes.join() === "2" && r.bad.ok === false && /Nothing was marked/.test(r.bad.note) && r.fine.ok, JSON.stringify(r));
});
await test("a question sent with hints but no working is still put up, with the hints as its working", async () => {
  const r = await run(() => { T.emit("student-text", "Give me a practice question on optimization."); const a = tool("pose_problem", { topic: "Optimization", question: "You have 80 m of fencing for a rectangular pen. What is the largest area?", answer: "400 m²", answer_values: [400], hints: ["Write the width in terms of the length.", "Write the area with one variable.", "Set the derivative to zero."] }); const none = tool("pose_problem", { replace_current: true, topic: "Optimization", question: "You have 60 m of fencing. What is the largest area?", answer: "225 m²" }); return { ok: a.ok, none: none.ok, chat: document.querySelector(".t-problem")?.innerText || "" }; });
  ok(r.ok && !r.none && /80 m of fencing/.test(r.chat) && !/400/.test(r.chat), JSON.stringify(r));
});
await test("the tutor is told the real colours, a new page comes before what goes on it, and nested fields are understood", async () => {
  const r = await run(() => { T.emit("student-text", "Draw supply and demand."); const c = tool("draw_diagram", { kind: "market", demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 } }).colours; const d = tool("draw_diagram", { kind: "dna", dna: { sequence: "3' TAC GGA 5'", process: "transcription" } }); return { c, dna: d.computed?.mRNA_5_to_3 }; });
  ok(r.c.D === "blue" && r.c.S === "red" && r.dna === "AUGCCU", JSON.stringify(r));
  await run(() => { lesson(); T.emit("student-text", "Draw a and b."); T.emit("tool-calls", [{ id: "1", name: "draw_diagram", args: { kind: "vectors", vectors: [{ label: "a", components: [3, 1] }, { label: "b", components: [1, 4] }] } }, { id: "2", name: "new_page", args: { title: "Vector addition" } }]); });
  await p.waitForFunction(() => { tutor.board.skip(); return [...tutor.figures.values()].every((f) => f.state === "published"); }, null, { timeout: 15000 });
  ok(await run(() => { const id = [...tutor.figures.keys()][0]; return tutor.board.pages.indexOf(tutor.board.items[id].pg) === tutor.board.viewing && tutor.board.pages[tutor.board.viewing].title === "Vector addition"; }), "the drawing was left behind on the page before");
});
await test("a practice graph is left out when it isn't the question's function, or when it shows the answer", async () => {
  const pose = (expression, answer, value) => run(([expression, answer, value]) => { lesson(); T.emit("student-text", "Give me a practice question."); const r = tool("pose_problem", { topic: "Optimization", question: "The area of a pen is A(x) = x(24 - 2x). Work with this function.", answer, answer_values: [value], steps: ["Differentiate.", "Solve."], diagram_json: JSON.stringify({ kind: "function_graph", functions: [{ expression }], x_min: 0, x_max: 12 }) }); return { ok: r.ok, diagram: r.shown.diagram }; }, [expression, answer, value]);
  const other = await pose("-0.5*x^2 + 6*x", "72", 72), shows = await pose("x*(24 - 2*x)", "x = 6", 6), fine = await pose("x*(24 - 2*x)", "A(1) = 22", 22);
  ok(other.ok && /different function/.test(other.diagram) && shows.ok && /shown the answer/.test(shows.diagram) && fine.ok && /function_graph/.test(fine.diagram), JSON.stringify({ other, shows, fine }));
});
await test("resistors in parallel are never drawn as a series loop", async () => {
  const r = await run(() => { const parts = [{ type: "battery", label: "12 V" }, { type: "resistor", label: "4 Ω" }, { type: "resistor", label: "8 Ω" }]; T.emit("student-text", "Draw a battery with two resistors in series."); const series = tool("draw_circuit", { components: parts }); T.emit("turn-complete"); T.emit("student-text", "What if they were in parallel instead?"); const parallel = tool("draw_circuit", { components: parts }), right = tool("draw_diagram", { kind: "circuit", voltage: 12, layout: "R1=4 | R2=8" }); return { series: series.ok, parallel, right: right.ok, facts: JSON.stringify(right.computed) }; });
  ok(r.series && r.parallel.ok === false && /R1=4 \| R2=8/.test(r.parallel.note) && r.right && /4\.5/.test(r.facts), JSON.stringify(r).slice(0, 400));
});
await test("'give me one like that to try' is a request for a question; a slow answer is not cut off", async () => {
  const r = await run(async () => { T.emit("student-text", "Give me one like that to try."); say("Sure, how about this one for you to try."); const told = T.sent.at(-1) || ""; stopped(); tutor.state.awaiting = true; const n = T.sent.length; await new Promise((r) => setTimeout(r, 6500)); return { told, more: T.sent.length - n }; });
  ok(/Call pose_problem now/.test(r.told) && r.more === 0, JSON.stringify(r));
});
await test("a wrong answer key is caught: by the app's own triangle, and by working the question out again before the tutor speaks", async () => {
  const tri = await run(() => { T.emit("student-text", "Give me a practice question on the sine law."); const args = { topic: "Sine law", question: "In triangle ABC, b = 15 cm, A = 50° and C = 108°. Find side c.", answer: "19.5 cm", answer_values: [19.5], hints: ["Which sides and angles are opposite each other?"], diagram_json: JSON.stringify({ kind: "triangle", sides: [0, 15, 0], angles: [50, 0, 108] }) }; const bad = tool("pose_problem", args), shown = Boolean(document.querySelector(".t-problem")), good = tool("pose_problem", { ...args, answer: "38.1 cm", answer_values: [38.1] }); return { bad: bad.ok, note: bad.note, shown, good: good.ok }; });
  ok(tri.bad === false && !tri.shown && /38\.08/.test(tri.note) && tri.good, JSON.stringify(tri));
  await run(() => { lesson(); T.instant = false; T.emit("student-text", "I think I understand it now."); T.emit("tool-calls", [{ id: "k", name: "pose_problem", args: { topic: "Money", question: "One pen costs $4. What is the cost of 3 pens?", answer: "$14", answer_values: [14], hints: ["Multiply."] } }]); });
  ok(await run(() => T.responses.length === 0 && /3 pens/.test(document.querySelector(".t-problem").innerText)), "the question shows straight away; the tutor waits");
  await p.waitForFunction(() => T.responses.length === 1, null, { timeout: 7000 });
  const r = await run(() => T.responses[0].response);
  ok(r.answer_key_private === "$12" && /answer is \$12/.test(r.your_answer_was_wrong), JSON.stringify(r));
  await p.fill(".t-problem input", "12"); await p.click(".t-problem button[type=submit]");
  ok(await run(() => /^Correct/.test(document.querySelector(".pq-feedback").textContent) && /3 × 4 = 12/.test(document.querySelector(".pq-working").textContent)), "a right answer must be marked right, with the corrected working");
});
await test("a question the student asks for is written by the app: it replaces the tutor's own, or goes up if the tutor only talks", async () => {
  await run(() => { lesson(); T.instant = false; T.emit("student-text", "Give me a practice question on refraction."); T.emit("tool-calls", [{ id: "w", name: "pose_problem", args: { topic: "Refraction", question: "What is 2 + 2?", answer: "5", answer_values: [5], steps: ["2 + 2 = 5"] } }]); });
  await p.waitForFunction(() => T.responses.length === 1, null, { timeout: 7000 });
  const a = await run(() => ({ r: T.responses[0].response, chat: document.querySelector(".t-problem").innerText, n: document.querySelectorAll(".t-problem").length }));
  ok(a.r.ok && /read out this one/.test(a.r.written_by_the_app) && /glass/.test(a.r.question_to_read_out) && /25\.4/.test(a.r.answer_key_private) && /glass/.test(a.chat) && !/2 \+ 2/.test(a.chat) && a.n === 1, JSON.stringify(a).slice(0, 500));
  await run(() => { lesson(); T.instant = false; T.emit("student-text", "Give me a practice question on refraction."); say("Sure, here is a question for you to try on refraction."); });
  await p.waitForFunction(() => document.querySelector(".t-problem"), null, { timeout: 7000 });
  const b = await run(() => ({ heard: heard(), told: T.sent }));
  ok(!b.heard && b.told.length === 1 && /has put one up/.test(b.told[0]) && /25\.4/.test(b.told[0]), JSON.stringify(b).slice(0, 500));
  // and if the tutor does nothing at all, it goes up as soon as it is written
  await run(() => { lesson(); T.instant = false; tutor.state.awaiting = true; T.emit("student-text", "Give me a practice question on refraction."); document.getElementById("tutor-input"); T.emit("reply-complete"); });
  await p.waitForFunction(() => document.querySelectorAll(".t-problem").length === 1 && T.sent.length === 1, null, { timeout: 5000 });
  await p.waitForTimeout(1500);
  ok(await run(() => document.querySelectorAll(".t-problem").length === 1 && T.sent.length === 1), "one question, once");
});
await test("243.60 and 247.20 are not the same answer; 2.6 and 2.62 are", async () => {
  const at = async (answer, value) => { await run(([answer, value]) => { lesson(); T.instant = false; T.emit("tool-calls", [{ id: "k", name: "pose_problem", args: { topic: "Money", question: "One pen costs $4. What is the cost of 3 pens?", answer, answer_values: [value], hints: ["Multiply."] } }]); }, [answer, value]); await p.waitForFunction(() => T.responses.length === 1, null, { timeout: 7000 }); return run(() => T.responses[0].response.answer_key_private); };
  ok((await at("$12.15", 12.15)) === "$12.15" && (await at("$12.6", 12.6)) === "$12" && (await at("$13", 13)) === "$12", "close is not the same");
});
await test("a scrap of sound and then nothing is still silence", async () => {
  await run(() => { lesson(); T.emit("student-text", "Did the war start because of Poland?"); tutor.state.awaiting = true; tool("write", { text: "Sarajevo, 1914" }); T.emit("audio", "AAAA"); });
  await p.waitForFunction(() => T.sent.length === 1, null, { timeout: 16000 });
  ok(/waiting for an answer to: "Did the war start/.test(await run(() => T.sent[0])), await run(() => T.sent[0]));
});
await test("a real interruption by the student still works", async () => {
  const r = await run(() => { T.emit("student-text", "Tell me about cells."); say("Cells are the units of life. Every living thing is made of them."); T.emit("interrupted"); T.emit("turn-complete"); T.emit("student-text", "What about viruses?"); say("Good catch. Viruses aren't cells. What do they need a cell for?"); done(); return { heard: heard(), sent: T.sent.length, count: tutor.learner.stats.interruptions }; });
  ok(/units of life/.test(r.heard) && /Viruses aren't cells/.test(r.heard) && r.sent === 0 && r.count === 1, JSON.stringify(r));
});
await test("no errors in the page", async () => { ok(!errors.length, errors.slice(0, 3).join(" | ")); });

await browser.close();
stack.stop();
console.log(failed ? `\n${failed} tutor voice check(s) failed.` : "\nAll tutor voice checks passed.");
process.exit(failed ? 1 : 0);
