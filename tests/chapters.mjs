// All 39 chapters of the four courses (three Ontario Grade 12 courses and IB Economics): for each one, the checked visual the app offers is built from
// its example, its numbers are compared with values worked out here by hand, and (where the chapter has a
// numeric answer) a practice version is built and searched for the answer. Then every example is drawn on the
// real whiteboard through the tutor's own tools, and a practice problem is posed in each chapter.
//   node tests/chapters.mjs            (add SHOTS=dir to save a picture of each chapter's board)
import fs from "node:fs";
import vm from "node:vm";
import { chromium } from "playwright";
import { startStack } from "./stack.mjs";

globalThis.window = globalThis;
const here = new URL("../", import.meta.url);
for (const f of ["tutor-art.js", "diagrams.js"]) vm.runInThisContext(fs.readFileSync(new URL(f, here), "utf8"));
const src = fs.readFileSync(new URL("curriculum.js", here), "utf8");
vm.runInThisContext(src.slice(src.indexOf("const COURSES = "), src.indexOf("/* ----- The picker on Learn")).replace("const COURSES", "globalThis.COURSES").replace("const CHAPTER_VISUALS", "var CHAPTER_VISUALS"));
const D = globalThis.diagrams, VIS = globalThis.CHAPTER_VISUALS, COURSES = globalThis.COURSES;

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const near = (a, b, tol = 0.01) => Math.abs(a - b) <= Math.max(tol, Math.abs(b) * 0.002);
const run = (name, fn) => { try { fn(); passed++; console.log(`PASS  ${name}`); } catch (e) { failed++; console.log(`FAIL  ${name}\n      ${String(e.message).split("\n")[0]}`); } };
const fnOf = (expr) => globalThis.tutorArt.compile(expr);
const tp = (f, x) => f.analysis.turning_points.find((q) => near(Number(q.x), x, 0.002));

