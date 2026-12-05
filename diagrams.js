// Cram Arcade © 2026. All rights reserved. See LICENSE.
/* ---------- Diagrams a student can trust ----------
   Loaded before tutor.js (and by the tests, with no page at all: nothing here touches the DOM).

   The tutor never draws a science or maths diagram freehand. It says WHAT to show as a small
   specification ("a 30° incline with gravity, normal and friction", "the Lewis structure with
   these atoms and bonds", "2H2 + O2 -> 2H2O"), and this file does the rest:

     1. checks the specification against the subject's rules (a validator per subject)
     2. works out everything that can be computed: directions, coordinates, image positions,
        lone pairs, complementary strands, offspring ratios...
     3. draws it from those numbers as a list of lines, arrows, circles and labels
     4. checks the drawing itself: nothing off the page, labels not on top of each other

   diagrams.build(kind, spec) returns { ok: true, w, h, items, scale, facts } or
   { ok: false, errors }. A specification that fails is never drawn; the tutor is told why and
   must fix it or explain in words. `facts` are the computed values, handed back to the tutor
   so what it says matches what's on the board. Every diagram says under it whether it is to
   scale, a schematic, or a model. */
(() => {
"use strict";
const rad = (d) => (d * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
const num = (v) => (typeof v === "number" ? (Number.isFinite(v) ? v : NaN) : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
const has = (v) => Number.isFinite(num(v));
const fmt = (v, d = 2) => { const r = Number(Number(v).toFixed(d)); return String(Object.is(r, -0) ? 0 : r); };
const near = (a, b, tol = 0.02) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const norm360 = (a) => ((a % 360) + 360) % 360;
const list = (v) => (Array.isArray(v) ? v : []);
const word = (v) => String(v ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
class Bad extends Error { constructor(errors) { super(errors[0]); this.errors = errors; } }
const fail = (...errors) => { throw new Bad(errors); };
const need = (ok, message) => { if (!ok) fail(message); };

/* ===== The drawing list ===== */
function pen() {
  const items = [];
  const add = (o) => (items.push(o), o);
  const P = (cx, cy, len, a) => [cx + len * Math.cos(rad(a)), cy - len * Math.sin(rad(a))]; // angles the maths way: anticlockwise from +x
  return {
    items, P,
    line: (pts, o = {}) => add({ t: "line", pts, ...o }),
    arrow: (x1, y1, x2, y2, o = {}) => add({ t: "arrow", x1, y1, x2, y2, ...o }),
    ray: (cx, cy, len, a, o = {}) => { const [x, y] = P(cx, cy, len, a); return add({ t: "arrow", x1: cx, y1: cy, x2: x, y2: y, ...o }); },
    circle: (x, y, r, o = {}) => add({ t: "circle", x, y, rx: r, ry: r, ...o }),
    ellipse: (x, y, rx, ry, o = {}) => add({ t: "circle", x, y, rx, ry, ...o }),
    text: (x, y, s, o = {}) => add({ t: "text", x, y, s: String(s), size: 22, ...o }),
    arc: (cx, cy, r, a0, a1, o = {}) => {
      const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / 5));
      return add({ t: "line", pts: Array.from({ length: n + 1 }, (_, i) => P(cx, cy, r, a0 + ((a1 - a0) * i) / n)), ...o });
    },
    dot: (x, y, o = {}) => add({ t: "circle", x, y, rx: 5, ry: 5, fill: o.c || "black", op: 1, ...o }),
  };
}
const textBox = (t) => {
  const w = t.s.length * t.size * 0.52, x = t.anchor === "middle" ? t.x - w / 2 : t.anchor === "end" ? t.x - w : t.x;
  return { x, y: t.y - t.size * 0.82, w, h: t.size * 1.1 };
};
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const SCALE_NOTE = { scale: "Drawn to scale.", angles: "Angles are exact; lengths are not to scale.", schematic: "Schematic: not to scale.", model: "A model to show the idea, not what it really looks like." };
// Where the drawing has ink. "hard" is every drawn line and arrow a label must never lie on; "soft" is the
// thin guides, outlines and dots a label should keep off when it has to be moved.
function inkOf(p) {
  const hard = [], soft = [];
  const run = (a, b, into) => { const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let k = 0; k <= n; k++) into.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); };
  for (const i of p.items) {
    if (i.bg) continue; // graph paper: labels may sit on it
    if (i.t === "arrow") run([i.x1, i.y1], [i.x2, i.y2], hard);
    else if (i.t === "line") { const into = (i.w ?? 3) >= 2 ? hard : soft; i.pts.slice(1).forEach((q, k) => run(i.pts[k], q, into)); if (i.close) run(i.pts[i.pts.length - 1], i.pts[0], into); }
    else if (i.t === "circle") for (let a = 0; a < 360; a += 6) soft.push([i.x + i.rx * Math.cos(rad(a)), i.y + i.ry * Math.sin(rad(a))]);
  }
  return { hard, soft };
}
// A label that names one of several like things (an angle, a point, a force) carries `of`, the spot it names.
// It has gone astray if it has ended up nearer to another label's spot than to its own: it would then be read as naming the wrong thing.
const boxDist = (t, [px, py]) => { const b = textBox(t); return Math.hypot(Math.max(b.x - px, 0, px - (b.x + b.w)), Math.max(b.y - py, 0, py - (b.y + b.h))); };
const astray = (t, texts) => Boolean(t.of) && texts.some((o) => o !== t && o.of && o.group === t.group && boxDist(t, o.of) < boxDist(t, t.of) - 0.5);
const onInk = (t, pts, gap = 0) => { const b = textBox(t); return pts.some(([x, y]) => x > b.x - gap && x < b.x + b.w + gap && y > b.y + 1 - gap && y < b.y + b.h + gap); };
// Visual check, part one: a label that lies on a line, or on another label, is moved the shortest distance
// that clears it, so it stays beside what it names. Labels marked free are fixed in place (inside a box, on a part).
function placeLabels(p, texts) {
  const { hard, soft } = inkOf(p);
  const steps = [];
  for (const r of [8, 14, 22, 32, 44, 58, 74, 92, 116, 144, 176]) for (const a of [90, 270, 0, 180, 45, 135, 225, 315, 22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5]) steps.push([r * Math.cos(rad(a)), -r * Math.sin(rad(a))]);
  for (const t of texts) {
    if (t.free) continue;
    const others = texts.filter((o) => o !== t), clash = () => others.some((o) => hit(textBox(t), textBox(o)));
    if (!onInk(t, hard, 2) && !clash() && !astray(t, texts)) continue;
    const x = t.x, y = t.y;
    let fallback = null, done = false;
    for (const gap of [3, -1]) { // a clear gap if there is room for one; otherwise just off the line
      for (const [dx, dy] of steps) {
        t.x = x + dx; t.y = y + dy;
        if (onInk(t, hard, gap) || clash() || astray(t, texts)) continue;
        if (!onInk(t, soft)) { done = true; break; }
        fallback = fallback || [t.x, t.y];
      }
      if (done || fallback) break;
    }
    if (!done) [t.x, t.y] = fallback || [x, y];
  }
  return hard;
}
// The last two stages: check the drawing, then hand it over.
function finish(p, { scale = "schematic", facts = {}, note = "" } = {}) {
  const texts = p.items.filter((i) => i.t === "text" && i.s.trim());
  const ink = placeLabels(p, texts);
  // Labels must not sit on top of each other: nudge the later one down, a few times at most.
  for (let pass = 0; pass < 8; pass++) {
    let moved = false;
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
      if (texts[i].free && texts[j].free) continue; // both fixed to what they name
      if (hit(textBox(texts[i]), textBox(texts[j]))) { const t = texts[j].free ? texts[i] : texts[j]; t.y += t.size * 0.6; moved = true; }
    }
    if (!moved) break;
  }
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) need((texts[i].free && texts[j].free) || !hit(textBox(texts[i]), textBox(texts[j])), "This diagram would be too crowded to read: labels overlap. Show fewer things at once.");
  for (const t of texts) need(!astray(t, texts), `This diagram would be too crowded to read: the label "${t.s}" could be taken for something else's. Show fewer things at once.`);
  for (const t of texts) need(t.quiet || !onInk(t, ink, -2), `This diagram would be too crowded to read: the label "${t.s}" would sit on a line. Show fewer things at once.`);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = (x, y) => { need(Number.isFinite(x) && Number.isFinite(y), "The diagram could not be drawn from these values."); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
  for (const i of p.items) {
    if (i.t === "line") for (const [x, y] of i.pts) grow(x, y);
    else if (i.t === "arrow") { grow(i.x1, i.y1); grow(i.x2, i.y2); }
    else if (i.t === "circle") { grow(i.x - i.rx, i.y - i.ry); grow(i.x + i.rx, i.y + i.ry); }
    else if (i.t === "text") { const b = textBox(i); grow(b.x, b.y); grow(b.x + b.w, b.y + b.h); }
  }
  need(p.items.length > 0 && x1 > x0, "There was nothing to draw.");
  const caption = [SCALE_NOTE[scale] || "", note].filter(Boolean).join(" ");
  // The note under the diagram, wrapped to the diagram's own width.
  const perLine = Math.max(44, Math.floor((x1 - x0) / (17 * 0.52))), lines = [];
  for (const w of caption.split(" ")) { if (lines.length && (lines[lines.length - 1] + " " + w).length <= perLine) lines[lines.length - 1] += " " + w; else lines.push(w); }
  lines.forEach((line, n) => {
    const t = { t: "text", x: x0, y: y1 + 34 + n * 22, s: line, size: 17, c: "#6b6880", caption: true };
    p.items.push(t);
    const b = textBox(t); x1 = Math.max(x1, b.x + b.w); if (n === lines.length - 1) y1 = b.y + b.h;
  });
  const pad = 14, dx = pad - x0, dy = pad - y0;
  for (const i of p.items) {
    if (i.t === "line") i.pts = i.pts.map(([x, y]) => [x + dx, y + dy]);
    else if (i.t === "arrow") { i.x1 += dx; i.x2 += dx; i.y1 += dy; i.y2 += dy; }
    else { i.x += dx; i.y += dy; if (i.of) i.of = [i.of[0] + dx, i.of[1] + dy]; }
  }
  return { ok: true, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2, items: p.items, scale, caption, facts };
}

/* ======================================================================================
   MATHEMATICS
   ====================================================================================== */
