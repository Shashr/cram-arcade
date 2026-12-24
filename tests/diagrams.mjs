// Checks that the tutor's diagrams are right, not just that they render. No browser needed:
// diagrams.js builds a list of lines, arrows, circles and labels, and these tests measure that
// list (directions, lengths, counts, positions) against the maths and science it should show.
//   node tests/diagrams.mjs
import { readFileSync } from "node:fs";
import vm from "node:vm";

globalThis.window = globalThis;
for (const f of ["diagrams.js", "tutor-art.js"]) vm.runInThisContext(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), { filename: f });
const D = globalThis.diagrams;
const quiet = console.error; console.error = () => {};

let failed = 0, passed = 0;
const section = (name) => console.log(`\n${name}`);
function test(name, fn) {
  try { fn(); passed++; console.log(`  ok    ${name}`); }
  catch (e) { failed++; console.log(`  FAIL  ${name}\n        ${e.message}`); }
}
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const close = (a, b, tol = 0.02) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const good = (kind, spec) => { const d = D.build(kind, spec); ok(d.ok, `expected a diagram, got: ${(d.errors || []).join(" | ")}`); return d; };
const bad = (kind, spec, pattern) => { const d = D.build(kind, spec); ok(!d.ok, `${kind} should have been rejected`); ok(!pattern || pattern.test(d.errors.join(" ")), `wrong reason: ${d.errors.join(" | ")}`); ok(!d.items, "a rejected diagram must not carry a drawing"); return d; };
const arrows = (d, c) => d.items.filter((i) => i.t === "arrow" && (!c || i.c === c));
const texts = (d) => d.items.filter((i) => i.t === "text").map((i) => i.s);
const hasText = (d, s) => texts(d).some((t) => t.includes(s));
const angleOf = (a) => ((Math.atan2(-(a.y2 - a.y1), a.x2 - a.x1) * 180) / Math.PI + 360) % 360; // the maths way: anticlockwise, y up
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

const box = (t) => { const w = t.s.length * t.size * 0.52, x = t.anchor === "middle" ? t.x - w / 2 : t.anchor === "end" ? t.x - w : t.x; return { x, y: t.y - t.size * 0.82, w, h: t.size * 1.1 }; };

