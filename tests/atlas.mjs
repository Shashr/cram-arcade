// Atlas, the tutor: does it keep its word, keep the chat and the board in agreement, and draw only what has been
// checked? The live voice model can't run in a test, so a stand-in for the connection plays the tutor's part
// (speech, tool calls, the end of a turn) and the app's side of the conversation is measured.
//   node tests/atlas.mjs
import { chromium } from "playwright";
import { startStack } from "./stack.mjs";

const stack = await startStack({ port: 3352, quiet: true, requireSignIn: true });
const browser = await chromium.launch();
let failed = 0;
const errors = [];
async function page(width = 1400, height = 950) {
  const p = await (await browser.newContext({ viewport: { width, height } })).newPage();
  await p.addInitScript(() => { localStorage.setItem("cram-tour-done", "yes"); });
  await p.route("**/accounts.google.com/**", (r) => r.abort());
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(stack.url);
  await p.waitForFunction(() => typeof isVisitor === "function" && account.config);
  await p.evaluate(async () => { await signIn({ action: "signin", credential: "good-atlas" }); saveProfile({ grade: "12", courses: [], hard: [], goals: [], target: 85, onboarded: Date.now() }); goPage("learn"); window.T = window.tutor._sim(); window.tutor.board.speed = 40; });
  return p;
}
// Before each test: nothing paused, nothing half-drawn left over from the test before.
async function settle() {
  if (!p || p.isClosed()) return;
  await p.evaluate(() => { if (document.getElementById("tutor-pause").getAttribute("aria-pressed") === "true") document.getElementById("tutor-pause").click(); window.tutor.board.speed = 40; window.tutor.board.skip(); });
  await p.waitForFunction(() => [...document.querySelectorAll("#tutor-board .board-checked")].every((g) => g.dataset.state === "published") && ![...window.tutor.figures.values()].some((f) => f.state === "drawing"), null, { timeout: 20000 }).catch(() => {});
}
let p = null;
async function test(name, fn) {
  try { await settle(); await fn(); console.log(`PASS  ${name}`); }
  catch (e) { failed++; console.log(`FAIL  ${name}\n      ${String(e.message).split("\n")[0]}`); if (process.env.DEBUG) console.log(e.stack); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const call = (p, name, args) => p.evaluate(([name, args]) => { T.emit("tool-calls", [{ id: String(Math.random()), name, args }]); return T.responses.at(-1).response; }, [name, args]);
const published = (p, n = 1) => p.waitForFunction((n) => [...document.querySelectorAll("#tutor-board .board-checked")].filter((g) => g.dataset.state === "published").length >= n, n, { timeout: 15000 });
const vectors = { kind: "vectors", vectors: [{ label: "a", components: [2, 5] }, { label: "b", components: [4, -1] }] };

p = await page();

await test("1. vector addition: the chat, the calculation and the diagram all say [2, 5] + [4, −1] = [6, 4]", async () => {
  const r = await call(p, "pose_problem", { topic: "Adding Cartesian vectors", question: "Add a = [2, 5] and b = [4, -1].", answer: "[6, 5]", diagram_json: JSON.stringify(vectors) });
  ok(r.ok && r.published && r.answer_key_private === "[6, 4]" && /computed \[6, 4\]/.test(r.your_answer_was_wrong), `the app should compute the answer itself: ${JSON.stringify(r).slice(0, 200)}`);
  await p.evaluate(() => T.emit("turn-complete"));
  await published(p);
  const seen = await p.evaluate(() => ({ chat: document.querySelector(".t-problem .pq-prompt").textContent, board: [...document.querySelectorAll("#tutor-board .board-checked text")].map((t) => t.textContent), note: [...document.querySelectorAll("#tutor-board text")].map((t) => t.textContent).join(" "), working: !document.querySelector(".pq-working").hidden }));
  ok(seen.chat.includes("[2, 5]") && seen.chat.includes("[4, -1]"), "the question in the chat is wrong");
  // practice: both vectors are drawn from the question's values, and the sum is left for the student to find
  ok(["a = [2, 5]", "b = [4, −1]", "(2, 5)", "(4, −1)"].every((s) => seen.board.includes(s)) && !seen.board.some((s) => /6, 4/.test(s)), `the board shows ${seen.board.filter((s) => /[\[(]/.test(s))}`);
  ok(seen.note.includes("Add a = [2, 5] and b = [4, -1]") && !seen.working, "the question should be on the board, and the working held back");
});

await test("3. a practice question with a visual: an answer can be submitted and the complete working follows", async () => {
  await p.fill(".t-problem input", "[6, 4]");
  await p.click(".t-problem button[type=submit]");
  await p.waitForFunction(() => !document.querySelector(".pq-working").hidden);
  const after = await p.evaluate(() => ({ verdict: document.querySelector(".pq-feedback").textContent, working: [...document.querySelectorAll(".pq-working p")].map((x) => x.textContent), told: T.sent.at(-1) }));
  ok(/^Correct/.test(after.verdict) && /CORRECT/.test(after.told), "a right answer should be marked right and the tutor told");
  ok(["Given: a = [2, 5];  b = [4, −1]", "Find: a + b", "Step 1: x-components: 2 + 4 = 6", "Step 2: y-components: 5 + (−1) = 4", "Final answer: [6, 4]"].every((s) => after.working.includes(s)) && after.working.some((s) => s.startsWith("Rule:")) && after.working.some((s) => s.startsWith("Check:")), `working shown: ${after.working.join(" | ")}`);
  await p.waitForFunction(() => [...document.querySelectorAll("#tutor-board text")].some((t) => t.textContent.includes("Final answer: [6, 4]")), null, { timeout: 15000 });
  // once answered, the solved diagram takes the place of the question's: tip to tail, with the resultant
  await p.waitForFunction(() => { window.tutor.board.skip(); return [...document.querySelectorAll("#tutor-board .board-checked text")].some((t) => t.textContent === "a + b = [6, 4]") && [...document.querySelectorAll("#tutor-board .board-checked text")].some((t) => t.textContent === "(6, 4)"); }, null, { timeout: 15000, polling: 150 });
  // a wrong answer is marked wrong, by the app, from the same numbers
  await call(p, "pose_problem", { topic: "Vectors", question: "Find u − v for u = [7, 1] and v = [3, 4].", diagram_json: JSON.stringify({ kind: "vectors", operation: "subtract", vectors: [{ label: "u", components: [7, 1] }, { label: "v", components: [3, 4] }] }) });
  await p.fill(".t-problem:last-of-type input", "[10, 5]"); await p.click(".t-problem:last-of-type button[type=submit]");
  await p.waitForFunction(() => /Not quite/.test([...document.querySelectorAll(".pq-feedback")].at(-1).textContent));
  ok(await p.evaluate(() => /INCORRECT; the answer is \[4, −3\]/.test(T.sent.at(-1)) && [...document.querySelectorAll(".pq-working")].at(-1).textContent.includes("1 − 4 = −3")), "a wrong answer should be marked wrong with the right working");
});

await test("2 (and Part 2). a question and a diagram that disagree are never shown", async () => {
  const before = await p.evaluate(() => ({ cards: document.querySelectorAll(".t-problem").length, figs: document.querySelectorAll("#tutor-board .board-checked").length }));
  const r = await call(p, "pose_problem", { topic: "Vectors", question: "Add a = [2, 5] and b = [4, -1].", answer: "[6, 4]", diagram_json: JSON.stringify({ kind: "vectors", vectors: [{ label: "a", components: [3, 1] }, { label: "b", components: [1, 4] }] }) });
  ok(r.ok === false && r.published === false && r.stage === "consistency" && /\[3, 1\]/.test(r.problems[0]), JSON.stringify(r).slice(0, 220));
  const bad = await call(p, "pose_problem", { topic: "Chemistry", question: "Balance the equation for making water.", answer: "2H2 + O2 -> 2H2O", steps: ["a", "b"], diagram_json: JSON.stringify({ kind: "reaction", equation: "H2 + O2 -> H2O" }) });
  ok(bad.published === false && /not balanced/.test(bad.problems[0]), "an invalid diagram must stop the whole problem");
  const noWork = await call(p, "pose_problem", { topic: "Algebra", question: "Solve 2x + 3 = 11.", answer: "x = 4" });
  ok(noWork.published === false && /working in steps/.test(noWork.note), "a problem with no working must be refused");
  await p.waitForTimeout(400);
  const after = await p.evaluate(() => ({ cards: document.querySelectorAll(".t-problem").length, figs: document.querySelectorAll("#tutor-board .board-checked").length }));
  ok(after.cards === before.cards && after.figs === before.figs, "something was shown for a refused problem");
  const good = await call(p, "pose_problem", { topic: "Algebra", question: "Solve 2x + 3 = 11.", answer: "x = 4", given: ["2x + 3 = 11"], find: "x", formula: "Do the same thing to both sides.", steps: [{ title: "Subtract 3 from both sides", work: "2x = 8" }, { title: "Divide both sides by 2", work: "x = 4" }], check: "2(4) + 3 = 11" });
  ok(good.published && (await p.evaluate(() => document.querySelectorAll(".t-problem.retired").length)) === 0, "a problem the student already answered is not retired");
  const kept = await call(p, "pose_problem", { topic: "Algebra", question: "Solve 3x − 1 = 8.", answer: "x = 3", steps: ["3x = 9", "x = 3"] });
  ok(kept.published === false && kept.stage === "exercise in progress" && (await p.evaluate(() => document.querySelectorAll(".t-problem.retired").length)) === 0, "an unanswered problem must not be replaced unless the student asks for another");
  const next = await call(p, "pose_problem", { topic: "Algebra", question: "Solve 3x − 1 = 8.", answer: "x = 3", steps: ["3x = 9", "x = 3"], replace_current: true });
  ok(next.published && (await p.evaluate(() => document.querySelectorAll(".t-problem.retired").length === 1 && document.querySelector(".t-problem.retired form").hidden)), "an unanswered problem should be retired when a new one replaces it");
});

await test("2. sine is cosine shifted: two labelled curves, a shift to the right by π/2, and they end up coinciding", async () => {
  for (const step of ["sine", "cosine"]) { const r = await call(p, "show_demo", { demo: "phase_shift", step }); ok(r.ok && r.shown, JSON.stringify(r)); }
  let d = await p.evaluate(() => ({ curves: [...document.querySelectorAll("#tutor-demo .demo-curve")].map((c) => [c.dataset.name, c.getAttribute("stroke")]), controls: document.querySelector("#tutor-demo .demo-controls").hidden }));
  ok(d.curves.length === 2 && d.curves[0].join() === "y = sin x,#1f5fbf" && d.curves[1].join() === "y = cos x,#cf3434" && d.controls, `after two steps: ${JSON.stringify(d)}`);
  await call(p, "show_demo", { demo: "phase_shift", step: "shift" });
  const crest0 = await p.evaluate(() => Number(document.querySelector("#tutor-demo .demo-crest").getAttribute("cx")));
  await p.waitForFunction(() => Number(document.getElementById("tutor-demo").dataset.t) > 0.5, null, { timeout: 8000 });
  const mid = await p.evaluate(() => ({ x: Number(document.querySelector("#tutor-demo .demo-crest").getAttribute("cx")), arrow: Boolean(document.querySelector("#tutor-demo .demo-arrow")), read: document.querySelector("#tutor-demo .demo-read").textContent }));
  ok(mid.x > crest0 + 20 && mid.arrow && /to the right/.test(mid.read), `the cosine curve should be moving right: ${JSON.stringify(mid)}`);
  await p.waitForFunction(() => document.getElementById("tutor-demo").dataset.playing === "false" && Number(document.getElementById("tutor-demo").dataset.t) > 1.57, null, { timeout: 12000 });
  const end = await p.evaluate(() => { const [sin, , moved] = [...document.querySelectorAll("#tutor-demo .demo-curve")], pts = (c) => c.getAttribute("d").match(/-?[\d.]+ -?[\d.]+/g); const a = pts(sin), b = pts(moved); return { same: a.length === b.length && a.every((q, i) => { const [x1, y1] = q.split(" ").map(Number), [x2, y2] = b[i].split(" ").map(Number); return x1 === x2 && Math.abs(y1 - y2) < 0.15; }), dashed: Boolean(moved.getAttribute("stroke-dasharray")), final: document.querySelector("#tutor-demo .demo-final").textContent, read: document.querySelector("#tutor-demo .demo-read").textContent }; });
  ok(end.same && end.dashed && /sin x = cos\(x − π\/2\)/.test(end.final) && /t = π\/2/.test(end.read), `at the end the shifted cosine must lie exactly on sine: ${JSON.stringify(end)}`);
  // the controls are real: dragging the slider moves the curve; reset puts it back
  await p.evaluate(() => { const s = document.querySelector("#tutor-demo .demo-slider input"); s.value = String(Math.PI / 4); s.dispatchEvent(new Event("input", { bubbles: true })); });
  ok(await p.evaluate(() => /t = π\/4/.test(document.querySelector("#tutor-demo .demo-read").textContent) && Math.abs(Number(document.getElementById("tutor-demo").dataset.t) - Math.PI / 4) < 0.01), "the slider should set the shift");
  await p.click("#tutor-demo .demo-controls button:nth-of-type(3)");
  ok(await p.evaluate(() => document.getElementById("tutor-demo").dataset.t === "0.0000"), "Reset should return the shift to 0");
  const g = await call(p, "draw_diagram", { kind: "function_graph", functions: [{ expression: "sin(x)" }, { expression: "cos(x - pi/2)" }] });
  ok(g.ok && g.computed.curves[1].identical_to === "y = sin(x)" && g.computed.curves[0].x_intercepts.join() === "−2π,−π,0,π,2π", JSON.stringify(g.computed).slice(0, 240));
  await p.click("#tutor-demo .demo-top button");
});

await test("2b. the ripple tank simulates real waves: they spread behind a narrow gap, the tutor can change the set-up, and the controls work", async () => {
  const r = await call(p, "show_demo", { demo: "ripple_tank", setup: "single_gap", gap: "narrow", wavelets: true });
  ok(r.ok && r.shown && r.setup === "single_gap" && r.gap_in_wavelengths === 0.8 && /semicircles/.test(r.on_screen), JSON.stringify(r));
  await p.waitForFunction(() => Number(document.getElementById("tutor-demo")?.dataset.t) > 420, null, { timeout: 15000 });
  // Behind the barrier but far out of line with the gap, a straight-through wave would leave still water. Diffraction moves it.
  const lit = await p.evaluate(() => { const c = document.querySelector(".ripple-canvas"), x = c.getContext("2d"); const px = (fx, fy) => [...x.getImageData(Math.round(c.width * fx), Math.round(c.height * fy), 1, 1).data]; const samples = []; for (let i = 0; i < 12; i++) samples.push(px(0.62 + i * 0.015, 0.2)[2]); return { spread: Math.max(...samples) - Math.min(...samples), aria: c.getAttribute("aria-label") }; });
  ok(lit.spread > 25 && /semicircles/.test(lit.aria), `the wave should spread into the region behind the barrier: ${JSON.stringify(lit)}`);
  const w = await call(p, "show_demo", { demo: "ripple_tank", setup: "double_gap" });
  ok(w.setup === "double_gap" && (await p.evaluate(() => document.getElementById("tutor-demo").dataset.setup === "double_gap" && document.querySelector('.ripple-setup[data-value="double_gap"]').getAttribute("aria-checked") === "true")), "the tutor can switch the tank to two gaps");
  await p.click('.ripple-setup[data-value="single_gap"]');
  await p.evaluate(() => { const s = document.querySelector("#tutor-demo .demo-slider input"); s.value = "4"; s.dispatchEvent(new Event("input", { bubbles: true })); });
  ok(await p.evaluate(() => document.getElementById("tutor-demo").dataset.gap === "4.00" && /much wider than the wavelength/.test(document.querySelector("#tutor-demo .demo-read").textContent)), "the gap slider should widen the gap and say what that does");
  await p.click("#tutor-demo .demo-controls button");
  ok(await p.evaluate(() => document.getElementById("tutor-demo").dataset.playing === "false"), "Pause should stop the simulation");
  await p.click("#tutor-demo .demo-top button");
  ok(await p.evaluate(() => !document.getElementById("tutor-demo")), "Back to the board closes it");
});

await test("2c. simulations: field lines for charges, a projectile on the real equations, and gas pressure measured from wall hits", async () => {
  const shot = async (name) => { if (process.env.SHOT) await (await p.$("#tutor-demo")).screenshot({ path: process.env.SHOT.replace(".png", `-${name}.png`) }); };
  // Electric field: lines are traced, the test charge feels a force, and between plates the field is the same everywhere.
  const f = await call(p, "show_demo", { demo: "electric_field", setup: "dipole" });
  ok(f.ok && f.setup === "dipole" && (await p.evaluate(() => Number(document.getElementById("tutor-demo").dataset.lines))) >= 10, `a dipole should have field lines: ${JSON.stringify(f).slice(0, 200)}`);
  await p.waitForTimeout(600); await shot("field");
  await call(p, "show_demo", { demo: "electric_field", setup: "plates" });
  const force = () => p.evaluate(() => Number(document.getElementById("tutor-demo").dataset.force));
  const f1 = await force();
  const box = await (await p.$("#tutor-demo .sim-canvas")).boundingBox(), px = (x, y) => [box.x + (x / 720) * box.width, box.y + (y / 440) * box.height];
  await p.mouse.move(...px(360, 230)); await p.mouse.down(); await p.mouse.move(...px(300, 255), { steps: 5 }); await p.mouse.up();
  const f2 = await force();
  ok(f1 > 0 && Math.abs(f2 - f1) / f1 < 0.12 && (await p.evaluate(() => /down/.test(document.querySelector("#tutor-demo .demo-read").textContent))), `between the plates the force should be the same and point from + to −: ${f1} vs ${f2}`);
  await shot("plates");
  // Projectile: 20 m/s at 45° on level ground lands v² sin 2θ / g = 40.8 m away.
  const pr = await call(p, "show_demo", { demo: "projectile", speed_ms: 20, angle_deg: 45, height_m: 0 });
  ok(pr.ok && Math.abs(pr.computed.range_m - 400 / 9.8) < 0.02 && Math.abs(pr.computed.flight_time_s - (2 * 20 * Math.SQRT1_2) / 9.8) < 0.01 && Math.abs(pr.computed.max_height_m - 200 / (2 * 9.8)) < 0.02, JSON.stringify(pr.computed));
  await call(p, "show_demo", { demo: "projectile", launch: true });
  await p.waitForFunction(() => document.getElementById("tutor-demo").dataset.state === "landed", null, { timeout: 10000 });
  ok(await p.evaluate(() => /range 40\.8 m/.test(document.querySelector("#tutor-demo .demo-read").textContent)), "after landing it should say how far it went");
  await shot("projectile");
  const moon = await call(p, "show_demo", { demo: "projectile", planet: "moon" });
  ok(Math.abs(moon.computed.range_m - 400 / 1.62) < 0.05, "on the Moon the same launch goes 6 times as far");
  // Gas: the pressure measured from wall hits agrees with the gas law, and halving the volume doubles it.
  await call(p, "show_demo", { demo: "gas_particles", particles: 100, temperature_k: 300, volume_l: 20 });
  await p.waitForTimeout(4500);
  const g1 = await p.evaluate(() => ({ P: Number(document.getElementById("tutor-demo").dataset.pressure), theory: Number(document.getElementById("tutor-demo").dataset.theory) }));
  ok(g1.theory === 101 && Math.abs(g1.P - 101) / 101 < 0.25, `the measured pressure should be near 101 kPa: ${JSON.stringify(g1)}`);
  await shot("gas");
  await call(p, "show_demo", { demo: "gas_particles", volume_l: 10 });
  await p.waitForTimeout(4500);
  const g2 = await p.evaluate(() => Number(document.getElementById("tutor-demo").dataset.pressure));
  ok(Math.abs(g2 - 202) / 202 < 0.25 && g2 > g1.P * 1.5, `halving the volume should about double the pressure: ${g1.P} then ${g2}`);
  await p.click("#tutor-demo .demo-top button");
  ok(await p.evaluate(() => !document.getElementById("tutor-demo")), "Back to the board closes it");
});

await test("2d. light through slits: one engine, driven by settings, gives the fringe spacing, dark bands and grating orders the equations give", async () => {
  const shot = async (name) => { if (process.env.SHOT) await (await p.$("#tutor-demo")).screenshot({ path: process.env.SHOT.replace(".png", `-${name}.png`) }); };
  const near = (a, b, tol) => Math.abs(a - b) <= tol, data = () => p.evaluate(() => ({ ...document.getElementById("tutor-demo").dataset }));
  // Young's double slit: 650 nm, slits 0.25 mm apart, screen 2 m away: Δy = λL/d = 5.2 mm
  const d1 = await call(p, "show_demo", { demo: "light_interference", setup: "double_slit", wavelength_nm: 650, slit_spacing_mm: 0.25, slit_width_um: 40, screen_distance_m: 2 });
  ok(d1.ok && d1.demo === "light_interference" && near(d1.computed.fringe_spacing_mm, (650e-9 * 2) / 0.25e-3 * 1000, 0.01) && near(d1.computed.first_dark_fringe_mm, 2.6, 0.01), JSON.stringify(d1.computed));
  ok(/5\.2 mm apart/.test(d1.on_screen) && /Δy = λL\/d/.test(d1.on_screen), d1.on_screen);
  // the drawing itself: bright at the centre, dark half a fringe out, bright again one fringe out
  const bright = (mm) => p.evaluate((mm) => { const c = document.querySelector("#tutor-demo .sim-canvas"), k = c.width / 720, x = Math.round((56 + ((mm / 1000 + 0.04) / 0.08) * 644) * k), px = c.getContext("2d").getImageData(x, Math.round(296 * k), 1, 1).data; return px[0] + px[1] + px[2]; }, mm);
  const [b0, bHalf, b1] = [await bright(0), await bright(2.6), await bright(5.2)];
  ok(b0 > 200 && bHalf < 40 && b1 > 150, `centre ${b0}, first dark ${bHalf}, first bright ${b1}`);
  ok((await data()).colour === "rgb(255, 0, 0)", "650 nm light should be drawn red");
  await shot("double");
  // it changes in place: halving the spacing doubles the fringe spacing; shorter wavelength shrinks it and changes the colour
  const d2 = await call(p, "show_demo", { demo: "light_interference", slit_spacing_mm: 0.5 });
  ok(near(d2.computed.fringe_spacing_mm, 2.6, 0.01) && d2.computed.slit_spacing_mm === 0.5 && (await p.$$("#tutor-demo")).length === 1, JSON.stringify(d2.computed));
  const d3 = await call(p, "show_demo", { demo: "light_interference", wavelength_nm: 450 });
  ok(near(d3.computed.fringe_spacing_mm, 1.8, 0.01) && /blue/.test(d3.on_screen), d3.on_screen);
  // a fringe that lands on a dark band of one slit's own pattern is reported missing: d = 4a loses order 4
  const miss = await call(p, "show_demo", { demo: "light_interference", slit_spacing_mm: 0.2, slit_width_um: 50 });
  ok(miss.computed.missing_orders[0] === 4 && miss.computed.bright_fringes_inside_central_envelope === 7, JSON.stringify(miss.computed));
  // Single slit: a = 100 µm, 600 nm, 1.5 m: first dark band at λL/a = 9 mm
  const s1 = await call(p, "show_demo", { demo: "light_interference", setup: "single_slit", wavelength_nm: 600, slit_width_um: 100, screen_distance_m: 1.5 });
  ok(near(s1.computed.first_minimum_mm, 9, 0.01) && near(s1.computed.central_maximum_width_mm, 18, 0.02) && /a sin θ = λ/.test(s1.on_screen), JSON.stringify(s1.computed));
  ok((await bright(9)) < 25 && (await bright(0)) > 200, "the first dark band should be dark and the centre bright");
  const vis = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#tutor-demo .demo-slider")].map((l) => [l.querySelector("input").getAttribute("aria-label"), !l.hidden])));
  ok(vis["Slit width"] && !vis["Slit spacing"] && !vis["Lines per mm"] && vis.Wavelength && vis["Screen distance"], JSON.stringify(vis));
  await shot("single");
  // the student's own slider drives the same engine: a narrower slit spreads the pattern
  await p.evaluate(() => { const i = document.querySelector('#tutor-demo input[aria-label="Slit width"]'); i.value = "50"; i.dispatchEvent(new Event("input", { bubbles: true })); });
  ok(near(Number((await data()).firstMin), 18, 0.02), `halving the slit width should double the spread: ${(await data()).firstMin}`);
  // pointing at the screen reads that spot
  const box = await (await p.$("#tutor-demo .sim-canvas")).boundingBox();
  await p.mouse.move(box.x + ((56 + 644 * 0.75) / 720) * box.width, box.y + box.height * 0.5);
  ok(await p.evaluate(() => /At 20 mm .*brightness \d+% of the centre.*path differs by 1\.11 λ/.test(document.querySelector("#tutor-demo .demo-read").textContent)), await p.evaluate(() => document.querySelector("#tutor-demo .demo-read").textContent));
  await p.mouse.move(5, 5);
  // Grating: 600 lines/mm and 500 nm: sin θ = mλ/d = 0.3m, so 17.46° and 36.87°, and no fourth order
  const g = await call(p, "show_demo", { demo: "light_interference", setup: "grating", wavelength_nm: 500, lines_per_mm: 600, slits: 12, screen_distance_m: 1 });
  ok(g.computed.highest_order === 3 && near(g.computed.orders[0].angle_deg, 17.46, 0.01) && near(g.computed.orders[1].angle_deg, 36.87, 0.01) && near(g.computed.orders[0].position_m, Math.tan(Math.asin(0.3)), 0.002) && g.computed.orders.length === 3, JSON.stringify(g.computed));
  ok(/d sin θ = mλ/.test(g.on_screen), g.on_screen);
  await shot("grating");
  // settings outside the engine's range are clamped and the true values reported, never drawn wrong
  const odd = await call(p, "show_demo", { demo: "light_interference", setup: "double_slit", wavelength_nm: 5000, slit_spacing_mm: 0, screen_distance_m: 99 });
  ok(odd.computed.wavelength_nm === 700 && odd.computed.slit_spacing_mm === 0.05 && odd.computed.screen_distance_m === 3 && /use the numbers in computed/.test(odd.note), JSON.stringify(odd.computed));
  ok(!errors.length, `errors in the page: ${errors.join(" | ")}`);
});

await test("2d. board diagrams move where it is true: current round a circuit, light along a ray, along field lines", async () => {
  await call(p, "new_page", { title: "Moving diagrams" });
  const c = await call(p, "draw_diagram", { kind: "circuit", voltage: 12, layout: "R1=4 + R2=2" });
  ok(c.ok, JSON.stringify(c).slice(0, 200));
  await p.waitForFunction(() => [...document.querySelectorAll('.board-checked[data-kind="circuit"] .board-flow')].some((n) => n.style.visibility !== "hidden"), null, { timeout: 40000 }); // the board reveals it at speaking pace
  const anim = await p.evaluate(() => getComputedStyle(document.querySelector('.board-checked[data-kind="circuit"] .board-flow')).animationName);
  ok(anim === "board-flow", `the current should flow: ${anim}`);
  if (process.env.SHOT) { await p.waitForTimeout(400); await (await p.$('.board-checked[data-kind="circuit"]')).screenshot({ path: process.env.SHOT.replace(".png", "-circuit.png") }); }
  const r = await call(p, "draw_diagram", { kind: "ray", optic: "refraction", incident_deg: 40, n1: 1, n2: 1.5 });
  ok(r.ok, JSON.stringify(r).slice(0, 200));
  await p.waitForFunction(() => document.querySelectorAll('.board-checked[data-kind="ray"] .board-flow').length === 2, null, { timeout: 40000 });
});

await test("2e. a curve that moves grows out of the old one, and the new equilibrium slides there", async () => {
  await call(p, "new_page", { title: "A tax" });
  // watch the board: a moving line changes its shape frame by frame; a moving point is shifted, then let go
  await p.evaluate(() => { window.__moves = { d: new Map(), slid: 0 }; window.__mo = new MutationObserver((ms) => { for (const m of ms) { if (m.attributeName === "d") window.__moves.d.set(m.target, (window.__moves.d.get(m.target) || 0) + 1); if (m.attributeName === "transform" && m.target.tagName === "g" && m.target.getAttribute("transform")) window.__moves.slid++; } }); window.__mo.observe(document.getElementById("tutor-board"), { attributes: true, subtree: true, attributeFilter: ["d", "transform"] }); window.tutor.state.connected = false; window.tutor.board.speed = 1; });
  const r = await call(p, "draw_diagram", { kind: "market", demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, tax: 2 });
  ok(r.ok && r.computed.tax_revenue === 60, JSON.stringify(r).slice(0, 200));
  await p.waitForFunction((id) => window.tutor.figures.get(id)?.state === "published", r.id, { timeout: 40000 });
  const m = await p.evaluate(() => { window.__mo.disconnect(); window.tutor.state.connected = true; window.tutor.board.speed = 40; return { frames: Math.max(0, ...window.__moves.d.values()), slid: window.__moves.slid, left: document.querySelectorAll('.board-checked[data-kind="market"] g[transform]').length }; });
  ok(m.frames >= 5 && m.slid >= 1 && m.left === 0, `S + tax should glide up out of S and the equilibrium slide, then settle: ${JSON.stringify(m)}`);
});

await test("2f. naming something on the board points at it as it is said", async () => {
  await p.evaluate(() => { T.emit("student-text", "ok"); T.emit("tutor-text", "Now look at the supply curve. "); });
  await p.waitForFunction(() => document.querySelector("#tutor-board .board-pointer.is-on") && document.querySelector('.board-checked[data-kind="market"] path.is-pointed') && document.querySelector(".board-hl"), null, { timeout: 5000 });
  const where = await p.evaluate(() => { const pt = document.querySelector('.board-checked[data-kind="market"] path.is-pointed'); return pt.getAttribute("stroke"); });
  ok(/mr|red/.test(where), `the supply line (red) should glow: ${where}`);
  // a name said again straight away doesn't flash again; an unrelated sentence points at nothing
  await p.waitForTimeout(2800);
  await p.evaluate(() => T.emit("tutor-text", "Take a breath and think about it. "));
  await p.waitForTimeout(300);
  ok(await p.evaluate(() => !document.querySelector("#tutor-board .board-pointer.is-on")), "nothing named, nothing pointed at");
  await p.evaluate(() => T.emit("turn-complete"));
});

await test("2g. the board assistant draws what the tutor explains without drawing, and the tutor's own drawing takes its place", async () => {
  await call(p, "new_page", { title: "Markets" });
  await p.evaluate(() => { Object.assign(window.tutor.assist, { last: 0, count: 0, busy: false, fig: null }); window.tutor.state.turn = null; T.sent.length = 0; T.emit("student-text", "How does a price get set?"); T.emit("tutor-text", "Think about the market for coffee. Buyers want less when the price is high, so demand slopes down. Sellers offer more when the price is high, so supply slopes up, and the market settles where they meet. "); });
  await p.waitForFunction(() => [...window.tutor.figures.values()].some((f) => f.by === "assistant" && f.kind === "market"), null, { timeout: 20000 });
  await p.evaluate(() => T.emit("turn-complete")); // the voice stops, so the drawing finishes
  await p.waitForFunction(() => [...window.tutor.figures.values()].some((f) => f.by === "assistant" && f.state === "published"), null, { timeout: 40000 });
  const a = await p.evaluate(() => { const f = [...window.tutor.figures.values()].find((x) => x.by === "assistant"); return { id: f.id, n: window.tutor.figures.size }; });
  await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !T.sent.some((x) => /did not call any tool|You answered without doing it/.test(x))), "the assistant's drawing counts: the tutor isn't nagged for a missing diagram");
  const r = await call(p, "draw_diagram", { kind: "market", demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, tax: 2, title: "A tax on coffee" });
  const after = await p.evaluate(() => ({ n: window.tutor.figures.size, by: [...window.tutor.figures.values()].filter((f) => f.by === "assistant").length }));
  ok(r.ok && r.id === a.id && r.replaced && after.n === a.n && after.by === 0, `the tutor's diagram should replace the assistant's, not sit beside it: ${JSON.stringify({ r: { ok: r.ok, id: r.id, replaced: r.replaced }, a, after })}`);
  // chatting never calls up a drawing
  const calls = await p.evaluate(() => { Object.assign(window.tutor.assist, { last: 0, fig: null }); window.tutor.state.turn = null; T.emit("tutor-text", "Great work today. You've been really focused, and I think you're ready for the quiz on Friday. Let me know how it goes! "); return window.tutor.assist.count; });
  await p.waitForTimeout(3000);
  ok(await p.evaluate((n) => [...window.tutor.figures.values()].filter((f) => f.by === "assistant").length === 0 && window.tutor.assist.count >= n, calls), "small talk draws nothing");
  await p.evaluate(() => { clearTimeout(window.tutor.assist.wait); Object.assign(window.tutor.assist, { said: "", fig: null, last: Date.now() + 3600e3 }); T.emit("turn-complete"); }); // keep the assistant out of the later tests
});

