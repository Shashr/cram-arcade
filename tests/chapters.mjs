// All 51 chapters of the five courses (four Ontario Grade 12 courses and IB Economics): for each one, the checked visual the app offers is built from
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

  // Biology 12: facts checked against the biology itself, not against what the app says
  sbi4u: {
    1: { check: (f) => { ok(f.formula === "H2O" && f.valence_electrons === 8 && f.shape_around_central_atom.shape === "bent" && f.lone_pairs[0].pairs === 2, `water: ${JSON.stringify(f)}`); const e = D.build(VIS.sbi4u[1][2][0], VIS.sbi4u[1][2][2]).facts; ok(e.delta_H === -25 && e.activation_energy_forward === 70 && /exothermic/.test(e.type), `enzyme energy profile: ${JSON.stringify(e)}`); const m = D.build(VIS.sbi4u[1][1][0], VIS.sbi4u[1][1][2]).facts.columns; ok(/amino acid/.test(m[1].points[0]) && /peptide/.test(m[1].points[1]) && /glycosidic/.test(m[0].points[1]) && /phosphodiester/.test(m[2].points[1]), "monomers and linkages"); } },
    2: { check: (f) => { ok(f.labelled.includes("Mitochondrion") && f.labelled.includes("Lysosome") && f.not_in_this_cell.includes("Cell wall") && f.not_in_this_cell.includes("Chloroplast"), `animal cell: ${JSON.stringify(f)}`); const pl = D.build("cell", VIS.sbi4u[2][1][2]).facts; ok(pl.labelled.includes("Chloroplast") && pl.labelled.includes("Cell wall") && pl.not_in_this_cell.includes("Centrioles"), "plant cell"); const t = D.build("membrane_transport", VIS.sbi4u[2][2][2]).facts, pump = D.build("membrane_transport", VIS.sbi4u[2][3][2]).facts; ok(!t.facilitated_diffusion.atp && t.active_transport.atp && pump.sodium_ions_out_per_cycle === 3 && pump.potassium_ions_in_per_cycle === 2, "transport directions and the pump's 3:2"); } },
    3: { check: (f) => ok(f.stages.map((s) => `${s.stage}@${s.where}`).join("|") === "Glycolysis@cytoplasm|Pyruvate oxidation@mitochondrial matrix|Krebs cycle@mitochondrial matrix|Electron transport@inner membrane" && f.stages[3].takes_in.includes("O₂") && f.stages[3].gives_out.includes("H₂O") && f.stages[0].takes_in.includes("glucose"), `respiration: ${JSON.stringify(f.stages)}`) },
    4: { check: (f) => ok(f.stages.map((s) => `${s.stage}@${s.where}`).join("|") === "Light-dependent reactions@thylakoid membranes|Light-independent reactions@stroma: the Calvin cycle" && f.stages[0].takes_in.join() === "light,H₂O" && f.stages[0].gives_out.join() === "O₂" && f.stages[1].takes_in.join() === "CO₂", `photosynthesis: ${JSON.stringify(f.stages)}`) },
    5: { check: (f) => ok(f.coding_strand_5_to_3 === "ATGCCGTA" && f.template_strand_3_to_5 === "TACGGCAT" && f.hydrogen_bonds === 4 * 2 + 4 * 3 && /antiparallel/.test(f.strands), `base pairing: ${JSON.stringify(f)}`) },
    6: { check: (f) => { ok(f.template_strand_3_to_5 === "TACCGGACT" && f.mRNA_5_to_3 === "AUGGCCUGA", `transcription: ${JSON.stringify(f)}`); const t = D.build("dna", VIS.sbi4u[6][1][2]).facts; ok(t.amino_acids.join() === "Met,Ala,Lys" && /UGA = STOP/.test(t.codons[3]), `translation: ${JSON.stringify(t)}`); } },
    7: { check: (f) => { ok(f.order.length === 5 && /^Cut/.test(f.order[0]) && /Ligase/.test(f.order[2]) && /clone/.test(f.order[4]), `recombinant DNA steps: ${JSON.stringify(f.order)}`); const pcr = D.build("concept_map", VIS.sbi4u[7][1][2]).facts; ok(pcr.order.map((s) => s.split(" ")[0]).join() === "Denature,Primers,Polymerase" && /^Denature/.test(pcr.returns_to), "PCR order"); } },
    8: { check: (f, b) => { ok(f.fires && f.resting_mV === -70 && f.threshold_mV === -55 && f.peak_mV === 40 && /sodium/.test(f.order[1]) && /potassium/.test(f.order[2]), `action potential: ${JSON.stringify(f)}`); const r = D.build("body_system", VIS.sbi4u[8][2][2]).facts.order; ok(r.join("|") === "Stimulus|Receptor|Sensory neuron|Interneuron in the spinal cord|Motor neuron|Effector (muscle)", `reflex arc: ${r.join("|")}`); ok(D.build("action_potential", VIS.sbi4u[8][1][2]).facts.fires === false, "below threshold nothing fires"); } },
    9: { check: (f) => { ok(/insulin/.test(f.when_it_rises[1]) && /glucagon/.test(f.when_it_falls[1]) && /glycogen/.test(f.when_it_falls[2]), `glucose: ${JSON.stringify(f)}`); const t = D.build("feedback_loop", VIS.sbi4u[9][1][2]).facts, c = D.build("feedback_loop", VIS.sbi4u[9][2][2]).facts; ok(/TSH/.test(t.pathway[1]) && /thyroxine inhibits/.test(t.feedback) && /ACTH/.test(c.pathway[1]) && /Adrenal cortex/.test(c.pathway[2]), "hormone axes"); } },
    10: { check: (f) => { ok(f.order_of_flow.indexOf("proximal tubule") < f.order_of_flow.indexOf("loop of Henle (descending limb)") && f.order_of_flow.indexOf("distal tubule") < f.order_of_flow.indexOf("collecting duct") && f.order_of_flow[0] === "glomerulus" && f.blood_in === "afferent arteriole", `nephron: ${JSON.stringify(f)}`); const w = D.build("feedback_loop", VIS.sbi4u[10][2][2]).facts; ok(/more ADH/.test(w.when_it_rises[1]) && /more water/.test(w.when_it_rises[2]), "ADH"); ok(D.build("body_system", VIS.sbi4u[10][1][2]).facts.order.join() === "Renal arteries,Kidneys,Ureters,Bladder,Urethra", "ureter before bladder before urethra"); } },
    11: { check: (f) => ok(near(f.logistic_size_at_end, 1000 / (1 + 99 * Math.exp(-10)), 0.6) && near(f.exponential_size_at_end, 10 * Math.exp(10), 60) && f.fastest_growth_at_size === 500 && near(f.time_to_reach_half_K, Math.log(99) / 0.5), `growth models: ${JSON.stringify(f)}`) },
    12: { check: (f) => ok(near(f.exponential_size_at_end, 100 * Math.exp(3), 1) && near(f.doubling_time_while_exponential, Math.LN2 / 0.2), `exponential: ${JSON.stringify(f)}`) },
  },
};