// What each chapter's first visual must get right, worked out independently of the app.
// check(facts, built) throws if a number is wrong. answer(facts) is a value a practice question would ask for.
const EXPECT = {
  mhf4u: {
    1: { check: (f) => { ok(JSON.stringify(f.curves[0].x_intercepts) === "[-2,0,2]", `zeros of x³ − 4x: ${f.curves[0].x_intercepts}`); const hi = tp(f, -2 / Math.sqrt(3)), lo = tp(f, 2 / Math.sqrt(3)); ok(hi?.kind === "local maximum" && near(hi.y, 16 / (3 * Math.sqrt(3))) && lo?.kind === "local minimum" && near(lo.y, -16 / (3 * Math.sqrt(3))), `turning points: ${JSON.stringify(f.analysis.turning_points)}`); ok(!f.analysis.vertical_asymptotes.length && !f.analysis.holes.length && !f.analysis.end_behaviour.length, "a polynomial has no asymptotes or holes"); }, answer: (f) => f.analysis.turning_points[0].y },
    2: { check: (f) => { ok(JSON.stringify(f.zeros) === "[-2,1,3]" && f.intervals.map((i) => i.sign[0]).join("") === "npnp", `sign chart: ${JSON.stringify(f)}`); ok(f.solution === "−2 ≤ x ≤ 1  or  x ≥ 3", `solution: ${f.solution}`); } },
    3: { check: (f) => { ok(JSON.stringify(f.analysis.vertical_asymptotes) === "[3]" && f.analysis.end_behaviour.every((e) => e.horizontal_asymptote === "y = 2") && f.analysis.end_behaviour.length === 2 && !f.analysis.holes.length, `asymptotes of (2x + 1)/(x − 3): ${JSON.stringify(f.analysis)}`); const hole = D.build(...VIS.mhf4u[3][1].filter((_, i) => i !== 1)).facts.analysis; ok(JSON.stringify(hole.holes) === '[{"x":2,"y":4}]' && !hole.vertical_asymptotes.length && !hole.end_behaviour.length, `(x² − 4)/(x − 2) is a line with a hole at (2, 4), not an asymptote: ${JSON.stringify(hole)}`); }, answer: () => 3 },
    4: { check: (f) => { const at = (a) => f.points.find((q) => q.angle_deg === a); ok(at(30).cos === "√3/2" && at(30).sin === "1/2" && at(135).cos === "−√2/2" && at(240).sin === "−√3/2" && at(270).tan === "undefined" && at(240).radians === "4π/3", `exact values: ${JSON.stringify(f.points)}`); } },
    5: { check: (f) => { ok(f.curves[0].x_intercepts.join() === "−2π,−π,0,π,2π" && f.curves[0].highest_in_view === 1 && f.curves[1].highest_in_view === 2 && f.curves[1].lowest_in_view === -2, `sine curves: ${JSON.stringify(f.curves)}`); ok(near(fnOf("2sin(x - pi/2)")(Math.PI), 2), "2 sin(x − π/2) should peak at x = π"); } },
    6: { check: (f) => { ok(f.curves[0].y_intercept === 1 && JSON.stringify(f.curves[1].x_intercepts) === "[1]", `2ˣ crosses y at 1 and log₂ x crosses x at 1: ${JSON.stringify(f.curves)}`); ok(f.analysis.end_behaviour.length === 1 && f.analysis.end_behaviour[0].as === "x → −∞" && f.analysis.end_behaviour[0].horizontal_asymptote === "y = 0", `asymptote of 2ˣ: ${JSON.stringify(f.analysis.end_behaviour)}`); } },
    7: { check: (f) => ok(JSON.stringify(f.curves[0].x_intercepts) === "[3]" && f.curves[0].y_intercept === -7, `2ˣ = 8 at x = 3: ${JSON.stringify(f.curves[0])}`), answer: () => 3 },
    8: { check: (f) => { ok(f.curves[2].y_intercept === 1 && JSON.stringify(f.curves[2].x_intercepts) === "[-1]" && f.curves[0].y_intercept === 0 && f.curves[1].y_intercept === 1, `f, g and f(g(x)): ${JSON.stringify(f.curves)}`); ok(near(fnOf("(x + 1)^2")(2), fnOf("x^2")(fnOf("x + 1")(2))), "f(g(2)) should equal (2 + 1)²"); } },
  },
  mcv4u: {
    1: { check: (f) => ok(f.secant.average_rate_of_change === 4 && f.tangent.slope === 2 && f.tangent.point.join() === "1,1" && f.secant.to.join() === "3,9", `secant and tangent on x²: ${JSON.stringify([f.secant, f.tangent])}`), answer: (f) => f.secant.average_rate_of_change },
    2: { check: (f) => ok(tp(f, -1)?.kind === "local maximum" && near(tp(f, -1).y, 2) && tp(f, 1)?.kind === "local minimum" && near(tp(f, 1).y, -2) && f.derivative, `f′ = 3x² − 3 is zero at ±1: ${JSON.stringify(f.analysis.turning_points)}`) },
    3: { check: (f) => { ok(tp(f, -1)?.kind === "local maximum" && tp(f, 1)?.kind === "local minimum" && f.analysis.inflection_points.length === 1 && near(f.analysis.inflection_points[0].x, 0, 0.002) && near(f.analysis.inflection_points[0].y, 0, 0.002), `curve sketch of x³ − 3x: ${JSON.stringify(f.analysis)}`); const s = D.build(VIS.mcv4u[3][1][0], VIS.mcv4u[3][1][2]).facts; ok(JSON.stringify(s.zeros) === "[-1,1]" && s.intervals.map((i) => i.sign[0]).join("") === "pnp", `sign of f′: ${JSON.stringify(s)}`); }, answer: (f) => f.analysis.turning_points[0].y },
    4: { check: (f) => ok(f.analysis.turning_points.map((q) => `${q.x}:${q.y}`).join() === "−3π/2:1,−π/2:-1,π/2:1,3π/2:-1" && f.derivative, `sin x has horizontal tangents where cos x = 0: ${JSON.stringify(f.analysis.turning_points)}`) },
    5: { check: (f) => ok(f.tangent.slope === 1 && f.tangent.point.join() === "0,1" && f.curves[0].y_intercept === 1, `the tangent to eˣ at 0 has slope 1: ${JSON.stringify(f.tangent)}`), answer: (f) => f.tangent.slope },
    6: { check: (f) => ok(f.resultant.magnitude === 5 && near(f.resultant.direction_deg, 53.13, 0.05) && f.resultant.x === 3 && f.resultant.y === 4, `3 east + 4 north: ${JSON.stringify(f.resultant)}`), answer: (f) => f.resultant.magnitude },
    7: { check: (f) => { ok(f.resultant.components === "[6, 4]" && /7\.21/.test(f.resultant.magnitude) && near(f.resultant.direction_deg, 33.69, 0.05), `[2, 3] + [4, 1]: ${JSON.stringify(f.resultant)}`); const t = D.build(VIS.mcv4u[7][1][0], VIS.mcv4u[7][1][2]).facts.resultant; ok(t.components === "[3, 2, 3]" && /4\.69/.test(t.magnitude), `[1, 2, 2] + [2, 0, 1]: ${JSON.stringify(t)}`); }, answer: () => 6 },
    8: { check: (f) => { ok(f.intersections[0].point.join() === "2,3,1" && f.intersections[0].angle_to_plane_deg === 90, `(1, 2, 0) + t[1, 1, 1] meets x + y + z = 6 at (2, 3, 1): ${JSON.stringify(f.intersections)}`); const pl = D.build(VIS.mcv4u[8][1][0], VIS.mcv4u[8][1][2]).facts.line_of_intersection, P = pl.point; ok(pl.direction.join() === "1,1,-2" && near(P[0] + P[1] + P[2], 3) && near(P[0] - P[1], 0) && pl.angle_between_planes_deg === 90, `x + y + z = 3 and x − y = 0 meet along [1, 1, −2]: ${JSON.stringify(pl)}`); }, answer: (f) => f.intersections[0].point[1] },
  },
  sph4u: {
    1: { check: (f) => { ok(f.segments.map((s) => `${s.velocity_end}/${s.displacement}`).join() === "8/16,8/24,0/8" && f.total_displacement === 48 && f.final_velocity === 0, `motion in three stages: ${JSON.stringify(f)}`); const pr = D.build(VIS.sph4u[1][1][0], VIS.sph4u[1][1][2]).facts; ok(near(pr.range_m, (400 * Math.sin(Math.PI / 3)) / 9.8) && near(pr.max_height_m, 100 / 19.6) && near(pr.time_of_flight_s, 20 / 9.8), `projectile: ${JSON.stringify(pr)}`); }, answer: (f) => f.total_displacement },
    2: { check: (f) => { ok(near(f.gravity_components.along_slope, 49 * Math.sin(Math.PI / 6)) && near(f.gravity_components.into_slope, 49 * Math.cos(Math.PI / 6)), `components of 49 N on a 30° slope: ${JSON.stringify(f.gravity_components)}`); const by = (t) => f.forces.find((q) => q.type === t).direction_deg; ok(by("gravity") === 270 && by("normal") === 120 && by("friction") === 30 && f.forces.length === 3, `only the three real forces, in the right directions: ${JSON.stringify(f.forces)}`); }, answer: (f) => f.gravity_components.along_slope },
    3: { check: (f) => ok(f.centripetal_acceleration_m_s2 === 8 && f.net_force_N === 4 && near(f.period_s, Math.PI) && f.velocity_direction === "along the tangent" && f.acceleration_direction === "towards the centre", `v²/r for 4 m/s at 2 m: ${JSON.stringify(f)}`), answer: (f) => f.centripetal_acceleration_m_s2 },
    4: { check: (f) => ok(f.states[0].gravitational_J === 98 && near(f.states[1].kinetic_J, 98, 0.05) && f.mechanical_energy_conserved && f.states.every((s) => near(s.total_J, 98, 0.05)), `2 kg falling 5 m: ${JSON.stringify(f)}`), answer: (f) => f.states[0].gravitational_J },
    5: { check: (f) => ok(f.v1_after === -1 && f.v2_after === 4 && f.momentum_before === 10 && f.momentum_after === 10 && f.kinetic_energy_lost_J === 0, `elastic collision of 2 kg at 5 m/s with 3 kg at rest: ${JSON.stringify(f)}`), answer: (f) => f.v2_after },
    6: { check: (f) => { const GM = 6.674e-11 * 5.972e24, r = 6.371e6 + 4e5; ok(near(f.orbital_speed_m_s, Math.sqrt(GM / r), 5) && near(f.field_strength_N_per_kg, GM / (r * r), 0.005) && near(f.period_s, 2 * Math.PI * Math.sqrt((r * r * r) / GM), 5) && f.field_direction === "towards the planet", `a 400 km Earth orbit: ${JSON.stringify(f)}`); }, answer: (f) => f.orbital_speed_m_s },
    7: { check: (f) => ok(/out from the positive charge/.test(f.lines_run), `field lines leave a positive charge: ${JSON.stringify(f)}`) },
    8: { check: (f) => { ok(/into the page to the right/.test(f.field) && /out of the page to the left/.test(f.field), `right-hand rule for a current going up: ${JSON.stringify(f)}`); const m = D.build(VIS.sph4u[8][1][0], VIS.sph4u[8][1][2]).facts; ok(m.force === "up" && m.charge === "positive", `v right, B into the page, positive charge: force is up: ${JSON.stringify(m)}`); } },
    9: { check: (f) => { ok(near(f.angle_of_refraction_deg, (Math.asin(Math.sin(Math.PI / 6) / 1.33) * 180) / Math.PI) && /towards the normal/.test(f.bends), `Snell's law, 30° from air into water: ${JSON.stringify(f)}`); const w = D.build(VIS.sph4u[9][1][0], VIS.sph4u[9][1][2]).facts, y = D.build(VIS.sph4u[9][2][0], VIS.sph4u[9][2][2]).facts; ok(w.speed === 40 && w.period_s === 0.2 && near(y.fringe_spacing_mm, (650e-9 * 2) / 0.25e-3 * 1000), `v = fλ and Δx = λL/d: ${JSON.stringify([w, y])}`); }, answer: (f) => f.angle_of_refraction_deg },
    10: { check: (f, b) => { ok(/semicircular wavefronts/.test(f.after_the_slit) && /unchanged/.test(f.wavelength_and_frequency), `single slit: ${JSON.stringify(f)}`); ok(b.items.filter((i) => i.t === "line" && i.pts.length > 12).length >= 3, "the diffracted wavefronts should be drawn as arcs"); const g = D.build(VIS.sph4u[10][1][0], VIS.sph4u[10][1][2]).facts, t = D.build(VIS.sph4u[10][2][0], VIS.sph4u[10][2][2]).facts; ok(near(g.angles_deg[1].angle, (Math.asin(633 / (1e6 / 600)) * 180) / Math.PI) && g.highest_order === 2 && near(t.thinnest_film_for_bright_nm, 560 / (4 * 1.33)) && t.phase_flips === 1, `grating and thin film: ${JSON.stringify([g, t])}`); } },
    11: { check: (f) => { ok(f.curves[0].y_intercept === 1, `γ is 1 at rest: ${JSON.stringify(f.curves[0])}`); const g = fnOf("1/sqrt(1 - x^2)"); ok(near(g(0.6), 1.25) && near(g(0.8), 5 / 3), "γ(0.6c) = 1.25 and γ(0.8c) = 1.667"); } },
    12: { check: (f) => { const [a, b] = f.transitions; ok(near(a.photon_energy_eV, 13.6 * (1 / 4 - 1 / 9), 0.002) && near(a.wavelength_nm, 656.3, 0.5) && a.region === "visible" && a.type === "emission" && near(b.photon_energy_eV, 10.2) && near(b.wavelength_nm, 121.6, 0.2) && b.region === "ultraviolet", `hydrogen 3 → 2 and 2 → 1: ${JSON.stringify(f.transitions)}`); const pe = D.build(VIS.sph4u[12][1][0], VIS.sph4u[12][1][2]).facts.curves[0]; ok(near(pe.x_intercepts[0], 2.3 / 4.136, 0.002) && pe.y_intercept === -2.3, `threshold frequency W/h: ${JSON.stringify(pe)}`); }, answer: (f) => f.transitions[0].wavelength_nm },
  },

  // IB Economics: every number worked out by hand from Qd = 100 − 10P and Qs = −20 + 10P (equilibrium P = 6, Q = 40)
  ibecon: {
    1: { check: (f) => { const st = Object.fromEntries(f.points.map((q) => [q.label, q.status])); ok(/^on/.test(st.A) && /^on/.test(st.B) && /^inside/.test(st.C), `PPC points: ${JSON.stringify(st)}`); ok(near(f.moves_along_the_curve[0].opportunity_cost_per_unit_of_x, (73.3 - 48) / 40), `opportunity cost A → B: ${JSON.stringify(f.moves_along_the_curve)}`); const g = D.build("ppc", VIS.ibecon[1][1][2]).facts; ok(/outward/.test(g.shift), `growth: ${g.shift}`); } },
    2: { check: (f) => { ok(f.equilibrium_price === 6 && f.equilibrium_quantity === 40, `equilibrium: ${JSON.stringify(f)}`); const s = D.build("market", VIS.ibecon[2][1][2]).facts, cs = D.build("market", VIS.ibecon[2][2][2]).facts; ok(s.new_price === 7 && s.new_quantity === 50 && s.price === "rises" && /right/.test(s.demand_shift), `demand rises to Qd = 120 − 10P: ${JSON.stringify(s)}`); ok(cs.consumer_surplus === 80 && cs.producer_surplus === 80, `surpluses ½·40·4: ${JSON.stringify(cs)}`); }, answer: (f) => f.equilibrium_price },
    3: { check: (f) => { ok(f.new_price === 7 && f.new_quantity === 30 && f.price === "rises", `supply falls to Qs = −40 + 10P, so P 6 → 7 and Q 40 → 30 (revenue 240 → 210: elastic there): ${JSON.stringify(f)}`); } },
    4: { check: (f) => { ok(f.price_consumers_pay === 7 && f.price_producers_keep === 5 && f.quantity_after_tax === 30 && f.tax_revenue === 60 && f.deadweight_loss === 10 && f.consumer_share_of_tax === "50%", `tax of 2: ${JSON.stringify(f)}`); const s = D.build("market", VIS.ibecon[4][1][2]).facts, c = D.build("market", VIS.ibecon[4][2][2]).facts, fl = D.build("market", VIS.ibecon[4][3][2]).facts; ok(s.price_consumers_pay === 5 && s.price_producers_receive === 7 && s.government_spending === 100, `subsidy of 2: ${JSON.stringify(s)}`); ok(c.shortage === 40 && fl.surplus === 40, `price controls at 4 and 8: ${JSON.stringify([c, fl])}`); }, answer: (f) => f.tax_revenue },
    5: { check: (f) => { ok(f.socially_optimal_quantity === 30 && f.socially_optimal_price === 7 && f.welfare_loss === 10 && /over/.test(f.market_failure), `negative production externality of 2: ${JSON.stringify(f)}`); const pc = D.build("market", VIS.ibecon[5][1][2]).facts; ok(pc.socially_optimal_quantity === 50 && /under/.test(pc.market_failure), `positive consumption externality: ${JSON.stringify(pc)}`); }, answer: (f) => f.socially_optimal_quantity },
    6: { check: (f) => { ok(f.price_level === "rises" && f.real_output === "rises" && /inflationary/.test(f.output_gap_after), `AD right from full employment: ${JSON.stringify(f)}`); const k = D.build("ad_as", VIS.ibecon[6][1][2]).facts; ok(k.price_level === "unchanged" && k.real_output === "rises" && /flat/.test(k.section_of_AS), `Keynesian flat range: ${JSON.stringify(k)}`); } },
    7: { check: (f) => { ok(near(f.gini, 0.38), `Gini of 5/10/15/25/45: ${f.gini}`); const c = D.build("lorenz", VIS.ibecon[7][1][2]).facts; ok(near(c.compare_gini, 1 - 0.2 * (0.08 + 0.29 + 0.59 + 1.0 + 1.62)) && c.more_equal === "After tax", `after tax: ${JSON.stringify(c)}`); }, answer: (f) => f.gini },
    8: { check: (f) => { ok(f.real_output === "rises" && /recessionary/.test(f.output_gap_before), `expansionary policy: ${JSON.stringify(f)}`); } },
    9: { check: (f) => { ok(/straight/.test(f.shape) && /^on/.test(f.points[0].status), `straight PPC: ${JSON.stringify(f)}`); } },
    10: { check: (f) => { ok(f.equilibrium_price === 2 && f.equilibrium_quantity === 60 && near(f.new_price, 2.6) && f.new_quantity === 75 && f.price === "rises", `currency market: ${JSON.stringify(f)}`); } },
    11: { check: (f) => { ok(f.gini > f.compare_gini && f.more_equal === "Country B", `two countries: ${JSON.stringify(f)}`); } },
  },
};