await test("10. drawing instructions read aloud never reach the chat, and the tutor is told to use the tool", async () => {
  await p.evaluate(() => { T.sent.length = 0; T.emit("student-text", "Tell me about vectors."); T.emit("tutor-text", 'Sure, a vector has a size and a direction. x=5. y=15. shape="arrow" color="blue" x2=40 y2=30. '); T.emit("tutor-text", 'draw_sketch(title="Vectors") {"shape": "box", "x": 10, "y": 20} <svg><path d="M0 0"/></svg> It shows the two vectors.'); });
  const shown = await p.evaluate(() => [...document.querySelectorAll(".t-msg.tutor .t-body")].at(-1).textContent);
  ok(!/shape|color=|x2|y2|x=5|y=15|draw_sketch|svg|path|\{|"/.test(shown) && /a size and a direction/.test(shown) && /It shows the two vectors/.test(shown), `the chat shows: ${shown}`);
  await p.evaluate(() => T.emit("turn-complete"));
  const told = await p.evaluate(() => T.sent.at(-1) || "");
  ok(/not there|read drawing instructions out loud/.test(told) && /Call draw_diagram/.test(told), `the tutor should be told: ${told}`);
  ok(await p.evaluate(() => { const c = window.tutor.cleanSpeech; return c("So x = 5 and y = 15, which means the slope is 3.").text === "So x = 5 and y = 15, which means the slope is 3." && !c("The vector a = [2, 5] has magnitude 5.39.").leaked; }), "ordinary maths must not be stripped from speech");
});

await test("Part 1. a promise with no action is caught: one firm reminder, then an honest note, never silence", async () => {
  // (the app's own rescue is switched off here; tests/practice.mjs covers it making the question itself)
  await p.evaluate(() => { window.tutor.state.rescues = 8; T.sent.length = 0; T.emit("student-text", "Give me a practice question with a visual example."); T.emit("tutor-text", "I'm preparing a practice question for you. "); T.emit("turn-complete"); });
  let told = await p.evaluate(() => T.sent.slice());
  ok(told.length === 1 && /heard nothing from you/.test(told[0]) && /Call pose_problem now/.test(told[0]) && /before you say a single word/.test(told[0]), `first time: ${told}`);
  ok(!(await p.evaluate(() => document.getElementById("tutor-chat").innerText)).includes("I'm preparing a practice question"), "the student must not hear about a question that isn't there");
  await p.evaluate(() => { T.emit("tutor-text", "Sorry about that, it should be there now. "); T.emit("turn-complete"); });
  const note = await p.evaluate(() => ({ sent: T.sent.length, note: [...document.querySelectorAll(".t-note.err")].at(-1)?.textContent || "" }));
  ok(note.sent === 2 && /Help them in words/.test(await p.evaluate(() => T.sent.at(-1))) && /didn't, so nothing was added/.test(note.note), `second time the student is told plainly: ${JSON.stringify(note)}`);
  await p.evaluate(() => { window.tutor.state.rescues = 0; });
  // when the tool is called, nothing is flagged
  await p.evaluate(() => { T.sent.length = 0; T.emit("student-text", "Give me a practice question."); T.emit("tool-calls", [{ id: "x", name: "pose_problem", args: { topic: "Algebra", question: "Solve x + 2 = 9.", answer: "x = 7", steps: ["x = 9 − 2", "x = 7"] } }]); T.emit("tutor-text", "Here's a practice question for you. "); T.emit("turn-complete"); });
  ok(await p.evaluate(() => T.sent.length === 0), "a kept promise must not be nagged");
  // a drawing the app turned away isn't on the board, so "here's the diagram" after it is still a broken promise
  await p.evaluate(() => { window.tutor.state.rescues = 8; T.sent.length = 0; T.emit("student-text", "Can you draw it?"); T.emit("tool-calls", [{ id: "y", name: "draw_scene", args: { title: "Ripples", characters: [] } }]); T.emit("tutor-text", "Here's a diagram of the ripples. "); T.emit("turn-complete"); });
  ok(await p.evaluate(() => T.sent.length === 1 && /Call draw_diagram/.test(T.sent[0])), `a refused drawing doesn't count as drawn: ${await p.evaluate(() => T.sent)}`);
  await p.evaluate(() => { window.tutor.state.turn = null; window.tutor.state.rescues = 0; });
  await p.evaluate(() => { T.sent.length = 0; T.emit("student-text", "What is the capital of France?"); T.emit("tutor-text", "Paris. "); T.emit("turn-complete"); });
  ok(await p.evaluate(() => T.sent.length === 0), "an ordinary answer must not be nagged");
});

await test("12. 'the diagram does not match the question': the tutor sees what is really on the board and replaces it in place", async () => {
  const figsBefore = await p.evaluate(() => document.querySelectorAll("#tutor-board .board-checked").length);
  const posed = await call(p, "pose_problem", { topic: "Adding vectors", question: "Add a = [2, 5] and b = [4, -1].", diagram_json: JSON.stringify(vectors), replace_current: true });
  await p.evaluate(() => T.emit("turn-complete"));
  await p.waitForFunction(() => [...window.tutor.figures.values()].at(-1).state === "published", null, { timeout: 15000 });
  await p.evaluate(() => { T.sent.length = 0; T.emit("student-text", "The diagram does not match the question."); T.emit("tutor-text", "Let me look. "); T.emit("turn-complete"); });
  ok(await p.evaluate(() => /Call check_board/.test(T.sent.at(-1))), "the tutor should be sent to check_board");
  const seen = await call(p, "check_board", {});
  ok(seen.current_problem.question === "Add a = [2, 5] and b = [4, -1]." && seen.current_problem.computed.resultant.components === "[6, 4]" && seen.figures.at(-1).state === "published" && seen.figures.at(-1).values_it_was_drawn_from.vectors[1].components.join() === "4,-1", JSON.stringify(seen).slice(0, 300));
  const wrong = await call(p, "replace_diagram", { id: posed.problem_id && seen.current_problem.diagram_id, spec_json: JSON.stringify({ kind: "vectors", vectors: [{ label: "a", components: [2, 5] }, { label: "b", components: [4, 1] }] }) });
  ok(wrong.replaced === false && /\[4, 1\] is not in the question/.test(wrong.problems[0]), "a replacement that still mismatches must be refused");
  const fixed = await call(p, "replace_diagram", { id: seen.current_problem.diagram_id, spec_json: JSON.stringify({ ...vectors, method: "parallelogram" }) });
  ok(fixed.replaced && fixed.computed.resultant.components === "[6, 4]", JSON.stringify(fixed).slice(0, 200));
  await p.evaluate(() => T.emit("turn-complete"));
  await p.waitForFunction((n) => { const g = [...document.querySelectorAll("#tutor-board .board-checked")]; return g.length === n + 1 && g.every((x) => x.dataset.state === "published") && g.some((x) => x.textContent.includes("a = [2, 5]") && x.textContent.includes("b = [4, −1]") && !x.textContent.includes("6, 4")); }, figsBefore, { timeout: 15000 });
  ok(await p.evaluate(() => window.tutor.figures.get([...window.tutor.figures.keys()].at(-1)).state === "published"), "the replacement should be recorded as published");
});

await test("11 (and Parts 5, 7). a diagram is built whole and hidden, then drawn step by step as each sentence is spoken", async () => {
  await p.evaluate(() => { window.tutor.board.speed = 5; T.emit("student-text", "Explain vector addition step by step."); });
  const r = await call(p, "draw_diagram", { kind: "vectors", title: "Tip to tail", vectors: [{ label: "a", components: [3, 4] }, { label: "b", components: [5, -2] }] });
  ok(r.ok && /step by step as you speak/.test(r.state), JSON.stringify(r).slice(0, 160));
  await p.evaluate(() => { window.G = () => [...document.querySelectorAll("#tutor-board .board-checked")].find((g) => [...g.children].some((k) => k.textContent === "a + b = [8, 2]")); });
  await p.waitForFunction(() => window.G()?.dataset.step === "1", null, { timeout: 15000 });
  const staged = await p.evaluate(() => { const g = window.G(), kids = [...g.children]; return { state: g.dataset.state, total: kids.length, hidden: kids.filter((k) => k.style.visibility === "hidden").length, hasResultant: kids.some((k) => k.textContent === "a + b = [8, 2]"), resultantHidden: kids.find((k) => k.textContent === "a + b = [8, 2]")?.style.visibility === "hidden", chip: [...document.querySelectorAll(".t-trace")].some((c) => c.textContent.includes("Tip to tail")) }; });
  ok(staged.state === "drawing" && staged.hasResultant && staged.resultantHidden && staged.hidden > staged.total * 0.3 && !staged.chip, `the whole diagram should exist, mostly hidden, and not be announced yet: ${JSON.stringify(staged)}`);
  await p.waitForTimeout(900);
  ok(await p.evaluate(() => window.G().dataset.step === "1"), "with the tutor silent, the drawing should wait");
  const steps = [];
  for (const line of ["First, vector a goes from the origin. ", "Now b starts where a ended. ", "The resultant runs from the first tail to the last tip. "]) {
    await p.evaluate((line) => T.emit("tutor-text", line), line);
    await p.waitForTimeout(1100);
    steps.push(await p.evaluate(() => Number(window.G().dataset.step)));
  }
  ok(steps[0] === 2 && steps[1] === 3 && steps[2] === 4, `one step per sentence, got ${steps}`);
  // pause holds it; resume and the end of the turn finish it
  await p.click("#tutor-pause");
  await p.evaluate(() => T.emit("tutor-text", "And one more thing. ")); await p.waitForTimeout(600);
  ok(await p.evaluate(() => Number(window.G().dataset.step) === 4 && document.getElementById("tutor-pause").getAttribute("aria-pressed") === "true"), "Pause should hold the drawing");
  await p.click("#tutor-pause");
  await p.evaluate(() => T.emit("turn-complete"));
  await p.waitForFunction(() => window.G().dataset.state === "published", null, { timeout: 15000 });
  const done = await p.evaluate(() => { const g = window.G(); return { hidden: [...g.children].filter((k) => k.style.visibility === "hidden").length, chip: [...document.querySelectorAll(".t-trace")].some((c) => c.textContent.includes("Tip to tail")), text: [...g.querySelectorAll("text")].map((t) => t.textContent) }; });
  ok(done.hidden === 0 && done.chip && done.text.includes("a + b = [8, 2]") && done.text.includes("(8, 2)"), `finished: ${JSON.stringify(done).slice(0, 200)}`);
  // replay draws it again; an interruption finishes whatever is mid-draw at once
  await p.click("#tutor-replay");
  await p.waitForFunction(() => window.G().dataset.state === "drawing", null, { timeout: 5000 });
  await p.waitForFunction(() => window.G().dataset.state === "published", null, { timeout: 20000 });
  await call(p, "draw_diagram", { kind: "superposition", interference: "constructive" });
  await p.waitForFunction(() => [...document.querySelectorAll("#tutor-board .board-checked")].at(-1).dataset.kind === "superposition");
  await p.evaluate(() => T.emit("interrupted"));
  await p.waitForFunction(() => { const g = [...document.querySelectorAll("#tutor-board .board-checked")].at(-1); return g.dataset.state === "published" && ![...g.children].some((k) => k.style.visibility === "hidden"); }, null, { timeout: 4000 });
  await p.evaluate(() => { window.tutor.board.speed = 40; });
});

await test("Part 5. a drawing that fails while being made leaves nothing behind and is reported, not announced", async () => {
  const before = await p.evaluate(() => document.querySelectorAll("#tutor-board .board-checked").length);
  await p.evaluate(() => { T.sent.length = 0; const real = window.diagrams.build("triangle", { sides: [3, 4, 5] }); real.items.push({ t: "line", pts: [[0, 0], [9000, 9000]], w: 3 }); window.tutor.board.diagram("checked", { title: "Broken on purpose", _built: real }); });
  await p.waitForFunction(() => /could not be made/.test([...document.querySelectorAll(".t-note.err")].at(-1)?.textContent || ""), null, { timeout: 15000 });
  const after = await p.evaluate(() => ({ figs: document.querySelectorAll("#tutor-board .board-checked").length, chip: [...document.querySelectorAll(".t-trace")].some((c) => c.textContent.includes("Broken on purpose")), told: T.sent.at(-1) || "", state: [...window.tutor.figures.values()].at(-1).state }));
  ok(after.figs === before && !after.chip && /NOTHING is on the board/.test(after.told) && after.state === "failed", JSON.stringify(after).slice(0, 260));
  const still = await call(p, "draw_diagram", { kind: "triangle", sides: [3, 4, 5] });
  ok(still.ok, "one failed drawing must not stop the next");
});

await test("4, 5, 6. single-slit diffraction and interference are drawn from the physics", async () => {
  const d = await p.evaluate(() => { const b = window.diagrams.build("diffraction", {}); const lines = b.items.filter((i) => i.t === "line" && i.c === "blue"), bar = b.items.filter((i) => i.t === "line" && i.w === 9), bx = bar[0].pts[0][0]; const straight = lines.filter((l) => l.pts.length === 2), arcs = lines.filter((l) => l.pts.length > 2); const cx = bx, cy = (bar[0].pts[1][1] + bar[1].pts[0][1]) / 2, radii = arcs.map((a) => Math.hypot(a.pts[0][0] - cx, a.pts[0][1] - cy)).sort((x, y) => x - y), xs = straight.map((l) => l.pts[0][0]).sort((x, y) => x - y); return { ok: b.ok, straight: straight.length, vertical: straight.every((l) => l.pts[0][0] === l.pts[1][0] && l.pts[0][0] < bx), gapIn: [...new Set(xs.slice(1).map((x, i) => Math.round(x - xs[i])))], arcs: arcs.length, circular: arcs.every((a) => { const r = Math.hypot(a.pts[0][0] - cx, a.pts[0][1] - cy); return a.pts.every((q) => Math.abs(Math.hypot(q[0] - cx, q[1] - cy) - r) < 0.01 && q[0] >= bx - 0.01); }), gapOut: [...new Set(radii.slice(1).map((r, i) => Math.round(r - radii[i])))], bars: bar.length, slit: bar[1].pts[0][1] - bar[0].pts[1][1], scale: b.scale }; });
  ok(d.ok && d.straight >= 5 && d.vertical && d.arcs >= 5 && d.circular && d.bars === 2 && d.slit > 0 && d.slit < 30, `diffraction: ${JSON.stringify(d)}`);
  ok(d.gapIn.length === 1 && d.gapOut.length === 1 && d.gapIn[0] === d.gapOut[0], `the wavefront spacing must be one wavelength before and after the slit: ${d.gapIn} / ${d.gapOut}`);
  const waves = await p.evaluate(() => { const run = (spec) => { const b = window.diagrams.build("superposition", spec), c = (col) => b.items.find((i) => i.t === "line" && i.c === col && i.pts.length === 201).pts, [A, B, R] = [c("blue"), c("red"), c("purple")], y = (pts) => { const mid = (Math.max(...pts.map((q) => q[1])) + Math.min(...pts.map((q) => q[1]))) / 2; return pts.map((q) => mid - q[1]); }, amp = (pts) => (Math.max(...pts.map((q) => q[1])) - Math.min(...pts.map((q) => q[1]))) / 2; const ya = y(A), yb = y(B), yr = y(R); return { facts: b.facts, ampA: amp(A), ampB: amp(B), ampR: amp(R), sum: ya.every((v, i) => Math.abs(v + yb[i] - yr[i]) < 0.6 || amp(R) < 0.5), sameX: A.every((q, i) => q[0] === B[i][0] && q[0] === R[i][0]), peakTogether: Math.abs(ya.indexOf(Math.max(...ya)) - yb.indexOf(Math.max(...yb))), peakOpposite: Math.abs(ya.indexOf(Math.max(...ya)) - yb.indexOf(Math.min(...yb))), flat: R.every((q) => Math.abs(q[1] - R[0][1]) < 1e-6) }; }; return { con: run({ interference: "constructive" }), des: run({ interference: "destructive" }), uneq: run({ amplitude_a: 3, amplitude_b: 1, phase_difference_deg: 180 }) }; });
  ok(waves.con.facts.resultant_amplitude === 2 && Math.abs(waves.con.ampR / waves.con.ampA - 2) < 0.01 && waves.con.peakTogether === 0 && waves.con.sum && waves.con.sameX, `constructive: ${JSON.stringify(waves.con).slice(0, 260)}`);
  ok(waves.des.facts.resultant_amplitude === 0 && waves.des.flat && waves.des.peakOpposite === 0 && Math.abs(waves.des.ampA - waves.des.ampB) < 0.01, `destructive: ${JSON.stringify(waves.des).slice(0, 260)}`);
  ok(waves.uneq.facts.resultant_amplitude === 2 && !waves.uneq.flat && /partial/.test(waves.uneq.facts.interference) && Math.abs(waves.uneq.ampR / waves.uneq.ampA - 2 / 3) < 0.01 && waves.uneq.sum, `unequal amplitudes must leave a wave: ${JSON.stringify(waves.uneq).slice(0, 260)}`);
  const demo = await call(p, "show_demo", { demo: "superposition" });
  await p.evaluate(() => { const s = document.querySelector("#tutor-demo .demo-slider input"); s.value = "180"; s.dispatchEvent(new Event("input", { bubbles: true })); });
  ok(demo.ok && (await p.evaluate(() => /180° out of step\. Resultant amplitude 0\.00/.test(document.querySelector("#tutor-demo .demo-read").textContent) && document.querySelectorAll("#tutor-demo .demo-curve").length === 3)), "the phase slider should give complete cancellation at 180°");
  await p.click("#tutor-demo .demo-top button");
});

await test("7, 8, 9. an unexpected topic, the Lewis structure of water, and photosynthesis", async () => {
  const mem = { kind: "concept_map", layout: "sequence", title: "How memory works", nodes: [{ id: "s", label: "Sensory memory", note: "lasts under a second" }, { id: "st", label: "Short-term memory", note: "about 7 items, 20 seconds" }, { id: "lt", label: "Long-term memory", note: "very large, long lasting" }], links: [{ from: "s", to: "st", label: "attention" }, { from: "st", to: "lt", label: "encoding" }, { from: "lt", to: "st", label: "retrieval" }, { from: "st", to: "st", label: "rehearsal" }] };
  const m = await call(p, "draw_diagram", mem);
  ok(m.ok && m.computed.order.join(" > ") === "Sensory memory > Short-term memory > Long-term memory" && m.computed.links.includes("Long-term memory → Short-term memory (retrieval)") && /not whether the science is right/.test(m.shown_as), JSON.stringify(m.computed));
  const geo = await p.evaluate((mem) => { const b = window.diagrams.build("concept_map", mem), at = (s) => b.items.find((i) => i.t === "text" && i.s === s), fwd = b.items.filter((i) => i.t === "arrow" && i.c === "#d9781f"), back = b.items.filter((i) => i.t === "line" && i.arrowEnd && i.dash); return { order: at("Sensory memory").x < at("Short-term memory").x && at("Short-term memory").x < at("Long-term memory").x, fwd: fwd.length === 2 && fwd.every((a) => a.x2 > a.x1), back: back.length === 1 && back[0].pts.at(-1)[0] < back[0].pts[0][0], labels: ["attention", "encoding", "retrieval", "rehearsal"].every((s) => at(s)) }; }, mem);
  ok(geo.order && geo.fwd && geo.back && geo.labels, `memory model drawn wrongly: ${JSON.stringify(geo)}`);
  const orphan = await call(p, "draw_diagram", { kind: "concept_map", layout: "sequence", nodes: [{ id: "a", label: "Encoding" }, { id: "b", label: "Storage" }, { id: "c", label: "Retrieval" }], links: [{ from: "a", to: "b" }] });
  ok(orphan.ok === false && /"Retrieval" is not linked/.test(orphan.problems[0]), "a box joined to nothing must be refused");
  const invented = await call(p, "draw_diagram", { kind: "concept_map", layout: "sequence", nodes: [{ id: "a", label: "Encoding" }, { id: "b", label: "Storage" }], links: [{ from: "a", to: "engram" }] });
  ok(invented.ok === false && /not one of the nodes/.test(invented.problems[0]), "a link to something that isn't there must be refused");
  const water = await call(p, "draw_diagram", { kind: "molecule", atoms: [{ el: "O" }, { el: "H" }, { el: "H" }], bonds: [{ a: 1, b: 2 }, { a: 1, b: 3 }], formula: "H2O" });
  ok(water.ok && water.computed.valence_electrons === 8 && water.computed.lone_pairs[0].pairs === 2 && water.computed.shape_around_central_atom.shape === "bent", JSON.stringify(water.computed).slice(0, 200));
  const ps = await call(p, "draw_diagram", { kind: "energy_process", process: "photosynthesis" });
  ok(ps.ok && ps.computed.equation === "6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂" && ps.computed.stages[0].takes_in.join() === "light,H₂O" && ps.computed.stages[1].gives_out.join() === "glucose", JSON.stringify(ps.computed.stages));
});

await test("Part 11. a network failure is retried once before the student is told; no errors in the page", async () => {
  let hits = 0;
  await p.route("**/api/tutor", (route) => { hits++; return hits === 1 ? route.abort() : route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, correct: true, feedback: "Yes." }) }); });
  await call(p, "pose_problem", { topic: "Biology", question: "What gas do plants take in for photosynthesis?", answer: "carbon dioxide", steps: ["Plants take in carbon dioxide through their stomata.", "They use it with water and light to make glucose."] , replace_current: true });
  await p.fill(".t-problem:last-of-type input", "CO2"); await p.click(".t-problem:last-of-type button[type=submit]");
  await p.waitForFunction(() => /^Correct/.test([...document.querySelectorAll(".pq-feedback")].at(-1).textContent), null, { timeout: 10000 });
  ok(hits === 2, `the marking request should have been tried twice, was ${hits}`);
  await p.unroute("**/api/tutor");
  ok(!errors.length, `errors in the page: ${errors.slice(0, 3).join(" | ")}`);
});
await test("a reply restarted after a tool result is not heard or shown twice; a real continuation still is", async () => {
  await p.evaluate(() => { T.emit("turn-complete"); T.emit("student-text", "Teach me diffraction."); });
  const opening = "Hello, K. Let's explore how water waves bend around obstacles. I'll show you an example. ";
  const shown = () => [...document.querySelectorAll(".t-msg.tutor .t-body")].at(-1).textContent;
  await p.evaluate((o) => {
    T.emit("tutor-text", o);
    T.emit("tool-calls", [{ id: "r1", name: "new_page", args: { title: "Diffraction" } }]);
    // the model starts the whole reply over, in pieces, with its voice
    for (const piece of o.match(/.{1,12}/g)) { T.emit("audio", "AAAA"); T.emit("tutor-text", piece); }
    T.emit("tool-calls", [{ id: "r2", name: "write", args: { text: "Waves spread out through a gap" } }]);
    T.emit("tutor-text", "Notice how the straight waves spread out into semicircles. ");
  }, opening);
  await p.waitForTimeout(1500);
  const text = await p.evaluate(shown);
  ok(text.split("Hello, K").length === 2 && /semicircles/.test(text), `the opening should be shown once, then the new part: ${text}`);
  await p.evaluate(() => T.emit("turn-complete"));
});