// ---------- part 1: every chapter's visual exists, builds, and has the right numbers ----------
const chapters = COURSES.flatMap((c) => c.chapters.map((ch) => ({ c, ch })));
run(`the matrix covers all ${chapters.length} chapters, and every kind it names exists`, () => {
  ok(chapters.length === 51, `there should be 51 chapters, found ${chapters.length}`);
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

await arun("Biology 12: five units, twelve chapters and thirty-four sections in the book's order, each with its starting page", async () => {
  const bio = COURSES.find((c) => c.id === "sbi4u");
  ok(bio && bio.name === "Biology 12" && bio.grade === "Grade 12" && /McGraw-Hill Ryerson Biology 12 \(2011\)/.test(bio.book), "the course is missing or misnamed");
  const units = [...new Set(bio.chapters.map((c) => c.unit))], secs = bio.chapters.flatMap((c) => c.sections);
  ok(units.join("|") === "Unit 1: Biochemistry|Unit 2: Metabolic Processes|Unit 3: Molecular Genetics|Unit 4: Homeostasis|Unit 5: Population Dynamics", units.join("|"));
  ok(bio.chapters.map((c) => c.title).join("|") === "The Molecules of Life|The Cell and Its Components|Energy and Cellular Respiration|Photosynthesis|The Structure and Function of DNA|Gene Expression|Genetic Research and Biotechnology|The Nervous System and Homeostasis|The Endocrine System|Excretion and the Interaction of Systems|Describing Populations and Their Growth|Human Populations", "chapter titles or order");
  const WANT = { "1.1": ["Chemistry in Living Systems", 10], "1.2": ["Biologically Important Molecules", 18], "1.3": ["Biochemical Reactions", 32], "2.1": ["Structures and Functions of Eukaryotic Cells", 58], "2.2": ["The Transport of Substances Across a Cell Membrane", 72], "3.1": ["Metabolism and Energy", 114], "3.2": ["Aerobic Respiration", 122], "3.3": ["Anaerobic Respiration and Fermentation", 134], "4.1": ["Capturing Solar Energy: The Light-Dependent Reactions", 156], "4.2": ["Fixing Carbon Dioxide: The Light-Independent Reactions", 166], "5.1": ["DNA Structure and Organization in the Cell", 204], "5.2": ["DNA Replication", 219], "6.1": ["The Transfer of Information from DNA", 244], "6.2": ["Transcription: Synthesizing RNA from DNA", 251], "6.3": ["Translation: Synthesizing Proteins from mRNA", 257], "6.4": ["Regulation of Gene Expression", 267], "7.1": ["Techniques for Producing and Analyzing DNA", 286], "7.2": ["Production and Regulation of Genetically Modified Organisms", 301], "8.1": ["Human Body Systems and Homeostasis", 344], "8.2": ["Structures and Processes of the Nervous System", 349], "8.3": ["The Central Nervous System", 363], "8.4": ["The Peripheral Nervous System", 370], "9.1": ["The Glands and Hormones of the Endocrine System", 390], "9.2": ["Hormonal Regulation of Growth, Development, and Metabolism", 396], "9.3": ["Hormonal Regulation of the Stress Response and Blood Sugar", 404], "9.4": ["Hormonal Regulation of the Reproductive System", 414], "10.1": ["Overview of the Excretory System", 444], "10.2": ["Urine Formation in the Nephron", 449], "10.3": ["Other Functions and Disorders of the Excretory System", 456], "11.1": ["Characteristics of Populations", 498], "11.2": ["Changes in Population Size", 509], "11.3": ["Factors that Regulate Natural Populations", 520], "12.1": ["Human Population Growth", 550], "12.2": ["Managing Growth and Resources", 557] };
  ok(secs.length === 34 && Object.keys(WANT).length === 34 && secs.map((s) => s[0]).join() === Object.keys(WANT).join(), `sections: ${secs.map((s) => s[0]).join()}`);
  for (const s of secs) ok(s[1] === WANT[s[0]][0] && bio.pages[s[0]] === WANT[s[0]][1] && s[2].length > 60 && s[3].length > 30, `section ${s[0]}: "${s[1]}" p. ${bio.pages[s[0]]}`);
  const pages = secs.map((s) => bio.pages[s[0]]);
  ok(pages.every((n, i) => !i || n > pages[i - 1]), "pages must rise through the book");
});

await arun("Biology 12 in the picker: its bar names the book, units open to chapters, chapters to sections with pages, and the other courses are unchanged", async () => {
  await p.evaluate(() => { window.tutor.stop?.(); goPage("learn"); });
  const bars = await p.evaluate(() => [...document.querySelectorAll(".course-bar")].map((b) => b.innerText.replace(/\n+/g, " | ")));
  ok(bars.length === COURSES.length && bars.some((t) => /^Biology 12 \| SBI4U · Grade 12 · 5 units · 12 chapters \| McGraw-Hill Ryerson Biology 12 \(2011\)$/.test(t)) && bars.some((t) => t === "Advanced Functions | MHF4U · Grade 12 · 8 chapters") && bars.some((t) => t === "Physics | SPH4U · Grade 12 · 12 chapters"), bars.join(" || "));
  await p.click('.course-bar[data-course="sbi4u"]');
  const closed = await p.evaluate(() => ({ units: [...document.querySelectorAll("#courses-panel .course-unit")].map((u) => u.innerText.replace(/\n+/g, " | ")), chapters: document.getElementById("courses-chapters").hidden, sum: document.getElementById("courses-progress").textContent }));
  ok(closed.units.length === 5 && closed.chapters && /^Unit 3: Molecular Genetics \| 3 chapters · 0 of 8 sections completed$/.test(closed.units[2]) && /^0 of 34 sections completed/.test(closed.sum), JSON.stringify(closed));
  await p.click('.course-unit[data-unit="Unit 3: Molecular Genetics"]');
  const chs = await p.evaluate(() => [...document.querySelectorAll("#courses-chapters .course-ch")].map((b) => b.innerText.replace(/\n+/g, " ")));
  ok(chs.join("|") === "5 The Structure and Function of DNA|6 Gene Expression|7 Genetic Research and Biotechnology", chs.join("|"));
  await p.click("#courses-chapters .course-ch >> nth=1");
  const rows = await p.evaluate(() => [...document.querySelectorAll("#courses-sections .course-sec[data-section]")].map((b) => `${b.dataset.section} ${b.querySelector("strong").textContent} ${b.querySelector(".course-sec-page").textContent} ${b.querySelector(".course-sec-status").textContent}`));
  ok(rows.length === 4 && rows[1] === "6.2 Transcription: Synthesizing RNA from DNA p. 251 Not started", rows.join(" | "));
  // the unit rows fit a phone, and nothing runs off the side
  await p.setViewportSize({ width: 390, height: 844 });
  const phone = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth > innerWidth + 1, unit: document.querySelector(".course-unit").getBoundingClientRect().height }));
  ok(!phone.wide && phone.unit >= 44, JSON.stringify(phone));
  await p.setViewportSize({ width: 1400, height: 950 });
  // a course without units still shows its chapters straight away
  await p.click('.course-bar[data-course="mhf4u"]');
  const mhf = await p.evaluate(() => ({ units: document.querySelectorAll("#courses-panel .course-unit").length, chapters: document.querySelectorAll("#courses-chapters .course-ch").length, hidden: document.getElementById("courses-chapters").hidden, pages: document.querySelectorAll("#courses-sections .course-sec-page").length }));
  ok(mhf.units === 0 && mhf.chapters === 8 && !mhf.hidden && mhf.pages === 0, JSON.stringify(mhf));
});