// A side label like "5", "√2", "2√3", "√3/2", "1/2": its value, or null if it isn't a number ("x").
function labelValue(s) {
  const t = String(s ?? "").replace(/\s+/g, "").replace(/sqrt\(?(\d+(?:\.\d+)?)\)?/gi, "√$1").replace(/[a-zA-Z°]+$/, "");
  const m = t.match(/^(\d+(?:\.\d+)?)?(?:√(\d+(?:\.\d+)?))?(?:\/(\d+(?:\.\d+)?))?$/);
  if (!m || (!m[1] && !m[2])) return null;
  return ((m[1] ? Number(m[1]) : 1) * (m[2] ? Math.sqrt(Number(m[2])) : 1)) / (m[3] ? Number(m[3]) : 1);
}
// Sides a, b, c are opposite angles A, B, C. Give any set that fixes a triangle; everything else is solved.
function solveTriangle(sidesIn, anglesIn) {
  const s = [0, 1, 2].map((i) => (num(list(sidesIn)[i]) > 0 ? num(list(sidesIn)[i]) : null));
  const A = [0, 1, 2].map((i) => (num(list(anglesIn)[i]) > 0 ? num(list(anglesIn)[i]) : null));
  const given = { s: [...s], A: [...A] };
  need(A.every((a) => a === null || a < 180), "An angle in a triangle must be less than 180°.");
  const shapeOnly = s.every((x) => x === null);
  if (shapeOnly) { const i = A.findIndex((a) => a !== null); need(i >= 0, "Give at least two angles, or sides, to fix the triangle."); }
  for (let step = 0; step < 8; step++) {
    const ka = A.filter((a) => a !== null).length, ks = s.filter((x) => x !== null).length;
    if (ka === 2) { const i = A.indexOf(null); A[i] = 180 - A.reduce((t, a) => t + (a || 0), 0); need(A[i] > 0, "Those two angles already add up to 180° or more, so there is no triangle."); continue; }
    if (shapeOnly && ka === 3 && ks === 0) { s[0] = Math.sin(rad(A[0])); continue; }
    if (ks === 3) break;
    let did = false;
    for (let i = 0; i < 3 && !did; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      if (s[i] === null && s[j] !== null && s[k] !== null && A[i] !== null) { s[i] = Math.sqrt(s[j] ** 2 + s[k] ** 2 - 2 * s[j] * s[k] * Math.cos(rad(A[i]))); did = true; } // two sides and the angle between them
      else if (s[i] !== null && A[i] !== null) {
        for (const m of [j, k]) {
          if (s[m] === null && A[m] !== null) { s[m] = (s[i] * Math.sin(rad(A[m]))) / Math.sin(rad(A[i])); did = true; }
          else if (s[m] !== null && A[m] === null) {
            const v = (s[m] * Math.sin(rad(A[i]))) / s[i];
            need(v <= 1 + 1e-9, "No triangle has those two sides with that angle (the sine of the missing angle would be more than 1).");
            A[m] = deg(Math.asin(Math.min(1, v))); did = true; // the acute solution
          }
        }
      }
    }
    if (!did) break;
  }
  need(s.every((x) => x !== null), "That isn't enough to fix one triangle. Give three sides, two sides and an angle, or one side and two angles.");
  const [a, b, c] = s;
  need(a + b > c + 1e-9 && a + c > b + 1e-9 && b + c > a + 1e-9, `Sides ${fmt(a)}, ${fmt(b)} and ${fmt(c)} can't make a triangle: the two shorter sides must add to more than the longest.`);
  const ang = [deg(Math.acos((b * b + c * c - a * a) / (2 * b * c))), deg(Math.acos((a * a + c * c - b * b) / (2 * a * c))), deg(Math.acos((a * a + b * b - c * c) / (2 * a * b)))];
  // Anything given must agree with the solved triangle.
  given.A.forEach((g, i) => need(g === null || Math.abs(g - ang[i]) < 0.6, `Angle ${"ABC"[i]} was given as ${fmt(g)}° but the other values make it ${fmt(ang[i], 1)}°.`));
  given.s.forEach((g, i) => need(g === null || near(g, s[i], 0.01), `Side ${"abc"[i]} was given as ${fmt(g)} but the other values make it ${fmt(s[i])}.`));
  return { sides: s, angles: ang, shapeOnly };
}
function triangle(spec) {
  const t = solveTriangle(spec.sides, spec.angles);
  const [a, b, c] = t.sides, [A, B, C] = t.angles;
  const labels = list(spec.side_labels).map((x) => String(x ?? "").trim());
  const vals = labels.map(labelValue);
  const known = vals.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  // Labels that are numbers must be in the same proportion as the real sides.
  for (let n = 1; n < known.length; n++) {
    const i = known[0], j = known[n];
    need(near(vals[i] / vals[j], t.sides[i] / t.sides[j], 0.015), `The side labels "${labels[i]}" and "${labels[j]}" are not in the right proportion for this triangle: side ${"abc"[i]} ÷ side ${"abc"[j]} should be ${fmt(t.sides[i] / t.sides[j], 3)}.`);
  }
  const V = list(spec.vertex_labels).length === 3 ? spec.vertex_labels.map(String) : ["A", "B", "C"];
  const raw = [[c * Math.cos(rad(B)), -c * Math.sin(rad(B))], [0, 0], [a, 0]];
  const k = 400 / Math.max(Math.max(...raw.map((q) => q[0])) - Math.min(...raw.map((q) => q[0])), c * Math.sin(rad(B)) * 1.3);
  const p = pen();
  const [pA, pB, pC] = raw.map(([x, y]) => [x * k, y * k]);
  const pts = [pA, pB, pC], G = [(pA[0] + pB[0] + pC[0]) / 3, (pA[1] + pB[1] + pC[1]) / 3];
  p.line(pts, { close: true, w: 3 });
  const away = (pt, d) => { const vx = pt[0] - G[0], vy = pt[1] - G[1], L = Math.hypot(vx, vy) || 1; return [pt[0] + (vx / L) * d, pt[1] + (vy / L) * d]; };
  pts.forEach((pt, i) => {
    const [x, y] = away(pt, 26);
    p.text(x, y + 8, V[i], { anchor: "middle", bold: true, size: 26 });
    // the angle at this vertex, between its two sides
    const o1 = pts[(i + 1) % 3], o2 = pts[(i + 2) % 3];
    const a1 = deg(Math.atan2(-(o1[1] - pt[1]), o1[0] - pt[0])), a2 = deg(Math.atan2(-(o2[1] - pt[1]), o2[0] - pt[0]));
    let d = norm360(a2 - a1); if (d > 180) d -= 360;
    if (Math.abs(t.angles[i] - 90) < 0.05) {
      const u = p.P(pt[0], pt[1], 22, a1), v = p.P(pt[0], pt[1], 22, a1 + d), w = [u[0] + v[0] - pt[0], u[1] + v[1] - pt[1]];
      p.line([u, w, v], { c: "blue", w: 2 });
    } else p.arc(pt[0], pt[1], 34, a1, a1 + d, { c: "blue", w: 2 });
    // Inside the corner when the corner is wide enough to hold it; otherwise just outside, beyond the vertex letter.
    const label = `${fmt(t.angles[i], 1)}°`, room = ((label.length * 20 * 0.52) / 2 + 12) / Math.sin(rad(t.angles[i] / 2)), r = Math.max(58, room);
    const inside = r <= 0.45 * Math.min(Math.hypot(o1[0] - pt[0], o1[1] - pt[1]), Math.hypot(o2[0] - pt[0], o2[1] - pt[1]));
    const [tx, ty] = inside ? p.P(pt[0], pt[1], r, a1 + d / 2) : away(pt, 66);
    p.text(tx, ty + 7, label, { anchor: "middle", c: "blue", size: 20, of: pt, group: "angle" });
  });
  [[pB, pC], [pA, pC], [pA, pB]].forEach(([u, v], i) => {
    const [x, y] = away([(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], 30);
    const text = labels[i] || (t.shapeOnly ? "" : fmt(t.sides[i]));
    if (text) p.text(x, y + 7, `${"abc"[i]} = ${text}${spec.unit && !labels[i] ? ` ${spec.unit}` : ""}`, { anchor: "middle", size: 21 });
  });
  const kind = [Math.abs(Math.max(A, B, C) - 90) < 0.05 ? "right" : Math.max(A, B, C) > 90 ? "obtuse" : "acute", near(a, b, 0.005) && near(b, c, 0.005) ? "equilateral" : near(a, b, 0.005) || near(b, c, 0.005) || near(a, c, 0.005) ? "isosceles" : "scalene"].join(", ");
  const facts = { angles_deg: t.angles.map((x) => Number(fmt(x, 2))), type: kind };
  if (!t.shapeOnly) Object.assign(facts, { sides: t.sides.map((x) => Number(fmt(x, 3))), area: Number(fmt(0.5 * a * c * Math.sin(rad(B)), 3)) });
  else facts.side_ratio = t.sides.map((x) => Number(fmt(x / Math.min(a, b, c), 3)));
  return finish(p, { scale: "scale", facts });
}
const EXACT = [[0, "0"], [0.5, "1/2"], [Math.SQRT1_2, "√2/2"], [Math.sqrt(3) / 2, "√3/2"], [1, "1"]];
const exact = (v) => { const hitE = EXACT.find(([n]) => Math.abs(Math.abs(v) - n) < 1e-9); return hitE ? (v < -1e-9 ? "−" : "") + hitE[1] : fmt(v, 3).replace("-", "−"); };
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
function radians(d) {
  if (!Number.isInteger(d)) return `${fmt(rad(d), 3)} rad`;
  if (d === 0) return "0";
  const g = gcd(d, 180), n = d / g, m = 180 / g;
  return `${n === 1 ? "" : n === -1 ? "−" : String(n).replace("-", "−")}π${m === 1 ? "" : `/${m}`}`;
}
function unitCircle(spec) {
  const angles = [...new Set(list(spec.angles).map(num).filter(Number.isFinite))];
  need(angles.length >= 1 && angles.length <= 8, "Give between 1 and 8 angles in degrees for the unit circle.");
  const p = pen(), R = 180;
  p.line([[-R - 40, 0], [R + 40, 0]], { w: 2 }); p.line([[0, R + 40], [0, -R - 40]], { w: 2 });
  p.circle(0, 0, R, { w: 3 });
  p.text(R + 46, 7, "x", { size: 20 }); p.text(0, -R - 48, "y", { size: 20, anchor: "middle" });
  const points = angles.map((a, n) => {
    const c = Math.cos(rad(a)), s = Math.sin(rad(a)), col = ["blue", "red", "green", "purple", "orange"][n % 5];
    const [x, y] = p.P(0, 0, R, a);
    p.line([[0, 0], [x, y]], { c: col, w: 3 });
    if (n === 0 && Math.abs(c) > 1e-9 && Math.abs(s) > 1e-9) { p.line([[x, y], [x, 0]], { c: col, w: 2, dash: "7 6" }); p.arc(0, 0, 36, 0, norm360(a) > 180 && a > 0 ? norm360(a) : a, { c: col, w: 2 }); }
    p.dot(x, y, { c: col });
    const [lx, ly] = p.P(0, 0, R + 22, a);
    const anchor = c > 0.3 ? "start" : c < -0.3 ? "end" : "middle";
    p.text(lx, ly + (s < -0.3 ? 22 : s > 0.3 ? -10 : 6), `${fmt(a)}° = ${radians(a)}   (${exact(c)}, ${exact(s)})`, { anchor, c: col, size: 19, of: [x, y], group: "point" });
    return { angle_deg: a, radians: radians(a), cos: exact(c), sin: exact(s), tan: Math.abs(c) < 1e-9 ? "undefined" : exact(s / c).match(/^−?(0|1)$/) ? exact(s / c) : fmt(s / c, 3) };
  });
  return finish(p, { scale: "scale", facts: { radius: 1, points } });
}

/* ======================================================================================
   PHYSICS
   ====================================================================================== */
/* Vectors given by their components, the way Calculus and Vectors writes them: a = [3, 4] in square
   brackets, points in round brackets. Drawn on graph paper so every tail and tip can be read off the grid.
   Each arrow starts exactly where the one before it ended (tip to tail) and the coordinates of a tip are
   written at that tip, nowhere else. */
const minus = (v, d = 2) => fmt(v, d).replace("-", "−");
const bracket = (c) => `[${c.map((v) => minus(v)).join(", ")}]`;
const point = (c) => `(${c.map((v) => minus(v)).join(", ")})`;
const rootOf = (c) => { const q = c.reduce((t, v) => t + v * v, 0), r = Math.sqrt(q); return Number.isInteger(q) && !Number.isInteger(r) ? `√${q} ≈ ${fmt(r)}` : fmt(r); };
const niceStep = (range, most) => { for (let e = -2; e < 7; e++) for (const m of [1, 2, 5]) { const st = m * 10 ** e; if (range / st <= most) return st; } return range; };
function cartesianVectors(spec) {
  const raw = list(spec.vectors);
  need(raw.length >= 1 && raw.length <= 4, "Give between 1 and 4 vectors.");
  const vs = raw.map((v, i) => ({ label: String(v?.label || "abcd"[i]).replace(/^(vec|vector)\s*/i, "").trim() || "abcd"[i], c: list(v?.components).map(num), from: has(v?.from?.[0]) ? list(v.from).map(num) : null }));
  const dim = vs[0].c.length;
  need(dim === 2 || dim === 3, "Give each vector's components as [x, y] or [x, y, z].");
  vs.forEach((v) => { need(v.c.length === dim && v.c.every(Number.isFinite), `Vector ${v.label} needs ${dim} number components, like the others.`); need(v.c.some((x) => Math.abs(x) > 1e-12), `Vector ${v.label} is the zero vector: it has no direction, so it can't be drawn as an arrow. Say that in words.`); need(!v.from || (v.from.length === dim && v.from.every(Number.isFinite)), `Vector ${v.label}: "from" must be a point with ${dim} coordinates.`); });
  need(new Set(vs.map((v) => v.label)).size === vs.length, "Two vectors have the same name.");
  let op = word(spec.operation) || (vs.length > 1 ? "add" : "show");
  need(["add", "subtract", "show"].includes(op), 'operation must be "add", "subtract" or "show".');
  if (vs.length === 1) op = "show";
  need(op !== "subtract" || vs.length === 2, "Subtraction is drawn for exactly two vectors: the first minus the second.");
  const para = op === "add" && word(spec.method) === "parallelogram";
  need(!para || (vs.length === 2 && dim === 2), "The parallelogram method is drawn for exactly two vectors in two dimensions.");
  need(op === "show" || vs.every((v) => !v.from), 'Vectors being added or subtracted start from the origin and are joined tip to tail: leave out "from".');
  const add = (a, b) => a.map((x, i) => x + b[i]), neg = (a) => a.map((x) => -x), zero = Array(dim).fill(0);
  const cols = ["blue", "green", "purple", "orange"];
  // What gets drawn: arrows with a tail, a tip, a name and a colour.
  const arrows = [];
  let total = null, totalName = "";
  if (op === "show") vs.forEach((v, i) => arrows.push({ tail: v.from || zero, tip: add(v.from || zero, v.c), name: v.label, c: v.c, col: cols[i] }));
  else {
    const parts = vs.map((v, i) => (op === "subtract" && i === 1 ? { name: `−${v.label}`, c: neg(v.c) } : { name: v.label, c: v.c }));
    let at = zero;
    parts.forEach((q, i) => { arrows.push({ tail: para ? zero : at, tip: para ? q.c : add(at, q.c), name: q.name, c: q.c, col: cols[i] }); at = add(at, q.c); });
    total = at; totalName = vs.map((v) => v.label).join(op === "subtract" ? " − " : " + ");
    if (has(spec.resultant?.[0])) { const claim = list(spec.resultant).map(num); need(claim.length === dim && claim.every((x, i) => near(x, total[i], 0.001)), `That resultant is wrong: ${totalName} = ${bracket(total)}. Add the components one at a time.`); }
  }
  const zeroSum = total && total.every((x) => Math.abs(x) < 1e-9);
  const facts = {
    notation: "Vectors are written with square brackets, [x, y]. Points are written with round brackets, (x, y).",
    vectors: vs.map((v) => ({ name: v.label, components: bracket(v.c), magnitude: rootOf(v.c), ...(dim === 2 ? { direction_deg: Number(fmt(norm360(deg(Math.atan2(v.c[1], v.c[0]))), 1)) } : {}), ...(v.from ? { from_point: point(v.from), to_point: point(add(v.from, v.c)) } : {}) })),
  };
  if (total) facts.resultant = { name: totalName, components: bracket(total), magnitude: rootOf(total), ...(dim === 2 && !zeroSum ? { direction_deg: Number(fmt(norm360(deg(Math.atan2(total[1], total[0]))), 1)) } : {}), worked: Array.from({ length: dim }, (_, i) => `${vs.map((v, n) => (n && op === "subtract" ? `− ${v.c[i] < 0 ? `(${minus(v.c[i])})` : fmt(v.c[i])}` : n ? `+ ${v.c[i] < 0 ? `(${minus(v.c[i])})` : fmt(v.c[i])}` : minus(v.c[i]))).join(" ")} = ${minus(total[i])}`) };
  if (!para && op !== "show") facts.joined = "tip to tail: each vector starts where the one before it ends, and the resultant runs from the first tail to the last tip";

  const p = pen();
  const pts = [zero, ...arrows.flatMap((a) => [a.tail, a.tip]), ...(total ? [total] : [])];
  // Flatten to the page. 2D: straight on. 3D: the usual textbook view, x towards you, y to the right, z up.
  const flat = dim === 2 ? (q) => q : (q) => [q[1] - 0.354 * q[0], q[2] - 0.354 * q[0]];
  const range = dim === 2 ? Math.max(...[0, 1].map((i) => Math.max(...pts.map((q) => q[i])) - Math.min(...pts.map((q) => q[i]))), 1e-9) : Math.max(...pts.flatMap((q) => q.map(Math.abs)), 1e-9);
  // Whole-number components get a whole-number grid, so every tip lands on a crossing.
  const whole = pts.every((q) => q.every((v) => Math.abs(v - Math.round(v)) < 1e-9));
  const step = Math.max(niceStep(range, 10), whole ? 1 : 0), lo = [0, 1, 2].slice(0, dim).map((i) => Math.floor(Math.min(...pts.map((q) => q[i])) / step - 0.5) * step), hi = [0, 1, 2].slice(0, dim).map((i) => Math.ceil(Math.max(...pts.map((q) => q[i])) / step + 0.5) * step);
  const k = dim === 2 ? 440 / Math.max(hi[0] - lo[0], hi[1] - lo[1]) : 210 / Math.max(...hi, step);
  const S = (q) => { const f = flat(q); return [f[0] * k, -f[1] * k]; };
  const tick = (v) => minus(v, 6);
  if (dim === 2) {
    const every = (hi[0] - lo[0]) / step > 12 || (hi[1] - lo[1]) / step > 12 ? 2 : 1;
    for (let n = 0, x = lo[0]; x <= hi[0] + 1e-9; x = lo[0] + ++n * step) { p.line([S([x, lo[1]]), S([x, hi[1]])], { w: 1, c: "#dcd9e8", bg: true }); if (Math.abs(x) > 1e-9 && Math.round(x / step) % every === 0) p.text(S([x, 0])[0], S([x, Math.max(lo[1], Math.min(hi[1], 0))])[1] + 18, tick(x), { size: 14, c: "#6b6880", anchor: "middle", free: true, quiet: true }); }
    for (let n = 0, y = lo[1]; y <= hi[1] + 1e-9; y = lo[1] + ++n * step) { p.line([S([lo[0], y]), S([hi[0], y])], { w: 1, c: "#dcd9e8", bg: true }); if (Math.abs(y) > 1e-9 && Math.round(y / step) % every === 0) p.text(S([Math.max(lo[0], Math.min(hi[0], 0)), y])[0] - 8, S([0, y])[1] + 5, tick(y), { size: 14, c: "#6b6880", anchor: "end", free: true, quiet: true }); }
    const ax = Math.max(lo[0], Math.min(hi[0], 0)), ay = Math.max(lo[1], Math.min(hi[1], 0));
    p.arrow(...S([lo[0], ay]), ...S([hi[0], ay]), { w: 1.8, c: "#4a4860", head: 9 }); p.arrow(...S([ax, lo[1]]), ...S([ax, hi[1]]), { w: 1.8, c: "#4a4860", head: 9 });
    p.text(S([hi[0], ay])[0] + 10, S([hi[0], ay])[1] + 6, "x", { size: 19, free: true }); p.text(S([ax, hi[1]])[0], S([ax, hi[1]])[1] - 10, "y", { size: 19, anchor: "middle", free: true });
  } else {
    const far = Math.max(...hi, step), axes = [[[far, 0, 0], "x"], [[0, far, 0], "y"], [[0, 0, far], "z"]];
    for (const [end, name] of axes) {
      const e = S(end), b = S(end.map((v) => -v * 0.35));
      p.line([b, [0, 0]], { w: 1.4, c: "#9a98ab", dash: "5 6" }); p.arrow(0, 0, e[0], e[1], { w: 1.8, c: "#4a4860", head: 9 });
      p.text(e[0] + (name === "x" ? -14 : name === "y" ? 12 : 0), e[1] + (name === "x" ? 16 : name === "y" ? 6 : -10), name, { size: 19, anchor: "middle", free: true });
      for (let v = step; v < far - 1e-9; v += step) { const q = S(end.map((u) => (u ? v : 0))); p.circle(q[0], q[1], 2, { fill: "#4a4860", op: 1, w: 0 }); p.text(q[0] + (name === "z" ? -10 : name === "x" ? -10 : 0), q[1] + (name === "y" ? 20 : name === "x" ? -4 : 5), tick(v), { size: 13, c: "#6b6880", anchor: name === "y" ? "middle" : "end", free: true, quiet: true }); }
    }
    // Where a tip sits in space: straight down to the floor (the xy-plane), then across to the two axes.
    const drop = (q, c) => { const f = [q[0], q[1], 0]; p.line([S(q), S(f)], { w: 1.4, c, dash: "5 5" }); p.line([S([q[0], 0, 0]), S(f), S([0, q[1], 0])], { w: 1.4, c, dash: "5 5" }); };
    (op === "show" ? arrows.map((a) => [a.tip, a.col]) : [[total, "red"]]).forEach(([q, c]) => drop(q, c));
  }
  const drawn = pts.map(S), G = [drawn.reduce((t, q) => t + q[0], 0) / drawn.length, drawn.reduce((t, q) => t + q[1], 0) / drawn.length];
  // A vector's name and components go beside the middle of its arrow, on the side away from the rest of the drawing.
  const name = (a, b, text, o, flip = 1) => {
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
    const side = (m[0] - G[0]) * n[0] + (m[1] - G[1]) * n[1];
    if (Math.abs(side) > 2 ? side < 0 : -n[1] * flip < 0) n = [-n[0], -n[1]];
    const letters = []; text.split(" = ")[0].replace(/[A-Za-z]+/g, (w, at) => { letters.push([at, at + w.length - 1]); return w; });
    p.text(m[0] + n[0] * 16, m[1] + n[1] * 16 + (n[1] > 0.35 ? 18 : n[1] < -0.35 ? -4 : 6), text, { ...o, anchor: n[0] > 0.35 ? "start" : n[0] < -0.35 ? "end" : "middle", ...(o.loose ? {} : { of: m, group: "vector" }), vec: letters });
  };
  // The coordinates of a point are written at the point itself, just past it, and nowhere else.
  const marked = [];
  const mark = (q, toward, c) => {
    if (marked.some((m) => m.every((v, i) => Math.abs(v - q[i]) < 1e-9))) return; marked.push(q);
    const at = S(q), L = Math.hypot(toward[0], toward[1]) || 1, u = [toward[0] / L, toward[1] / L];
    p.dot(at[0], at[1], { c, rx: 4.5, ry: 4.5 });
    p.text(at[0] + u[0] * 12, at[1] + u[1] * 12 + (u[1] > 0.35 ? 16 : u[1] < -0.35 ? -4 : 6), point(q), { size: 17, c, bold: true, anchor: u[0] > 0.3 ? "start" : u[0] < -0.3 ? "end" : "middle", of: at, group: "point" });
  };
  arrows.forEach((a) => { const t = S(a.tail), e = S(a.tip); p.arrow(t[0], t[1], e[0], e[1], { c: a.col, w: 4 }); });
  if (para) { const [a, b] = arrows; p.line([S(a.tip), S(total)], { c: b.col, w: 2.2, dash: "8 6" }); p.line([S(b.tip), S(total)], { c: a.col, w: 2.2, dash: "8 6" }); }
  if (total && !zeroSum) { const e = S(total); p.arrow(0, 0, e[0], e[1], { c: "red", w: 5 }); }
  if (para) mark(total, S(total), "red");
  arrows.forEach((a) => name(S(a.tail), S(a.tip), `${a.name} = ${bracket(a.c)}`, { c: a.col, size: 19, bold: true, loose: dim === 3 }));
  if (total && !zeroSum) name([0, 0], S(total), `${totalName} = ${bracket(total)}`, { c: "red", size: 20, bold: true, loose: para || dim === 3 }, arrows.length > 1 && !para ? -1 : 1);
  if (zeroSum) p.text(G[0], S(lo.map((v, i) => (i === 1 ? lo[1] : 0)))[1] + 46, `${totalName} = ${bracket(total)}: the chain ends back where it started.`, { c: "red", bold: true, anchor: "middle", size: 19 });
  // Tails first, then tips, so a shared point is marked once.
  arrows.forEach((a) => { const t = S(a.tail), e = S(a.tip); if (a.tail.some((v) => Math.abs(v) > 1e-9)) mark(a.tail, [t[0] - e[0], t[1] - e[1]], "#2b2a3a"); });
  arrows.forEach((a) => { const t = S(a.tail), e = S(a.tip); mark(a.tip, [e[0] - t[0], e[1] - t[1]], total && a.tip.every((v, i) => Math.abs(v - total[i]) < 1e-9) ? "red" : a.col); });
  p.dot(0, 0, { c: "#2b2a3a", rx: 4.5, ry: 4.5 }); p.text(-10, 20, "O", { size: 17, anchor: "end", bold: true });
  const note = [dim === 3 ? "x comes towards you, y goes right, z goes up. Dashed lines show where a tip sits above the xy-plane." : "", para ? "Both vectors start at the origin; the resultant is the diagonal of the parallelogram." : op !== "show" ? "Each vector starts at the tip of the one before. The resultant runs from the first tail to the last tip." : "", "Square brackets are vectors; round brackets are points."].filter(Boolean).join(" ");
  return finish(p, { scale: dim === 2 ? "scale" : "schematic", facts, note });
}
function vectors(spec) {
  if (list(spec.vectors).some((v) => Array.isArray(v?.components))) return cartesianVectors(spec);
  const vs = list(spec.vectors).map((v, i) => ({ label: String(v?.label || `v${i + 1}`), mag: num(v?.magnitude), dir: num(v?.direction_deg) }));
  need(vs.length >= 1 && vs.length <= 5, "Give between 1 and 5 vectors.");
  vs.forEach((v) => need(v.mag > 0 && Number.isFinite(v.dir), `Vector ${v.label} needs a magnitude above 0 and a direction in degrees (anticlockwise from the positive x-axis).`));
  const unit = spec.unit ? ` ${spec.unit}` : "";
  let x = 0, y = 0;
  const tips = vs.map((v) => { const from = [x, y]; x += v.mag * Math.cos(rad(v.dir)); y += v.mag * Math.sin(rad(v.dir)); return { from, to: [x, y] }; });
  const all = [[0, 0], ...tips.map((t) => t.to)];
  const span = Math.max(...all.map((q) => Math.abs(q[0])), ...all.map((q) => Math.abs(q[1])), 1e-9);
  const k = 230 / span, p = pen(), S = (q) => [q[0] * k, -q[1] * k];
  p.line([[-span * k - 30, 0], [span * k + 30, 0]], { c: "#9a98ab", w: 1.5 }); p.line([[0, span * k + 30], [0, -span * k - 30]], { c: "#9a98ab", w: 1.5 });
  // Each label goes beside the middle of its own arrow, on the outside of the chain (the resultant's on its other side).
  const drawn = all.map(S), G = [drawn.reduce((t, q) => t + q[0], 0) / drawn.length, drawn.reduce((t, q) => t + q[1], 0) / drawn.length];
  const beside = (a, b, text, o, flip = 1) => {
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
    const side = (m[0] - G[0]) * n[0] + (m[1] - G[1]) * n[1];
    // away from the middle of the chain; if everything is in one line, the vectors go above it and the resultant below
    if (Math.abs(side) > 2 ? side < 0 : -n[1] * flip < 0) n = [-n[0], -n[1]];
    p.text(m[0] + n[0] * 16, m[1] + n[1] * 16 + (n[1] > 0.35 ? 16 : n[1] < -0.35 ? -2 : 6), text, { ...o, anchor: n[0] > 0.35 ? "start" : n[0] < -0.35 ? "end" : "middle", of: m, group: "vector" });
  };
  p.text(span * k + 36, 6, "+x", { size: 18, c: "#6b6880" }); p.text(0, -span * k - 38, "+y", { size: 18, c: "#6b6880", anchor: "middle" });
  const cols = ["blue", "green", "purple", "orange", "black"];
  vs.forEach((v, i) => {
    const a = S(tips[i].from), b = S(tips[i].to);
    p.arrow(a[0], a[1], b[0], b[1], { c: cols[i], w: 4 });
    beside(a, b, `${v.label} = ${fmt(v.mag)}${unit} at ${fmt(norm360(v.dir), 1)}°`, { c: cols[i], size: 19 });
    if (spec.show_components && vs.length === 1) {
      p.arrow(a[0], a[1], b[0], a[1], { c: cols[i], w: 2.5, dash: "8 6" }); p.arrow(b[0], a[1], b[0], b[1], { c: cols[i], w: 2.5, dash: "8 6" });
      p.text((a[0] + b[0]) / 2, a[1] + 26, `x: ${fmt(v.mag * Math.cos(rad(v.dir)))}${unit}`, { anchor: "middle", size: 18, c: cols[i] });
      p.text(b[0] + 10, (a[1] + b[1]) / 2 + 26, `y: ${fmt(v.mag * Math.sin(rad(v.dir)))}${unit}`, { size: 18, c: cols[i] });
    }
  });
  const mag = Math.hypot(x, y), dir = mag < 1e-9 ? 0 : norm360(deg(Math.atan2(y, x)));
  const facts = { components: vs.map((v) => ({ label: v.label, x: Number(fmt(v.mag * Math.cos(rad(v.dir)), 3)), y: Number(fmt(v.mag * Math.sin(rad(v.dir)), 3)) })) };
  if (vs.length > 1) {
    facts.resultant = { magnitude: Number(fmt(mag, 3)), direction_deg: Number(fmt(dir, 1)), x: Number(fmt(x, 3)), y: Number(fmt(y, 3)) };
    const e = S([x, y]);
    if (mag > span * 0.01) { p.arrow(0, 0, e[0], e[1], { c: "red", w: 5 }); beside([0, 0], e, `R = ${fmt(mag)}${unit} at ${fmt(dir, 1)}°`, { c: "red", size: 21, bold: true }, -1); }
    else p.text(0, span * k + 60, "The vectors add to zero.", { c: "red", anchor: "middle", bold: true });
  }
  return finish(p, { scale: "scale", facts, note: vs.length > 1 ? "Vectors are added tip to tail; R is the resultant." : "" });
}
const FORCE = {
  gravity: { sym: "Fg", name: "gravity" }, normal: { sym: "FN", name: "normal force" }, friction: { sym: "Ff", name: "friction" }, tension: { sym: "FT", name: "tension" },
  applied: { sym: "Fa", name: "applied force" }, spring: { sym: "Fs", name: "spring force" }, air_resistance: { sym: "Fair", name: "air resistance" }, buoyancy: { sym: "Fb", name: "buoyancy" }, thrust: { sym: "Fthrust", name: "thrust" },
};
function freeBody(spec) {
  const surface = word(spec.surface) || "flat";
  need(["flat", "incline", "hanging", "none"].includes(surface), 'surface must be "flat", "incline", "hanging" or "none".');
  const th = surface === "incline" ? num(spec.incline_deg) : 0;
  if (surface === "incline") need(th > 0 && th < 90, "An incline needs incline_deg between 0 and 90.");
  const along = { right: 0, left: 180, up_slope: th, down_slope: th + 180 };
  const seen = new Set();
  const forces = list(spec.forces).map((f) => {
    const type = word(f?.type).replace(/^weight$/, "gravity").replace(/^drag$/, "air_resistance");
    need(FORCE[type], `"${f?.type}" is not a force this diagram knows. Use: ${Object.keys(FORCE).join(", ")}.`);
    need(!(seen.has(type) && ["gravity", "normal", "friction", "buoyancy"].includes(type)), `There can only be one ${FORCE[type].name} on the object.`);
    seen.add(type);
    const given = num(f.direction_deg);
    let dir;
    if (type === "gravity") { dir = 270; need(!Number.isFinite(given) || Math.abs(norm360(given) - 270) < 1, "Gravity always points straight down (270°), whatever the surface."); }
    else if (type === "buoyancy") { dir = 90; need(!Number.isFinite(given) || Math.abs(norm360(given) - 90) < 1, "Buoyancy points straight up."); }
    else if (type === "normal") {
      need(surface === "flat" || surface === "incline", "A normal force needs a surface for the object to press on.");
      dir = th + 90;
      need(!Number.isFinite(given) || Math.abs(norm360(given) - dir) < 1, `The normal force is perpendicular to the surface: ${fmt(dir)}° here, not ${fmt(given)}°.`);
    } else if (type === "friction") {
      need(surface === "flat" || surface === "incline", "Friction needs a surface.");
      const toward = word(f.toward);
      need(toward in along && (surface === "incline" ? /slope/.test(toward) : !/slope/.test(toward)), `Say which way friction acts with toward: ${surface === "incline" ? '"up_slope" or "down_slope"' : '"left" or "right"'}. It opposes the motion (or the motion that would happen without it).`);
      dir = along[toward];
    } else if (type === "tension" && surface === "hanging" && !Number.isFinite(given)) dir = 90;
    else { need(Number.isFinite(given), `Give direction_deg for the ${FORCE[type].name} (anticlockwise from the positive x-axis).`); dir = given; }
    const mag = num(f.magnitude);
    need(!Number.isFinite(mag) || mag > 0, `The ${FORCE[type].name} needs a magnitude above 0 (or leave it out).`);
    return { type, dir: norm360(dir), mag: Number.isFinite(mag) ? mag : null, label: String(f.label || FORCE[type].sym) };
  });
  need(forces.length >= 1 && forces.length <= 6, "Give between 1 and 6 forces.");
  const unit = spec.unit || "N", allMag = forces.every((f) => f.mag !== null);
  const facts = { forces: forces.map((f) => ({ type: f.type, direction_deg: Number(fmt(f.dir, 1)), ...(f.mag !== null ? { magnitude: f.mag } : {}) })) };
  if (allMag) {
    const nx = forces.reduce((t, f) => t + f.mag * Math.cos(rad(f.dir)), 0), ny = forces.reduce((t, f) => t + f.mag * Math.sin(rad(f.dir)), 0), net = Math.hypot(nx, ny), big = Math.max(...forces.map((f) => f.mag));
    facts.net_force = net < big * 0.005 ? { magnitude: 0 } : { magnitude: Number(fmt(net, 3)), direction_deg: Number(fmt(norm360(deg(Math.atan2(ny, nx))), 1)) };
    if (spec.equilibrium) need(net <= big * 0.03, `These forces are not balanced: the net force is ${fmt(net)} ${unit} at ${fmt(norm360(deg(Math.atan2(ny, nx))), 1)}°. Fix the magnitudes, or don't call it equilibrium.`);
  }
  const p = pen(), bw = 84, bh = 56;
  // the surface
  if (surface === "flat") { p.line([[-220, bh / 2], [220, bh / 2]], { w: 3 }); for (let x = -210; x <= 210; x += 28) p.line([[x, bh / 2], [x - 12, bh / 2 + 12]], { w: 1.5, c: "#9a98ab" }); }
  if (surface === "hanging") { p.line([[-120, -230], [120, -230]], { w: 4 }); for (let x = -110; x <= 110; x += 22) p.line([[x, -230], [x + 10, -242]], { w: 1.5, c: "#9a98ab" }); }
  if (surface === "incline") {
    const L = 300, foot = p.P(0, 0, bh / 2, th - 90), lo = p.P(foot[0], foot[1], L, th + 180), hi = p.P(foot[0], foot[1], L * 0.7, th);
    p.line([lo, hi, [hi[0], lo[1]]], { close: true, w: 3, fill: "#d9d4c4", op: 0.5 });
    p.arc(lo[0], lo[1], 54, 0, th, { c: "blue", w: 2 });
    const [tx, ty] = p.P(lo[0], lo[1], 84, th / 2); p.text(tx, ty + 7, `${fmt(th, 1)}°`, { c: "blue", size: 20, anchor: "middle" });
  }
  // the object, turned to sit on its surface
  const corner = (sx, sy) => { const a = p.P(0, 0, (sx * bw) / 2, th), b = p.P(0, 0, (sy * bh) / 2, th + 90); return [a[0] + b[0], a[1] + b[1]]; };
  p.line([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], { close: true, w: 3, fill: "#c9d8f0", op: 0.9 });
  const big = allMag ? Math.max(...forces.map((f) => f.mag)) : 1;
  const cols = { gravity: "red", normal: "blue", friction: "orange", tension: "purple", applied: "green", spring: "green", air_resistance: "orange", buoyancy: "blue", thrust: "green" };
  forces.forEach((f) => {
    const len = allMag ? 70 + 130 * (f.mag / big) : 150, [x, y] = p.P(0, 0, len, f.dir);
    if (surface === "hanging" && f.type === "tension") p.line([[x, y], p.P(0, 0, 230 / Math.max(0.2, Math.sin(rad(f.dir))), f.dir)], { w: 2, c: "#9a98ab" });
    p.arrow(0, 0, x, y, { c: cols[f.type], w: 4.5 });
    const [lx, ly] = p.P(0, 0, len + 26, f.dir), c = Math.cos(rad(f.dir));
    p.text(lx, ly + 7, f.mag !== null ? `${f.label} = ${fmt(f.mag)} ${unit}` : f.label, { c: cols[f.type], size: 21, bold: true, anchor: c > 0.35 ? "start" : c < -0.35 ? "end" : "middle", of: [x, y], group: "force" });
  });
  let note = allMag ? "Arrow lengths show the size of each force." : "Arrow lengths are not to scale.";
  const g = forces.find((f) => f.type === "gravity");
  if (spec.show_components && surface === "incline" && g) {
    const len = allMag ? 70 + 130 * (g.mag / big) : 150, par = len * Math.sin(rad(th)), perp = len * Math.cos(rad(th));
    const a = p.P(0, 0, par, th + 180), b = p.P(0, 0, perp, th - 90);
    p.arrow(0, 0, a[0], a[1], { c: "red", w: 2.5, dash: "8 6" }); p.arrow(0, 0, b[0], b[1], { c: "red", w: 2.5, dash: "8 6" });
    p.line([a, p.P(0, 0, len, 270), b], { c: "red", w: 1.5, dash: "3 6" });
    p.text(a[0] - 10, a[1] - 10, g.mag !== null ? `Fg∥ = ${fmt(g.mag * Math.sin(rad(th)))} ${unit}` : "Fg∥ = Fg sin θ", { c: "red", size: 18, anchor: "end" });
    p.text(b[0] + 12, b[1] + 22, g.mag !== null ? `Fg⊥ = ${fmt(g.mag * Math.cos(rad(th)))} ${unit}` : "Fg⊥ = Fg cos θ", { c: "red", size: 18 });
    facts.gravity_components = { along_slope: g.mag !== null ? Number(fmt(g.mag * Math.sin(rad(th)), 3)) : "Fg sin θ, down the slope", into_slope: g.mag !== null ? Number(fmt(g.mag * Math.cos(rad(th)), 3)) : "Fg cos θ, into the slope" };
    note += " Dashed arrows are the two parts of gravity, not extra forces.";
  }
  p.dot(0, 0);
  return finish(p, { scale: allMag ? "scale" : "angles", facts, note });
}
function projectile(spec) {
  const v = num(spec.speed), th = num(spec.angle_deg), h0 = has(spec.height) ? num(spec.height) : 0, g = has(spec.g) ? num(spec.g) : 9.8;
  need(v > 0, "Give the launch speed in m/s."); need(th >= 0 && th <= 90, "The launch angle must be between 0° and 90° above the horizontal."); need(h0 >= 0 && g > 0, "Height can't be negative and g must be positive.");
  need(th > 0 || h0 > 0, "Launched horizontally from the ground, it never leaves the ground. Give a height or an angle.");
  const vx = v * Math.cos(rad(th)), vy = v * Math.sin(rad(th));
  const T = (vy + Math.sqrt(vy * vy + 2 * g * h0)) / g, range = vx * T, tUp = vy / g, hMax = h0 + (vy * vy) / (2 * g), vEnd = Math.hypot(vx, vy - g * T), aEnd = deg(Math.atan2(vy - g * T, vx));
  const k = Math.min(range > 1e-6 ? 540 / range : Infinity, 300 / hMax), p = pen(), S = (x, y) => [x * k, -y * k];
  p.line([[-30, 0], [Math.max(range * k, 80) + 40, 0]], { w: 3 });
  if (h0 > 0) p.line([[-30, 0], [-30, -h0 * k], [0, -h0 * k]], { w: 3 });
  p.line(Array.from({ length: 49 }, (_, i) => { const t = (T * i) / 48; return S(vx * t, h0 + vy * t - 0.5 * g * t * t); }), { c: "blue", w: 3.5 });
  const L = 80, s0 = S(0, h0), top = S(vx * tUp, hMax), end = S(range, 0);
  p.ray(s0[0], s0[1], L, th, { c: "green", w: 3.5 }); p.text(s0[0] + 8, s0[1] - L * Math.sin(rad(th)) - 14, `v₀ = ${fmt(v)} m/s at ${fmt(th, 1)}°`, { c: "green", size: 19 });
  if (th > 0) { p.ray(top[0], top[1], L * Math.max(0.25, vx / v), 0, { c: "green", w: 3.5 }); p.line([top, [top[0], 0]], { dash: "6 6", w: 1.5, c: "#6b6880" }); p.text(top[0], top[1] - 16, `top: ${fmt(hMax)} m, moving sideways at ${fmt(vx)} m/s`, { size: 18, anchor: "middle" }); }
  p.ray(end[0], end[1], L * Math.min(1.2, vEnd / v), aEnd, { c: "green", w: 3.5 });
  p.text(end[0] / 2, 30, `range ${fmt(range)} m in ${fmt(T)} s`, { anchor: "middle", size: 19 });
  return finish(p, { scale: "scale", note: `Gravity ${fmt(g)} m/s² down, no air resistance.`, facts: { horizontal_speed: Number(fmt(vx, 3)), initial_vertical_speed: Number(fmt(vy, 3)), time_of_flight_s: Number(fmt(T, 3)), time_to_top_s: Number(fmt(tUp, 3)), max_height_m: Number(fmt(hMax, 3)), range_m: Number(fmt(range, 3)), landing_speed: Number(fmt(vEnd, 3)), landing_angle_below_horizontal_deg: Number(fmt(-aEnd, 1)) } });
}
// "R1=4 + (R2=6 | R3=3)": + joins in series, | joins in parallel, brackets group.
function parseCircuit(src) {
  const s = String(src || "").replace(/\s+/g, "").replace(/Ω|ohms?/gi, "");
  let i = 0;
  const names = new Set();
  const atom = () => {
    if (s[i] === "(") { i++; const e = series(); need(s[i] === ")", "A bracket in the circuit layout is not closed."); i++; return e; }
    const m = s.slice(i).match(/^([A-Za-z][A-Za-z0-9]*)=(\d+(?:\.\d+)?)/);
    need(m, `The circuit layout could not be read at "${s.slice(i, i + 8)}". Write components as NAME=ohms, joined with + (series) or | (parallel), e.g. R1=4 + (R2=6 | R3=3).`);
    need(!names.has(m[1]), `Two components are both called ${m[1]}.`); names.add(m[1]);
    need(Number(m[2]) > 0, `${m[1]} needs a resistance above 0 Ω.`);
    i += m[0].length;
    return { k: "r", name: m[1], R: Number(m[2]) };
  };
  const parallel = () => { const kids = [atom()]; while (s[i] === "|") { i++; kids.push(atom()); } return kids.length === 1 ? kids[0] : { k: "p", kids }; };
  const series = () => { const kids = [parallel()]; while (s[i] === "+") { i++; kids.push(parallel()); } return kids.length === 1 ? kids[0] : { k: "s", kids }; };
  const tree = series();
  need(i === s.length, `The circuit layout has something unexpected at "${s.slice(i, i + 8)}".`);
  need(names.size <= 8, "Keep the circuit to 8 components or fewer.");
  return tree;
}
const resistance = (n) => (n.k === "r" ? n.R : n.k === "s" ? n.kids.reduce((t, c) => t + resistance(c), 0) : 1 / n.kids.reduce((t, c) => t + 1 / resistance(c), 0));
function solveCircuit(n, V, I, out = []) {
  if (n.k === "r") out.push({ name: n.name, resistance_ohm: n.R, voltage_V: Number(fmt(V, 3)), current_A: Number(fmt(I, 4)) });
  else if (n.k === "s") for (const c of n.kids) solveCircuit(c, I * resistance(c), I, out); // same current, voltage shared
  else for (const c of n.kids) solveCircuit(c, V, V / resistance(c), out);                 // same voltage, current shared
  return out;
}
function circuit(spec) {
  const tree = parseCircuit(spec.layout), Req = resistance(tree), V = num(spec.voltage);
  need(!has(spec.voltage) || V > 0, "The battery voltage must be above 0.");
  if (has(spec.total_resistance)) need(near(num(spec.total_resistance), Req, 0.02), `The total resistance of this circuit is ${fmt(Req, 3)} Ω, not ${fmt(num(spec.total_resistance))} Ω.`);
  const parts = V > 0 ? solveCircuit(tree, V, V / Req) : [];
  const size = (n) => { if (n.k === "r") { n.w = 130; n.h = 86; } else { n.kids.forEach(size); if (n.k === "s") { n.w = n.kids.reduce((t, c) => t + c.w, 0); n.h = Math.max(...n.kids.map((c) => c.h)); } else { n.w = Math.max(...n.kids.map((c) => c.w)) + 70; n.h = n.kids.reduce((t, c) => t + c.h, 0); } } };
  size(tree);
  const p = pen();
  const draw = (n, x, y) => {
    if (n.k === "r") {
      const bulb = /^(B|L)/i.test(n.name), x0 = x + 30, x1 = x + 100;
      p.line([[x, y], [x0, y]], { w: 3 }); p.line([[x1, y], [x + n.w, y]], { w: 3 });
      if (bulb) { p.circle(x + 65, y, 22, { w: 3 }); p.line([[x + 50, y - 15], [x + 80, y + 15]], { w: 2.5 }); p.line([[x + 50, y + 15], [x + 80, y - 15]], { w: 2.5 }); }
      else p.line([[x0, y], ...[0, 1, 2, 3, 4, 5].map((z) => [x0 + 6 + z * 11.6, y + (z % 2 ? 13 : -13)]), [x1, y]], { w: 3 });
      p.text(x + 65, y - 28, `${n.name} ${fmt(n.R)} Ω`, { anchor: "middle", size: 19, bold: true });
      const got = parts.find((q) => q.name === n.name);
      if (got) p.text(x + 65, y + 38, `${fmt(got.current_A, 2)} A, ${fmt(got.voltage_V, 2)} V`, { anchor: "middle", size: 17, c: "blue" });
    } else if (n.k === "s") { let cx = x; for (const c of n.kids) { draw(c, cx, y); cx += c.w; } }
    else {
      let cy = y - n.h / 2;
      const ys = n.kids.map((c) => { const mid = cy + c.h / 2; cy += c.h; return mid; });
      p.line([[x, y], [x + 35, y]], { w: 3 }); p.line([[x + n.w - 35, y], [x + n.w, y]], { w: 3 });
      p.line([[x + 35, ys[0]], [x + 35, ys[ys.length - 1]]], { w: 3 }); p.line([[x + n.w - 35, ys[0]], [x + n.w - 35, ys[ys.length - 1]]], { w: 3 });
      n.kids.forEach((c, i) => { draw(c, x + 35, ys[i]); if (c.w < n.w - 70) p.line([[x + 35 + c.w, ys[i]], [x + n.w - 35, ys[i]]], { w: 3 }); p.dot(x + 35, ys[i]); p.dot(x + n.w - 35, ys[i]); });
    }
  };
  const top = 0, left = 0, bottom = tree.h / 2 + 110;
  draw(tree, left + 70, top);
  const right = left + 70 + tree.w + 40, by = (top + bottom) / 2;
  p.line([[left, by - 14], [left, top], [left + 70, top]], { w: 3 }); p.line([[left + 70 + tree.w, top], [right, top], [right, bottom], [left, bottom], [left, by + 14]], { w: 3 });
  p.line([[left - 22, by - 14], [left + 22, by - 14]], { w: 3.5 }); p.line([[left - 11, by + 14], [left + 11, by + 14]], { w: 6 }); // long line is +
  p.text(left - 30, by - 8, "+", { anchor: "end", size: 22, bold: true }); p.text(left - 30, by + 22, "−", { anchor: "end", size: 22, bold: true });
  if (V > 0) { p.text(left - 30, by + 52, `${fmt(V)} V`, { anchor: "end", size: 19 }); p.arrow(left + 14, top - 16, left + 58, top - 16, { c: "red", w: 3 }); p.text(left + 12, top - 28, `I = ${fmt(V / Req, 2)} A`, { c: "red", size: 18 }); }
  const facts = { total_resistance_ohm: Number(fmt(Req, 3)) };
  if (V > 0) Object.assign(facts, { total_current_A: Number(fmt(V / Req, 4)), components: parts });
  return finish(p, { scale: "schematic", facts, note: V > 0 ? "The red arrow is conventional current (from + round to −). Electrons move the other way." : "" });
}
const DIRS = { right: [1, 0, 0], left: [-1, 0, 0], up: [0, 1, 0], down: [0, -1, 0], out_of_page: [0, 0, 1], into_page: [0, 0, -1] };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dirName = (v) => Object.keys(DIRS).find((k) => DIRS[k].every((c, i) => c === Math.sign(v[i]))) || "none";
const dirWord = (k) => ({ out_of_page: "out of the page", into_page: "into the page", none: "none" }[k] || k);
const direction = (v, what) => { const k = word(v).replace(/^(out|out_of_the_page|toward_viewer)$/, "out_of_page").replace(/^(in|into|into_the_page|away_from_viewer)$/, "into_page"); need(DIRS[k], `${what} must be one of: ${Object.keys(DIRS).join(", ")}.`); return k; };
function pageMark(p, x, y, into, o = {}) { // ⊗ into the page, ⊙ out of it
  const r = o.r || 11;
  p.circle(x, y, r, { w: 2, c: o.c });
  if (into) { p.line([[x - r * 0.6, y - r * 0.6], [x + r * 0.6, y + r * 0.6]], { w: 2, c: o.c }); p.line([[x - r * 0.6, y + r * 0.6], [x + r * 0.6, y - r * 0.6]], { w: 2, c: o.c }); }
  else p.circle(x, y, 3, { fill: o.c || "black", op: 1, c: o.c });
}
function wireField(spec) {
  const cur = direction(spec.current, "current"), I = DIRS[cur], p = pen();
  const facts = { current: dirWord(cur), rule: "Right-hand rule: thumb along the conventional current, fingers curl the way the field goes round the wire." };
  if (I[2] !== 0) {
    const ccw = I[2] > 0; // current towards you: the field goes anticlockwise
    for (const r of [60, 110, 170]) {
      p.circle(0, 0, r, { c: "blue", w: 2.5 });
      for (const a of [45, 225]) { const [x, y] = p.P(0, 0, r, a); p.ray(x, y, 1, a + (ccw ? 90 : -90), { c: "blue", w: 2.5, head: 14 }); }
    }
    pageMark(p, 0, 0, !ccw, { r: 18, c: "red" });
    p.text(0, -200, `Current ${dirWord(cur)}`, { anchor: "middle", c: "red", bold: true }); p.text(0, 214, `Field lines go ${ccw ? "anticlockwise" : "clockwise"}`, { anchor: "middle", c: "blue" });
    facts.field = ccw ? "anticlockwise circles around the wire, seen from the front" : "clockwise circles around the wire, seen from the front";
  } else {
    const vert = I[1] !== 0, e = p.P(0, 0, 200, vert ? (I[1] > 0 ? 90 : 270) : I[0] > 0 ? 0 : 180);
    p.line([[-e[0], -e[1]], e], { w: 6, c: "#8a6a3a" }); p.arrow(-e[0] * 0.3, -e[1] * 0.3, e[0] * 0.45, e[1] * 0.45, { c: "red", w: 3.5 });
    const sides = [1, -1].map((sgn) => { const r = vert ? [sgn, 0, 0] : [0, sgn, 0]; return { r, into: cross(I, r)[2] < 0 }; });
    for (const s of sides) for (const d of [60, 120, 180]) for (const along of [-130, -45, 45, 130]) pageMark(p, vert ? s.r[0] * d : along, vert ? along : -s.r[1] * d, s.into, { c: "blue", r: 12 - d / 40 });
    p.text(vert ? 16 : 0, vert ? -214 : -22, `Current ${cur}`, { c: "red", bold: true, anchor: vert ? "start" : "middle" });
    const where = (s) => (vert ? (s.r[0] > 0 ? "to the right of" : "to the left of") : s.r[1] > 0 ? "above" : "below");
    facts.field = sides.map((s) => `${s.into ? "into the page" : "out of the page"} ${where(s)} the wire`).join(", ");
    p.text(0, vert ? 240 : 236, `⊙ out of the page   ⊗ into the page`, { anchor: "middle", c: "blue", size: 19 });
  }
  return finish(p, { scale: "schematic", facts, note: "The field is weaker further from the wire." });
}
function magneticForce(spec) {
  const v = direction(spec.velocity, "velocity"), B = direction(spec.field, "field");
  const neg = /^(-|−|negative|electron)/.test(String(spec.charge ?? "").trim().toLowerCase());
  const F = cross(DIRS[v], DIRS[B]).map((c) => (neg ? -c : c)), fk = dirName(F), p = pen();
  if (DIRS[B][2] !== 0) { for (let x = -200; x <= 200; x += 80) for (let y = -150; y <= 150; y += 75) pageMark(p, x, y, DIRS[B][2] < 0, { c: "#7a9ad6", r: 10 }); }
  else for (let o = -150; o <= 150; o += 60) { const d = DIRS[B]; p.arrow(d[0] ? -210 * d[0] : o * 1.3, d[1] ? 160 * d[1] : o, d[0] ? 210 * d[0] : o * 1.3, d[1] ? -160 * d[1] : o, { c: "#7a9ad6", w: 2 }); }
  p.circle(0, 0, 20, { fill: neg ? "#c9d8f0" : "#f6c9c9", op: 1, w: 3 }); p.text(0, 9, neg ? "−" : "+", { anchor: "middle", bold: true, size: 28 });
  const arrow = (d, col, label) => {
    if (d[2] !== 0) { pageMark(p, 46, -46, d[2] < 0, { c: col, r: 14 }); p.text(66, -40, label, { c: col, bold: true }); return; }
    p.arrow(d[0] * 24, -d[1] * 24, d[0] * 150, -d[1] * 150, { c: col, w: 4.5 }); p.text(d[0] * 150 + (d[0] < 0 ? -10 : 10), -d[1] * 150 + (d[1] ? -d[1] * 18 + 6 : -12), label, { c: col, bold: true, anchor: d[0] < 0 ? "end" : d[0] > 0 ? "start" : "middle" });
  };
  arrow(DIRS[v], "green", "v");
  if (fk === "none") p.text(0, 248, "No force: it moves along the field", { anchor: "middle", c: "red", bold: true }); else arrow(F, "red", "F");
  p.text(0, 205, `Field B ${dirWord(B)} (blue)`, { anchor: "middle", c: "blue", size: 19 });
  return finish(p, { scale: "schematic", facts: { charge: neg ? "negative" : "positive", velocity: dirWord(v), field: dirWord(B), force: fk === "none" ? "zero, because the velocity is parallel to the field" : dirWord(fk), rule: neg ? "For a negative charge the force is opposite to what the right-hand rule gives." : "Right-hand rule: fingers along v, curl towards B, thumb gives F." } });
}
function ray(spec) {
  const optic = word(spec.optic), p = pen();
  if (optic === "reflection" || optic === "refraction") {
    const i = num(spec.incident_deg);
    need(i > 0 && i < 90, "The angle of incidence is measured from the normal and must be more than 0° and less than 90°. (At 0° the ray goes straight through along the normal: say that in words.)");
    const L = 230, inc = p.P(0, 0, L, 90 + i);
    p.line([[-270, 0], [270, 0]], { w: 3.5 }); p.line([[0, -250], [0, optic === "refraction" ? 250 : 40]], { dash: "8 7", w: 2, c: "#6b6880" }); p.text(8, -238, "normal", { size: 17, c: "#6b6880" });
    p.arrow(inc[0], inc[1], inc[0] / 2, inc[1] / 2, { c: "red", w: 3.5 }); p.line([[inc[0] / 2, inc[1] / 2], [0, 0]], { c: "red", w: 3.5 });
    const wedge = (base, sign, ang, s, c) => {
      const half = (s.length * 19 * 0.52) / 2 + 18, r = half / Math.sin(rad(ang / 2));
      const of = p.P(0, 0, 60, base + (sign * ang) / 2); // the middle of this angle's arc
      if (r <= L - 50) { const [x, y] = p.P(0, 0, Math.max(100, r), base + (sign * ang) / 2); p.text(x, y + 6, s, { anchor: "middle", c, size: 19, of, group: "angle" }); return; }
      const a = base + sign * (ang + 14), [x, y] = p.P(0, 0, 124, a); p.text(x, y + 6, s, { anchor: Math.cos(rad(a)) < 0 ? "end" : "start", c, size: 19, of, group: "angle" });
    };
    p.arc(0, 0, 60, 90, 90 + i, { c: "red", w: 2 }); wedge(90, 1, i, `i = ${fmt(i, 1)}°`, "red");
    const reflect = (col, dash) => { const e = p.P(0, 0, L, 90 - i); p.arrow(0, 0, e[0], e[1], { c: col, w: 3.5, dash }); p.arc(0, 0, 60, 90 - i, 90, { c: col, w: 2 }); wedge(90, -1, i, `r = ${fmt(i, 1)}°`, col); };
    if (optic === "reflection") {
      for (let x = -260; x <= 260; x += 26) p.line([[x, 0], [x - 12, 14]], { w: 1.5, c: "#9a98ab" });
      reflect("blue");
      return finish(p, { scale: "angles", facts: { angle_of_incidence_deg: i, angle_of_reflection_deg: i, law: "The angle of reflection equals the angle of incidence, both measured from the normal." } });
    }
    const n1 = num(spec.n1), n2 = num(spec.n2);
    need(n1 >= 1 && n2 >= 1, "Give n1 (the medium the light starts in) and n2, each 1 or more.");
    const sinR = (n1 * Math.sin(rad(i))) / n2, crit = n1 > n2 ? deg(Math.asin(n2 / n1)) : null;
    p.line([[-270, 0], [270, 0], [270, 250], [-270, 250]], { close: true, w: 0, fill: "#bcd6f2", op: n2 > n1 ? 0.55 : 0.2 }); p.line([[-270, 0], [270, 0], [270, -250], [-270, -250]], { close: true, w: 0, fill: "#bcd6f2", op: n1 > n2 ? 0.55 : 0.2 });
    p.text(-262, -222, `n₁ = ${fmt(n1, 3)}`, { size: 19 }); p.text(-262, 236, `n₂ = ${fmt(n2, 3)}`, { size: 19 });
    const facts = { angle_of_incidence_deg: i, ...(crit !== null ? { critical_angle_deg: Number(fmt(crit, 2)) } : {}) };
    if (sinR > 1) { reflect("blue"); p.text(18, 64, "Total internal reflection", { c: "blue", bold: true }); facts.result = `total internal reflection (the angle is past the critical angle of ${fmt(crit, 1)}°)`; }
    else {
      const r = deg(Math.asin(sinR)), e = p.P(0, 0, L, 270 + r);
      p.arrow(0, 0, e[0], e[1], { c: "blue", w: 3.5 }); p.arc(0, 0, 60, 270, 270 + r, { c: "blue", w: 2 }); wedge(270, 1, r, `R = ${fmt(r, 1)}°`, "blue");
      Object.assign(facts, { angle_of_refraction_deg: Number(fmt(r, 2)), bends: near(n1, n2, 1e-6) ? "not at all" : n2 > n1 ? "towards the normal (it slows down)" : "away from the normal (it speeds up)" });
    }
    return finish(p, { scale: "angles", facts, note: "Snell's law: n₁ sin i = n₂ sin R." });
  }
  const TYPES = { converging_lens: [1, false], diverging_lens: [-1, false], concave_mirror: [1, true], convex_mirror: [-1, true] };
  need(TYPES[optic], `optic must be one of: reflection, refraction, ${Object.keys(TYPES).join(", ")}.`);
  const [sign, mirror] = TYPES[optic], fl = num(spec.focal_length), dob = num(spec.object_distance), ho = has(spec.object_height) ? num(spec.object_height) : fl * 0.35;
  need(fl > 0 && dob > 0 && ho > 0, "Give focal_length and object_distance as positive numbers (the type of lens or mirror sets the sign).");
  const f = sign * fl, atF = near(dob, f, 1e-6), di = atF ? Infinity : 1 / (1 / f - 1 / dob), m = -di / dob, hi = m * ho;
  const imgX = mirror ? -di : di, shown = !atF && Math.abs(di) <= 7 * fl;
  const xL = -Math.max(dob, 2.2 * fl, shown && imgX < 0 ? -imgX : 0) * 1.15, xR = Math.max(mirror ? 0.5 * fl : 2.2 * fl, shown && imgX > 0 ? imgX : 0) * 1.15;
  const yB = Math.max(ho, shown ? Math.abs(hi) : 0, fl * 0.3) * 1.35, k = Math.min(600 / (xR - xL), 170 / yB), S = (x, y) => [x * k, -y * k];
  p.line([S(xL, 0), S(xR, 0)], { w: 2, c: "#6b6880" });
  const H = yB * k;
  if (mirror) { p.arc(-sign * 2 * H, 0, 2 * H, sign > 0 ? -29 : 151, sign > 0 ? 29 : 209, { w: 4 }); for (let y = -H * 0.9; y <= H * 0.9; y += 22) p.line([[6, y], [18, y + 10]], { w: 1.5, c: "#9a98ab" }); }
  else { p.line([[0, -H], [0, H]], { w: 3.5, c: "blue" }); for (const s of [-1, 1]) p.line([[-12, s * (H - sign * 14)], [0, s * H], [12, s * (H - sign * 14)]], { w: 3.5, c: "blue" }); }
  for (const [x, label] of mirror ? [[-f, "F"], [-2 * f, "C"]] : [[f, "F"], [-f, "F′"]]) { const q = S(x, 0); p.dot(q[0], q[1], { rx: 4, ry: 4 }); p.text(q[0], 26, label, { anchor: "middle", size: 19 }); }
  const o = S(-dob, ho), ob = S(-dob, 0);
  p.arrow(ob[0], ob[1], o[0], o[1], { c: "green", w: 4.5 }); p.text(ob[0], o[1] - 14, "object", { anchor: "middle", c: "green", size: 18 });
  // Two rays from the top of the object. After the lens or mirror each one is a straight line we can write down exactly.
  const dirX = mirror ? -1 : 1, edge = mirror ? xL : xR;
  const out = [{ y0: ho, slope: mirror ? ho / f : -ho / f }, { y0: 0, slope: mirror ? ho / dob : -ho / dob }]; // parallel ray leaves through F; the ray to the centre goes straight on (or bounces evenly)
  const atPlane = [S(0, ho), S(0, 0)];
  p.line([o, atPlane[0]], { c: "red", w: 2.5 }); p.line([o, atPlane[1]], { c: "orange", w: 2.5 });
  out.forEach((r, n) => {
    const far = S(edge, r.y0 + r.slope * edge);
    p.arrow(atPlane[n][0], atPlane[n][1], far[0], far[1], { c: n ? "orange" : "red", w: 2.5 });
    if (shown && Math.sign(imgX) !== dirX) { const im = S(imgX, hi); p.line([atPlane[n], im], { c: n ? "orange" : "red", w: 2, dash: "7 6" }); } // traced back to a virtual image
  });
  const facts = { focal_length: f, object_distance: dob };
  if (atF) { facts.image = "none: the object is at the focal point, so the rays leave parallel and never meet"; }
  else {
    const real = di > 0;
    Object.assign(facts, { image_distance: Number(fmt(di, 3)), magnification: Number(fmt(m, 3)), image_height: Number(fmt(hi, 3)), image: `${real ? "real" : "virtual"}, ${m < 0 ? "inverted" : "upright"}, ${near(Math.abs(m), 1, 0.005) ? "same size" : Math.abs(m) > 1 ? "larger" : "smaller"}` });
    if (shown) { const a = S(imgX, 0), b = S(imgX, hi); p.arrow(a[0], a[1], b[0], b[1], { c: "purple", w: 4.5, dash: real ? null : "9 6" }); p.text(b[0], hi > 0 ? b[1] - 14 : b[1] + 26, `image (${real ? "real" : "virtual"})`, { anchor: "middle", c: "purple", size: 18 }); }
    else p.text(0, -H - 22, `The image is off the page, ${fmt(Math.abs(di))} from the ${mirror ? "mirror" : "lens"}.`, { anchor: "middle", c: "purple", size: 18 });
  }
  return finish(p, { scale: "scale", facts, note: `1/f = 1/dₒ + 1/dᵢ. ${mirror ? "The curved mirror is drawn flat where the rays meet it." : "A thin lens: rays bend at the centre line."}` });
}
function wave(spec) {
  const type = word(spec.wave) || "transverse", p = pen();
  if (type === "standing") {
    const n = has(spec.harmonic) ? num(spec.harmonic) : 1, L = has(spec.length) ? num(spec.length) : null;
    need(Number.isInteger(n) && n >= 1 && n <= 6, "harmonic must be a whole number from 1 to 6.");
    const W = 520, A = 70;
    for (const s of [1, -1]) p.line(Array.from({ length: 81 }, (_, i) => [(W * i) / 80, -s * A * Math.sin((n * Math.PI * i) / 80)]), { c: s > 0 ? "blue" : "#7a9ad6", w: s > 0 ? 3.5 : 2.5, dash: s > 0 ? null : "8 6" });
    for (let i = 0; i <= n; i++) { p.dot((W * i) / n, 0, { c: "red" }); p.text((W * i) / n + (i === 0 ? 16 : i === n ? -16 : 0), 32, "N", { anchor: "middle", c: "red", size: 19, bold: true }); }
    for (let i = 0; i < n; i++) p.text((W * (i + 0.5)) / n, -A - 14, "A", { anchor: "middle", c: "green", size: 19, bold: true });
    p.line([[0, -A - 20], [0, A + 20]], { w: 4 }); p.line([[W, -A - 20], [W, A + 20]], { w: 4 });
    return finish(p, { scale: "schematic", note: "N = node (never moves), A = antinode (moves most). Both ends fixed.", facts: { harmonic: n, nodes: n + 1, antinodes: n, wavelength: L ? Number(fmt((2 * L) / n, 4)) : `2L/${n}`, loops: n } });
  }
  need(type === "transverse" || type === "longitudinal", 'wave must be "transverse", "longitudinal" or "standing".');
  const lam = num(spec.wavelength), amp = num(spec.amplitude), fr = num(spec.frequency);
  need(lam > 0, "Give the wavelength."); if (type === "transverse") need(amp > 0, "Give the amplitude.");
  const facts = { wavelength: lam, ...(amp > 0 ? { amplitude: amp } : {}), ...(fr > 0 ? { frequency_Hz: fr, period_s: Number(fmt(1 / fr, 5)), speed: Number(fmt(fr * lam, 4)) } : {}) };
  const W = 500, px = W / 2.5; // 2.5 wavelengths across
  if (type === "transverse") {
    const same = amp / lam >= 0.08 && amp / lam <= 0.6, A = same ? amp * (px / lam) : 70;
    p.line([[0, 0], [W, 0]], { dash: "8 7", w: 1.5, c: "#6b6880" });
    p.line(Array.from({ length: 121 }, (_, i) => [(W * i) / 120, -A * Math.sin((2 * Math.PI * ((W * i) / 120)) / px)]), { c: "blue", w: 3.5 });
    const c1 = px / 4, c2 = c1 + px, c3 = c2 + px;
    p.arrow(c2, -A - 22, c3, -A - 22, { w: 2, both: true }); p.text((c2 + c3) / 2, -A - 32, `wavelength λ = ${fmt(lam)}${spec.unit ? ` ${spec.unit}` : ""}`, { anchor: "middle", size: 19 });
    p.arrow(c1, 0, c1, -A, { c: "red", w: 2.5 }); p.text(-14, -A / 2 + 6, `amplitude A = ${fmt(amp)}${spec.unit ? ` ${spec.unit}` : ""}`, { c: "red", size: 19, anchor: "end" });
    p.text(c1, -A - 14, "crest", { anchor: "middle", size: 18, c: "green" }); p.text(px * 0.75, A + 28, "trough", { anchor: "middle", size: 18, c: "green" });
    return finish(p, { scale: same ? "scale" : "schematic", facts, note: "The medium moves up and down; the wave travels sideways." });
  }
  const xs = Array.from({ length: 46 }, (_, i) => (W * i) / 45), disp = (x) => x + 0.16 * px * Math.sin((2 * Math.PI * x) / px);
  for (const x of xs) p.line([[disp(x), -60], [disp(x), 60]], { w: 2.2, c: "blue" });
  // particles bunch where the displacement is falling fastest: half a wavelength in, then every wavelength
  for (let c = px / 2; c < W; c += px) p.text(c, -74, "compression", { anchor: "middle", size: 17, c: "red" });
  for (let r = px; r < W; r += px) p.text(r, 86, "rarefaction", { anchor: "middle", size: 17, c: "green" });
  p.arrow(px / 2, 108, px * 1.5, 108, { w: 2, both: true }); p.text(px, 134, `wavelength λ = ${fmt(lam)}${spec.unit ? ` ${spec.unit}` : ""}`, { anchor: "middle", size: 19 });
  return finish(p, { scale: "schematic", facts, note: "The medium moves back and forth along the direction the wave travels." });
}

const KINDS = { triangle, unit_circle: unitCircle, vectors, free_body: freeBody, projectile, circuit, wire_field: wireField, magnetic_force: magneticForce, ray, wave };
const SUBJECT = { triangle: "mathematics", unit_circle: "mathematics", vectors: "physics", free_body: "physics", projectile: "physics", circuit: "physics", wire_field: "physics", magnetic_force: "physics", ray: "physics", wave: "physics" };
function build(kind, spec) {
  const k = word(kind);
  if (!KINDS[k]) return { ok: false, unsupported: true, errors: [`There is no checked diagram for "${kind}" yet. Explain it in words, or use one of: ${Object.keys(KINDS).join(", ")}.`] };
  try { const d = KINDS[k](spec && typeof spec === "object" ? spec : {}); return { ...d, kind: k, subject: SUBJECT[k] }; }
  catch (e) {
    if (e instanceof Bad) return { ok: false, kind: k, errors: e.errors };
    console.error("[diagrams]", k, e); // a fault in the drawing code must never put a wrong picture up
    return { ok: false, kind: k, errors: ["This diagram could not be drawn reliably. Explain it in words instead."] };
  }
}
const api = { build, kinds: () => Object.keys(KINDS), subjectOf: (k) => SUBJECT[k], _add: (name, subject, fn) => { KINDS[name] = fn; SUBJECT[name] = subject; }, _kit: { pen, finish, fail, need, num, has, fmt, near, list, word, rad, deg, textBox, hit } };
(typeof window !== "undefined" ? window : globalThis).diagrams = api;
})();