section("Mathematics");
test("45°-45°-90° triangle: sides drawn 1 : 1 : √2, with a right-angle mark", () => {
  const d = good("triangle", { angles: [45, 45, 90], side_labels: ["1", "1", "√2"] });
  const tri = d.items.find((i) => i.t === "line" && i.close && i.pts.length === 3).pts;
  const s = [dist(tri[1], tri[2]), dist(tri[0], tri[2]), dist(tri[0], tri[1])].sort((a, b) => a - b);
  ok(close(s[1] / s[0], 1, 0.005) && close(s[2] / s[0], Math.SQRT2, 0.005), `drawn sides are ${s.map((x) => x.toFixed(1))}`);
  ok(d.items.some((i) => i.t === "line" && i.pts.length === 3 && !i.close && i.c === "blue"), "no right-angle square");
  ok(d.facts.type === "right, isosceles" && d.scale === "scale", JSON.stringify(d.facts));
});
test("wrong side labels, impossible sides and angles over 180° are refused", () => {
  bad("triangle", { angles: [45, 45, 90], side_labels: ["1", "1", "2"] }, /proportion/);
  bad("triangle", { sides: [1, 2, 5] }, /can't make a triangle/);
  bad("triangle", { angles: [100, 90, 0] }, /180/);
  bad("triangle", { sides: [3, 4, 5], angles: [0, 0, 60] }, /given as 60/);
  bad("triangle", { sides: [5, 0, 0] }, /enough/);
});
test("a triangle is solved from two sides and the angle between them, and from 3-4-5", () => {
  const d = good("triangle", { sides: [7, 0, 5], angles: [0, 60, 0] });
  ok(close(d.facts.sides[1], Math.sqrt(49 + 25 - 35), 0.001) && close(d.facts.angles_deg.reduce((a, b) => a + b), 180, 0.001), JSON.stringify(d.facts));
  const r = good("triangle", { sides: [3, 4, 5] });
  ok(r.facts.angles_deg[2] === 90 && r.facts.area === 6, JSON.stringify(r.facts));
});
test("unit circle: every point sits at (cos θ, sin θ) with exact coordinates", () => {
  const d = good("unit_circle", { angles: [30, 135, 240, 270] });
  const c = d.items.find((i) => i.t === "circle" && i.rx === 180);
  [30, 135, 240, 270].forEach((a) => ok(d.items.some((i) => i.t === "circle" && i.rx === 5 && close(i.x - c.x, 180 * Math.cos((a * Math.PI) / 180), 0.002) && close(-(i.y - c.y), 180 * Math.sin((a * Math.PI) / 180), 0.002)), `no point at ${a}°`));
  ok(hasText(d, "(√3/2, 1/2)") && hasText(d, "(−√2/2, √2/2)") && hasText(d, "(−1/2, −√3/2)") && hasText(d, "(0, −1)"), texts(d).join(" | "));
  ok(hasText(d, "30° = π/6") && hasText(d, "135° = 3π/4") && hasText(d, "240° = 4π/3"), "radians are wrong");
  ok(d.facts.points[3].tan === "undefined", "tan 270° should be undefined");
});
test("graphs are computed from the formula: a line and a parabola", () => {
  const line = window.tutorArt.compile("2x + 1"), quad = window.tutorArt.plotExpression("x^2 - 4", -4, 4);
  ok(line(0) === 1 && line(3) === 7 && line(-2) === -3, "y = 2x + 1 is wrong");
  const pts = quad.runs.flat(), low = pts.reduce((m, p) => (p.y < m.y ? p : m));
  ok(close(low.x, 0, 0.06) && close(low.y, -4, 0.01), `vertex at (${low.x}, ${low.y})`);
  ok(pts.every((p) => close(p.y, p.x * p.x - 4, 1e-9)) && close(quad.f(2), 0) && close(quad.f(-2), 0), "points are off the curve");
});

section("Physics");
test("inclined plane: gravity straight down, normal at right angles to the slope, friction along it", () => {
  const d = good("free_body", { surface: "incline", incline_deg: 30, forces: [{ type: "gravity", magnitude: 49 }, { type: "normal", magnitude: 42.435 }, { type: "friction", toward: "up_slope", magnitude: 24.5 }], equilibrium: true, show_components: true });
  const g = arrows(d, "red").find((a) => !a.dash), n = arrows(d, "blue")[0], f = arrows(d, "orange")[0];
  ok(close(angleOf(g), 270, 0.001) && close(angleOf(n), 120, 0.001) && close(angleOf(f), 30, 0.001), `gravity ${angleOf(g)}, normal ${angleOf(n)}, friction ${angleOf(f)}`);
  ok([g, n, f].every((a) => close(a.x1, g.x1) && close(a.y1, g.y1)), "forces must all start on the object");
  const len = (a) => Math.hypot(a.x2 - a.x1, a.y2 - a.y1);
  ok(len(g) > len(n) && len(n) > len(f), "arrow lengths should follow the sizes");
  const parts = arrows(d, "red").filter((a) => a.dash).map(angleOf).sort((a, b) => a - b);
  ok(close(parts[0], 210, 0.001) && close(parts[1], 300, 0.001), `gravity's parts point ${parts}`);
  ok(d.facts.net_force.magnitude === 0 && close(d.facts.gravity_components.along_slope, 24.5) && /not extra forces/.test(d.caption), JSON.stringify(d.facts));
});
test("free-body mistakes are refused: tilted gravity, a normal force with no surface, forces that don't balance", () => {
  bad("free_body", { surface: "incline", incline_deg: 30, forces: [{ type: "gravity", direction_deg: 240 }] }, /straight down/);
  bad("free_body", { surface: "incline", incline_deg: 30, forces: [{ type: "normal", direction_deg: 90 }] }, /perpendicular/);
  bad("free_body", { surface: "none", forces: [{ type: "gravity" }, { type: "normal" }] }, /needs a surface/);
  bad("free_body", { surface: "flat", forces: [{ type: "gravity" }, { type: "friction" }] }, /which way friction/);
  bad("free_body", { surface: "flat", forces: [{ type: "gravity", magnitude: 10 }, { type: "normal", magnitude: 10 }, { type: "applied", magnitude: 5, direction_deg: 0 }], equilibrium: true }, /not balanced/);
  bad("free_body", { surface: "flat", forces: [{ type: "gravity" }, { type: "gravity" }] }, /only be one/);
});
test("vector addition: tip to tail, with the right resultant", () => {
  const d = good("vectors", { vectors: [{ label: "A", magnitude: 3, direction_deg: 0 }, { label: "B", magnitude: 4, direction_deg: 90 }], unit: "N" });
  const [a, b] = [arrows(d, "blue")[0], arrows(d, "green")[0]], r = arrows(d, "red")[0];
  ok(close(a.x2, b.x1) && close(a.y2, b.y1), "B must start where A ends");
  ok(close(r.x1, a.x1) && close(r.y1, a.y1) && close(r.x2, b.x2) && close(r.y2, b.y2), "the resultant must run from the start of A to the end of B");
  const L = (v) => Math.hypot(v.x2 - v.x1, v.y2 - v.y1);
  ok(close(L(b) / L(a), 4 / 3, 0.002) && close(L(r) / L(a), 5 / 3, 0.002), "lengths are not to scale");
  ok(d.facts.resultant.magnitude === 5 && d.facts.resultant.direction_deg === 53.1, JSON.stringify(d.facts.resultant));
});
test("Cartesian vectors: joined tip to tail, coordinates written at the tips, square brackets for vectors", () => {
  const d = good("vectors", { vectors: [{ label: "a", components: [3, 4] }, { label: "b", components: [5, -2] }] });
  const a = arrows(d, "blue")[0], b = arrows(d, "green")[0], r = arrows(d, "red")[0], O = [a.x1, a.y1], k = (a.x2 - a.x1) / 3;
  const at = (x, y) => [O[0] + x * k, O[1] - y * k], same = (px, py, q) => Math.hypot(px - q[0], py - q[1]) < 0.01;
  ok(same(a.x2, a.y2, at(3, 4)) && close((a.y1 - a.y2) / k, 4, 1e-6), "a must run from the origin to (3, 4), to scale");
  ok(same(b.x1, b.y1, at(3, 4)) && same(b.x2, b.y2, at(8, 2)), "b must start at the tip of a and end at (8, 2)");
  ok(same(r.x1, r.y1, O) && same(r.x2, r.y2, at(8, 2)), "the resultant must run from the first tail to the last tip");
  // Coordinates sit at the point they give: nearer than 40 px to it, and never at the middle of an arrow.
  for (const [label, x, y, arrow] of [["(3, 4)", 3, 4, a], ["(8, 2)", 8, 2, b]]) {
    const t = d.items.find((i) => i.s === label), bx = box(t), p = at(x, y), gap = Math.hypot(Math.max(bx.x - p[0], 0, p[0] - bx.x - bx.w), Math.max(bx.y - p[1], 0, p[1] - bx.y - bx.h));
    const mid = [(arrow.x1 + arrow.x2) / 2, (arrow.y1 + arrow.y2) / 2];
    ok(gap < 40 && Math.hypot(t.x - mid[0], t.y - mid[1]) > 60, `${label} is ${gap.toFixed(0)} px from its point`);
    ok(d.items.some((i) => i.t === "circle" && i.rx === 4.5 && same(i.x, i.y, p)), `${label} has no dot at its point`);
  }
  ok(hasText(d, "a = [3, 4]") && hasText(d, "b = [5, −2]") && hasText(d, "a + b = [8, 2]"), texts(d).join(" | "));
  ok(!texts(d).some((t) => /= \(/.test(t)) && !texts(d).some((t) => /^\[/.test(t)), "a vector must never be in round brackets, nor a point in square ones");
  ok(d.items.filter((i) => i.vec?.length).length === 3, "every vector name carries its arrow");
  ok(d.facts.resultant.components === "[8, 2]" && d.facts.resultant.worked.join("; ") === "3 + 5 = 8; 4 + (−2) = 2" && d.scale === "scale" && /Square brackets/.test(d.caption), JSON.stringify(d.facts.resultant));
  // every grid line is on a whole number, so a tip can be read off the paper
  const grid = d.items.filter((i) => i.t === "line" && i.c === "#dcd9e8" && i.pts[0][0] === i.pts[1][0]).map((i) => (i.pts[0][0] - O[0]) / k);
  ok(grid.length > 5 && grid.every((x) => Math.abs(x - Math.round(x)) < 1e-6), "grid lines are off the whole numbers");
});
test("Cartesian vectors: chains of three, subtraction, the parallelogram, 3D and a wrong answer", () => {
  const three = good("vectors", { vectors: [{ label: "u", components: [2, 3] }, { label: "v", components: [-4, 1] }, { label: "w", components: [1, -5] }] });
  const chain = ["blue", "green", "purple"].map((c) => arrows(three, c)[0]);
  ok(chain.every((x, i) => i === 0 || (close(x.x1, chain[i - 1].x2, 1e-9) && close(x.y1, chain[i - 1].y2, 1e-9))), "each vector must start exactly where the last one ended");
  ok(three.facts.resultant.components === "[−1, −1]" && hasText(three, "(−2, 4)") && hasText(three, "(−1, −1)"), JSON.stringify(three.facts.resultant));
  const sub = good("vectors", { vectors: [{ label: "a", components: [3, 4] }, { label: "b", components: [5, -2] }], operation: "subtract" });
  ok(sub.facts.resultant.components === "[−2, 6]" && hasText(sub, "−b = [−5, 2]") && hasText(sub, "a − b = [−2, 6]"), texts(sub).join(" | "));
  const par = good("vectors", { vectors: [{ label: "a", components: [3, 1] }, { label: "b", components: [1, 4] }], method: "parallelogram" });
  const [pa, pb, pr] = ["blue", "green", "red"].map((c) => arrows(par, c)[0]);
  ok(close(pa.x1, pb.x1) && close(pa.y1, pb.y1) && close(pr.x1, pa.x1) && par.items.filter((i) => i.t === "line" && i.dash === "8 6").length === 2, "parallelogram: both from the origin, two dashed sides");
  ok(close(pr.x2 - pr.x1, pa.x2 - pa.x1 + (pb.x2 - pb.x1), 1e-9) && close(pr.y2 - pr.y1, pa.y2 - pa.y1 + (pb.y2 - pb.y1), 1e-9), "the diagonal must be the sum");
  const d3 = good("vectors", { vectors: [{ label: "a", components: [2, 3, 4] }, { label: "b", components: [1, -1, 2] }] });
  ok(d3.facts.resultant.components === "[3, 2, 6]" && d3.facts.resultant.magnitude === "7" && hasText(d3, "(3, 2, 6)") && hasText(d3, "z") && d3.scale === "schematic", JSON.stringify(d3.facts.resultant));
  const ab = good("vectors", { vectors: [{ label: "AB", components: [4, 3], from: [1, 2] }], operation: "show" });
  ok(hasText(ab, "(1, 2)") && hasText(ab, "(5, 5)") && hasText(ab, "AB = [4, 3]") && ab.facts.vectors[0].magnitude === "5", texts(ab).join(" | "));
  ok(/ends back where it started/.test(texts(good("vectors", { vectors: [{ label: "a", components: [3, 0] }, { label: "b", components: [-3, 0] }] })).join(" ")), "a zero sum should say so");
  bad("vectors", { vectors: [{ label: "a", components: [3, 4] }, { label: "b", components: [5, -2] }], resultant: [8, 6] }, /a \+ b = \[8, 2\]/);
  bad("vectors", { vectors: [{ label: "a", components: [3, 4] }, { label: "b", components: [5, -2, 1] }] }, /like the others/);
  bad("vectors", { vectors: [{ label: "a", components: [0, 0] }] }, /zero/);
});
test("projectile: the curve is the real parabola", () => {
  const d = good("projectile", { speed: 20, angle_deg: 30 }), g = 9.8, th = Math.PI / 6;
  ok(close(d.facts.range_m, (400 * Math.sin(2 * th)) / g, 0.001) && close(d.facts.max_height_m, (400 * Math.sin(th) ** 2) / (2 * g), 0.001) && close(d.facts.time_of_flight_s, (40 * Math.sin(th)) / g, 0.001), JSON.stringify(d.facts));
  const path = d.items.find((i) => i.t === "line" && i.pts.length === 49).pts, x0 = path[0][0], y0 = path[0][1], k = (path[48][0] - x0) / d.facts.range_m;
  ok(path.every(([x, y]) => { const X = (x - x0) / k; return close(-(y - y0) / k, X * Math.tan(th) - (g * X * X) / (2 * 400 * Math.cos(th) ** 2), 0.004); }), "the drawn path leaves the parabola");
  bad("projectile", { speed: 20, angle_deg: 120 }, /between 0° and 90°/);
});
test("circuits: series adds, parallel shares, and the currents and voltages obey Kirchhoff's laws", () => {
  ok(good("circuit", { voltage: 9, layout: "R1=2 + R2=4 + R3=3" }).facts.total_resistance_ohm === 9, "series");
  ok(good("circuit", { voltage: 6, layout: "R1=6 | R2=3" }).facts.total_resistance_ohm === 2, "parallel");
  const d = good("circuit", { voltage: 12, layout: "R1=4 + (R2=6 | R3=3)" }), c = Object.fromEntries(d.facts.components.map((x) => [x.name, x]));
  ok(d.facts.total_resistance_ohm === 6 && d.facts.total_current_A === 2, JSON.stringify(d.facts));
  ok(close(c.R2.current_A + c.R3.current_A, c.R1.current_A, 0.001), "current into the junction must equal current out");
  ok(close(c.R1.voltage_V + c.R2.voltage_V, 12, 0.001) && c.R2.voltage_V === c.R3.voltage_V, "voltages round the loop must add to the battery");
  ok(d.items.filter((i) => i.t === "line" && i.pts.length === 8).length === 3, "three resistors should be drawn");
  ok(arrows(d, "red").length === 1 && arrows(d, "red")[0].x2 > arrows(d, "red")[0].x1, "conventional current should leave the + terminal");
  bad("circuit", { voltage: 12, layout: "R1=4 + (R2=6 | R3=3)", total_resistance: 13 }, /is 6 Ω/);
  bad("circuit", { layout: "R1=4 + R1=5" }, /both called/);
  bad("circuit", { layout: "R1=4 + (R2=6" }, /not closed/);
});
test("magnetic field round a wire follows the right-hand rule", () => {
  const out = good("wire_field", { current: "out_of_page" }), c = out.items.find((i) => i.t === "circle" && i.rx === 60);
  for (const a of arrows(out, "blue")) { const r = [a.x1 - c.x, -(a.y1 - c.y)], t = [a.x2 - a.x1, -(a.y2 - a.y1)]; ok(r[0] * t[1] - r[1] * t[0] > 0, "current out of the page must give an anticlockwise field"); }
  const into = good("wire_field", { current: "into_page" }), c2 = into.items.find((i) => i.t === "circle" && i.rx === 60);
  for (const a of arrows(into, "blue")) { const r = [a.x1 - c2.x, -(a.y1 - c2.y)], t = [a.x2 - a.x1, -(a.y2 - a.y1)]; ok(r[0] * t[1] - r[1] * t[0] < 0, "current into the page must give a clockwise field"); }
  ok(/into the page to the right of the wire, out of the page to the left/.test(good("wire_field", { current: "up" }).facts.field), "current up");
  ok(/out of the page to the right of the wire/.test(good("wire_field", { current: "down" }).facts.field), "current down");
  ok(/out of the page above the wire/.test(good("wire_field", { current: "right" }).facts.field), "current right");
});
test("force on a moving charge: F = qv × B, reversed for an electron, zero along the field", () => {
  const F = (v, B, q) => good("magnetic_force", { velocity: v, field: B, charge: q }).facts.force;
  ok(F("right", "into_page", "+") === "up" && F("right", "into_page", "-") === "down" && F("up", "right", "+") === "into the page" && F("left", "up", "electron") === "out of the page", "cross product");
  ok(/zero/.test(F("up", "up", "+")), "parallel should be zero");
  bad("magnetic_force", { velocity: "sideways", field: "up" }, /velocity must be/);
});
test("reflection and refraction: angles on the drawing obey the law of reflection and Snell's law", () => {
  const fromNormal = (a) => { const t = angleOf(a); return Math.min(Math.abs(t - 90), Math.abs(t - 270)); };
  const r = good("ray", { optic: "reflection", incident_deg: 40 });
  ok(close(fromNormal(arrows(r, "blue")[0]), 40, 0.001) && close(fromNormal(arrows(r, "red")[0]), 40, 0.001), "angle in must equal angle out");
  const d = good("ray", { optic: "refraction", incident_deg: 30, n1: 1, n2: 1.5 }), out = arrows(d, "blue")[0];
  ok(close(Math.sin((30 * Math.PI) / 180), 1.5 * Math.sin((fromNormal(out) * Math.PI) / 180), 0.001) && out.y2 > out.y1, "Snell's law is broken on the drawing");
  ok(/towards the normal/.test(d.facts.bends), d.facts.bends);
  const tir = good("ray", { optic: "refraction", incident_deg: 60, n1: 1.5, n2: 1 });
  ok(/total internal reflection/.test(tir.facts.result) && close(tir.facts.critical_angle_deg, 41.81, 0.001) && arrows(tir, "blue")[0].y2 < arrows(tir, "blue")[0].y1, "past the critical angle the ray must stay in the first medium");
  bad("ray", { optic: "refraction", incident_deg: 30, n1: 0.5, n2: 1 }, /1 or more/);
});
test("lenses and mirrors: the two drawn rays meet exactly at the image the equation gives", () => {
  const meet = (d) => { const [a, b] = [arrows(d, "red")[0], arrows(d, "orange")[0]], den = (a.x2 - a.x1) * (b.y2 - b.y1) - (a.y2 - a.y1) * (b.x2 - b.x1), t = ((b.x1 - a.x1) * (b.y2 - b.y1) - (b.y1 - a.y1) * (b.x2 - b.x1)) / den; return [a.x1 + t * (a.x2 - a.x1), a.y1 + t * (a.y2 - a.y1)]; };
  for (const [spec, di, nature] of [[{ optic: "converging_lens", focal_length: 10, object_distance: 30, object_height: 4 }, 15, "real, inverted, smaller"], [{ optic: "converging_lens", focal_length: 10, object_distance: 5, object_height: 2 }, -10, "virtual, upright, larger"], [{ optic: "diverging_lens", focal_length: 10, object_distance: 20, object_height: 3 }, -6.667, "virtual, upright, smaller"], [{ optic: "concave_mirror", focal_length: 10, object_distance: 30, object_height: 4 }, 15, "real, inverted, smaller"], [{ optic: "convex_mirror", focal_length: 10, object_distance: 20, object_height: 3 }, -6.667, "virtual, upright, smaller"]]) {
    const d = good("ray", spec), img = arrows(d, "purple")[0], p = meet(d);
    ok(close(d.facts.image_distance, di, 0.001) && d.facts.image === nature, `${spec.optic}: ${JSON.stringify(d.facts)}`);
    ok(close(1 / d.facts.focal_length, 1 / spec.object_distance + 1 / d.facts.image_distance, 0.001), "1/f = 1/do + 1/di");
    ok(Math.hypot(p[0] - img.x2, p[1] - img.y2) < 0.5, `${spec.optic}: the rays meet at (${p.map((v) => v.toFixed(1))}) but the image tip is at (${img.x2.toFixed(1)}, ${img.y2.toFixed(1)})`);
    ok(Boolean(img.dash) === di < 0, "a virtual image must be dashed");
  }
  ok(/none/.test(good("ray", { optic: "converging_lens", focal_length: 10, object_distance: 10 }).facts.image), "object at F gives no image");
});
test("waves: wavelength and amplitude measured on the drawing, and standing-wave nodes counted", () => {
  const d = good("wave", { wave: "transverse", amplitude: 2, wavelength: 8, frequency: 5 }), curve = d.items.find((i) => i.t === "line" && i.pts.length === 121).pts;
  const mid = curve[0][1], crests = curve.filter((p, i) => i > 0 && i < 120 && p[1] < curve[i - 1][1] && p[1] <= curve[i + 1][1]);
  ok(close((crests[1][0] - crests[0][0]) / (mid - crests[0][1]), 8 / 2, 0.03) && d.facts.speed === 40 && d.scale === "scale", "wavelength : amplitude should be 4 : 1 on the page");
  const s = good("wave", { wave: "standing", harmonic: 3, length: 1.2 });
  ok(s.facts.nodes === 4 && s.facts.antinodes === 3 && s.facts.wavelength === 0.8 && texts(s).filter((t) => t === "N").length === 4, JSON.stringify(s.facts));
});

section("Chemistry");
const water = { atoms: [{ el: "O" }, { el: "H" }, { el: "H" }], bonds: [{ a: 1, b: 2 }, { a: 1, b: 3 }], formula: "H2O" };
const dots = (d) => d.items.filter((i) => i.t === "circle" && i.rx === 2.6).length;
test("Lewis structure of water: 8 valence electrons, two bonds, two lone pairs on oxygen, bent", () => {
  const d = good("molecule", water);
  ok(d.facts.valence_electrons === 8 && dots(d) === 4 && d.items.filter((i) => i.t === "line" && i.pts.length === 2).length === 2, `dots ${dots(d)}`);
  ok(d.facts.lone_pairs[0].atom === "O1" && d.facts.lone_pairs[0].pairs === 2 && d.facts.shape_around_central_atom.shape === "bent", JSON.stringify(d.facts));
  const O = d.items.find((i) => i.s === "O"), hs = d.items.filter((i) => i.s === "H");
  const ang = (h) => Math.atan2(-(h.y - O.y), h.x - O.x), bend = Math.abs(((ang(hs[0]) - ang(hs[1])) * 180) / Math.PI);
  ok(bend > 60 && bend < 130, `the H–O–H angle is drawn at ${bend.toFixed(0)}°, which is not bent`);
});
test("structures that break the rules are refused: wrong valence, broken octet, wrong formula, loose atoms", () => {
  bad("molecule", { atoms: [{ el: "C" }, { el: "O" }, { el: "O" }], bonds: [{ a: 1, b: 2 }, { a: 1, b: 3 }] }, /octet/);
  bad("molecule", { atoms: [{ el: "C" }, ...Array(5).fill({ el: "H" })], bonds: [2, 3, 4, 5, 6].map((b) => ({ a: 1, b })) }, /5 bonds/);
  bad("molecule", { atoms: [{ el: "H" }, { el: "O" }, { el: "H" }, { el: "H" }], bonds: [{ a: 1, b: 2 }, { a: 1, b: 3 }, { a: 2, b: 4 }] }, /hydrogen/);
  bad("molecule", { ...water, formula: "H2O2" }, /don't match the formula/);
  bad("molecule", { atoms: [{ el: "O" }, { el: "H" }, { el: "H" }, { el: "H" }], bonds: [{ a: 1, b: 2 }, { a: 1, b: 3 }] }, /Not every atom is joined/);
  bad("molecule", { atoms: [{ el: "N" }, ...Array(4).fill({ el: "H" })], bonds: [2, 3, 4, 5].map((b) => ({ a: 1, b })) }, /nitrogen/);
  bad("molecule", { atoms: [{ el: "Xx" }, { el: "H" }], bonds: [{ a: 1, b: 2 }] }, /not an element/);
});
test("shapes of common molecules come from the electron count", () => {
  const X = (c, n, extra = {}) => ({ atoms: [{ el: c, ...extra }, ...Array(n).fill({ el: c === "B" ? "F" : "H" })], bonds: Array.from({ length: n }, (_, i) => ({ a: 1, b: i + 2 })) });
  const shape = (s) => good("molecule", s).facts.shape_around_central_atom;
  ok(shape(X("C", 4)).shape === "tetrahedral" && shape(X("C", 4)).bond_angle === "109.5°", "CH4");
  ok(shape(X("N", 3)).shape === "trigonal pyramidal" && shape(X("N", 3)).lone_pairs === 1, "NH3");
  ok(shape(X("B", 3)).shape === "trigonal planar", "BF3");
  ok(shape(X("N", 4, { charge: 1 })).shape === "tetrahedral" && good("molecule", X("N", 4, { charge: 1 })).facts.overall_charge === 1, "NH4+");
  const co2 = good("molecule", { atoms: [{ el: "C" }, { el: "O" }, { el: "O" }], bonds: [{ a: 1, b: 2, order: 2 }, { a: 1, b: 3, order: 2 }] });
  ok(co2.facts.shape_around_central_atom.shape === "linear" && dots(co2) === 8 && co2.items.filter((i) => i.t === "line" && i.pts.length === 2).length === 4, "CO2: two double bonds and four lone pairs");
});
test("organic structures: ethanol and benzene are valid and laid out without collisions", () => {
  const eth = good("molecule", { atoms: [{ el: "C" }, { el: "C" }, { el: "O" }, ...Array(6).fill({ el: "H" })], bonds: [{ a: 1, b: 2 }, { a: 2, b: 3 }, { a: 1, b: 4 }, { a: 1, b: 5 }, { a: 1, b: 6 }, { a: 2, b: 7 }, { a: 2, b: 8 }, { a: 3, b: 9 }], formula: "C2H6O" });
  ok(eth.facts.atoms.C === 2 && eth.facts.atoms.H === 6 && eth.facts.lone_pairs[0].atom === "O3", JSON.stringify(eth.facts));
  const bz = good("molecule", { atoms: [...Array(6).fill({ el: "C" }), ...Array(6).fill({ el: "H" })], bonds: [0, 1, 2, 3, 4, 5].flatMap((i) => [{ a: i + 1, b: ((i + 1) % 6) + 1, order: i % 2 ? 1 : 2 }, { a: i + 1, b: i + 7 }]), formula: "C6H6" });
  const cs = bz.items.filter((i) => i.s === "C"), mx = cs.reduce((t, c) => t + c.x, 0) / 6, my = cs.reduce((t, c) => t + c.y, 0) / 6, rs = cs.map((c) => Math.hypot(c.x - mx, c.y - my));
  ok(rs.every((r) => close(r, rs[0], 0.01)), "the six carbons of benzene should sit on a regular hexagon");
  const sym = bz.items.filter((i) => i.s === "C" || i.s === "H");
  ok(sym.every((a, i) => sym.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) > 40)), "atoms overlap");
});
test("balanced equations pass; unbalanced ones are refused with the balanced version", () => {
  const d = good("reaction", { equation: "2H2 + O2 -> 2H2O" });
  ok(d.facts.atoms_each_side.H === 4 && d.facts.atoms_each_side.O === 2, JSON.stringify(d.facts));
  ok(d.items.filter((i) => i.t === "circle" && i.rx === 12).length === 12, "the particle picture must show 6 atoms before and the same 6 after");
  good("reaction", { equation: "Ca(OH)2 + 2HCl -> CaCl2 + 2H2O" });
  good("reaction", { equation: "CH4(g) + 2O2(g) -> CO2(g) + 2H2O(l)" });
  ok(/2H₂ \+ O₂ → 2H₂O/.test(bad("reaction", { equation: "H2 + O2 -> H2O" }, /not balanced/).errors[0]), "should suggest the balanced equation");
  ok(/C₃H₈ \+ 5O₂ → 3CO₂ \+ 4H₂O/.test(bad("reaction", { equation: "C3H8 + O2 -> CO2 + H2O" }).errors[0]), "propane");
  bad("reaction", { equation: "NaCl -> Na + Br2" }, /only one side/);
  bad("reaction", { equation: "2H2 + O2" }, /arrow/);
});
test("charge is conserved in ionic equations", () => {
  good("reaction", { equation: "Cu^2+ + 2e^- -> Cu" });
  good("reaction", { equation: "Ag^+(aq) + Cl^-(aq) -> AgCl(s)" });
  ok(/Fe³⁺ \+ 3e⁻ → Fe/.test(bad("reaction", { equation: "Fe^3+ + e^- -> Fe" }, /charge 2 on the left/).errors[0]), "should suggest 3 electrons");
});
test("ionic bonding: charges and ratios from the groups", () => {
  const f = (m, x) => good("ionic_bond", { metal: m, nonmetal: x }).facts;
  ok(f("Na", "Cl").formula === "NaCl" && f("Mg", "Cl").formula === "MgCl2" && f("Al", "O").formula === "Al2O3" && f("Ca", "N").formula === "Ca3N2" && f("Al", "O").name === "aluminium oxide", "formulas");
  const d = good("ionic_bond", { metal: "Mg", nonmetal: "Cl" });
  ok(arrows(d, "red").length === 2 && arrows(d, "red").every((a) => a.x2 > a.x1), "magnesium should give one electron to each of two chlorines");
  bad("ionic_bond", { metal: "Cl", nonmetal: "Na" }, /metal must be/);
});
test("Bohr models: shells filled 2, 8, 8, with the right particles, and impossible ions refused", () => {
  const na = good("bohr", { element: "Na" });
  ok(na.facts.shells.join() === "2,8,1" && na.facts.neutrons === 12 && na.items.filter((i) => i.t === "circle" && i.rx === 7).length === 11, JSON.stringify(na.facts));
  ok(good("bohr", { element: "Cl", ion_charge: -1 }).facts.shells.join() === "2,8,8" && good("bohr", { element: "Ca", ion_charge: 2 }).facts.shells.join() === "2,8,8", "ions");
  bad("bohr", { element: "Na", ion_charge: 2 }, /charge \+1/);
  bad("bohr", { element: "Fe" }, /first 20/);
});
test("energy profiles: exothermic and endothermic told apart, and an impossible hill refused", () => {
  const exo = good("energy_profile", { reactants_energy: 100, products_energy: 40, activation_energy: 80 });
  ok(exo.facts.delta_H === -60 && /exothermic/.test(exo.facts.type) && exo.facts.activation_energy_reverse === 140, JSON.stringify(exo.facts));
  const curve = exo.items.find((i) => i.t === "line" && i.pts.length === 101).pts, ys = curve.map((p) => p[1]);
  ok(curve[100][1] > curve[0][1] && Math.min(...ys) < curve[0][1], "products must be drawn lower than reactants, with a hill between");
  ok(/endothermic/.test(good("energy_profile", { reactants_energy: 0, products_energy: 90, activation_energy: 120 }).facts.type), "endothermic");
  // No label may lie on a curve, whatever the numbers (this is what a student reads the values from).
  for (const spec of [{ reactants_energy: 100, products_energy: 40, activation_energy: 80, catalysed_activation_energy: 50 }, { reactants_energy: 0, products_energy: 90, activation_energy: 120, catalysed_activation_energy: 100 }, { reactants_energy: 50, products_energy: 45, activation_energy: 30 }, { reactants_energy: 0, products_energy: -300, activation_energy: 20, catalysed_activation_energy: 10 }]) {
    const d = good("energy_profile", spec), curves = d.items.filter((i) => i.t === "line" && i.pts.length === 101);
    for (const t of d.items.filter((i) => i.t === "text" && !i.caption)) { const b = box(t); ok(!curves.some((c) => c.pts.some(([x, y]) => x > b.x - 2 && x < b.x + b.w + 2 && y > b.y - 2 && y < b.y + b.h + 2)), `"${t.s}" lies on a curve (${JSON.stringify(spec)})`); }
  }
  bad("energy_profile", { reactants_energy: 0, products_energy: 90, activation_energy: 60 }, /above the products/);
  bad("energy_profile", { reactants_energy: 0, products_energy: -20, activation_energy: 50, catalysed_activation_energy: 70 }, /catalyst lowers/);
});

section("Biology");
test("plant and animal cells: only parts that cell has, and every label ends on its part", () => {
  const an = good("cell", { cell: "animal" }), pl = good("cell", { cell: "plant", labels: ["cell wall", "chloroplasts", "vacuole", "nucleus", "mitochondria"] });
  ok(!hasText(an, "Chloroplast") && !hasText(an, "Cell wall") && hasText(an, "Centrioles") && hasText(an, "Lysosome"), "animal cell labels");
  ok(hasText(pl, "Chloroplast") && hasText(pl, "Cell wall") && hasText(pl, "Central vacuole") && !hasText(pl, "Centrioles"), "plant cell labels");
  for (const d of [an, pl]) {
    const ends = d.items.filter((i) => i.t === "circle" && i.rx === 3.2), leaders = d.items.filter((i) => i.t === "line" && i.pts.length === 2 && i.c === "#2b2a3a" && i.w === 1.6);
    ok(leaders.length === d.facts.labelled.length && leaders.every((l) => ends.some((e) => close(e.x, l.pts[1][0], 1e-6) && close(e.y, l.pts[1][1], 1e-6))), "a label's line must end on a marked point");
  }
  // the nucleus label really lands inside the nucleus, and the chloroplast label inside a chloroplast
  const leaderFor = (d, name) => { const t = d.items.find((i) => i.s === name), all = d.items.filter((i) => i.t === "line" && i.pts.length === 2 && i.w === 1.6); return all.sort((a, b) => Math.abs(a.pts[0][1] + 6 - t.y) + Math.abs(a.pts[0][0] - t.x) - (Math.abs(b.pts[0][1] + 6 - t.y) + Math.abs(b.pts[0][0] - t.x)))[0].pts[1]; };
  const nuc = an.items.find((i) => i.t === "circle" && i.fill === "#b9a0e6"), n = leaderFor(an, "Nucleus");
  ok(Math.hypot(n[0] - nuc.x, n[1] - nuc.y) < nuc.rx, "the Nucleus label does not point into the nucleus");
  const ch = leaderFor(pl, "Chloroplast");
  ok(pl.items.some((i) => i.t === "circle" && i.fill === "#6cc04a" && ((ch[0] - i.x) / i.rx) ** 2 + ((ch[1] - i.y) / i.ry) ** 2 <= 1), "the Chloroplast label does not point into a chloroplast");
  bad("cell", { cell: "animal", labels: ["chloroplast"] }, /no chloroplasts/);
  bad("cell", { cell: "animal", labels: ["cell wall"] }, /no cell wall/);
  bad("cell", { cell: "plant", labels: ["centrioles"] }, /no centrioles/);
  bad("cell", { cell: "prokaryote", labels: ["nucleus"] }, /no nucleus/);
  bad("cell", { cell: "prokaryote", labels: ["mitochondria"] }, /membrane-bound/);
  bad("cell", { cell: "animal", labels: ["flux capacitor"] }, /not a part/);
});
test("DNA: complementary pairs, antiparallel strands and the right number of hydrogen bonds", () => {
  const d = good("dna", { sequence: "ATGGCA" });
  ok(d.facts.template_strand_3_to_5 === "TACCGT" && d.facts.hydrogen_bonds === 3 * 2 + 3 * 3, JSON.stringify(d.facts));
  ok(d.items.filter((i) => i.t === "line" && i.dash === "3 4").length === 15, "dashes should be 2 per A–T and 3 per G–C");
  const ends = d.items.filter((i) => i.s === "5′" || i.s === "3′").sort((a, b) => a.y - b.y || a.x - b.x).map((i) => i.s).join(" ");
  ok(ends === "5′ 3′ 3′ 5′", `strand ends read ${ends}: they must run in opposite directions`);
  bad("dna", { sequence: "AUGC" }, /T, not U/);
});
test("replication, transcription and translation are worked out from the sequence", () => {
  const rep = good("dna", { sequence: "ATGC", process: "replication" });
  ok(texts(rep).filter((t) => t === "old strand").length === 2 && texts(rep).filter((t) => t === "new strand").length === 2 && /semi-conservative/.test(rep.facts.result), "each new molecule needs one old and one new strand");
  ok(good("dna", { sequence: "TACCGT", strand: "template", process: "transcription" }).facts.mRNA_5_to_3 === "AUGGCA", "mRNA from the template strand");
  const tr = good("dna", { sequence: "ATGGCATAA", process: "translation" });
  ok(tr.facts.mRNA_5_to_3 === "AUGGCAUAA" && tr.facts.amino_acids.join() === "Met,Ala" && tr.facts.codons[2] === "UAA = STOP", JSON.stringify(tr.facts));
  ok(good("dna", { sequence: "TTTAAAGGGTGG", process: "translation" }).facts.amino_acids.join() === "Phe,Lys,Gly,Trp", "codon table");
});
test("mitosis is always drawn in the order it happens", () => {
  const d = good("mitosis", { stages: ["anaphase", "prophase", "telophase", "metaphase"] });
  ok(d.facts.order.join() === "prophase,metaphase,anaphase,telophase", d.facts.order.join());
  const xs = ["1. Prophase", "2. Metaphase", "3. Anaphase", "4. Telophase"].map((s) => d.items.find((i) => i.s === s).x);
  ok(xs.every((x, i) => i === 0 || x > xs[i - 1]), "stages should run left to right in order, and be numbered");
  const six = good("mitosis", {}), at = (n) => six.items.find((i) => i.t === "text" && i.s.startsWith(`${n}. `));
  ok(at(4).y > at(3).y && at(4).x === at(1).x && at(6).s === "6. Cytokinesis", "six stages go in two rows, read left to right then down");
  ok(good("mitosis", {}).facts.order.length === 6, "all six stages by default");
  bad("mitosis", { stages: ["meiosis I"] }, /not a stage this draws/);
});
test("Punnett squares: ratios computed from the parents", () => {
  const m = good("punnett", { parents: ["Aa", "Aa"] }).facts;
  ok(m.genotypes.join() === "Aa: 2 of 4,AA: 1 of 4,aa: 1 of 4" && m.phenotypes.join() === "A_: 3 of 4,aa: 1 of 4", JSON.stringify(m));
  ok(good("punnett", { parents: ["AaBb", "AaBb"] }).facts.phenotypes.map((s) => s.split(": ")[1]).join() === "9 of 16,3 of 16,3 of 16,1 of 16", "9:3:3:1");
  ok(good("punnett", { parents: ["Aa", "aa"] }).facts.phenotypes.sort().join() === "A_: 2 of 4,aa: 2 of 4", "test cross");
  bad("punnett", { parents: ["Aa", "Bb"] }, /same genes/);
  bad("punnett", { parents: ["AB", "ab"] }, /not one gene/);
});
test("the circulation: each vessel carries the right blood in the right order", () => {
  const d = good("circulation", {}), o = d.facts.order;
  ok(o.join(" > ") === "body > vena cava > right atrium > right ventricle > pulmonary artery > lungs > pulmonary veins > left atrium > left ventricle > aorta > body", o.join(" > "));
  const colour = (name) => d.items.find((i) => i.s === name).c;
  ok(colour("pulmonary artery") === "#1f5fbf" && colour("vena cava") === "#1f5fbf" && colour("pulmonary veins") === "#cf3434" && colour("aorta") === "#cf3434", "oxygen-poor vessels must be blue and oxygen-rich ones red");
  const lungs = d.items.find((i) => i.s === "Lungs"), body = d.items.find((i) => i.s === "Rest of the body"), flows = d.items.filter((i) => i.arrowEnd);
  const blueToLungs = flows.find((f) => f.c === "#1f5fbf" && Math.abs(f.pts[f.pts.length - 1][1] - lungs.y) < 20), redToBody = flows.find((f) => f.c === "#cf3434" && Math.abs(f.pts[f.pts.length - 1][1] - body.y) < 20);
  ok(blueToLungs && redToBody && flows.length === 4, "blue blood must arrive at the lungs and red blood at the body");
});
test("food webs: arrows run from the food to the eater, and loops are refused", () => {
  const d = good("food_web", { organisms: [{ name: "Grass" }, { name: "Rabbit", eats: ["Grass"] }, { name: "Fox", eats: ["Rabbit"] }, { name: "Bear", eats: ["Grass", "Rabbit"] }] });
  const at = (n) => d.items.find((i) => i.s === n), lv = Object.fromEntries(d.facts.organisms.map((o) => [o.name, o]));
  ok(lv.Grass.role === "producer" && lv.Rabbit.trophic_level === 2 && lv.Fox.role === "carnivore" && lv.Bear.role === "omnivore", JSON.stringify(d.facts.organisms));
  ok(at("Grass").y > at("Rabbit").y && at("Rabbit").y > at("Fox").y, "producers belong at the bottom");
  const a = arrows(d, "#d9781f");
  ok(a.length === 4 && a.every((x) => x.y2 < x.y1), "every arrow should point up, from what is eaten to what eats it");
  // Grass → Bear skips a level: it must go round the Rabbit box, not through it (that would look like two links that aren't there).
  const rb = at("Rabbit"), segs = [...a.map((x) => [[x.x1, x.y1], [x.x2, x.y2]]), ...d.items.filter((i) => i.t === "line" && i.c === "#d9781f").flatMap((l) => l.pts.slice(1).map((q, k) => [l.pts[k], q]))];
  const inBox = ([[x1, y1], [x2, y2]]) => { for (let t = 0.05; t <= 0.95; t += 0.01) if (Math.abs(x1 + (x2 - x1) * t - rb.x) < 70 && Math.abs(y1 + (y2 - y1) * t - (rb.y - 7)) < 20) return true; return false; };
  ok(!segs.some(inBox), "an arrow runs through the Rabbit box");
  bad("food_web", { organisms: [{ name: "Grass" }, { name: "A very long organism name indeed", eats: ["Grass"] }] }, /24 letters/);
  bad("food_web", { organisms: [{ name: "A", eats: ["B"] }, { name: "B", eats: ["A"] }, { name: "Grass" }] }, /loop/);
  bad("food_web", { organisms: [{ name: "Rabbit", eats: ["Carrot"] }, { name: "Grass" }] }, /isn't one of the organisms/);
  bad("food_web", { organisms: [{ name: "A", eats: ["B"] }, { name: "B", eats: ["A"] }] }, /producer/);
});
test("energy pyramids must lose energy at every level", () => {
  ok(good("energy_pyramid", { levels: [{ name: "Grass", energy: 10000 }, { name: "Rabbits", energy: 1000 }, { name: "Foxes", energy: 100 }] }).facts.passed_up_percent[0].endsWith("10%"), "10%");
  bad("energy_pyramid", { levels: [{ name: "Grass", energy: 100 }, { name: "Rabbits", energy: 1000 }] }, /energy is lost/);
});

section("More of each subject");
test("sectors and solids: arc length, areas and volumes from the formulas, the sector drawn to scale", () => {
  const d = good("sector", { radius: 5, angle_deg: 72 });
  ok(close(d.facts.arc_length, 2 * Math.PI, 1e-3) && close(d.facts.sector_area, 5 * Math.PI, 1e-3) && d.scale === "scale", JSON.stringify(d.facts));
  const arc = d.items.find((i) => i.t === "line" && i.c === "red"), c = d.items.find((i) => i.t === "circle" && i.rx === 170), first = arc.pts[0], last = arc.pts[arc.pts.length - 1];
  const swept = ((Math.atan2(-(last[1] - c.y), last[0] - c.x) - Math.atan2(-(first[1] - c.y), first[0] - c.x)) * 180) / Math.PI;
  ok(close(swept, 72, 1e-6) && arc.pts.every((q) => close(Math.hypot(q[0] - c.x, q[1] - c.y), 170, 1e-6)), `the arc sweeps ${swept}°`);
  ok(close(good("solid", { shape: "cone", radius: 3, height: 4 }).facts.volume, 12 * Math.PI, 1e-3) && good("solid", { shape: "cone", radius: 3, height: 4 }).facts.slant_height === 5, "cone");
  ok(close(good("solid", { shape: "sphere", radius: 6 }).facts.volume, 288 * Math.PI, 1e-3) && good("solid", { shape: "rectangular_prism", length: 4, width: 3, height: 2 }).facts.surface_area === 52 && close(good("solid", { shape: "cylinder", radius: 3, height: 5 }).facts.surface_area, 48 * Math.PI, 1e-3), "volumes and areas");
  bad("sector", { radius: 5, angle_deg: 400 }, /less than 360/); bad("solid", { shape: "torus" }, /shape must be/);
});
test("box plots: quartiles, whiskers and outliers computed from the data and drawn to scale", () => {
  const d = good("box_plot", { data: [30, 2, 4, 4, 5, 7, 8, 9, 10, 12, 13] }), f = d.facts;
  ok(f.q1 === 4 && f.median === 8 && f.q3 === 12 && f.iqr === 8 && f.outliers.join() === "30" && f.whiskers_reach.join() === "2,13", JSON.stringify(f));
  const axis = d.items.find((i) => i.t === "line" && i.pts.length === 2 && i.pts[0][1] === i.pts[1][1] && Math.abs(i.pts[1][0] - i.pts[0][0] - 520) < 1e-6), X = (v) => axis.pts[0][0] + (v / 30) * 520;
  const boxItem = d.items.find((i) => i.t === "line" && i.close && i.fill === "#bcd6f2"), med = d.items.find((i) => i.t === "line" && i.c === "red"), dot = d.items.find((i) => i.t === "circle" && i.c === "orange");
  ok(close(boxItem.pts[0][0], X(4), 1e-6) && close(boxItem.pts[1][0], X(12), 1e-6) && close(med.pts[0][0], X(8), 1e-6) && close(dot.x, X(30), 1e-6), "the box, median or outlier is in the wrong place");
  ok(good("box_plot", { data: [1, 2, 3, 4] }).facts.q1 === 1.5, "even count");
});
test("collisions conserve momentum; made-up results are refused", () => {
  const e = good("collision", { m1: 2, m2: 3, v1: 5, v2: 0, collision: "elastic" }).facts;
  ok(e.v1_after === -1 && e.v2_after === 4 && e.kinetic_energy_lost_J === 0 && e.momentum_after === 10, JSON.stringify(e));
  const s = good("collision", { m1: 2, m2: 3, v1: 5, v2: -2, collision: "perfectly_inelastic" }).facts;
  ok(s.v1_after === 0.8 && s.v2_after === 0.8 && close(s.kinetic_energy_lost_J, 29.4), JSON.stringify(s));
  ok(good("collision", { m1: 1, m2: 1, v1: 4, v2: 0, v1_after: 1, v2_after: 3 }).facts.type === "inelastic", "given speeds");
  bad("collision", { m1: 1, m2: 1, v1: 4, v2: 0, v1_after: 1, v2_after: 4 }, /Momentum is not conserved.*must be 3 m\/s/);
  bad("collision", { m1: 1, m2: 1, v1: 4, v2: 0, v1_after: -2, v2_after: 6 }, /create kinetic energy/);
  bad("collision", { m1: 1, m2: 1, v1: 1, v2: 3, collision: "elastic" }, /never meet/);
});
test("torque: each force's turning effect, the net torque, and a false claim of balance refused", () => {
  const b = good("torque", { forces: [{ position: -2, magnitude: 30, direction: "down" }, { position: 3, magnitude: 20, direction: "down" }], balanced: true });
  ok(b.facts.net_torque_Nm === 0 && b.facts.torques_Nm[0].turns === "anticlockwise" && b.facts.torques_Nm[1].turns === "clockwise", JSON.stringify(b.facts));
  const [f1, f2] = [arrows(b, "red")[0], arrows(b, "blue")[0]];
  ok(f1.y2 > f1.y1 && f2.y2 > f2.y1 && close((f2.x1 - f1.x1) / 5, Math.abs(f1.x1 - b.items.find((i) => i.s === "pivot").x) / 2, 1e-6), "forces must point down, at 2 m left and 3 m right of the pivot");
  bad("torque", { forces: [{ position: -2, magnitude: 30, direction: "down" }, { position: 3, magnitude: 25, direction: "down" }], balanced: true }, /does not balance.*−?15|-15/);
});
test("electric field lines leave positive charges, enter negative ones, and never cross", () => {
  for (const kind of ["positive", "negative", "dipole", "two_positive", "two_negative"]) {
    const d = good("electric_field", { arrangement: kind }), qs = d.items.filter((i) => i.t === "circle" && i.rx === 18).map((c) => ({ x: c.x, y: c.y, q: c.fill === "#f6c9c9" ? 1 : -1 }));
    const heads = arrows(d, "#3b62b8");
    ok(heads.length >= 10, `${kind}: too few lines`);
    for (const a of heads) { // each arrow must point the way a positive test charge would be pushed
      let ex = 0, ey = 0; for (const c of qs) { const dx = a.x1 - c.x, dy = a.y1 - c.y, r3 = Math.hypot(dx, dy) ** 3; ex += (c.q * dx) / r3; ey += (c.q * dy) / r3; }
      ok(ex * (a.x2 - a.x1) + ey * (a.y2 - a.y1) > 0, `${kind}: an arrow points against the field`);
    }
    const lines = d.items.filter((i) => i.t === "line" && i.c === "#3b62b8");
    for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) ok(!lines[i].pts.some((q, k) => k % 4 === 0 && lines[j].pts.some((r) => Math.hypot(q[0] - r[0], q[1] - r[1]) < 1.2 && qs.every((c) => Math.hypot(q[0] - c.x, q[1] - c.y) > 30))), `${kind}: two field lines cross`);
  }
  const pl = good("electric_field", { arrangement: "parallel_plates" });
  ok(arrows(pl, "#3b62b8").every((a) => a.x1 === a.x2 && a.y2 > a.y1) && /uniform/.test(pl.facts.field), "between plates the lines run straight from + to −");
});
test("double-slit fringes and titration curves are computed, not sketched", () => {
  const f = good("interference", { wavelength_nm: 650, slit_separation_mm: 0.25, screen_distance_m: 2 });
  ok(f.facts.fringe_spacing_mm === 5.2 && hasText(f, "m = 1: 5.2 mm") && hasText(f, "m = −2: −10.4 mm"), JSON.stringify(f.facts));
  const up = f.items.find((i) => i.t === "text" && i.s.startsWith("m = 1:")), down = f.items.find((i) => i.t === "text" && i.s.startsWith("m = −1:"));
  ok(up.y < down.y, "positive orders belong above the centre");
  const strong = good("titration", { acid_concentration: 0.1, acid_volume_ml: 25, base_concentration: 0.1 }).facts, weak = good("titration", { acid_concentration: 0.1, acid_volume_ml: 25, base_concentration: 0.1, ka: 1.8e-5 });
  ok(strong.equivalence_volume_ml === 25 && strong.ph_at_equivalence === 7 && strong.ph_at_start === 1, JSON.stringify(strong));
  ok(weak.facts.ph_at_start === 2.88 && weak.facts.ph_at_equivalence === 8.72 && close(weak.facts.ph_at_half_equivalence, 4.74, 0.005) && weak.scale === "scale", JSON.stringify(weak.facts));
  const curve = weak.items.find((i) => i.t === "line" && i.c === "blue").pts;
  ok(curve.every((q, k) => k === 0 || (q[0] >= curve[k - 1][0] && q[1] <= curve[k - 1][1] + 1e-9)), "pH must never fall as base is added");
});
test("electron configurations follow the filling rules, with the chromium and copper exceptions", () => {
  const cfg = (e) => good("orbitals", { element: e }).facts;
  ok(cfg("N").configuration === "1s² 2s² 2p³" && cfg("N").unpaired_electrons === 3 && cfg("O").unpaired_electrons === 2, "Hund's rule");
  ok(cfg("Fe").configuration === "1s² 2s² 2p⁶ 3s² 3p⁶ 3d⁶ 4s²" && cfg("Fe").unpaired_electrons === 4 && cfg("Cr").configuration.endsWith("3d⁵ 4s¹") && cfg("Cu").configuration.endsWith("3d¹⁰ 4s¹") && cfg("Kr").unpaired_electrons === 0, "d block");
  for (const [el, z] of [["N", 7], ["Fe", 26], ["Cu", 29], ["Kr", 36]]) { const d = good("orbitals", { element: el }); ok(arrows(d, "red").length + arrows(d, "blue").length === z && arrows(d, "red").every((a) => a.y2 < a.y1) && arrows(d, "blue").every((a) => a.y2 > a.y1), `${el}: the arrows should add up to ${z} electrons, up before down`); }
  bad("orbitals", { element: "Ag" }, /first 36/);
});
test("the periodic table puts every element in its group and period", () => {
  const d = good("periodic_table", { highlight: ["Na"] }), cell = 36, at = (sym) => d.items.find((i) => i.t === "text" && i.s === sym && i.size === 15), H = at("H");
  const col = (sym) => Math.round((at(sym).x - H.x) / cell) + 1, row = (sym) => Math.round((at(sym).y - H.y) / 40) + 1;
  for (const [sym, g, r] of [["He", 18, 1], ["Li", 1, 2], ["B", 13, 2], ["Ne", 18, 2], ["Al", 13, 3], ["Sc", 3, 4], ["Zn", 12, 4], ["Kr", 18, 4], ["Hf", 4, 6], ["Au", 11, 6], ["Rn", 18, 6], ["Rf", 4, 7], ["Og", 18, 7]]) ok(col(sym) === g && row(sym) === r, `${sym} is drawn in group ${col(sym)}, period ${row(sym)}`);
  ok(d.items.filter((i) => i.t === "text" && i.size === 15).length === 118 && d.facts.group === 1 && d.facts.period === 3 && d.facts.valence_electrons === 1 && d.facts.kind === "metal", JSON.stringify(d.facts).slice(0, 200));
  ok(good("periodic_table", { highlight: "halogens" }).facts.highlighted.join() === "F,Cl,Br,I,At,Ts" && good("periodic_table", { group: 2 }).facts.highlighted.join() === "Be,Mg,Ca,Sr,Ba,Ra" && good("periodic_table", { period: 2 }).facts.highlighted.length === 8, "families");
  bad("periodic_table", { highlight: ["Xx"] }, /not an element/);
});
test("meiosis, sex-linked crosses, body systems and the two energy processes say the right things in the right order", () => {
  const m = good("meiosis", {});
  ok(m.facts.daughter_cells === 4 && m.facts.identical === false && /halves/.test(m.facts.chromosome_number) && m.facts.separates_in_meiosis_I === "homologous chromosomes", JSON.stringify(m.facts).slice(0, 200));
  const names = ["1. Prophase I", "2. Metaphase I", "3. Anaphase I", "4. Telophase I", "5. Anaphase II", "6. Four cells"].map((s) => m.items.find((i) => i.s === s));
  ok(names.every(Boolean) && names[1].x > names[0].x && names[3].y > names[0].y, "stages out of order");
  ok(m.items.filter((i) => i.t === "circle" && i.rx === 27).length === 4, "meiosis ends with four cells");
  const x = good("punnett", { parents: ["XHXh", "XhY"] }).facts.offspring.sort().join("; ");
  ok(x === "daughter: carrier (dominant trait shows): 1 of 4; daughter: recessive trait: 1 of 4; son: dominant trait: 1 of 4; son: recessive trait: 1 of 4", x);
  ok(good("punnett", { parents: ["XhY", "XHXH"] }).facts.offspring.join("; ") === "daughter: carrier (dominant trait shows): 2 of 4; son: dominant trait: 2 of 4", "an affected father and a non-carrier mother: all daughters carriers, no sons affected");
  ok(good("punnett", { parents: ["Rr", "Rr"], dominance: "incomplete" }).facts.phenotypes.join("; ") === "Rr: in-between trait: 2 of 4; RR: first trait: 1 of 4; rr: second trait: 1 of 4", "1 : 2 : 1");
  ok(good("body_system", { system: "digestive" }).facts.order.join(" > ") === "Mouth > Esophagus > Stomach > Small intestine > Large intestine > Rectum and anus" && good("body_system", { system: "respiratory" }).facts.order.join(" > ") === "Nose and mouth > Pharynx and larynx > Trachea > Bronchi > Bronchioles > Alveoli" && good("body_system", { system: "excretory" }).facts.order[1] === "Kidneys", "order of organs");
  const dig = good("body_system", { system: "digestive" }), ys = dig.facts.order.map((n) => dig.items.find((i) => i.s === n).y);
  ok(ys.every((y, i) => i === 0 || y > ys[i - 1]) && arrows(dig, "#d9781f").every((a) => a.y2 > a.y1), "organs should run top to bottom with arrows pointing onwards");
  const ps = good("energy_process", { process: "photosynthesis" }), cr = good("energy_process", { process: "cellular_respiration" });
  ok(ps.facts.equation === "6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂" && ps.facts.stages[0].gives_out.join() === "O₂" && ps.facts.stages[1].takes_in.join() === "CO₂", JSON.stringify(ps.facts.stages));
  ok(cr.facts.stages.map((s) => s.stage).join(" > ") === "Glycolysis > Krebs cycle > Electron transport" && cr.facts.stages[2].takes_in.join() === "O₂" && cr.facts.stages[0].where === "cytoplasm", JSON.stringify(cr.facts.stages));
  bad("body_system", { system: "lymphatic" }, /not drawn yet/);
  ok(good("cell", { cell: "plant", level: "basic" }).facts.labelled.length < good("cell", { cell: "plant" }).facts.labelled.length, "a basic cell should name fewer parts");
});

section("The last gaps");
test("histograms and scatter plots: counts, the line of best fit and r come from the data", () => {
  const h = good("histogram", { data: [1, 2, 2, 3, 3, 3, 4, 4, 5, 9], bin_width: 2, bin_start: 0 });
  ok(h.facts.classes.map((c) => c.frequency).join() === "1,5,3,0,1" && h.facts.modal_class === "2 to 4" && h.scale === "scale", JSON.stringify(h.facts.classes));
  const bars = h.items.filter((i) => i.t === "line" && i.close && i.fill === "#bcd6f2"), tall = (b) => b.pts[0][1] - b.pts[2][1];
  ok(bars.length === 4 && close(tall(bars[1]) / tall(bars[0]), 5, 1e-6) && close(tall(bars[2]) / tall(bars[0]), 3, 1e-6) && close(bars[0].pts[1][0], bars[1].pts[0][0], 1e-9), "bar heights must be in proportion to the counts, and bars must touch");
  const s = good("scatter_plot", { points: [{ x: 1, y: 3 }, { x: 2, y: 5 }, { x: 3, y: 7 }, { x: 4, y: 9 }] });
  ok(s.facts.slope === 2 && s.facts.y_intercept === 1 && s.facts.r === 1, JSON.stringify(s.facts));
  const dots = s.items.filter((i) => i.t === "circle" && i.rx === 5.5), fit = s.items.find((i) => i.t === "line" && i.c === "red").pts;
  ok(dots.length === 4 && dots.every((d) => { const t = (d.x - fit[0][0]) / (fit[1][0] - fit[0][0]); return Math.abs(fit[0][1] + t * (fit[1][1] - fit[0][1]) - d.y) < 0.01; }), "with r = 1 every point must lie on the drawn line");
  const neg = good("scatter_plot", { points: [{ x: 10, y: 95 }, { x: 20, y: 80 }, { x: 30, y: 72 }, { x: 40, y: 55 }, { x: 50, y: 41 }] }).facts;
  ok(neg.slope === -1.33 && neg.y_intercept === 108.5 && neg.r === -0.995 && neg.correlation === "strong negative", JSON.stringify(neg));
  bad("scatter_plot", { points: [{ x: 1, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }] }, /same x/);
});
test("circle theorems hold on the drawing itself, measured from the points", () => {
  const P = (d, name) => { const t = d.items.find((i) => i.t === "text" && i.s === name), dots = d.items.filter((i) => i.t === "circle" && i.rx === 5); return dots.sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0]; };
  const ang = (V, A, B) => { const u = [A.x - V.x, A.y - V.y], v = [B.x - V.x, B.y - V.y]; return (Math.acos((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))) * 180) / Math.PI; };
  for (const t of [20, 35, 62, 80]) { const d = good("circle_theorem", { theorem: "central_angle", angle_deg: t }), O = d.items.find((i) => i.t === "text" && i.s === "O"), c = d.items.find((i) => i.t === "circle" && i.rx === 160); ok(close(ang(P(d, "P"), P(d, "A"), P(d, "B")), t, 1e-6) && close(ang(c, P(d, "A"), P(d, "B")), 2 * t, 1e-6) && d.facts.angle_at_centre === 2 * t && O, `central angle at ${t}°`); }
  for (const a of [30, 60, 150]) { const d = good("circle_theorem", { theorem: "semicircle", angle_deg: a }); ok(close(ang(P(d, "P"), P(d, "A"), P(d, "B")), 90, 1e-6), "angle in a semicircle"); }
  const q = good("circle_theorem", { theorem: "cyclic_quadrilateral", angle_deg: 110 }), [A, B, C, D2] = ["A", "B", "C", "D"].map((n) => P(q, n)), c = q.items.find((i) => i.t === "circle" && i.rx === 160);
  ok([A, B, C, D2].every((v) => close(Math.hypot(v.x - c.x, v.y - c.y), 160, 1e-6)) && close(ang(A, D2, B) + ang(C, B, D2), 180, 1e-6) && close(ang(B, A, C) + ang(D2, C, A), 180, 1e-6) && q.facts.A_plus_C === 180, "opposite angles of a cyclic quadrilateral");
  const s = good("circle_theorem", { theorem: "same_segment" }); ok(close(ang(P(s, "P"), P(s, "A"), P(s, "B")), ang(P(s, "Q"), P(s, "A"), P(s, "B")), 1e-6), "same segment");
  const tg = good("circle_theorem", { theorem: "tangent" }), T = P(tg, "T"), tc = tg.items.find((i) => i.t === "circle" && i.rx === 160), line = tg.items.find((i) => i.t === "line" && i.c === "blue").pts;
  ok(Math.abs((line[1][0] - line[0][0]) * (T.x - tc.x) + (line[1][1] - line[0][1]) * (T.y - tc.y)) < 1e-6, "the tangent must be at right angles to the radius");
  bad("circle_theorem", { theorem: "alternate" }, /theorem must be/);
});
test("gratings and thin films: angles from d sin θ = mλ, and phase flips counted", () => {
  const g = good("diffraction_grating", { wavelength_nm: 633, lines_per_mm: 600 });
  ok(g.facts.highest_order === 2 && g.facts.angles_deg[1].angle === 22.32 && g.facts.angles_deg[2].angle === 49.43 && g.scale === "angles", JSON.stringify(g.facts));
  const first = arrows(g, "orange").map(angleOf).map((a) => (a > 180 ? a - 360 : a)).sort((a, b) => a - b);
  ok(first.length === 5 && close(first[3], 22.32, 0.001) && close(first[4], 49.43, 0.001) && close(first[1], -22.32, 0.001), `beams are drawn at ${first.map((a) => a.toFixed(1))}`);
  bad("diffraction_grating", { wavelength_nm: 700, lines_per_mm: 2000 }, /No bright orders/);
  const soap = good("thin_film", { n_film: 1.33, n_below: 1, wavelength_nm: 560, thickness_nm: 560 / (4 * 1.33) }).facts, coat = good("thin_film", { n_film: 1.38, n_below: 1.5, wavelength_nm: 550, thickness_nm: 550 / (4 * 1.38) }).facts;
  ok(soap.phase_flips === 1 && /^constructive/.test(soap.result) && coat.phase_flips === 2 && /^destructive/.test(coat.result) && coat.thinnest_film_for_dark_nm === 99.64, JSON.stringify([soap, coat]));
});
test("skeletal formulas: carbon always has four bonds, and the formula is counted from the structure", () => {
  const f = (s) => good("skeletal", s).facts;
  ok(f({ carbons: 4 }).formula === "C₄H₁₀" && f({ carbons: 4, double_bonds: [2] }).formula === "C₄H₈" && f({ carbons: 3, groups: [{ carbon: 2, group: "OH" }] }).family === "alcohol" && f({ carbons: 2, groups: [{ carbon: 1, group: "COOH" }] }).formula === "C₂H₄O₂", "chains");
  ok(f({ carbons: 3, groups: [{ carbon: 2, group: "=O" }] }).family === "ketone" && f({ carbons: 3, groups: [{ carbon: 1, group: "=O" }] }).family === "aldehyde" && f({ ring: "benzene" }).formula === "C₆H₆" && f({ ring: "cyclohexane" }).formula === "C₆H₁₂" && f({ ring: "naphthalene" }).formula === "C₁₀H₈" && f({ ring: "benzene", groups: [{ carbon: 1, group: "CH3" }] }).formula === "C₇H₈", "families and rings");
  const but = good("skeletal", { carbons: 4, double_bonds: [2] }), lines = but.items.filter((i) => i.t === "line");
  ok(lines.filter((l) => l.w === 3).length === 3 && lines.filter((l) => l.w === 2.2).length === 1, "but-2-ene: three bonds, one of them double");
  const nap = good("skeletal", { ring: "naphthalene" }).items.filter((i) => i.t === "line");
  ok(nap.filter((l) => l.w === 3).length === 11 && nap.filter((l) => l.w === 2.2).length === 5, "naphthalene: 11 bonds, 5 of them double");
  bad("skeletal", { carbons: 3, double_bonds: [1, 2], groups: [{ carbon: 2, group: "OH" }] }, /Carbon 2 would have 5 bonds/);
  bad("skeletal", { carbons: 3, groups: [{ carbon: 2, group: "COOH" }] }, /end carbon/);
  bad("skeletal", { carbons: 3, groups: [{ carbon: 5, group: "OH" }] }, /no carbon 5/);
});
test("nervous and endocrine systems, and the basic level for younger grades", () => {
  ok(good("body_system", { system: "nervous" }).facts.order.join(" > ") === "Stimulus > Receptor > Sensory neuron > Interneuron in the spinal cord > Motor neuron > Effector (muscle)" && good("body_system", { system: "endocrine" }).facts.order[1] === "Pancreas (beta cells)", "order");
  ok(!hasText(good("body_system", { system: "digestive", level: "basic" }), "Liver") && hasText(good("body_system", { system: "digestive" }), "Liver"), "basic leaves out the helper organs");
  const b = good("energy_process", { process: "photosynthesis", level: "basic" }); ok(b.facts.stages.length === 1 && !hasText(b, "Calvin cycle") && hasText(b, "glucose"), "basic photosynthesis is one box");
  ok(good("periodic_table", { level: "basic" }).items.filter((i) => i.t === "text" && i.size === 15).length === 20, "basic periodic table: the first 20 elements");
  ok(arrows(good("free_body", { surface: "incline", incline_deg: 30, forces: [{ type: "gravity", magnitude: 49 }, { type: "normal" }], show_components: true, level: "basic" }), "red").filter((a) => a.dash).length === 0, "basic free-body diagrams never split gravity into parts");
});