await arun("Biology 12 with the tutor: it is told the section, its starting page and the limits on what it may claim; a section is completed only by answering correctly", async () => {
  await p.click('.course-bar[data-course="sbi4u"]');
  await p.click('.course-sec[data-section="6.2"]');
  const chip = await p.evaluate(() => document.getElementById("tutor-course-text").textContent);
  ok(/SBI4U · 6\.2 Transcription: Synthesizing RNA from DNA/.test(chip), chip);
  await p.click("#tutor-send");
  const sent = await p.evaluate(() => T.sent.at(-1));
  ok(/Unit: Unit 3: Molecular Genetics/.test(sent) && /Chapter 6: Gene Expression/.test(sent) && /Section 6\.2 starts on printed page 251/.test(sent) && /table of contents only, NOT its text/.test(sent) && /never quote the book/.test(sent) && /4\.1 Capturing Solar Energy: The Light-Dependent Reactions \(p\. 156\)/.test(sent) && /outside this course's sections/.test(sent) && /newer than the book/.test(sent) && /dna: transcription/.test(sent), `what the tutor was told: ${String(sent).slice(0, 400)}`);
  const state = () => p.evaluate(() => ({ row: document.querySelector('.course-sec[data-section="6.2"] .course-sec-status')?.textContent, saved: JSON.parse(localStorage.getItem("cram-course-progress") || "{}").sbi4u?.["6.2"], sum: document.getElementById("courses-progress")?.textContent, other: JSON.parse(localStorage.getItem("cram-course-progress") || "{}").sbi4u?.["6.3"] }));
  let s = await state();
  ok(s.row === "In progress" && s.saved.opened > 0 && !s.saved.right && !s.other, `opening a section must only start it: ${JSON.stringify(s)}`);
  const pose = (id, q, a) => p.evaluate(([id, q, a]) => { T.emit("tool-calls", [{ id, name: "pose_problem", args: { topic: "Transcription", question: q, answer: a, steps: ["Recall what the question is about in transcription: the template strand is read 3′ to 5′ and RNA uses U in place of T.", `So the answer is ${a}.`], replace_current: true } }]); return [...window.tutor.problems.values()].at(-1).course?.section; }, [id, q, a]);
  const first = await pose("b1", "A template strand reads 3′-TAC-5′. Write the mRNA codon.", "AUG");
  ok(first === "6.2", `the problem should belong to section 6.2: ${first} ${await p.evaluate(() => JSON.stringify(T.responses.at(-1)).slice(0, 300))}`);
  await p.evaluate(() => [...window.tutor.problems.values()].at(-1).card.finish(null)); // solution revealed without an answer
  s = await state();
  ok(!s.saved.asked && s.row === "In progress", `revealing a solution must not count: ${JSON.stringify(s)}`);
  await pose("b2", "Which enzyme builds mRNA?", "RNA polymerase");
  await p.evaluate(() => [...window.tutor.problems.values()].at(-1).card.finish(false, "helicase"));
  s = await state();
  ok(s.saved.asked === 1 && !s.saved.right && s.row === "In progress", `a wrong answer is an attempt, not progress: ${JSON.stringify(s)}`);
  await pose("b3", "Which base replaces thymine in RNA?", "uracil");
  await p.evaluate(() => [...window.tutor.problems.values()].at(-1).card.finish(true, "uracil"));
  s = await state();
  ok(s.saved.right === 1 && s.row === "In progress · 1 of 2 correct", JSON.stringify(s));
  await pose("b4", "In which direction is mRNA built?", "5′ to 3′");
  await p.evaluate(() => [...window.tutor.problems.values()].at(-1).card.finish(true, "5′ to 3′"));
  s = await state();
  ok(s.saved.right === 2 && s.row === "Completed" && /^1 of 34 sections completed/.test(s.sum), JSON.stringify(s));
  const unit = await p.evaluate(() => document.querySelector('.course-unit[data-unit="Unit 3: Molecular Genetics"]').innerText.replace(/\n+/g, " | "));
  ok(/1 of 8 sections completed/.test(unit), unit);
  // it is part of what is saved to the account
  ok(await p.evaluate(() => studyData().courses.sbi4u["6.2"].right === 2 && mergeStudy({ courses: { sbi4u: { "6.2": { opened: 5, asked: 1, right: 1 } } } }, { courses: { sbi4u: { "6.2": { opened: 9, asked: 3, right: 2 }, "6.3": { opened: 7, asked: 0, right: 0 } } } }).courses.sbi4u["6.2"].right === 2), "course progress should be saved and merged with the account's");
  ok(!errors.length, `errors in the page: ${errors.join(" | ")}`);
});

await browser.close();
stack.stop();
console.log(failed ? `\n${failed} of ${passed + failed} chapter checks failed.` : `\nAll ${passed} chapter checks passed.`);
process.exit(failed ? 1 : 0);