// ---------- part 1: every chapter's visual exists, builds, and has the right numbers ----------
const chapters = COURSES.flatMap((c) => c.chapters.map((ch) => ({ c, ch })));
run(`the matrix covers all ${chapters.length} chapters, and every kind it names exists`, () => {
  ok(chapters.length === 39, `there should be 39 chapters, found ${chapters.length}`);
  for (const { c, ch } of chapters) { const vs = VIS[c.id]?.[ch.n] || []; ok(vs.length >= 1 && EXPECT[c.id]?.[ch.n], `${c.code} chapter ${ch.n} has no visual or no check`); for (const [kind, what] of vs) ok((kind === "show_demo" || D.kinds().includes(kind)) && what.length > 20, `${c.code} ${ch.n}: unknown kind ${kind}`); }
  for (const c of COURSES) for (const ch of c.chapters) for (const s of ch.sections) ok(!s[4] || D.kinds().includes(s[4]), `${c.code} ${s[0]} points to a diagram that does not exist: ${s[4]}`);
});
const NUM = /(?<![A-Za-z_\d.])[-−]?\d+(?:\.\d+)?/g;
for (const { c, ch } of chapters) {
  const [kind, , spec] = VIS[c.id][ch.n][0], E = EXPECT[c.id][ch.n];
  run(`${c.code} ch ${ch.n} ${ch.title}: ${kind}`, () => {
    for (const [k, , sp] of VIS[c.id][ch.n]) { if (!sp) continue; const b = D.build(k, sp); ok(b.ok, `${k} was refused: ${b.errors?.join(" ")}`); ok(b.items.some((i) => i.t === "text" && i.caption) && b.items.filter((i) => i.t === "text" && !i.caption).length >= 1, `${k}: no labels or no note on how true to scale it is`); ok(JSON.stringify(D.build(k, sp).items) === JSON.stringify(b.items), `${k}: the same specification drew differently the second time`); }
    const built = D.build(kind, spec);
    E.check(built.facts, built);
    if (!E.answer) return;
    // practice: with the answer declared, no label may show it
    const secret = E.answer(built.facts), keys = Object.entries(built.facts).filter(([, v]) => JSON.stringify(v).replace(/−/g, "-").match(/-?\d+(\.\d+)?/g)?.some((n) => Math.abs(Number(n) - secret) <= Math.abs(secret) * 0.011 + 0.011)).map(([k]) => k);
    const hid = D.build(kind, { ...spec, hide: keys, hide_values: [secret] });
    ok(hid.ok, `the practice version was refused: ${hid.errors?.join(" ")}`);
    const given = JSON.stringify(spec).replace(/−/g, "-").match(/(?<![A-Za-z_\d.])-?\d+(\.\d+)?/g)?.map(Number) || [];
    if (given.some((g) => Math.abs(g - secret) < 1e-9)) return; // the answer happens to equal a given value, which the question shows anyway
    const leak = hid.items.filter((i) => i.t === "text" && !i.tick).find((i) => (i.s.match(NUM) || []).some((n) => { const v = Number(n.replace("−", "-")); return Math.abs(v - secret) <= Math.max(Math.abs(secret) * 0.006, 0.006); }));
    ok(!leak, `the practice version shows the answer ${secret} in "${leak?.s}"`);
  });
}