section("Atlas 2.0");
test("function graphs are plotted from the formula: amplitude, period, intercepts and shifts are the real ones", () => {
  const d = good("function_graph", { functions: [{ expression: "3sin(2x)" }] }), c = d.facts.curves[0];
  ok(c.highest_in_view === 3 && c.lowest_in_view === -3 && c.x_intercepts.join() === "−2π,−3π/2,−π,−π/2,0,π/2,π,3π/2,2π" && d.scale === "scale", JSON.stringify(c));
  const curve = d.items.filter((i) => i.t === "line" && i.c === "blue" && i.pts.length > 50)[0].pts, frame = d.items.find((i) => i.t === "line" && i.close && i.bg).pts, W = frame[1][0] - frame[0][0];
  const crests = curve.filter((q, k) => k > 0 && k < curve.length - 1 && q[1] < curve[k - 1][1] && q[1] <= curve[k + 1][1]);
  ok(crests.length === 4 && close((crests[1][0] - crests[0][0]) / W, Math.PI / (4 * Math.PI), 0.01), `period π on a 4π-wide axis: ${crests.length} crests`);
  const two = good("function_graph", { functions: [{ expression: "sin(x)" }, { expression: "cos(x)" }] }), [s1, c1] = ["blue", "red"].map((col) => two.items.find((i) => i.t === "line" && i.c === col && i.pts.length > 50).pts);
  const top = (pts) => pts.reduce((m, q) => (q[1] < m[1] - 1e-9 ? q : m)), W2 = two.items.find((i) => i.t === "line" && i.close && i.bg).pts[1][0];
  const lag = (((top(s1)[0] - top(c1)[0]) % (W2 / 2)) + W2 / 2) % (W2 / 2); // a period is half the 4π-wide axis
  ok(close(lag / W2, 1 / 8, 0.02), `sine's crest must sit a quarter period (π/2) to the right of cosine's, got ${(lag / W2).toFixed(3)} of the axis`);
  ok(hasText(two, "y = sin(x)") && hasText(two, "y = cos(x)") && two.facts.curves[1].y_intercept === 1 && !two.facts.curves[1].identical_to, "two separate labelled curves");
  const same = good("function_graph", { functions: [{ expression: "sin(x)" }, { expression: "cos(x - pi/2)" }] });
  ok(same.facts.curves[1].identical_to === "y = sin(x)" && same.items.find((i) => i.t === "line" && i.c === "red" && i.pts.length > 50).dash, "identical curves are drawn one dashed over the other, never offset");
  const par = good("function_graph", { functions: [{ expression: "x^2 - 4" }], x_min: -4, x_max: 4 }).facts.curves[0];
  ok(par.x_intercepts.join() === "-2,2" && par.y_intercept === -4 && par.lowest_in_view === -4, JSON.stringify(par));
  ok(/breaks/.test(good("function_graph", { functions: [{ expression: "tan(x)" }] }).facts.curves[0].breaks), "tan x has asymptotes, drawn as breaks");
  for (const expression of ["2^x", "e^x", "x^3 - 2x", "x^5"]) ok(!good("function_graph", { functions: [{ expression }] }).facts.curves[0].breaks, `${expression} is steep, not broken`);
  for (const expression of ["1/x", "1/(x-0.3)", "(x+1)/(x-2)", "1/(x-1)^2"]) ok(good("function_graph", { functions: [{ expression }] }).facts.curves[0].breaks, `${expression} has a break`);
  bad("function_graph", { functions: [{ expression: "sin(x" }] }, /could not be read/);
});
test("concept maps: every link must join real boxes, cycles must close, hierarchies must be trees", () => {
  const cyc = good("concept_map", { layout: "cycle", nodes: [{ label: "Evaporation" }, { label: "Condensation" }, { label: "Precipitation" }, { label: "Collection" }] });
  ok(cyc.facts.returns_to === "Evaporation" && cyc.items.filter((i) => i.t === "line" && i.arrowEnd).length === 4 && cyc.scale === "model", JSON.stringify(cyc.facts));
  const tree = good("concept_map", { layout: "hierarchy", nodes: [{ id: "m", label: "Matter" }, { id: "p", label: "Pure substances" }, { id: "x", label: "Mixtures" }], links: [{ from: "m", to: "p" }, { from: "m", to: "x" }] }), y = (s) => tree.items.find((i) => i.s === s).y;
  ok(y("Matter") < y("Mixtures") && y("Mixtures") === y("Pure substances"), "parents sit above their children");
  bad("concept_map", { layout: "hierarchy", nodes: [{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }], links: [{ from: "a", to: "b" }, { from: "c", to: "b" }] }, /two parents/);
  bad("concept_map", { layout: "cycle", nodes: [{ id: "a", label: "A" }, { id: "b", label: "B" }, { id: "c", label: "C" }], links: [{ from: "a", to: "b" }] }, /cycle/);
  bad("concept_map", { layout: "sequence", nodes: [{ id: "a", label: "A" }, { id: "b", label: "A" }] }, /same label/);
  good("concept_map", { layout: "comparison", columns: [{ title: "Mitosis", points: ["One division"] }, { title: "Meiosis", points: ["Two divisions"] }] });
});