/* ======================================================================================
   CHEMISTRY
   ====================================================================================== */
(() => {
"use strict";
const { pen, finish, fail, need, num, has, fmt, list, word, rad, deg } = diagrams._kit;
const SYMBOLS = new Set("H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu".split(" "));
// symbol: [atomic number, valence electrons, period, mass number of the commonest isotope, name]
const EL = { H: [1, 1, 1, 1, "hydrogen"], He: [2, 2, 1, 4, "helium"], Li: [3, 1, 2, 7, "lithium"], Be: [4, 2, 2, 9, "beryllium"], B: [5, 3, 2, 11, "boron"], C: [6, 4, 2, 12, "carbon"], N: [7, 5, 2, 14, "nitrogen"], O: [8, 6, 2, 16, "oxygen"], F: [9, 7, 2, 19, "fluorine"], Ne: [10, 8, 2, 20, "neon"], Na: [11, 1, 3, 23, "sodium"], Mg: [12, 2, 3, 24, "magnesium"], Al: [13, 3, 3, 27, "aluminium"], Si: [14, 4, 3, 28, "silicon"], P: [15, 5, 3, 31, "phosphorus"], S: [16, 6, 3, 32, "sulfur"], Cl: [17, 7, 3, 35, "chlorine"], Ar: [18, 8, 3, 40, "argon"], K: [19, 1, 4, 39, "potassium"], Ca: [20, 2, 4, 40, "calcium"], Br: [35, 7, 4, 79, "bromine"], I: [53, 7, 5, 127, "iodine"] };
const TINT = { H: "#8d8aa3", C: "#2b2a3a", N: "#1f5fbf", O: "#cf3434", F: "#1d8a4c", Cl: "#1d8a4c", S: "#c98a10", P: "#d9781f", Br: "#8a3a2a", I: "#7b3fc4", Na: "#7b3fc4", K: "#7b3fc4", Mg: "#1d8a4c", Ca: "#5a6b7a", Al: "#5a6b7a", Fe: "#b5562a", Cu: "#b5562a" };
const tint = (el) => TINT[el] || "#5a6b7a";
const SUB = "₀₁₂₃₄₅₆₇₈₉", sub = (n) => String(n).replace(/\d/g, (d) => SUB[d]);
const SUP = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "+": "⁺", "-": "⁻" };
const chargeText = (c) => (c === 0 ? "" : `${Math.abs(c) === 1 ? "" : Math.abs(c)}${c > 0 ? "+" : "-"}`.replace(/./g, (ch) => SUP[ch]));
// "Ca(OH)2", "CuSO4·5H2O": how many of each atom.
function countFormula(src) {
  const total = {};
  String(src).replace(/\s+/g, "").split(/[·.*]/).forEach((part, n) => {
    const m = n ? part.match(/^(\d*)(.*)$/) : [0, "", part];
    const times = m[1] ? Number(m[1]) : 1, text = m[2];
    let j = 0;
    const walk = () => {
      const out = {};
      const put = (el, c) => { out[el] = (out[el] || 0) + c; };
      while (j < text.length && text[j] !== ")") {
        if (text[j] === "(") { j++; const inner = walk(); need(text[j] === ")", `A bracket in ${src} is not closed.`); j++; const d = text.slice(j).match(/^\d+/); j += d ? d[0].length : 0; for (const [el, c] of Object.entries(inner)) put(el, c * (d ? Number(d[0]) : 1)); }
        else { const e = text.slice(j).match(/^([A-Z][a-z]?)(\d*)/); need(e && SYMBOLS.has(e[1]), `"${src}" is not a formula this can read. Element symbols start with a capital letter, like Na or Cl.`); put(e[1], e[2] ? Number(e[2]) : 1); j += e[0].length; }
      }
      return out;
    };
    const got = walk();
    need(text.length > 0 && j === text.length, `"${src}" is not a formula this can read.`);
    for (const [el, c] of Object.entries(got)) total[el] = (total[el] || 0) + c * times;
  });
  return total;
}
const prettyFormula = (f) => String(f).replace(/([A-Za-z)])(\d+)/g, (_, a, d) => a + sub(d));