// ---------- part 2: on the real whiteboard, through the tutor's tools ----------
const stack = await startStack({ port: 3382, quiet: true, requireSignIn: true });
const browser = await chromium.launch();
const errors = [];
const p = await (await browser.newContext({ viewport: { width: 1400, height: 950 } })).newPage();
await p.addInitScript(() => { localStorage.setItem("cram-tour-done", "yes"); });
await p.route("**/accounts.google.com/**", (r) => r.abort());
p.on("pageerror", (e) => errors.push(e.message));
await p.goto(stack.url);
await p.waitForFunction(() => typeof isVisitor === "function" && account.config);
await p.evaluate(async () => { await signIn({ action: "signin", credential: "good-chapters" }); saveProfile({ grade: "12", courses: [], hard: [], goals: [], target: 85, onboarded: Date.now() }); goPage("learn"); window.T = window.tutor._sim(); window.tutor.board.speed = 40; });
const drawn = () => p.waitForFunction(() => { window.tutor.board.skip(); return ![...window.tutor.figures.values()].some((f) => f.state === "drawing"); }, null, { timeout: 30000, polling: 120 });
const arun = async (name, fn) => { try { await fn(); passed++; console.log(`PASS  ${name}`); } catch (e) { failed++; console.log(`FAIL  ${name}\n      ${String(e.message).split("\n")[0]}`); } };
const shots = process.env.SHOTS;
if (shots) fs.mkdirSync(shots, { recursive: true });