await p.context().close();

p = await page(390, 844);
await test("on a phone: the problem, its diagram and the demonstration fit the screen", async () => {
  await call(p, "pose_problem", { topic: "Adding vectors", question: "Add a = [2, 5] and b = [4, -1].", diagram_json: JSON.stringify(vectors) });
  await p.evaluate(() => T.emit("turn-complete")); await published(p);
  await call(p, "show_demo", { demo: "phase_shift", step: "identity" });
  const fit = await p.evaluate(() => { const b = document.getElementById("tutor-board").getBoundingClientRect(), g = document.querySelector("#tutor-board .board-checked").getBoundingClientRect(), d = document.getElementById("tutor-demo").getBoundingClientRect(), inp = getComputedStyle(document.querySelector(".t-problem input")).fontSize; return { diagram: g.left >= b.left - 1 && g.right <= b.right + 1, demo: d.left >= 0 && d.right <= innerWidth + 1 && d.width > 300 && [...document.querySelectorAll("#tutor-demo .demo-controls button, #tutor-demo .demo-slider input")].every((c) => { const r = c.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > 0 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest("#tutor-demo"); }), sideways: document.documentElement.scrollWidth > innerWidth + 1, input: inp }; });
  ok(fit.diagram && fit.demo && !fit.sideways && fit.input === "16px", JSON.stringify(fit));
  ok(!errors.length, `errors in the page: ${errors.slice(0, 3).join(" | ")}`);
});

await browser.close();
stack.stop();
console.log(failed ? `\n${failed} Atlas check(s) failed.` : "\nAll Atlas checks passed.");
process.exit(failed ? 1 : 0);