/* ----- Lewis and structural formulas ----- */
const SHAPES = { "2,0": ["linear", "180°"], "3,0": ["trigonal planar", "120°"], "2,1": ["bent", "a little under 120°"], "4,0": ["tetrahedral", "109.5°"], "3,1": ["trigonal pyramidal", "about 107°"], "2,2": ["bent", "about 104.5°"], "5,0": ["trigonal bipyramidal", "90° and 120°"], "4,1": ["seesaw", "about 90° and 120°"], "3,2": ["T-shaped", "about 90°"], "2,3": ["linear", "180°"], "6,0": ["octahedral", "90°"], "5,1": ["square pyramidal", "about 90°"], "4,2": ["square planar", "90°"] };
function molecule(spec) {
  const atoms = list(spec.atoms).map((a, i) => {
    const el = String(a?.el || a?.element || "").trim().replace(/^([a-z])/, (c) => c.toUpperCase());
    need(EL[el] && !["He", "Ne", "Ar"].includes(el), `Atom ${i + 1}: "${a?.el}" is not an element this can check in a structure. It knows ${Object.keys(EL).filter((e) => !["He", "Ne", "Ar"].includes(e)).join(", ")}.`);
    return { el, charge: has(a.charge) ? num(a.charge) : 0, n: i + 1, bonds: 0, nb: [] };
  });
  need(atoms.length >= 2 && atoms.length <= 24, "Give between 2 and 24 atoms.");
  const seen = new Set();
  const bonds = list(spec.bonds).map((b) => {
    const a = num(b?.a), c = num(b?.b), order = has(b?.order) ? num(b.order) : 1;
    need(Number.isInteger(a) && Number.isInteger(c) && atoms[a - 1] && atoms[c - 1] && a !== c, "Each bond joins two different atoms by their numbers (the first atom is 1).");
    need([1, 2, 3].includes(order), "A bond's order is 1 (single), 2 (double) or 3 (triple).");
    const key = [Math.min(a, c), Math.max(a, c)].join("-");
    need(!seen.has(key), `Atoms ${a} and ${c} are joined twice. Use order for a double or triple bond.`); seen.add(key);
    atoms[a - 1].bonds += order; atoms[c - 1].bonds += order; atoms[a - 1].nb.push(c - 1); atoms[c - 1].nb.push(a - 1);
    return { a: a - 1, b: c - 1, order };
  });
  // Connected?
  const reach = new Set([0]), q = [0];
  while (q.length) for (const m of atoms[q.pop()].nb) if (!reach.has(m)) { reach.add(m); q.push(m); }
  need(reach.size === atoms.length, "Not every atom is joined to the rest. A structure is one connected molecule or ion.");
  // Every atom's electrons must add up.
  const problems = [];
  for (const a of atoms) {
    const [, valence, period, , name] = EL[a.el], who = `${a.el} (atom ${a.n}, ${name})`;
    a.lone = valence - a.charge - a.bonds; // electrons left on the atom after bonding
    a.around = a.lone + 2 * a.bonds;
    if (a.lone < 0) { problems.push(`${who} has ${a.bonds} bonds${a.charge ? ` and a charge of ${a.charge}` : ""}, which needs more electrons than its ${valence} valence electrons.`); continue; }
    if (a.lone % 2 && !spec.radical) problems.push(`${who} would be left with an unpaired electron. Check its bonds and charge (set radical only for a true radical).`);
    if (a.el === "H") { if (a.around !== 2) problems.push(`${who} makes exactly one bond (2 electrons); here it has ${a.around}.`); }
    else if (a.el === "Be") { if (a.around < 4) problems.push(`${who} has only ${a.around} electrons around it.`); }
    else if (a.el === "B" || a.el === "Al") { if (a.around < 6 || a.around > 8) problems.push(`${who} has ${a.around} electrons around it; it should have 6 or 8.`); }
    else if (period === 2) { if (a.around !== 8 && !(spec.radical && a.around === 7)) problems.push(`${who} has ${a.around} electrons around it, not an octet of 8. Check its bonds, lone pairs and charge.`); }
    else if (a.around < 8 || a.around > 12) problems.push(`${who} has ${a.around} electrons around it; it needs at least 8 (and no more than 12).`);
  }
  if (problems.length) fail(...problems);
  const total = atoms.reduce((t, a) => t + a.charge, 0);
  if (has(spec.charge)) need(num(spec.charge) === total, `The atoms' charges add to ${total}, but the overall charge was given as ${num(spec.charge)}.`);
  const counts = {};
  for (const a of atoms) counts[a.el] = (counts[a.el] || 0) + 1;
  if (spec.formula) {
    const want = countFormula(String(spec.formula).replace(/\^.*$/, ""));
    const same = Object.keys({ ...want, ...counts }).every((el) => (want[el] || 0) === (counts[el] || 0));
    need(same, `The atoms drawn (${Object.entries(counts).map(([e, c]) => `${e}${c > 1 ? c : ""}`).join("")}) don't match the formula ${spec.formula}.`);
  }
  // ----- where each atom goes -----
  const L = 78, rings = bonds.length - atoms.length + 1;
  need(rings <= 1, "This can draw chains, branches and one ring reliably, but not joined rings yet. Explain this structure in words.");
  const pos = new Array(atoms.length).fill(null), from = new Array(atoms.length).fill(null);
  const heavy = (i) => atoms[i].nb.length * 10 + (atoms[i].el === "H" ? 0 : 5) + (atoms[i].el === "C" ? 1 : 0);
  let order = [];
  if (rings === 1) {
    // peel off atoms with one neighbour until only the ring is left
    const degs = atoms.map((a) => a.nb.length), gone = new Set(), stack = degs.map((d, i) => (d === 1 ? i : -1)).filter((i) => i >= 0);
    while (stack.length) { const i = stack.pop(); gone.add(i); for (const m of atoms[i].nb) if (!gone.has(m) && --degs[m] === 1) stack.push(m); }
    const ring = [atoms.findIndex((_, i) => !gone.has(i))];
    for (;;) { const cur = ring[ring.length - 1], next = atoms[cur].nb.find((m) => !gone.has(m) && !ring.includes(m)); if (next === undefined) break; ring.push(next); }
    const R = L / (2 * Math.sin(Math.PI / ring.length));
    ring.forEach((i, k) => { const a = 90 + (360 * k) / ring.length; pos[i] = [R * Math.cos(rad(a)), -R * Math.sin(rad(a))]; from[i] = a + 180; });
    order = [...ring];
  } else { const root = atoms.map((_, i) => i).sort((x, y) => heavy(y) - heavy(x))[0]; pos[root] = [0, 0]; order = [root]; }
  for (let h = 0; h < order.length; h++) {
    const i = order[h], a = atoms[i], kids = a.nb.filter((m) => !pos[m]).sort((x, y) => heavy(y) - heavy(x)), placed = a.nb.filter((m) => pos[m]);
    if (!kids.length) continue;
    const n = a.nb.length, pairs = Math.floor(a.lone / 2);
    let angles;
    if (!placed.length) angles = n === 2 && pairs >= 1 ? [232, 308] : n === 2 ? [180, 0] : n === 3 ? [90, 210, 330] : n === 4 ? [180, 0, 90, 270] : kids.map((_, k) => (360 * k) / n);
    else if (placed.length >= 2) { // on a ring: point away from it
      const back = deg(Math.atan2(-placed.reduce((t, m) => t + (pos[m][1] - pos[i][1]), 0), placed.reduce((t, m) => t + (pos[m][0] - pos[i][0]), 0))) + 180;
      angles = kids.length === 1 ? [back] : kids.map((_, k) => back - 32 + (64 * k) / (kids.length - 1));
    } else {
      const back = deg(Math.atan2(-(pos[placed[0]][1] - pos[i][1]), pos[placed[0]][0] - pos[i][0]));
      angles = n === 2 ? [back + (pairs >= 1 ? 110 : 180)] : n === 3 ? [back + 120, back + 240] : n === 4 ? [back + 180, back + 90, back + 270] : kids.map((_, k) => back + (360 * (k + 1)) / n);
    }
    kids.forEach((m, k) => { pos[m] = [pos[i][0] + L * Math.cos(rad(angles[k])), pos[i][1] - L * Math.sin(rad(angles[k]))]; order.push(m); });
  }
  for (let i = 0; i < atoms.length; i++) for (let j = i + 1; j < atoms.length; j++) need(Math.hypot(pos[i][0] - pos[j][0], pos[i][1] - pos[j][1]) > L * 0.6, "This molecule is too crowded to lay out clearly here. Draw a smaller part of it, or explain it in words.");
  const p = pen();
  for (const b of bonds) {
    const [x1, y1] = pos[b.a], [x2, y2] = pos[b.b], d = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / d, uy = (y2 - y1) / d, g = 17;
    for (const off of b.order === 1 ? [0] : b.order === 2 ? [-4, 4] : [-6.5, 0, 6.5]) p.line([[x1 + ux * g - uy * off, y1 + uy * g + ux * off], [x2 - ux * g - uy * off, y2 - uy * g + ux * off]], { w: 2.6 });
  }
  atoms.forEach((a, i) => {
    const [x, y] = pos[i];
    p.text(x, y + 9, a.el, { anchor: "middle", bold: true, size: 26, c: tint(a.el), free: true });
    if (a.charge) p.text(x + 13, y - 12, chargeText(a.charge), { size: 20, bold: true, c: "red", free: true });
    // lone pairs go in the widest gap between this atom's bonds
    const dirs = a.nb.map((m) => ((deg(Math.atan2(-(pos[m][1] - y), pos[m][0] - x)) % 360) + 360) % 360).sort((u, v) => u - v);
    const pairs = Math.floor(a.lone / 2), spots = [];
    if (pairs || a.lone % 2) {
      let gaps = dirs.map((u, k) => [u, k === dirs.length - 1 ? dirs[0] + 360 : dirs[k + 1]]);
      const count = pairs + (a.lone % 2);
      if (dirs.length <= 2) { const [g0, g1] = gaps.sort((u, v) => v[1] - v[0] - (u[1] - u[0]))[0]; for (let k = 0; k < count; k++) spots.push(g0 + ((g1 - g0) * (k + 1)) / (count + 1)); }
      else for (let k = 0; k < count; k++) { gaps.sort((u, v) => v[1] - v[0] - (u[1] - u[0])); const [g0, g1] = gaps.shift(), mid = (g0 + g1) / 2; spots.push(mid); gaps.push([g0, mid], [mid, g1]); }
    }
    spots.forEach((ang, k) => {
      const [cx, cy] = p.P(x, y, 23, ang), single = k >= pairs;
      for (const s of single ? [0] : [-4.5, 4.5]) { const [dx, dy] = p.P(0, 0, s, ang + 90); p.circle(cx + dx, cy + dy, 2.6, { fill: "black", op: 1, w: 0.5 }); }
    });
  });
  const centre = atoms.map((_, i) => i).sort((x, y) => atoms[y].nb.length - atoms[x].nb.length)[0], c = atoms[centre];
  const facts = { ...(spec.formula ? { formula: String(spec.formula) } : {}), atoms: counts, overall_charge: total, valence_electrons: atoms.reduce((t, a) => t + EL[a.el][1], 0) - total, lone_pairs: atoms.filter((a) => a.lone >= 2).map((a) => ({ atom: `${a.el}${a.n}`, pairs: Math.floor(a.lone / 2) })) };
  const charged = atoms.filter((a) => a.charge);
  if (charged.length) facts.formal_charges = charged.map((a) => ({ atom: `${a.el}${a.n}`, charge: a.charge }));
  const shape = c.nb.length >= 2 ? SHAPES[`${c.nb.length},${Math.floor(c.lone / 2)}`] : null;
  if (shape) facts.shape_around_central_atom = { atom: c.el, bonded_atoms: c.nb.length, lone_pairs: Math.floor(c.lone / 2), shape: shape[0], bond_angle: shape[1] };
  return finish(p, { scale: "schematic", facts, note: `Flat structure: it shows what is joined to what${shape ? `. Real shape around ${c.el}: ${shape[0]}, ${shape[1]}` : ""}.` });
}