section("Grade 12 biology");
test("population growth is worked out from the model: exponential N₀e^(rt), logistic levelling off at K", () => {
  const d = good("population_growth", { model: "both", initial: 10, rate: 0.5, carrying_capacity: 1000, time: 20 });
  ok(close(d.facts.exponential_size_at_end, 10 * Math.exp(10), 0.001) && close(d.facts.logistic_size_at_end, 1000 / (1 + 99 * Math.exp(-10)), 0.001), JSON.stringify(d.facts));
  ok(d.facts.fastest_growth_at_size === 500 && close(d.facts.fastest_growth_rate_per_time, 125) && close(d.facts.doubling_time_while_exponential, Math.LN2 / 0.5, 0.001) && close(d.facts.time_to_reach_half_K, Math.log(99) / 0.5, 0.001), JSON.stringify(d.facts));
  ok(hasText(d, "Population size (N)") && hasText(d, "Time (years)") && hasText(d, "Carrying capacity, K = 1000"), "axes and K must be labelled");
  // the logistic curve never goes above K, and starts at N₀
  const blue = d.items.find((i) => i.t === "line" && i.c === "blue"), ys = blue.pts.map((q) => q[1]), kLine = d.items.find((i) => i.t === "line" && i.dash === "8 6");
  ok(Math.min(...ys) >= kLine.pts[0][1] - 0.5, "the logistic curve rose above the carrying capacity");
  bad("population_growth", { model: "logistic", initial: 500, rate: 0.5, carrying_capacity: 100, time: 10 }, /carrying_capacity/);
  bad("population_growth", { initial: 0, rate: 0.5, time: 10 }, /initial/);
  bad("population_growth", { initial: 10, rate: -1, time: 10 }, /rate/);
  ok(/not data from a real population/.test(good("population_growth", { initial: 100, rate: 0.2, time: 15 }).caption), "example numbers must be flagged as examples");
});
test("an action potential rises through threshold to its peak and dips below rest; below threshold nothing fires", () => {
  const d = good("action_potential", {}), curve = d.items.find((i) => i.t === "line" && i.c === "blue");
  const top = curve.pts.reduce((a, b) => (b[1] < a[1] ? b : a)), low = curve.pts.reduce((a, b) => (b[1] > a[1] ? b : a));
  ok(top[0] < low[0], "the peak must come before the undershoot");
  ok(d.facts.fires && d.facts.resting_mV === -70 && d.facts.threshold_mV === -55 && d.facts.peak_mV === 40 && /sodium ions enter/.test(d.facts.order[1]) && /potassium ions leave/.test(d.facts.order[2]), JSON.stringify(d.facts));
  ok(hasText(d, "Na⁺ channels") && hasText(d, "K⁺ leaves") && hasText(d, "Threshold (−55 mV)") && hasText(d, "refractory period"), "phase labels are missing");
  const sub = good("action_potential", { stimulus: "subthreshold" });
  ok(sub.facts.fires === false && hasText(sub, "all-or-none"), "a weak stimulus must not fire");
  bad("action_potential", { resting_mV: 20 }, /resting potential/);
});
test("feedback loops are fixed: insulin lowers and glucagon raises; thyroxine and cortisol inhibit the glands above them", () => {
  const g = good("feedback_loop", { system: "blood_glucose" });
  ok(/insulin/.test(g.facts.when_it_rises[1]) && /falls/.test(g.facts.when_it_rises[3]) && /glucagon/.test(g.facts.when_it_falls[1]) && /rises/.test(g.facts.when_it_falls[3]), JSON.stringify(g.facts));
  const w = good("feedback_loop", { system: "adh" });
  ok(/more ADH/.test(w.facts.when_it_rises[1]) && /more water/.test(w.facts.when_it_rises[2]) && /less ADH/.test(w.facts.when_it_falls[1]) && w.facts.released_by === "posterior pituitary", JSON.stringify(w.facts));
  for (const [sys, hormone, second] of [["thyroid", "thyroxine", "TSH"], ["cortisol", "cortisol", "ACTH"]]) {
    const d = good("feedback_loop", { system: sys });
    ok(new RegExp(`${hormone} inhibits the hypothalamus and the anterior pituitary`).test(d.facts.feedback) && d.facts.pathway[1].includes(second), JSON.stringify(d.facts));
    ok(arrows(d, "green").length === 3 && arrows(d, "green").every((a) => a.y2 > a.y1) && arrows(d, "red").length === 2 && arrows(d, "red").every((a) => a.x2 < a.x1), "stimulating arrows must point down the chain and inhibiting ones back at the two glands");
  }
  good("feedback_loop", { system: "body_temperature" });
  bad("feedback_loop", { system: "digestion" }, /blood_glucose/);
});
test("membrane transport: passive arrows run high to low, active runs low to high with ATP; the pump moves 3 Na⁺ out and 2 K⁺ in", () => {
  const d = good("membrane_transport", {});
  ok(d.facts.simple_diffusion.atp === false && d.facts.facilitated_diffusion.atp === false && d.facts.active_transport.atp === true && /low to high/.test(d.facts.active_transport.direction), JSON.stringify(d.facts));
  const [simple, facil, active] = arrows(d).sort((a, b) => a.x1 - b.x1);
  ok(simple.y2 > simple.y1 && facil.y2 > facil.y1 && active.y2 < active.y1, "outside is at the top: diffusion arrows point in, the active transport arrow points out against the gradient");
  const pump = good("membrane_transport", { process: "sodium_potassium_pump" });
  ok(pump.facts.sodium_ions_out_per_cycle === 3 && pump.facts.potassium_ions_in_per_cycle === 2 && pump.facts.atp_per_cycle === 1, JSON.stringify(pump.facts));
  const na = arrows(pump, "#e0533d")[0], k = arrows(pump, "#3d8f4a")[0];
  ok(na.y2 < na.y1 && k.y2 > k.y1 && pump.items.filter((i) => i.t === "circle" && i.fill === "#e0533d").length === 3 && pump.items.filter((i) => i.t === "circle" && i.fill === "#3d8f4a").length === 2, "3 sodium ions must go out (up) and 2 potassium ions in (down)");
  const os = good("membrane_transport", { process: "osmosis" });
  ok(/hypotonic side \(low solute\) to the hypertonic side/.test(os.facts.water_moves), JSON.stringify(os.facts));
  bad("membrane_transport", { process: "teleport" }, /overview/);
});
test("the nephron names its parts in the order the filtrate flows, and each process where it happens", () => {
  const d = good("nephron", {});
  ok(d.facts.order_of_flow.join() === "glomerulus,Bowman's capsule,proximal tubule,loop of Henle (descending limb),loop of Henle (ascending limb),distal tubule,collecting duct", d.facts.order_of_flow.join());
  ok(d.facts.blood_in === "afferent arteriole" && d.facts.blood_out === "efferent arteriole" && /glomerulus/.test(d.facts.filtration) && /back into the blood/.test(d.facts.reabsorption) && /into the tubule/.test(d.facts.secretion), JSON.stringify(d.facts));
  for (const t of ["Glomerulus", "Bowman's capsule", "Proximal tubule", "Distal tubule", "Collecting duct", "Afferent arteriole (blood in)", "Efferent arteriole (blood out)"]) ok(hasText(d, t), `missing label: ${t}`);
});