for (const c of COURSES) {
  await arun(`${c.code}: every chapter's visuals draw on the board at the first attempt, with nothing reported as failed`, async () => {
    for (const ch of c.chapters) {
      for (const [n, [kind, , spec]] of VIS[c.id][ch.n].entries()) {
        if (!spec) continue;
        const r = await p.evaluate(([kind, spec, title]) => { window.tutor.tool("new_page", { title }); T.emit("tool-calls", [{ id: String(Math.random()), name: "draw_diagram", args: { ...spec, kind } }]); return T.responses.at(-1).response; }, [kind, spec, `${c.code} ch ${ch.n}: ${ch.title}`]);
        ok(r.ok && r.id, `${c.code} ${ch.n} ${kind}: ${JSON.stringify(r).slice(0, 200)}`);
        await drawn();
        const state = await p.evaluate((id) => ({ fig: window.tutor.figures.get(id)?.state, dom: document.querySelector(`#tutor-board [data-id="${id}"], #tutor-board #${CSS.escape(id)}`)?.dataset.state, texts: [...document.querySelectorAll("#tutor-board .board-checked")].at(-1)?.querySelectorAll("text").length || 0 }), r.id);
        ok(state.fig === "published" && state.texts >= 1, `${c.code} ${ch.n} ${kind} did not finish drawing: ${JSON.stringify(state)}`);
        if (shots) await p.locator("#tutor-board").screenshot({ path: `${shots}/${c.id}-${String(ch.n).padStart(2, "0")}-${n}-${kind}.png` });
      }
    }
    const notes = await p.evaluate(() => document.getElementById("tutor-chat").innerText);
    ok(!/could not be made/.test(notes), "a drawing was reported as failed");
  });
}