/* ----- Balanced equations ----- */
function parseSide(text) {
  // A + separates terms unless it is a charge (it comes straight after ^ or ^2).
  const terms = [];
  let cur = "";
  for (const ch of String(text)) { if (ch === "+" && !/\^\d*$/.test(cur.trimEnd())) { terms.push(cur); cur = ""; } else cur += ch; }
  terms.push(cur);
  return terms.map((raw) => {
    const term = raw.trim();
    need(term, "A side of the equation has an empty term.");
    const m = term.match(/^(\d+)?\s*(.+?)\s*(?:\((s|l|g|aq)\))?\s*(?:\^\s*(\d*)\s*([+\-−]))?\s*(?:\((s|l|g|aq)\))?$/);
    need(m, `Could not read "${term}".`);
    const coef = m[1] ? Number(m[1]) : 1, charge = m[5] ? (m[4] ? Number(m[4]) : 1) * (m[5] === "+" ? 1 : -1) : 0, electron = /^e$/.test(m[2]);
    need(coef >= 1, "Coefficients must be whole numbers from 1 up.");
    return { coef, formula: m[2], atoms: electron ? {} : countFormula(m[2]), charge: electron ? -1 : charge, state: m[3] || m[6] || "" };
  });
}
const tally = (side, coefs) => { const out = { charge: 0 }; side.forEach((t, i) => { const c = coefs ? coefs[i] : t.coef; out.charge += c * t.charge; for (const [el, n] of Object.entries(t.atoms)) out[el] = (out[el] || 0) + c * n; }); return out; };
const termText = (t, coef = t.coef) => `${coef > 1 ? coef : ""}${prettyFormula(t.formula)}${chargeText(t.charge)}${t.state ? `(${t.state})` : ""}`;
function reaction(spec) {
  const parts = String(spec.equation || "").split(/\s*(?:<=>|⇌|<->|->|→|=)\s*/);
  need(parts.length === 2 && parts[0].trim() && parts[1].trim(), 'Write the equation with an arrow, like "2H2 + O2 -> 2H2O". Put spaces around each +, and write charges as ^2+ or ^-.');
  const reversible = /<=>|⇌|<->/.test(spec.equation), left = parseSide(parts[0]), right = parseSide(parts[1]);
  const A = tally(left), B = tally(right), els = [...new Set([...Object.keys(A), ...Object.keys(B)])].filter((e) => e !== "charge");
  const oneSided = els.filter((e) => !A[e] || !B[e]);
  need(!oneSided.length, `${oneSided.join(", ")} appears on only one side of the equation, so it can never balance. Check the formulas.`);
  const off = els.filter((e) => A[e] !== B[e]);
  if (off.length || A.charge !== B.charge) {
    // Look for the smallest whole-number coefficients that do balance, to suggest them.
    const all = [...left, ...right], n = all.length;
    let best = null;
    if (n <= 6) {
      const c = new Array(n).fill(1);
      const ok = () => { const a = tally(left, c.slice(0, left.length)), b = tally(right, c.slice(left.length)); return els.every((e) => a[e] === b[e]) && a.charge === b.charge; };
      const max = n <= 4 ? 12 : n === 5 ? 9 : 7;
      (function walk(k, sum) { if (best && sum >= best.sum) return; if (k === n) { if (ok()) best = { sum, c: [...c] }; return; } for (let v = 1; v <= max; v++) { c[k] = v; walk(k + 1, sum + v); } })(0, 0);
    }
    const tip = best ? ` Balanced: ${left.map((t, i) => termText(t, best.c[i])).join(" + ")} → ${right.map((t, i) => termText(t, best.c[left.length + i])).join(" + ")}` : "";
    fail(`The equation is not balanced: ${[...off.map((e) => `${e} ${A[e]} on the left but ${B[e]} on the right`), ...(A.charge !== B.charge ? [`charge ${A.charge} on the left but ${B.charge} on the right`] : [])].join("; ")}.${tip}`);
  }
  const p = pen(), eq = `${left.map((t) => termText(t)).join(" + ")}  ${reversible ? "⇌" : "→"}  ${right.map((t) => termText(t)).join(" + ")}`;
  p.text(0, 0, eq, { size: 32, bold: true });
  const width = Math.max(520, eq.length * 32 * 0.52);
  // The count of every atom on each side
  let y = 54;
  p.text(0, y, "Atoms", { size: 18, c: "#6b6880" }); p.text(150, y, "left", { size: 18, c: "#6b6880", anchor: "middle" }); p.text(250, y, "right", { size: 18, c: "#6b6880", anchor: "middle" });
  for (const e of els) { y += 30; p.circle(10, y - 7, 9, { fill: tint(e), op: 1, w: 1.5 }); p.text(30, y, e, { size: 21, bold: true }); p.text(150, y, A[e], { size: 21, anchor: "middle" }); p.text(250, y, B[e], { size: 21, anchor: "middle" }); p.text(300, y, "✓", { size: 21, c: "green", bold: true }); }
  if (A.charge || B.charge) { y += 30; p.text(30, y, "charge", { size: 19 }); p.text(150, y, A.charge, { size: 21, anchor: "middle" }); p.text(250, y, B.charge, { size: 21, anchor: "middle" }); p.text(300, y, "✓", { size: 21, c: "green", bold: true }); }
  // Particles: one cluster per molecule, with exactly its atoms
  const molecules = [...left, ...right].reduce((t, m) => t + m.coef, 0), biggest = Math.max(...[...left, ...right].map((m) => Object.values(m.atoms).reduce((a, b) => a + b, 0)));
  let drew = false;
  if (spec.particles !== false && molecules <= 14 && biggest <= 9 && biggest >= 1) {
    drew = true; y += 70;
    let x = 14;
    const side = (terms) => {
      for (const t of terms) for (let k = 0; k < t.coef; k++) {
        const flat = Object.entries(t.atoms).flatMap(([el, n]) => Array(n).fill(el)), cols = Math.ceil(Math.sqrt(flat.length));
        flat.forEach((el, i) => p.circle(x + (i % cols) * 22, y + Math.floor(i / cols) * 22, 12, { fill: tint(el), op: 1, w: 1.5 }));
        x += cols * 22 + 24;
      }
    };
    side(left); p.arrow(x, y + 10, x + 54, y + 10, { w: 3 }); x += 84; side(right);
    y += Math.ceil(Math.sqrt(biggest)) * 22;
  }
  void width;
  return finish(p, { scale: "model", note: drew ? "Each cluster is one particle with the right atoms in it; it does not show how they are bonded." : "", facts: { balanced: true, atoms_each_side: Object.fromEntries(els.map((e) => [e, A[e]])), charge_each_side: A.charge, mole_ratio: [...left, ...right].map((t) => `${t.coef} ${t.formula}`).join(" : "), lowest_terms: [...left, ...right].map((t) => t.coef).reduce((a, b) => { while (b) [a, b] = [b, a % b]; return a; }) === 1 } });
}