section("Every diagram");
const SAMPLES = {
  sign_chart: { expression: "(x + 2)(x - 1)(x - 3)", relation: ">= 0" }, motion_graphs: { initial_velocity: 0, segments: [{ duration: 4, acceleration: 2 }, { duration: 2, acceleration: -4 }] }, circular_motion: { radius: 2, speed: 4, mass: 0.5 },
  energy_bars: { mass: 2, states: [{ label: "Top", height: 5, speed: 0 }, { label: "Bottom", height: 0, speed: 9.899 }] }, orbit: { body: "earth", altitude_m: 400000 }, space3d: { lines: [{ point: [1, 2, 0], direction: [1, 1, 1] }], planes: [{ normal: [1, 1, 1], d: 6 }] }, energy_levels: { transitions: [{ from: 3, to: 2 }] },
  triangle: { sides: [3, 4, 5] }, unit_circle: { angles: [0, 45, 120, 210, 300] }, vectors: { vectors: [{ magnitude: 5, direction_deg: 20 }, { magnitude: 3, direction_deg: 200 }] },
  free_body: { surface: "hanging", forces: [{ type: "gravity", magnitude: 20 }, { type: "tension", magnitude: 20 }], equilibrium: true }, projectile: { speed: 12, angle_deg: 0, height: 5 }, circuit: { voltage: 9, layout: "B1=3 + (R1=6 | (R2=2 + R3=4)) + R4=1" },
  wire_field: { current: "left" }, magnetic_force: { velocity: "up", field: "left", charge: "+" }, ray: { optic: "concave_mirror", focal_length: 8, object_distance: 5 }, wave: { wave: "longitudinal", wavelength: 2 },
  molecule: water, reaction: { equation: "N2 + 3H2 <=> 2NH3" }, bohr: { element: "Mg" }, ionic_bond: { metal: "Ca", nonmetal: "F" }, energy_profile: { reactants_energy: 20, products_energy: 60, activation_energy: 90, catalysed_activation_energy: 55 },
  cell: { cell: "prokaryote" }, dna: { sequence: "GATTACAGATTACA", process: "translation" }, punnett: { parents: ["AaBb", "aabb"] }, mitosis: {}, food_web: { organisms: [{ name: "Algae" }, { name: "Shrimp", eats: ["Algae"] }, { name: "Fish", eats: ["Shrimp"] }, { name: "Seal", eats: ["Fish"] }, { name: "Orca", eats: ["Seal", "Fish"] }] }, energy_pyramid: { levels: [{ name: "Plants" }, { name: "Insects" }, { name: "Birds" }] }, circulation: {},
  sector: { radius: 5, angle_deg: 72 }, solid: { shape: "cone", radius: 3, height: 4 }, box_plot: { data: [2, 4, 4, 5, 7, 8, 9, 10, 12, 13, 30] }, collision: { m1: 2, m2: 3, v1: 5, v2: 0, collision: "elastic" },
  torque: { forces: [{ position: -2, magnitude: 30, direction: "down" }, { position: 3, magnitude: 20, direction: "down" }] }, electric_field: { arrangement: "dipole" }, interference: { wavelength_nm: 650, slit_separation_mm: 0.25, screen_distance_m: 2 },
  orbitals: { element: "Fe" }, periodic_table: { highlight: "halogens" }, titration: { acid_concentration: 0.1, acid_volume_ml: 25, base_concentration: 0.1, ka: 1.8e-5 }, meiosis: {}, body_system: { system: "digestive" }, energy_process: { process: "photosynthesis" },
  histogram: { data: [52, 55, 58, 61, 61, 64, 66, 67, 70, 71, 73, 75, 78, 82, 88, 91] }, scatter_plot: { points: [{ x: 1, y: 2 }, { x: 2, y: 4.1 }, { x: 3, y: 5.9 }, { x: 4, y: 8.2 }] }, circle_theorem: { theorem: "cyclic_quadrilateral" },
  diffraction_grating: { wavelength_nm: 633, lines_per_mm: 600 }, thin_film: { n_film: 1.33, wavelength_nm: 560, thickness_nm: 105.26 }, skeletal: { carbons: 3, groups: [{ carbon: 2, group: "OH" }] },
  function_graph: { functions: [{ expression: "sin(x)" }, { expression: "cos(x)" }] }, superposition: { amplitude_a: 2, amplitude_b: 2, phase_difference_deg: 90 }, diffraction: { wavelength: "long" },
  market: { demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, tax: 2 }, ad_as: { model: "keynesian", start: "near_full", shifts: [{ curve: "AD", direction: "left" }] }, ppc: { x_max: 10, y_max: 8, points: [{ x: 5, y: 3 }] }, lorenz: { shares: [10, 20, 30, 40] },
  population_growth: { model: "both", initial: 10, rate: 0.5, carrying_capacity: 1000, time: 20 }, action_potential: {}, feedback_loop: { system: "blood_glucose" }, membrane_transport: { process: "sodium_potassium_pump" }, nephron: {},
  concept_map: { layout: "cycle", nodes: [{ label: "Evaporation" }, { label: "Condensation" }, { label: "Precipitation" }, { label: "Collection" }] },
};
test("there is a sample for every kind of diagram, in all five subjects", () => {
  ok(D.kinds().every((k) => SAMPLES[k]) && D.kinds().length === 61, `kinds: ${D.kinds().join(", ")}`);
  ok(["mathematics", "physics", "chemistry", "biology", "any"].every((s) => D.kinds().some((k) => D.subjectOf(k) === s)), "a subject has no diagrams");
});
test("nothing is cut off, no free label sits on another, and each says how true to scale it is", () => {
  for (const [kind, spec] of Object.entries(SAMPLES)) {
    const d = good(kind, spec), pts = [];
    for (const i of d.items) { if (i.t === "line") pts.push(...i.pts); else if (i.t === "arrow") pts.push([i.x1, i.y1], [i.x2, i.y2]); else if (i.t === "circle") pts.push([i.x - i.rx, i.y - i.ry], [i.x + i.rx, i.y + i.ry]); else { const b = box(i); pts.push([b.x, b.y], [b.x + b.w, b.y + b.h]); } }
    ok(pts.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y) && x >= -0.5 && y >= -0.5 && x <= d.w + 0.5 && y <= d.h + 0.5), `${kind}: something is off the page`);
    const free = d.items.filter((i) => i.t === "text" && i.s);
    for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) { if (free[i].free && free[j].free) continue; const a = box(free[i]), b = box(free[j]); ok(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), `${kind}: "${free[i].s}" overlaps "${free[j].s}"`); }
    ok(["scale", "angles", "schematic", "model"].includes(d.scale) && d.items.some((i) => i.caption) && d.caption.length > 10, `${kind}: no note about scale`);
    ok(d.subject && d.facts && Object.keys(d.facts).length > 0, `${kind}: no computed facts for the tutor`);
  }
});
// 163 specifications across every kind, with awkward values on purpose (narrow angles, long names, steep slopes).
const CORPUS = JSON.parse(readFileSync(new URL("./diagram-corpus.json", import.meta.url), "utf8"));
test(`no label lies on a drawn line, arrow or outline, in any of ${CORPUS.length} diagrams`, () => {
  ok(CORPUS.length > 150 && D.kinds().every((k) => CORPUS.some(([kind]) => kind === k)), "the corpus should cover every kind");
  const problems = [];
  for (const [kind, spec] of CORPUS) {
    const d = D.build(kind, spec);
    if (!d.ok) { problems.push(`${kind} ${JSON.stringify(spec).slice(0, 60)}: not drawn (${d.errors[0]})`); continue; }
    const segs = [];
    for (const i of d.items) { if (i.t === "arrow") segs.push([[i.x1, i.y1], [i.x2, i.y2]]); if (i.t === "line" && (i.w ?? 3) >= 2) { i.pts.slice(1).forEach((q, k) => segs.push([i.pts[k], q])); if (i.close) segs.push([i.pts[i.pts.length - 1], i.pts[0]]); } }
    for (const t of d.items.filter((i) => i.t === "text" && !i.caption && !i.quiet && i.s.trim())) {
      const b = box(t);
      if (segs.some(([[x1, y1], [x2, y2]]) => { const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 2)); for (let k = 0; k <= n; k++) { const x = x1 + ((x2 - x1) * k) / n, y = y1 + ((y2 - y1) * k) / n; if (x > b.x + 1 && x < b.x + b.w - 1 && y > b.y + 2 && y < b.y + b.h - 2) return true; } return false; })) problems.push(`${kind} ${JSON.stringify(spec).slice(0, 60)}: "${t.s}" lies on a line`);
    }
  }
  ok(!problems.length, problems.slice(0, 6).join("\n        "));
});
test("a label that had to be moved still sits nearest the thing it names", () => {
  // Checked on its own here, not by trusting the builder: every angle, point, vector and force label against the others of its kind.
  const gap = (t, [px, py]) => { const b = box(t); return Math.hypot(Math.max(b.x - px, 0, px - (b.x + b.w)), Math.max(b.y - py, 0, py - (b.y + b.h))); };
  let checked = 0;
  for (const [kind, spec] of CORPUS) {
    const named = D.build(kind, spec).items.filter((i) => i.t === "text" && i.of);
    for (const t of named) for (const o of named) { if (o === t || o.group !== t.group) continue; checked++; ok(gap(t, t.of) <= gap(t, o.of) + 0.5, `${kind} ${JSON.stringify(spec).slice(0, 60)}: "${t.s}" is nearer to what "${o.s}" names`); }
  }
  ok(checked > 150, `only ${checked} pairs were checked`);
  // The case that showed the problem: a thin triangle, where 54.9° belongs to B and 114.6° to C.
  const d = good("triangle", { sides: [2, 9, 10] }), at = (s) => d.items.find((i) => i.s === s), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  ok(dist(at("54.9°"), at("B")) < dist(at("54.9°"), at("C")) && dist(at("114.6°"), at("C")) < dist(at("114.6°"), at("B")), "the angle labels at B and C are the wrong way round");
});
test("ordinary ways of writing something down are understood, and unclear ones are sent back rather than guessed", () => {
  const no = (kind, spec) => { const d = D.build(kind, spec); ok(!d.ok, `${kind} ${JSON.stringify(spec)} should be sent back`); return d.errors[0]; };
  // a right triangle by its legs; two bare sides could be a leg and the hypotenuse, so they are not guessed at
  for (const spec of [{ sides: [3, 4, 0], angles: [0, 0, 90] }, { sides: [3, 4, 0], angles: [90, 0, 0] }, { sides: [3, 4, 0], right_angle: true }, { sides: [3, 4, 0], title: "Legs 3 and 4" }]) ok(good("triangle", spec).facts.sides.join() === "3,4,5", JSON.stringify(spec));
  ok(good("triangle", { sides: [5, 4, 0], angles: [90, 0, 0] }).facts.sides.join() === "5,4,3", "a 90 opposite the longer side makes it the hypotenuse");
  ok(/angles \[0, 0, 90\]/.test(no("triangle", { sides: [5, 3, 0], title: "Right triangle with hypotenuse 5" })), "the way to fix it should be named");
  // DNA with its ends written on
  ok(good("dna", { sequence: "3' TAC GGA TTC 5'", process: "transcription" }).facts.mRNA_5_to_3 === "AUGCCUAAG", "3′ first is the template");
  ok(good("dna", { sequence: "5'-ATGCCT-3'", process: "transcription" }).facts.mRNA_5_to_3 === "AUGCCU", "5′ first is the coding strand");
  no("dna", { sequence: "5' ATG 3'", strand: "template" });
  // a formula alone, and atoms written other ways
  const co2 = good("molecule", { formula: "CO₂" }).facts;
  ok(co2.shape_around_central_atom.shape === "linear" && co2.valence_electrons === 16 && good("molecule", { title: "Lewis structure of water" }).facts.shape_around_central_atom.shape === "bent", "common molecules from their name or formula");
  for (const formula of "H2 O2 N2 F2 Cl2 Br2 HCl HF HBr H2O H2S CO2 CS2 HCN NH3 PH3 PCl3 NF3 BF3 CH4 CCl4 CF4 CH2O PCl5 SF6 SF4 C2H6 C2H4 C2H2 H2O2".split(" ")) good("molecule", { formula });
  ok(good("molecule", { atoms: ["C", "O", "O"], bonds: [{ a: 1, b: 2, order: 2 }, { a: 1, b: 3, order: 2 }] }).ok, "atoms as plain symbols");
  ok(good("molecule", { equation: "CO2" }).facts.formula === "CO2", "a formula sent in the wrong field");
  ok(good("energy_profile", { reactants_energy: 100, products_energy: 60, activation_energy: 50, catalysed_activation_energy: 30 }).facts.activation_energy_forward_with_catalyst === 30, "both activation energies are named");
  no("molecule", { atoms: [{}, {}], title: "Nitrate ion" });
  // every common arrow
  for (const arrow of ["->", "-->", "→", "⟶", "=>", "=", "\\rightarrow", "<=>", "<->", "⇌", "⇄", "\\rightleftharpoons"]) ok(good("reaction", { equation: `N2 + 3H2 ${arrow} 2NH3` }).facts.balanced, arrow);
  ok(D.build("reaction", { equation: "N2 + 3H2 ⇄ 2NH3" }).items.some((i) => /⇌/.test(i.s || "")) && !D.build("reaction", { equation: "N2 + 3H2 → 2NH3" }).items.some((i) => /⇌/.test(i.s || "")), "a reversible arrow stays reversible");
});
test("a price control on the side of equilibrium where it does nothing is drawn as doing nothing", () => {
  const M = { demand: { a: 100, b: 5 }, supply: { c: 20, d: 5 } }; // equilibrium at 8
  const hi = good("market", { ...M, price_ceiling: 12 }), lo = good("market", { ...M, price_floor: 5 });
  ok(hi.facts.shortage === 0 && /none/.test(hi.facts.effect) && hi.items.some((i) => /no effect/.test(i.s || "")) && !hi.items.some((i) => /^shortage/.test(i.s || "")), "a ceiling above equilibrium");
  ok(lo.facts.surplus === 0 && /none/.test(lo.facts.effect), "a floor below it");
  ok(good("market", { ...M, price_ceiling: 5 }).facts.shortage === 30, "a ceiling that binds still makes a shortage");
  ok(/Use price_ceiling/.test(D.build("market", { ...M, price_floor: 12, title: "Price ceiling" }).errors[0]) && /off the diagram/.test(D.build("market", { ...M, price_floor: 80 }).errors[0]), "a mix-up or an impossible price is sent back");
});
test("the same specification always gives the same drawing", () => {
  for (const [kind, spec] of Object.entries(SAMPLES)) ok(JSON.stringify(D.build(kind, spec)) === JSON.stringify(D.build(kind, spec)), `${kind} changed between two builds`);
});
test("diagrams that aren't supported, or that break inside, are never drawn", () => {
  const m = D.build("volcano", {});
  ok(!m.ok && m.unsupported && /words/.test(m.errors[0]) && !m.items, "an unsupported diagram must fall back to words");
  ok(!D.build("triangle", null).ok && !D.build("molecule", { atoms: "nonsense" }).ok && !D.build("", {}).ok, "bad input must be refused, not drawn");
});

console.error = quiet;
console.log(`\n${passed} of ${passed + failed} diagram checks passed.`);
process.exit(failed ? 1 : 0);