await arun("choosing a section tells the tutor the course, chapter and section, and a problem posed then belongs to that course", async () => {
  await p.click('.course-bar[data-course="mcv4u"]');
  await p.click("#courses-chapters .course-ch >> nth=6");
  await p.click('.course-sec[data-section="7.1"]');
  const before = await p.evaluate(() => ({ chip: document.getElementById("tutor-course").hidden ? "" : document.getElementById("tutor-course-text").textContent, course: window.tutor.state.course }));
  ok(/MCV4U · 7\.1 Cartesian vectors/.test(before.chip) && before.course.chapter === 7 && before.course.visuals.includes("vectors"), `course context: ${JSON.stringify(before)}`);
  await p.click("#tutor-send");
  const sent = await p.evaluate(() => T.sent.at(-1));
  ok(/<course>/.test(sent) && /Chapter 7: Cartesian Vectors/.test(sent) && /square brackets/.test(sent) && /Checked visuals for this chapter/.test(sent) && /not the textbook's words/.test(sent), `what the tutor was told: ${String(sent).slice(0, 300)}`);
  const r = await p.evaluate(() => { T.emit("tool-calls", [{ id: "cv", name: "pose_problem", args: { topic: "Adding Cartesian vectors", question: "Add a = [2, 3] and b = [4, 1].", answer: "[6, 4]", steps: ["2 + 4 = 6", "3 + 1 = 4"], replace_current: true, diagram_json: JSON.stringify({ kind: "vectors", vectors: [{ label: "a", components: [2, 3] }, { label: "b", components: [4, 1] }] }) } }]); const pr = [...window.tutor.problems.values()].at(-1); return { res: T.responses.at(-1).response, course: pr.course, phase: pr.phase }; });
  await drawn();
  const fig = await p.evaluate(() => [...document.querySelectorAll("#tutor-board .board-checked")].at(-1).textContent);
  ok(r.res.published && r.course?.code === "MCV4U" && r.course.section === "7.1" && r.phase === "displayed" && !/6, 4/.test(fig), `the problem should carry its course and hide its answer: ${JSON.stringify(r.course)} ${fig.slice(0, 120)}`);
  // the course kinds can arrive as one JSON string, the way the live tutor sends them
  await p.evaluate(() => [...window.tutor.problems.values()].at(-1).card.finish(null));
  await drawn();
  const viaJson = await p.evaluate(() => { T.emit("tool-calls", [{ id: "sj", name: "draw_diagram", args: { kind: "circular_motion", spec_json: JSON.stringify({ radius: 2, speed: 4 }) } }, { id: "sj2", name: "draw_diagram", args: { kind: "orbit", spec_json: "{not json" } }]); return T.responses.slice(-2).map((r) => r.response); });
  await drawn();
  ok(viaJson[0].ok && viaJson[0].computed.centripetal_acceleration_m_s2 === 8 && viaJson[1].ok === false && /not valid JSON/.test(viaJson[1].problems[0]), `fields sent as JSON: ${JSON.stringify(viaJson).slice(0, 300)}`);
  ok(!errors.length, `errors in the page: ${errors.join(" | ")}`);
});

await browser.close();
stack.stop();
console.log(failed ? `\n${failed} of ${passed + failed} chapter checks failed.` : `\nAll ${passed} chapter checks passed.`);
process.exit(failed ? 1 : 0);