/* ----- Atoms and ions ----- */
const ION = (el) => { const v = EL[el][1]; return el === "H" ? 1 : ["B", "C", "Si", "He", "Ne", "Ar"].includes(el) ? null : v <= 3 ? v : v - 8; };
const cap = (s) => s[0].toUpperCase() + s.slice(1);
function bohr(spec) {
  const raw = String(spec.element || "").trim(), el = Object.keys(EL).find((k) => k.toLowerCase() === raw.toLowerCase() || EL[k][4] === raw.toLowerCase() || String(EL[k][0]) === raw);
  need(el && EL[el][0] <= 20, "Bohr diagrams are drawn for the first 20 elements (hydrogen to calcium). Give the symbol, like Na.");
  const [Z, , , massN, name] = EL[el], charge = has(spec.ion_charge) ? num(spec.ion_charge) : 0;
  if (charge) need(ION(el) === charge || (el === "H" && charge === -1), ION(el) === null ? `${cap(name)} does not form a simple ion.` : `${cap(name)} forms an ion with charge ${ION(el) > 0 ? "+" : ""}${ION(el)}, not ${charge > 0 ? "+" : ""}${charge}.`);
  let left = Z - charge;
  const shells = [];
  for (const capn of [2, 8, 8, 2]) { if (left <= 0) break; shells.push(Math.min(capn, left)); left -= capn; }
  const p = pen();
  p.circle(0, 0, 40, { fill: "#f6c9c9", op: 0.9, w: 2.5 }); p.text(0, -2, `${Z} p⁺`, { anchor: "middle", size: 19, bold: true, free: true }); p.text(0, 20, `${massN - Z} n⁰`, { anchor: "middle", size: 19, free: true });
  shells.forEach((n, i) => {
    const r = 78 + i * 40;
    p.circle(0, 0, r, { w: 2, c: "#6b6880" });
    for (let k = 0; k < n; k++) { const [x, y] = p.P(0, 0, r, 90 + (360 * k) / n); p.circle(x, y, 7, { fill: "blue", op: 1, c: "blue", w: 1 }); }
    p.text(r + 12, 26 + i * 4, String(n), { size: 18, c: "blue", bold: true });
  });
  const R = 78 + Math.max(0, shells.length - 1) * 40;
  p.text(0, -R - 34, `${cap(name)}${charge ? " ion" : ""}, ${el}${chargeText(charge)}`, { anchor: "middle", bold: true, size: 24 });
  p.text(0, R + 44, `Electrons in each shell: ${shells.join(", ") || "none"}`, { anchor: "middle", size: 19 });
  return finish(p, { scale: "model", note: `Commonest isotope, ${el}-${massN}.`, facts: { element: name, symbol: el, protons: Z, neutrons: massN - Z, electrons: Z - charge, shells, charge, valence_electrons: shells[shells.length - 1] || 0 } });
}
const IDE = { N: "nitride", O: "oxide", F: "fluoride", P: "phosphide", S: "sulfide", Cl: "chloride", Br: "bromide", I: "iodide" };
function lewisDots(p, x, y, el, dots, o = {}) {
  p.text(x, y + 9, el, { anchor: "middle", bold: true, size: 28, c: tint(el), free: true });
  const slots = [[90, -5], [0, -5], [270, -5], [180, -5], [90, 5], [0, 5], [270, 5], [180, 5]]; // one on each side first, then pair up
  for (let k = 0; k < Math.min(8, dots); k++) { const [a, s] = slots[k], [cx, cy] = p.P(x, y, 25, a), [dx, dy] = p.P(0, 0, s, a + 90); p.circle(cx + dx, cy + dy, 3, { fill: o.c || "black", c: o.c, op: 1, w: 0.5 }); }
}
function ionicBond(spec) {
  const pick = (v) => Object.keys(EL).find((k) => k.toLowerCase() === String(v || "").trim().toLowerCase() || EL[k][4] === String(v || "").trim().toLowerCase());
  const M = pick(spec.metal), X = pick(spec.nonmetal);
  need(M && ["Li", "Na", "K", "Be", "Mg", "Ca", "Al"].includes(M), "metal must be one of Li, Na, K, Be, Mg, Ca, Al.");
  need(X && IDE[X], "nonmetal must be one of N, O, F, P, S, Cl, Br, I.");
  const give = EL[M][1], take = 8 - EL[X][1], g = (function gc(a, b) { return b ? gc(b, a % b) : a; })(give, take), nM = take / g, nX = give / g;
  const p = pen(), gapY = 74, mx = 0, xx = 300;
  const ym = (i) => (i - (nM - 1) / 2) * gapY, yx = (i) => (i - (nX - 1) / 2) * gapY;
  for (let i = 0; i < nM; i++) lewisDots(p, mx, ym(i), M, give, { c: "red" });
  for (let i = 0; i < nX; i++) lewisDots(p, xx, yx(i), X, EL[X][1]);
  // hand the electrons over: each metal atom gives all of its valence electrons
  const needs = Array(nX).fill(take);
  for (let i = 0; i < nM; i++) { let have = give; for (let j = 0; j < nX && have > 0; j++) { const n = Math.min(have, needs[j]); if (!n) continue; needs[j] -= n; have -= n; p.arrow(mx + 44, ym(i), xx - 44, yx(j), { c: "red", w: 2.5 }); p.text((mx + xx) / 2, (ym(i) + yx(j)) / 2 - 8, `${n} e⁻`, { c: "red", size: 17, anchor: "middle" }); } }
  const base = Math.max(nM, nX) * gapY / 2 + 80, formula = `${M}${nM > 1 ? nM : ""}${X}${nX > 1 ? nX : ""}`;
  p.text(mx - 40, base, `becomes ${nM > 1 ? `${nM} ` : ""}[${M}]${chargeText(give)}`, { size: 22, bold: true, c: tint(M) });
  p.text(xx - 60, base, `${nX > 1 ? `${nX} ` : ""}[${X}]${chargeText(-take)}, a full outer shell`, { size: 22, bold: true, c: tint(X) });
  p.text(mx - 40, base + 40, `${prettyFormula(formula)}: ${EL[M][4]} ${IDE[X]}`, { size: 26, bold: true });
  return finish(p, { scale: "model", note: "Electrons are transferred, not shared. The opposite charges then attract.", facts: { formula, name: `${EL[M][4]} ${IDE[X]}`, metal_ion: `${M}${give > 1 ? give : ""}+`, nonmetal_ion: `${X}${take > 1 ? take : ""}-`, electrons_each_metal_atom_gives: give, electrons_each_nonmetal_atom_takes: take, ratio: `${nM} ${M} : ${nX} ${X}` } });
}
function energyProfile(spec) {
  const Er = num(spec.reactants_energy), Ep = num(spec.products_energy), Ea = num(spec.activation_energy), cat = num(spec.catalysed_activation_energy);
  need(Number.isFinite(Er) && Number.isFinite(Ep) && Ea > 0, "Give reactants_energy, products_energy and a positive activation_energy.");
  const dH = Ep - Er;
  need(Ea > dH, `The top of the hill must be above the products: an activation energy of ${fmt(Ea)} is not enough when the products are ${fmt(dH)} above the reactants.`);
  if (has(spec.catalysed_activation_energy)) need(cat > 0 && cat < Ea && cat > dH, "A catalyst lowers the activation energy: its value must be below the normal one and still above both the reactants and the products.");
  const unit = spec.unit || "kJ", lo = Math.min(Er, Ep), hi = Er + Ea, span = hi - lo, W = 520, H = 280, Y = (e) => -((e - lo) / span) * H, p = pen();
  const curve = (peak) => Array.from({ length: 101 }, (_, i) => { const t = i / 100, x = W * t; if (t < 0.2) return [x, Y(Er)]; if (t > 0.8) return [x, Y(Ep)]; const u = (t - 0.2) / 0.6, s = u < 0.5 ? Er + (peak - Er) * (1 - Math.cos(Math.PI * u * 2)) / 2 : Ep + (peak - Ep) * (1 - Math.cos(Math.PI * (1 - u) * 2)) / 2; return [x, Y(s)]; });
  p.line([[-20, 40], [-20, -H - 40]], { w: 2.5 }); p.line([[-20, 40], [W + 20, 40]], { w: 2.5 });
  p.text(-30, -H - 50, `Potential energy (${unit})`, { size: 18 }); p.text(W + 20, 70, "Reaction progress", { size: 18, anchor: "end" });
  // Labels sit in the empty parts of the picture (left of the hill, above right of it, under the flat parts) so none lies on a curve.
  if (has(spec.catalysed_activation_energy)) {
    p.line(curve(Er + cat), { c: "green", w: 2.5, dash: "9 6" });
    p.line([[W * 0.63 - 6, Y(hi) - 2], [W * 0.5, Y(Er + cat)]], { w: 1.4, c: "#6b6880" }); p.dot(W * 0.5, Y(Er + cat), { c: "green" });
    p.text(W * 0.63, Y(hi) + 4, `with a catalyst: Ea = ${fmt(cat)} ${unit}`, { c: "green", size: 17 });
  }
  p.line(curve(hi), { c: "blue", w: 3.5 });
  p.text(8, Y(Er) + 24, "reactants", { size: 19, bold: true }); p.text(W - 8, dH > 0 ? Y(Ep) - 12 : Y(Ep) + 24, "products", { size: 19, bold: true, anchor: "end" });
  p.line([[W * 0.06, Y(hi)], [W * 0.5, Y(hi)]], { dash: "5 6", w: 1.5, c: "#6b6880" });
  p.arrow(W * 0.1, Y(Er), W * 0.1, Y(hi), { c: "red", w: 2.5 }); p.text(W * 0.1 + 10, Y(Er) + (Y(hi) - Y(Er)) * 0.78, `Ea = ${fmt(Ea)} ${unit}`, { c: "red", size: 19 });
  if (Math.abs(dH) > span * 0.01) { p.line([[W * 0.8, Y(Er)], [W * 0.96, Y(Er)]], { dash: "5 6", w: 1.5, c: "#6b6880" }); p.arrow(W * 0.9, Y(Er), W * 0.9, Y(Ep), { c: "purple", w: 2.5 }); p.text(W * 0.9 + 10, (Y(Er) + Y(Ep)) / 2 + 6, `ΔH = ${dH > 0 ? "+" : "−"}${fmt(Math.abs(dH))} ${unit}`, { c: "purple", size: 19 }); }
  const type = dH < 0 ? "exothermic (energy is released)" : dH > 0 ? "endothermic (energy is absorbed)" : "neither: no overall energy change";
  return finish(p, { scale: "schematic", note: `${cap(type)}.`, facts: { delta_H: dH, type, activation_energy_forward: Ea, activation_energy_reverse: Ea - dH, peak_energy: hi } });
}
diagrams._add("molecule", "chemistry", molecule); diagrams._add("reaction", "chemistry", reaction); diagrams._add("bohr", "chemistry", bohr); diagrams._add("ionic_bond", "chemistry", ionicBond); diagrams._add("energy_profile", "chemistry", energyProfile);
diagrams._chem = { countFormula, EL };
})();

/* ======================================================================================
   BIOLOGY
   ====================================================================================== */
(() => {
"use strict";
const { pen, finish, fail, need, num, has, fmt, list, word } = diagrams._kit;
const rrect = (x, y, w, h, r) => { const pts = []; for (const [cx, cy, a0] of [[x + w - r, y + r, 0], [x + r, y + r, 90], [x + r, y + h - r, 180], [x + w - r, y + h - r, 270]]) for (let a = a0; a <= a0 + 90; a += 15) pts.push([cx + r * Math.cos((a * Math.PI) / 180), cy - r * Math.sin((a * Math.PI) / 180)]); return pts; };
const wavy = (x1, y, x2, amp, n) => Array.from({ length: n * 8 + 1 }, (_, i) => [x1 + ((x2 - x1) * i) / (n * 8), y + amp * Math.sin((i * Math.PI) / 4)]);
function mito(p, x, y, rot = 0) { const c = Math.cos(rot), s = Math.sin(rot), T = (u, v) => [x + u * c - v * s, y + u * s + v * c]; p.line(Array.from({ length: 25 }, (_, i) => T(30 * Math.cos((i * Math.PI) / 12), 14 * Math.sin((i * Math.PI) / 12))), { close: true, fill: "#f2a65a", op: 0.9, w: 2 }); p.line([-20, -12, -4, 4, 12, 20].map((u, i) => T(u, i % 2 ? 8 : -8)), { w: 1.6, c: "#8a4a12" }); }
function chloro(p, x, y) { p.ellipse(x, y, 30, 16, { fill: "#6cc04a", op: 0.95, w: 2 }); for (const dx of [-14, 0, 14]) p.line([[x + dx - 4, y - 7], [x + dx + 4, y - 7], [x + dx + 4, y + 7], [x + dx - 4, y + 7]], { close: true, w: 1.2, c: "#2f6b1c", fill: "#2f6b1c", op: 0.5 }); }
function nucleus(p, x, y, r) { p.circle(x, y, r, { fill: "#b9a0e6", op: 0.9, w: 3 }); p.circle(x + r * 0.2, y + r * 0.15, r * 0.3, { fill: "#6a3fb0", op: 1, w: 1.5 }); }
function er(p, x, y, rough) { for (let i = 0; i < 3; i++) { const pts = wavy(x, y + i * 11, x + 62, 4, 3); p.line(pts, { w: 2.4, c: "#3f6fbf" }); if (rough) for (let k = 2; k < pts.length; k += 5) p.circle(pts[k][0], pts[k][1] - 4, 2, { fill: "#2b2a3a", op: 1, w: 0.4 }); } }
function golgi(p, x, y) { for (let i = 0; i < 4; i++) p.line(Array.from({ length: 13 }, (_, k) => [x - 26 + i * 2 + ((52 - i * 4) * k) / 12, y + i * 9 - 8 * Math.sin((k * Math.PI) / 12)]), { w: 3.4, c: "#d9781f" }); p.circle(x + 34, y + 4, 5, { fill: "#d9781f", op: 0.9, w: 1 }); p.circle(x + 40, y + 20, 4, { fill: "#d9781f", op: 0.9, w: 1 }); }
const ribos = (p, pts) => pts.forEach(([x, y]) => p.circle(x, y, 2.6, { fill: "#2b2a3a", op: 1, w: 0.4 }));
// Each cell is a fixed drawing. A label is only ever an arrow to the spot where that part was drawn.
const CELLS = {
  animal: {
    name: "Animal cell", edge: [236, 240], parts: { cell_membrane: [-196, 40], cytoplasm: [-150, -70], nucleus: [-64, -28], nucleolus: [-26, -6], rough_er: [70, -70], smooth_er: [60, 78], golgi: [124, 22], mitochondrion: [-120, 62], ribosome: [22, 44], lysosome: [-142, -24], centrioles: [-30, 96], vesicle: [162, 30] },
    draw(p) { p.ellipse(0, 0, 210, 150, { fill: "#fde3cf", op: 0.9, w: 3.5 }); nucleus(p, -40, -20, 54); er(p, 40, -86, true); er(p, 30, 66, false); golgi(p, 124, 6); mito(p, -120, 62, -0.4); mito(p, 120, -70, 0.5); mito(p, 60, 112, 0.1); p.circle(-142, -24, 13, { fill: "#e2647a", op: 0.95, w: 2 }); p.line([[-42, 90], [-18, 90], [-18, 100], [-42, 100]], { close: true, fill: "#5a6b7a", op: 0.9, w: 1.5 }); p.line([[-14, 84], [-4, 84], [-4, 108], [-14, 108]], { close: true, fill: "#5a6b7a", op: 0.9, w: 1.5 }); ribos(p, [[22, 44], [0, 60], [150, -20], [-90, -100], [90, 60], [-170, 20], [-100, 110], [10, -110]]); },
  },
  plant: {
    name: "Plant cell", edge: [250, 254], parts: { cell_wall: [-222, 60], cell_membrane: [-206, 110], cytoplasm: [-170, 126], central_vacuole: [60, 20], nucleus: [-140, -78], nucleolus: [-128, -72], chloroplast: [150, -116], mitochondrion: [-150, 30], rough_er: [-70, -120], golgi: [-136, 92], ribosome: [-60, 130] },
    draw(p) { p.line(rrect(-225, -160, 450, 320, 26), { close: true, fill: "#9ccc65", op: 0.9, w: 5, c: "#3f7a1c" }); p.line(rrect(-210, -145, 420, 290, 20), { close: true, fill: "#e6f4d0", op: 1, w: 2.5 }); p.line(rrect(-70, -78, 250, 190, 60), { close: true, fill: "#a8d8f0", op: 0.9, w: 2.5, c: "#3f6fbf" }); nucleus(p, -140, -80, 40); chloro(p, 150, -116); chloro(p, 40, -118); chloro(p, -40, 124); chloro(p, 130, 126); mito(p, -150, 30, 0.3); mito(p, 60, 128, 0); er(p, -90, -128, true); golgi(p, -140, 80); ribos(p, [[-60, 130], [-100, -40], [-180, -20], [100, -130], [-96, 60]]); },
  },
  prokaryote: {
    name: "Prokaryotic cell (a bacterium)", edge: [212, 320], parts: { capsule: [-150, -84], cell_wall: [-176, -40], cell_membrane: [-166, 20], cytoplasm: [-120, 40], nucleoid: [-10, -6], plasmid: [100, 30], ribosome: [60, -34], flagellum: [250, 24], pili: [0, -92] },
    draw(p) { p.line(rrect(-186, -86, 372, 172, 86), { close: true, w: 2, dash: "7 6", c: "#8a6a3a", fill: "#f3e3c2", op: 0.6 }); p.line(rrect(-176, -76, 352, 152, 76), { close: true, w: 4.5, c: "#3f7a1c", fill: "#d9efc2", op: 1 }); p.line(rrect(-168, -68, 336, 136, 68), { close: true, w: 2, fill: "#fbf3d6", op: 1 }); p.line(Array.from({ length: 61 }, (_, i) => { const a = (i * Math.PI) / 30; return [-10 + (60 + 16 * Math.sin(3 * a)) * Math.cos(a), -4 + (24 + 9 * Math.cos(4 * a)) * Math.sin(a)]; }), { close: true, w: 2.6, c: "#6a3fb0" }); p.circle(100, 30, 12, { w: 2.4, c: "#6a3fb0" }); ribos(p, [[60, -34], [-110, -30], [-70, 40], [130, -20], [20, 44], [-130, 10], [90, -50]]); p.line([[176, 0], ...wavy(180, 0, 300, 12, 3)], { w: 3, c: "#5a6b7a" }); for (const x of [-120, -60, 0, 60, 120]) { p.line([[x, -76], [x - 4, -100]], { w: 1.6, c: "#5a6b7a" }); p.line([[x + 14, 76], [x + 18, 98]], { w: 1.6, c: "#5a6b7a" }); } },
  },
};
const PART_NAMES = { cell_membrane: "Cell membrane", cytoplasm: "Cytoplasm", nucleus: "Nucleus", nucleolus: "Nucleolus", rough_er: "Rough ER", smooth_er: "Smooth ER", golgi: "Golgi apparatus", mitochondrion: "Mitochondrion", ribosome: "Ribosomes", lysosome: "Lysosome", centrioles: "Centrioles", vesicle: "Vesicle", cell_wall: "Cell wall", central_vacuole: "Central vacuole", chloroplast: "Chloroplast", capsule: "Capsule", nucleoid: "Nucleoid (DNA)", plasmid: "Plasmid", flagellum: "Flagellum", pili: "Pili" };
const PART_ALIAS = { membrane: "cell_membrane", plasma_membrane: "cell_membrane", mitochondria: "mitochondrion", golgi_apparatus: "golgi", golgi_body: "golgi", endoplasmic_reticulum: "rough_er", rough_endoplasmic_reticulum: "rough_er", smooth_endoplasmic_reticulum: "smooth_er", er: "rough_er", ribosomes: "ribosome", lysosomes: "lysosome", centriole: "centrioles", vesicles: "vesicle", vacuole: "central_vacuole", large_vacuole: "central_vacuole", chloroplasts: "chloroplast", dna: "nucleoid", nucleoid_region: "nucleoid", plasmids: "plasmid", flagella: "flagellum", pilus: "pili", wall: "cell_wall" };
const WHY_NOT = { animal: { cell_wall: "Animal cells have no cell wall.", chloroplast: "Animal cells have no chloroplasts.", central_vacuole: "Animal cells have no large central vacuole (only small vesicles).", nucleoid: "An animal cell keeps its DNA in a nucleus, not a nucleoid." }, plant: { centrioles: "Plant cells (in the high-school model) have no centrioles.", lysosome: "Lysosomes are an animal-cell feature in the high-school model.", nucleoid: "A plant cell keeps its DNA in a nucleus." }, prokaryote: {} };
function cell(spec) {
  const type = word(spec.cell).replace(/_cell$/, "").replace(/^bacteri(um|a|al)$/, "prokaryote").replace(/^prokaryotic$/, "prokaryote");
  const C = CELLS[type];
  need(C, 'cell must be "animal", "plant" or "prokaryote".');
  let labels = [...new Set(list(spec.labels).map((l) => { const k = word(l); return PART_ALIAS[k] || k; }))];
  if (!labels.length) labels = Object.keys(C.parts);
  for (const l of labels) need(C.parts[l], WHY_NOT[type][l] || (type === "prokaryote" && PART_NAMES[l] ? `Prokaryotes have no nucleus or membrane-bound organelles, so there is no ${PART_NAMES[l].toLowerCase()} to label.` : `"${l}" is not a part of the ${C.name.toLowerCase()} drawing. It has: ${Object.keys(C.parts).join(", ")}.`));
  const p = pen();
  C.draw(p);
  const sides = { L: labels.filter((l) => C.parts[l][0] < 0).sort((a, b) => C.parts[a][1] - C.parts[b][1]), R: labels.filter((l) => C.parts[l][0] >= 0).sort((a, b) => C.parts[a][1] - C.parts[b][1]) };
  for (const [side, names] of Object.entries(sides)) names.forEach((l, i) => {
    const [ax, ay] = C.parts[l], x = side === "L" ? -C.edge[0] : C.edge[1], y = (i - (names.length - 1) / 2) * 46;
    p.line([[x + (side === "L" ? 6 : -6), y - 6], [ax, ay]], { w: 1.6, c: "#2b2a3a" }); p.circle(ax, ay, 3.2, { fill: "#2b2a3a", op: 1, w: 0.5 });
    p.text(x, y, PART_NAMES[l], { anchor: side === "L" ? "end" : "start", size: 23, bold: true, free: true });
  });
  return finish(p, { scale: "schematic", note: "Sizes and numbers of parts are simplified.", facts: { cell: C.name, labelled: labels.map((l) => PART_NAMES[l]), not_in_this_cell: Object.keys(WHY_NOT[type]).map((k) => PART_NAMES[k]) } });
}
const PAIR = { A: "T", T: "A", G: "C", C: "G" }, BASE_COL = { A: "#e2647a", T: "#f2a65a", U: "#c98a10", G: "#4f8fe0", C: "#58b368" };
const AA = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG", AA3 = { F: "Phe", L: "Leu", S: "Ser", Y: "Tyr", C: "Cys", W: "Trp", P: "Pro", H: "His", Q: "Gln", R: "Arg", I: "Ile", M: "Met", T: "Thr", N: "Asn", K: "Lys", V: "Val", A: "Ala", D: "Asp", E: "Glu", G: "Gly", "*": "STOP" };
const codon = (c) => AA["TCAG".indexOf(c[0]) * 16 + "TCAG".indexOf(c[1]) * 4 + "TCAG".indexOf(c[2])];
function dna(spec) {
  const seq = String(spec.sequence || "").toUpperCase().replace(/[\s\-']/g, ""), process = word(spec.process) || "structure";
  need(/^[ACGT]{3,30}$/.test(seq), "Give a DNA sequence of 3 to 30 bases using only A, C, G and T (DNA has T, not U).");
  need(["structure", "replication", "transcription", "translation"].includes(process), 'process must be "structure", "replication", "transcription" or "translation".');
  const template = word(spec.strand) === "template"; // the given strand is the template, written 3′→5′
  const coding = template ? [...seq].map((b) => PAIR[b]).join("") : seq, temp = [...coding].map((b) => PAIR[b]).join(""); // both written left to right; coding is 5′→3′, template 3′→5′
  const p = pen(), W = 30, n = seq.length;
  const strand = (y, bases, name, ends, up, light) => {
    p.line([[-10, y + (up ? 22 : -22)], [n * W + 10 - 8, y + (up ? 22 : -22)]], { w: 5, c: light ? "#9a98ab" : "#2b2a3a" });
    [...bases].forEach((b, i) => { p.line([[i * W + 3, y - 16], [i * W + W - 5, y - 16], [i * W + W - 5, y + 16], [i * W + 3, y + 16]], { close: true, fill: BASE_COL[b], op: light ? 0.6 : 1, w: 1.2 }); p.text(i * W + W / 2 - 1, y + 7, b, { anchor: "middle", size: 19, bold: true, free: true }); });
    p.text(-18, y + 7, ends[0], { anchor: "end", size: 18, bold: true, free: true }); p.text(n * W + 10, y + 7, ends[1], { size: 18, bold: true, free: true });
    p.text(n * W + 52, y + 7, name, { size: 17, c: "#6b6880", free: true });
  };
  const bonds = (y1, y2, top) => [...top].forEach((b, i) => { const k = b === "G" || b === "C" ? 3 : 2; for (let j = 0; j < k; j++) p.line([[i * W + W / 2 - 1 + (j - (k - 1) / 2) * 6, y1 + 18], [i * W + W / 2 - 1 + (j - (k - 1) / 2) * 6, y2 - 18]], { w: 1.6, dash: "3 4", c: "#6b6880" }); });
  const gc = [...seq].filter((b) => b === "G" || b === "C").length, facts = { coding_strand_5_to_3: coding, template_strand_3_to_5: temp };
  let note = "An untwisted ladder: the real molecule is a double helix.";
  if (process === "structure") {
    strand(0, coding, "", ["5′", "3′"], false); strand(70, temp, "", ["3′", "5′"], true); bonds(0, 70, coding);
    Object.assign(facts, { base_pairs: n, hydrogen_bonds: n * 2 + gc, pairing: "A with T (2 hydrogen bonds), G with C (3 hydrogen bonds)", strands: "antiparallel: one runs 5′→3′, the other 3′→5′" });
    note += " Dashes are hydrogen bonds: 2 between A and T, 3 between G and C.";
  } else if (process === "replication") {
    strand(0, coding, "old strand", ["5′", "3′"], false); strand(70, temp, "new strand", ["3′", "5′"], true, true); bonds(0, 70, coding);
    strand(170, coding, "new strand", ["5′", "3′"], false, true); strand(240, temp, "old strand", ["3′", "5′"], true); bonds(170, 240, coding);
    facts.result = "two identical DNA molecules, each with one old strand and one new strand (semi-conservative)";
    note = "Each new molecule keeps one old strand (dark) and gets one new strand (pale).";
  } else {
    const mrna = coding.replace(/T/g, "U");
    strand(0, coding, "DNA coding strand", ["5′", "3′"], false, true); strand(70, temp, "DNA template strand", ["3′", "5′"], true); strand(170, mrna, "mRNA", ["5′", "3′"], false);
    p.arrow(n * W / 2, 108, n * W / 2, 138, { w: 2.5 }); p.text(n * W / 2 + 12, 130, "transcription", { size: 17, c: "#6b6880" });
    facts.mRNA_5_to_3 = mrna;
    note = "mRNA is built on the template strand, so it matches the coding strand with U in place of T.";
    if (process === "translation") {
      const start = mrna.indexOf("AUG"), from = start >= 0 ? start : 0, chain = [];
      for (let i = from; i + 3 <= n; i += 3) {
        const c = coding.slice(i, i + 3), aa = AA3[codon(c)];
        p.line([[i * W + 2, 192], [i * W + 2, 200], [(i + 3) * W - 4, 200], [(i + 3) * W - 4, 192]], { w: 1.8 });
        p.text((i + 1.5) * W - 1, 226, aa, { anchor: "middle", size: 18, bold: true, c: aa === "STOP" ? "red" : "purple" });
        chain.push(aa); if (aa === "STOP") break;
      }
      need(chain.length >= 1, "The sequence is too short to hold a codon after the start.");
      Object.assign(facts, { reading_from: start >= 0 ? `the start codon AUG at base ${start + 1}` : "the first base (there is no AUG start codon in this piece)", codons: chain.map((aa, k) => `${mrna.slice(from + k * 3, from + k * 3 + 3)} = ${aa}`), amino_acids: chain.filter((a) => a !== "STOP") });
      note += start >= 0 ? " Translation starts at AUG and reads three bases at a time." : " No AUG here, so codons are read from the first base to show the idea.";
    }
  }
  return finish(p, { scale: "model", note, facts });
}
function punnett(spec) {
  const parents = list(spec.parents).map((g) => String(g || "").replace(/\s+/g, ""));
  need(parents.length === 2 && parents.every((g) => /^[A-Za-z]{2,4}$/.test(g) && g.length % 2 === 0), 'Give two parents as genotypes like "Aa" and "Aa", or "AaBb" and "aabb" (one or two genes). Sex-linked crosses are not drawn yet: explain those in words.');
  const genes = parents.map((g) => g.match(/../g).map((pair) => { need(pair[0].toLowerCase() === pair[1].toLowerCase(), `"${pair}" is not one gene: both letters of a pair must be the same letter (capital for dominant).`); return [...pair].sort(); }));
  need(genes[0].length === genes[1].length && genes[0].every((g, i) => g[0].toLowerCase() === genes[1][i][0].toLowerCase()), "Both parents must have the same genes, in the same order.");
  const gametes = (gs) => gs.reduce((acc, pair) => acc.flatMap((a) => pair.map((al) => a + al)), [""]);
  const g1 = gametes(genes[0]), g2 = gametes(genes[1]), S = 74, p = pen(), geno = {}, pheno = {};
  const join = (a, b) => [...a].map((al, i) => [al, b[i]].sort().join("")).join("");
  g1.forEach((a, c) => p.text((c + 1.5) * S, S * 0.62, a, { anchor: "middle", size: 23, bold: true, c: "blue", free: true }));
  g2.forEach((b, r) => p.text(S * 0.5, (r + 1.62) * S, b, { anchor: "middle", size: 23, bold: true, c: "red", free: true }));
  for (let i = 0; i <= g1.length; i++) p.line([[(i + 1) * S, S], [(i + 1) * S, (g2.length + 1) * S]], { w: 2.5 });
  for (let i = 0; i <= g2.length; i++) p.line([[S, (i + 1) * S], [(g1.length + 1) * S, (i + 1) * S]], { w: 2.5 });
  g2.forEach((b, r) => g1.forEach((a, c) => {
    const g = join(a, b), ph = g.match(/../g).map((pair) => (pair[0] === pair[0].toUpperCase() ? `${pair[0]}_` : pair)).join(" ");
    geno[g] = (geno[g] || 0) + 1; pheno[ph] = (pheno[ph] || 0) + 1;
    p.text((c + 1.5) * S, (r + 1.62) * S, g, { anchor: "middle", size: g.length > 2 ? 18 : 23, free: true });
  }));
  p.text((g1.length / 2 + 1) * S, 16, `Parent 1: ${parents[0]}`, { anchor: "middle", c: "blue", size: 19 });
  p.text(S * 0.5, (g2.length + 1) * S + 30, `Parent 2: ${parents[1]}`, { c: "red", size: 19 });
  const total = g1.length * g2.length, ratio = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v} of ${total}`);
  return finish(p, { scale: "model", note: `A capital letter is the dominant allele. "A_" means at least one dominant allele, so the dominant trait shows.`, facts: { gametes_parent_1: [...new Set(g1)], gametes_parent_2: [...new Set(g2)], genotypes: ratio(geno), phenotypes: ratio(pheno) } });
}
const STAGES = ["interphase", "prophase", "metaphase", "anaphase", "telophase", "cytokinesis"];
const STAGE_NOTE = { interphase: "DNA is copied", prophase: "Chromosomes condense", metaphase: "Line up in the middle", anaphase: "Chromatids pulled apart", telophase: "Two nuclei form", cytokinesis: "The cell splits in two" };
function mitosis(spec) {
  let stages = [...new Set(list(spec.stages).map(word))];
  if (!stages.length) stages = [...STAGES];
  for (const s of stages) need(STAGES.includes(s), `"${s}" is not a stage this draws. Mitosis here is: ${STAGES.join(", ")}. (Meiosis is not drawn yet: explain it in words.)`);
  stages.sort((a, b) => STAGES.indexOf(a) - STAGES.indexOf(b)); // always in the order they happen
  const p = pen(), R = 64, gap = 176, cols = ["#cf3434", "#1f5fbf"];
  const X = (x, y, len, col) => { p.line([[x - 6, y - len], [x + 6, y + len]], { w: 4, c: col }); p.line([[x + 6, y - len], [x - 6, y + len]], { w: 4, c: col }); };
  const V = (x, y, len, col, dir) => p.line([[x + dir * 8, y - len], [x, y], [x + dir * 8, y + len]], { w: 4, c: col });
  const four = [[-20, -22, 13, 0], [14, -8, 9, 1], [-12, 22, 13, 1], [22, 26, 9, 0]]; // 2n = 4: a long and a short pair
  stages.forEach((s, i) => {
    const perRow = stages.length > 4 ? 3 : stages.length, cx = (i % perRow) * gap, cy = Math.floor(i / perRow) * 230;
    if (i % perRow) p.arrow(cx - gap + R + 12, cy, cx - R - 12, cy, { w: 2.5, c: "#6b6880" });
    if (s === "cytokinesis") { for (const d of [-1, 1]) { p.circle(cx + d * 34, cy, 33, { fill: "#fde3cf", op: 0.9, w: 3 }); p.circle(cx + d * 34, cy, 18, { fill: "#d9cdf0", op: 0.9, w: 2 }); } }
    else if (s === "telophase") { p.ellipse(cx, cy, R + 8, R - 12, { fill: "#fde3cf", op: 0.9, w: 3 }); for (const d of [-1, 1]) { p.circle(cx + d * 38, cy, 22, { w: 2, dash: "5 5", fill: "#d9cdf0", op: 0.7 }); four.forEach(([, y, len, c], k) => p.line([[cx + d * 38 - 8 + k * 5, cy + y * 0.4 - len * 0.5], [cx + d * 38 - 8 + k * 5, cy + y * 0.4 + len * 0.5]], { w: 3, c: cols[c] })); } p.line([[cx, cy - R + 12], [cx, cy - R + 26]], { w: 2.5 }); p.line([[cx, cy + R - 12], [cx, cy + R - 26]], { w: 2.5 }); }
    else {
      p.circle(cx, cy, R, { fill: "#fde3cf", op: 0.9, w: 3 });
      if (s === "interphase") { p.circle(cx, cy, 36, { fill: "#d9cdf0", op: 0.9, w: 2.5 }); p.line(Array.from({ length: 40 }, (_, k) => [cx + 24 * Math.cos(k * 0.9) * Math.sin(k * 0.31), cy + 24 * Math.sin(k * 1.3) * Math.cos(k * 0.17)]), { w: 1.6, c: "#6a3fb0" }); }
      if (s === "prophase") { p.circle(cx, cy, 44, { w: 2, dash: "6 6", fill: "#d9cdf0", op: 0.6 }); four.forEach(([x, y, len, c]) => X(cx + x, cy + y, len, cols[c])); }
      if (s === "metaphase" || s === "anaphase") for (const d of [-1, 1]) p.circle(cx + d * (R - 10), cy, 4, { fill: "#2b2a3a", op: 1, w: 0.5 });
      if (s === "metaphase") [-36, -12, 12, 36].forEach((y, k) => { for (const d of [-1, 1]) p.line([[cx + d * (R - 10), cy], [cx + d * 7, cy + y]], { w: 1, c: "#9a98ab" }); X(cx, cy + y, k % 2 ? 7 : 10, cols[k % 2 ? 1 : 0]); });
      if (s === "anaphase") [-36, -12, 12, 36].forEach((y, k) => { for (const d of [-1, 1]) { p.line([[cx + d * (R - 10), cy], [cx + d * 28, cy + y * 0.8]], { w: 1, c: "#9a98ab" }); V(cx + d * 28, cy + y * 0.8, k % 2 ? 6 : 9, cols[k % 2 ? 1 : 0], -d); } });
    }
    p.text(cx, cy + R + 34, `${i + 1}. ${s[0].toUpperCase() + s.slice(1)}`, { anchor: "middle", bold: true, size: 21, free: true });
    p.text(cx, cy + R + 58, STAGE_NOTE[s], { anchor: "middle", size: 16, c: "#6b6880", free: true });
  });
  return finish(p, { scale: "model", note: "A cell with 4 chromosomes (2n = 4). Mitosis makes two cells with the same chromosomes as the parent.", facts: { order: stages, chromosome_number: "stays the same (2n → 2n)", daughter_cells: 2, identical: true } });
}
const LEVEL_NAME = ["", "Producers", "Primary consumers", "Secondary consumers", "Tertiary consumers", "Quaternary consumers"];
function foodWeb(spec) {
  const orgs = list(spec.organisms).map((o) => ({ name: String(o?.name || "").trim(), eats: list(o?.eats).map((e) => String(e).trim()) }));
  need(orgs.length >= 2 && orgs.length <= 10 && orgs.every((o) => o.name), "Give between 2 and 10 organisms, each with a name and what it eats.");
  const find = (n) => orgs.find((o) => o.name.toLowerCase() === n.toLowerCase());
  need(new Set(orgs.map((o) => o.name.toLowerCase())).size === orgs.length, "Two organisms have the same name.");
  for (const o of orgs) for (const e of o.eats) { need(find(e), `${o.name} eats "${e}", but that isn't one of the organisms listed.`); need(find(e) !== o, `${o.name} can't eat itself.`); }
  need(orgs.some((o) => !o.eats.length), "A food web needs at least one producer: an organism that eats nothing (a plant or alga).");
  const level = (o, trail = []) => { need(!trail.includes(o), `There is a loop in who eats whom (${[...trail, o].map((x) => x.name).join(" → ")}). Energy can't flow in a circle.`); return o.level || (o.level = o.eats.length ? 1 + Math.max(...o.eats.map((e) => level(find(e), [...trail, o]))) : 1); };
  orgs.forEach((o) => level(o));
  const top = Math.max(...orgs.map((o) => o.level)), p = pen(), rowH = 120, bw = Math.max(150, ...orgs.map((o) => o.name.length * 11.5 + 30)), bh = 44;
  need(orgs.every((o) => o.name.length <= 24), "Keep each organism's name to 24 letters or fewer so it fits its box.");
  need(top <= 5, "That is more feeding levels than a real food web has.");
  for (let L = 1; L <= top; L++) {
    const row = orgs.filter((o) => o.level === L), y = -(L - 1) * rowH;
    row.forEach((o, i) => { o.x = (i - (row.length - 1) / 2) * (bw + 40); o.y = y; });
    p.text(-Math.max(2, ...Array.from({ length: top }, (_, k) => orgs.filter((o) => o.level === k + 1).length)) * (bw + 40) / 2 - 30, y + 6, LEVEL_NAME[L], { anchor: "end", size: 17, c: "#6b6880" });
  }
  // An arrow that skips a level must not run through a box on the way: that would read as two feeding links that aren't there.
  const crosses = (x1, y1, x2, y2, b) => { for (let t = 0.04; t < 0.97; t += 0.02) { const x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t; if (Math.abs(x - b.x) < bw / 2 + 8 && Math.abs(y - b.y) < bh / 2 + 8) return true; } return false; };
  for (const o of orgs) for (const e of o.eats) {
    const f = find(e), x1 = f.x + (o.x - f.x) * 0.12, y1 = f.y - bh / 2 - 2, x2 = o.x - (o.x - f.x) * 0.12, y2 = o.y + bh / 2 + 4;
    const block = orgs.filter((b) => b !== o && b !== f && crosses(x1, y1, x2, y2, b)).sort((a, b) => a.level - b.level);
    if (!block.length) { p.arrow(x1, y1, x2, y2, { w: 2.5, c: "#d9781f" }); continue; }
    const pts = [[x1, y1]];
    for (const b of block) { const row = orgs.filter((r) => r.level === b.level), side = o.x >= b.x ? 1 : -1, edge = side > 0 ? Math.max(...row.filter((r) => r.x >= b.x).map((r) => r.x)) : Math.min(...row.filter((r) => r.x <= b.x).map((r) => r.x)); pts.push([edge + side * (bw / 2 + 26 + 10 * block.indexOf(b)), b.y]); }
    p.line(pts, { w: 2.5, c: "#d9781f" });
    p.arrow(pts[pts.length - 1][0], pts[pts.length - 1][1], x2 + (pts[pts.length - 1][0] > x2 ? 10 : -10), y2, { w: 2.5, c: "#d9781f" });
  }
  for (const o of orgs) { p.line(rrect(o.x - bw / 2, o.y - bh / 2, bw, bh, 10), { close: true, fill: o.level === 1 ? "#cfe9c0" : "#fde3cf", op: 1, w: 2.5 }); p.text(o.x, o.y + 7, o.name, { anchor: "middle", size: 19, bold: true, free: true }); }
  const role = (o) => (!o.eats.length ? "producer" : o.eats.every((e) => find(e).level === 1) ? "herbivore (primary consumer)" : o.eats.some((e) => find(e).level === 1) ? "omnivore" : "carnivore");
  return finish(p, { scale: "schematic", note: "Each arrow points from the food to the animal that eats it: the way the energy goes.", facts: { organisms: orgs.map((o) => ({ name: o.name, trophic_level: o.level, role: role(o) })), arrows_mean: "energy flows from the organism eaten to the one that eats it" } });
}
function energyPyramid(spec) {
  const levels = list(spec.levels).map((l) => ({ name: String(l?.name || "").trim(), energy: has(l?.energy) ? num(l.energy) : null }));
  need(levels.length >= 2 && levels.length <= 5 && levels.every((l) => l.name), "Give 2 to 5 levels from the bottom (producers) up, each with a name.");
  const withE = levels.every((l) => l.energy !== null), facts = { levels_bottom_to_top: levels.map((l) => l.name) };
  if (withE) { levels.forEach((l, i) => { if (i) need(l.energy < levels[i - 1].energy, `${l.name} can't have as much energy as ${levels[i - 1].name} below it: energy is lost at every level (only about 10% passes up).`); }); facts.passed_up_percent = levels.slice(1).map((l, i) => `${levels[i].name} → ${l.name}: ${fmt((l.energy / levels[i].energy) * 100, 1)}%`); }
  const p = pen(), H = 62, W = 460, n = levels.length, unit = spec.unit || "kJ";
  levels.forEach((l, i) => {
    const w0 = W * (1 - i / n), w1 = W * (1 - (i + 1) / n), y0 = -i * H, y1 = -(i + 1) * H;
    p.line([[-w0 / 2, y0], [w0 / 2, y0], [w1 / 2, y1], [-w1 / 2, y1]], { close: true, fill: ["#8fce6a", "#f2c14e", "#f2994a", "#e2647a", "#b05fd0"][i], op: 0.9, w: 2.5 });
    p.text(W / 2 + 16, y0 - H / 2 + 7, `${l.name}${l.energy !== null ? `: ${fmt(l.energy)} ${unit}` : ""}`, { size: 19, bold: true, free: true });
    p.text(-W / 2 - 16, y0 - H / 2 + 7, LEVEL_NAME[i + 1] || "", { size: 16, c: "#6b6880", anchor: "end", free: true });
  });
  return finish(p, { scale: "schematic", note: "The steps are not drawn in proportion. Most energy is lost as heat at each level.", facts });
}
function circulation() {
  const p = pen(), B = "#1f5fbf", R = "#cf3434";
  const box = (x, y, w, h, name, fill) => { p.line(rrect(x - w / 2, y - h / 2, w, h, 12), { close: true, fill, op: 0.9, w: 2.5 }); p.text(x, y + 7, name, { anchor: "middle", bold: true, size: 20, free: true }); };
  box(0, -200, 200, 60, "Lungs", "#f6d6e0"); box(0, 200, 200, 60, "Rest of the body", "#fde3cf");
  box(-90, -40, 168, 50, "Right atrium", "#c9d8f0"); box(-90, 40, 168, 50, "Right ventricle", "#c9d8f0"); box(90, -40, 168, 50, "Left atrium", "#f6c9c9"); box(90, 40, 168, 50, "Left ventricle", "#f6c9c9");
  const flow = (pts, c, label, lx, ly, anchor) => { p.line(pts, { w: 4, c, arrowEnd: true }); p.text(lx, ly, label, { size: 17, c, anchor, bold: true }); };
  flow([[-100, 200], [-268, 200], [-268, -40], [-178, -40]], B, "vena cava", -276, 90, "end");
  p.arrow(-90, -13, -90, 13, { c: B, w: 3.5 });
  flow([[-176, 46], [-216, 46], [-216, -200], [-102, -200]], B, "pulmonary artery", -224, -120, "end");
  flow([[102, -200], [216, -200], [216, -46], [178, -46]], R, "pulmonary veins", 224, -120, "start");
  p.arrow(90, -13, 90, 13, { c: R, w: 3.5 });
  flow([[176, 40], [268, 40], [268, 200], [102, 200]], R, "aorta", 276, 120, "start");
  p.text(0, -92, "The heart", { anchor: "middle", size: 19, bold: true }); p.text(0, 276, "Blue: low in oxygen.  Red: rich in oxygen.", { anchor: "middle", size: 18 });
  return finish(p, { scale: "schematic", note: "The heart's right side is on the left of the picture, as if you were facing the person.", facts: { order: ["body", "vena cava", "right atrium", "right ventricle", "pulmonary artery", "lungs", "pulmonary veins", "left atrium", "left ventricle", "aorta", "body"], oxygen_poor: "vena cava, right side of the heart, pulmonary artery", oxygen_rich: "pulmonary veins, left side of the heart, aorta", note: "The pulmonary artery is the one artery that carries oxygen-poor blood; the pulmonary veins are the veins that carry oxygen-rich blood." } });
}
diagrams._add("cell", "biology", cell); diagrams._add("dna", "biology", dna); diagrams._add("punnett", "biology", punnett); diagrams._add("mitosis", "biology", mitosis); diagrams._add("food_web", "biology", foodWeb); diagrams._add("energy_pyramid", "biology", energyPyramid); diagrams._add("circulation", "biology", circulation);
})();

