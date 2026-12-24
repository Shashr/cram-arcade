// Study Saga © 2026. All rights reserved. See LICENSE.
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
// ----- practice mode: what the student has to find is not shown -----
// spec.hide names computed facts to leave off (a kind that knows how leaves off the geometry too);
// spec.hide_values lists answer numbers. Any label that would show one of them reads "?" instead.
// Numbers the question itself gives are never masked.
let HIDE = null;
const numsOf = (v, out = []) => { if (typeof v === "number" && Number.isFinite(v)) out.push(v); else if (typeof v === "string") (v.replace(/−/g, "-").match(/(?<![A-Za-z_\d.])-?\d+(\.\d+)?/g) || []).forEach((m) => out.push(Number(m))); else if (Array.isArray(v)) v.forEach((x) => numsOf(x, out)); else if (v && typeof v === "object") Object.values(v).forEach((x) => numsOf(x, out)); return out; };
function startHide(spec) {
  const keys = list(spec?.hide).map((k) => String(k)), values = list(spec?.hide_values).map(Number).filter(Number.isFinite);
  if (!keys.length && !values.length) return null;
  const given = []; for (const [k, v] of Object.entries(spec || {})) if (!/^(hide|hide_values|title|size|level|kind)$/.test(k) && !k.startsWith("_")) numsOf(v, given);
  return { keys: new Set(keys), values, given, masked: [] };
}
const hidden = (key) => Boolean(HIDE && HIDE.keys.has(key));
const practising = () => Boolean(HIDE); // a practice question: values the diagram works out for itself are left off
function conceal(p, facts, note) {
  const H = HIDE, secrets = [...H.values];
  for (const k of H.keys) numsOf(facts?.[k], secrets);
  if (!secrets.length) return note;
  const NUM = /(?<![A-Za-z_\d.])[-−]?\d+(?:\.\d+)?/g, val = (m) => Number(m.replace("−", "-")), places = (m) => (m.split(".")[1] || "").length;
  const isSecret = (m) => { const v = val(m), d = places(m); return secrets.some((x) => Math.abs(v - x) <= Math.max(Math.abs(x) * 0.006, d > 0 ? 0.5 * 10 ** -d : 0.005) + 1e-9); };
  const isGiven = (m) => H.given.some((g) => Math.abs(g - val(m)) < 1e-9);
  const mask = (text) => {
    const found = text.match(NUM) || [];
    if (!found.some((m) => isSecret(m) && !isGiven(m))) return text; // nothing here but what the question gave
    return text.replace(/(?<![A-Za-z_\d.])[-−]?\d+(?:\.\d+)?(\s?(°|%))?/g, (m) => { const n = m.match(NUM)[0]; if (!isSecret(n)) return m; H.masked.push(n); return "?"; });
  };
  for (const t of p.items) if (t.t === "text" && !t.tick && !t.given) t.s = mask(t.s);
  return mask(note);
}
function finish(p, { scale = "schematic", facts = {}, note = "" } = {}) {
  if (HIDE) note = conceal(p, facts, note);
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
    if (i.t === "line") { i.pts = i.pts.map(([x, y]) => [x + dx, y + dy]); if (i.from) i.from = i.from.map(([x, y]) => [x + dx, y + dy]); }
    else if (i.t === "arrow") { i.x1 += dx; i.x2 += dx; i.y1 += dy; i.y2 += dy; }
    else { i.x += dx; i.y += dy; if (i.of) i.of = [i.of[0] + dx, i.of[1] + dy]; if (i.from) i.from = [i.from[0] + dx, i.from[1] + dy]; }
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
  need(s.every((x) => x !== null), "That isn't enough to fix one triangle. Give three sides, two sides and an angle, or one side and two angles. For a right triangle with two known legs, send the legs as sides a and b, 0 for the hypotenuse, and angles [0, 0, 90].");
  const [a, b, c] = s;
  need(a + b > c + 1e-9 && a + c > b + 1e-9 && b + c > a + 1e-9, `Sides ${fmt(a)}, ${fmt(b)} and ${fmt(c)} can't make a triangle: the two shorter sides must add to more than the longest.`);
  const ang = [deg(Math.acos((b * b + c * c - a * a) / (2 * b * c))), deg(Math.acos((a * a + c * c - b * b) / (2 * a * c))), deg(Math.acos((a * a + b * b - c * c) / (2 * a * b)))];
  // Anything given must agree with the solved triangle.
  given.A.forEach((g, i) => need(g === null || Math.abs(g - ang[i]) < 0.6, `Angle ${"ABC"[i]} was given as ${fmt(g)}° but the other values make it ${fmt(ang[i], 1)}°.`));
  given.s.forEach((g, i) => need(g === null || near(g, s[i], 0.01), `Side ${"abc"[i]} was given as ${fmt(g)} but the other values make it ${fmt(s[i])}.`));
  return { sides: s, angles: ang, shapeOnly };
}
// Two known legs mean the right angle is between them. Only when the words say so ("legs 3 and 4"), or when a 90 was put
// where it can't be: two bare sides of "a right triangle" could be a leg and the hypotenuse, so that is sent back instead.
function rightAngle(spec) {
  const sides = [0, 1, 2].map((i) => (num(list(spec.sides)[i]) > 0 ? num(list(spec.sides)[i]) : 0)), angles = [0, 1, 2].map((i) => (num(list(spec.angles)[i]) > 0 ? num(list(spec.angles)[i]) : 0));
  const known = sides.filter(Boolean).length, given = angles.filter(Boolean), said = spec.right_angle === true || /\blegs\b[^.?!]{0,16}\d/i.test(String(spec.title || ""));
  if (known !== 2 || given.length > 1 || (given.length === 1 && given[0] !== 90) || (!given.length && !said)) return spec.angles;
  const missing = sides.indexOf(0), at = angles.indexOf(90);
  // A 90 opposite the longer known side is a real case (that side is the hypotenuse). Anywhere else among the known sides it is a slip.
  if (at >= 0 && at !== missing && sides[at] > sides[3 - missing - at]) return spec.angles;
  return [0, 1, 2].map((i) => (i === missing ? 90 : 0));
}
function triangle(spec) {
  const t = solveTriangle(spec.sides, rightAngle(spec));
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
  const para = op === "add" && word(spec.method) === "parallelogram", hideR = hidden("resultant");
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
    for (let n = 0, x = lo[0]; x <= hi[0] + 1e-9; x = lo[0] + ++n * step) { p.line([S([x, lo[1]]), S([x, hi[1]])], { w: 1, c: "#dcd9e8", bg: true }); if (Math.abs(x) > 1e-9 && Math.round(x / step) % every === 0) p.text(S([x, 0])[0], S([x, Math.max(lo[1], Math.min(hi[1], 0))])[1] + 18, tick(x), { size: 14, c: "#6b6880", anchor: "middle", free: true, quiet: true, tick: true }); }
    for (let n = 0, y = lo[1]; y <= hi[1] + 1e-9; y = lo[1] + ++n * step) { p.line([S([lo[0], y]), S([hi[0], y])], { w: 1, c: "#dcd9e8", bg: true }); if (Math.abs(y) > 1e-9 && Math.round(y / step) % every === 0) p.text(S([Math.max(lo[0], Math.min(hi[0], 0)), y])[0] - 8, S([0, y])[1] + 5, tick(y), { size: 14, c: "#6b6880", anchor: "end", free: true, quiet: true, tick: true }); }
    const ax = Math.max(lo[0], Math.min(hi[0], 0)), ay = Math.max(lo[1], Math.min(hi[1], 0));
    p.arrow(...S([lo[0], ay]), ...S([hi[0], ay]), { w: 1.8, c: "#4a4860", head: 9 }); p.arrow(...S([ax, lo[1]]), ...S([ax, hi[1]]), { w: 1.8, c: "#4a4860", head: 9 });
    p.text(S([hi[0], ay])[0] + 10, S([hi[0], ay])[1] + 6, "x", { size: 19, free: true }); p.text(S([ax, hi[1]])[0], S([ax, hi[1]])[1] - 10, "y", { size: 19, anchor: "middle", free: true });
  } else {
    const far = Math.max(...hi, step), axes = [[[far, 0, 0], "x"], [[0, far, 0], "y"], [[0, 0, far], "z"]];
    for (const [end, name] of axes) {
      const e = S(end), b = S(end.map((v) => -v * 0.35));
      p.line([b, [0, 0]], { w: 1.4, c: "#9a98ab", dash: "5 6" }); p.arrow(0, 0, e[0], e[1], { w: 1.8, c: "#4a4860", head: 9 });
      p.text(e[0] + (name === "x" ? -14 : name === "y" ? 12 : 0), e[1] + (name === "x" ? 16 : name === "y" ? 6 : -10), name, { size: 19, anchor: "middle", free: true });
      for (let v = step; v < far - 1e-9; v += step) { const q = S(end.map((u) => (u ? v : 0))); p.circle(q[0], q[1], 2, { fill: "#4a4860", op: 1, w: 0 }); p.text(q[0] + (name === "z" ? -10 : name === "x" ? -10 : 0), q[1] + (name === "y" ? 20 : name === "x" ? -4 : 5), tick(v), { size: 13, c: "#6b6880", anchor: name === "y" ? "middle" : "end", free: true, quiet: true, tick: true }); }
    }
    // Where a tip sits in space: straight down to the floor (the xy-plane), then across to the two axes.
    const drop = (q, c) => { const f = [q[0], q[1], 0]; p.line([S(q), S(f)], { w: 1.4, c, dash: "5 5" }); p.line([S([q[0], 0, 0]), S(f), S([0, q[1], 0])], { w: 1.4, c, dash: "5 5" }); };
    (op === "show" ? arrows.map((a) => [a.tip, a.col]) : hideR ? [] : [[total, "red"]]).forEach(([q, c]) => drop(q, c));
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
  if (para && !hideR) { const [a, b] = arrows; p.line([S(a.tip), S(total)], { c: b.col, w: 2.2, dash: "8 6" }); p.line([S(b.tip), S(total)], { c: a.col, w: 2.2, dash: "8 6" }); }
  if (total && !zeroSum && !hideR) { const e = S(total); p.arrow(0, 0, e[0], e[1], { c: "red", w: 5 }); }
  if (para && !hideR) mark(total, S(total), "red");
  if (total && hideR) p.text(G[0], S(lo.map((v, i) => (i === 1 ? lo[1] : 0)))[1] + 46, `${totalName} = ?`, { c: "red", bold: true, anchor: "middle", size: 21, given: true });
  arrows.forEach((a) => name(S(a.tail), S(a.tip), `${a.name} = ${bracket(a.c)}`, { c: a.col, size: 19, bold: true, loose: dim === 3 }));
  if (total && !zeroSum && !hideR) name([0, 0], S(total), `${totalName} = ${bracket(total)}`, { c: "red", size: 20, bold: true, loose: para || dim === 3 }, arrows.length > 1 && !para ? -1 : 1);
  if (zeroSum && !hideR) p.text(G[0], S(lo.map((v, i) => (i === 1 ? lo[1] : 0)))[1] + 46, `${totalName} = ${bracket(total)}: the chain ends back where it started.`, { c: "red", bold: true, anchor: "middle", size: 19 });
  // Tails first, then tips, so a shared point is marked once.
  arrows.forEach((a) => { const t = S(a.tail), e = S(a.tip); if (a.tail.some((v) => Math.abs(v) > 1e-9)) mark(a.tail, [t[0] - e[0], t[1] - e[1]], "#2b2a3a"); });
  arrows.forEach((a) => { const t = S(a.tail), e = S(a.tip); if (hideR && total && a.tip.every((v, i) => Math.abs(v - total[i]) < 1e-9)) return; mark(a.tip, [e[0] - t[0], e[1] - t[1]], total && a.tip.every((v, i) => Math.abs(v - total[i]) < 1e-9) ? "red" : a.col); });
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
    if (hidden("resultant")) p.text(0, span * k + 60, "R = ?", { c: "red", anchor: "middle", bold: true, given: true });
    else if (mag > span * 0.01) { p.arrow(0, 0, e[0], e[1], { c: "red", w: 5 }); beside([0, 0], e, `R = ${fmt(mag)}${unit} at ${fmt(dir, 1)}°`, { c: "red", size: 21, bold: true }, -1); }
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
  if (spec.show_components && word(spec.level) !== "basic" && surface === "incline" && g) {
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
      if (got && !practising()) p.text(x + 65, y + 38, `${fmt(got.current_A, 2)} A, ${fmt(got.voltage_V, 2)} V`, { anchor: "middle", size: 17, c: "blue" });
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
  if (V > 0) { p.text(left - 30, by + 52, `${fmt(V)} V`, { anchor: "end", size: 19 }); p.arrow(left + 14, top - 16, left + 58, top - 16, { c: "red", w: 3 }); p.text(left + 12, top - 28, practising() ? "I = ?" : `I = ${fmt(V / Req, 2)} A`, { c: "red", size: 18, given: true }); }
  // conventional current flowing out of + and round to −, shown as moving dots along the main loop
  if (V > 0) p.line([[left, by - 14], [left, top], [right, top], [right, bottom], [left, bottom], [left, by + 14]], { w: 0, bg: true, flow: 1 });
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
    p.line([inc, [0, 0]], { w: 0, bg: true, flow: 1 }); // the light travelling in
    const wedge = (base, sign, ang, s, c) => {
      const half = (s.length * 19 * 0.52) / 2 + 18, r = half / Math.sin(rad(ang / 2));
      const of = p.P(0, 0, 60, base + (sign * ang) / 2); // the middle of this angle's arc
      if (r <= L - 50) { const [x, y] = p.P(0, 0, Math.max(100, r), base + (sign * ang) / 2); p.text(x, y + 6, s, { anchor: "middle", c, size: 19, of, group: "angle" }); return; }
      const a = base + sign * (ang + 14), [x, y] = p.P(0, 0, 124, a); p.text(x, y + 6, s, { anchor: Math.cos(rad(a)) < 0 ? "end" : "start", c, size: 19, of, group: "angle" });
    };
    p.arc(0, 0, 60, 90, 90 + i, { c: "red", w: 2 }); wedge(90, 1, i, `i = ${fmt(i, 1)}°`, "red");
    // In practice the ray the student must find is left off: a dashed quarter-circle shows only where it could be.
    const unknown = (from, to, s, col, at) => { p.arc(0, 0, 60, from, to, { c: col, w: 2, dash: "5 6" }); const [x, y] = p.P(0, 0, 118, at); p.text(x, y + 6, s, { anchor: "middle", c: col, size: 21, bold: true, given: true }); };
    const reflect = (col, dash) => {
      if (hidden("angle_of_reflection_deg")) { unknown(0, 90, "r = ?", col, 45); return; }
      const e = p.P(0, 0, L, 90 - i); p.arrow(0, 0, e[0], e[1], { c: col, w: 3.5, dash }); if (!dash) p.line([[0, 0], e], { w: 0, bg: true, flow: 1 }); p.arc(0, 0, 60, 90 - i, 90, { c: col, w: 2 }); wedge(90, -1, i, `r = ${fmt(i, 1)}°`, col);
    };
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
    if (hidden("angle_of_refraction_deg") || hidden("result")) { unknown(270, 360, "R = ?", "blue", 315); if (sinR <= 1) Object.assign(facts, { angle_of_refraction_deg: Number(fmt(deg(Math.asin(sinR)), 2)) }); else facts.result = "total internal reflection"; }
    else if (sinR > 1) { reflect("blue"); p.text(18, 64, "Total internal reflection", { c: "blue", bold: true }); facts.result = `total internal reflection (the angle is past the critical angle of ${fmt(crit, 1)}°)`; }
    else {
      const r = deg(Math.asin(sinR)), e = p.P(0, 0, L, 270 + r);
      p.arrow(0, 0, e[0], e[1], { c: "blue", w: 3.5 }); p.line([[0, 0], e], { w: 0, bg: true, flow: 1 }); p.arc(0, 0, 60, 270, 270 + r, { c: "blue", w: 2 }); wedge(270, 1, r, `R = ${fmt(r, 1)}°`, "blue");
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
  try {
    HIDE = startHide(spec);
    const d = KINDS[k](spec && typeof spec === "object" ? spec : {});
    return { ...d, kind: k, subject: SUBJECT[k], ...(HIDE ? { concealed: { facts: [...HIDE.keys], labels: HIDE.masked.length } } : {}) };
  }
  catch (e) {
    if (e instanceof Bad) return { ok: false, kind: k, errors: e.errors };
    console.error("[diagrams]", k, e); // a fault in the drawing code must never put a wrong picture up
    return { ok: false, kind: k, errors: ["This diagram could not be drawn reliably. Explain it in words instead."] };
  }
  finally { HIDE = null; }
}
const api = { build, kinds: () => Object.keys(KINDS), subjectOf: (k) => SUBJECT[k], _add: (name, subject, fn) => { KINDS[name] = fn; SUBJECT[name] = subject; }, _kit: { pen, finish, fail, need, num, has, fmt, near, list, word, rad, deg, textBox, hit, hidden, practising } };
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
// Small molecules and ions a school course draws, so a formula alone is enough: [atoms, bonds as "1-2" (single), "1=2" (double), "1#2" (triple), charges]
const COMMON = {
  H2: ["H H", "1-2"], O2: ["O O", "1=2"], N2: ["N N", "1#2"], F2: ["F F", "1-2"], Cl2: ["Cl Cl", "1-2"], Br2: ["Br Br", "1-2"], HCl: ["H Cl", "1-2"], HF: ["H F", "1-2"], HBr: ["H Br", "1-2"],
  H2O: ["O H H", "1-2 1-3"], H2S: ["S H H", "1-2 1-3"], CO2: ["C O O", "1=2 1=3"], CS2: ["C S S", "1=2 1=3"], HCN: ["C H N", "1-2 1#3"], NH3: ["N H H H", "1-2 1-3 1-4"], PH3: ["P H H H", "1-2 1-3 1-4"], PCl3: ["P Cl Cl Cl", "1-2 1-3 1-4"], NF3: ["N F F F", "1-2 1-3 1-4"], BF3: ["B F F F", "1-2 1-3 1-4"],
  CH4: ["C H H H H", "1-2 1-3 1-4 1-5"], CCl4: ["C Cl Cl Cl Cl", "1-2 1-3 1-4 1-5"], CF4: ["C F F F F", "1-2 1-3 1-4 1-5"], CH2O: ["C O H H", "1=2 1-3 1-4"], PCl5: ["P Cl Cl Cl Cl Cl", "1-2 1-3 1-4 1-5 1-6"], SF6: ["S F F F F F F", "1-2 1-3 1-4 1-5 1-6 1-7"], SF4: ["S F F F F", "1-2 1-3 1-4 1-5"],
  C2H6: ["C C H H H H H H", "1-2 1-3 1-4 1-5 2-6 2-7 2-8"], C2H4: ["C C H H H H", "1=2 1-3 1-4 2-5 2-6"], C2H2: ["C C H H", "1#2 1-3 2-4"], H2O2: ["O O H H", "1-2 1-3 2-4"],
};
const COMMON_NAMES = { water: "H2O", "carbon dioxide": "CO2", ammonia: "NH3", methane: "CH4", oxygen: "O2", nitrogen: "N2", hydrogen: "H2", chlorine: "Cl2", "hydrogen chloride": "HCl", "hydrogen cyanide": "HCN", ethane: "C2H6", ethene: "C2H4", ethylene: "C2H4", ethyne: "C2H2", acetylene: "C2H2", formaldehyde: "CH2O", methanal: "CH2O", "hydrogen peroxide": "H2O2", "boron trifluoride": "BF3", "carbon tetrachloride": "CCl4", "hydrogen sulfide": "H2S", "phosphorus pentachloride": "PCl5", "sulfur hexafluoride": "SF6" };
const plainFormula = (v) => String(v || "").replace(/[₀-₉]/g, (d) => SUB.indexOf(d)).replace(/\s+/g, "");
const atomSymbol = (a) => { const raw = String((a && typeof a === "object" ? a.el ?? a.element ?? a.symbol ?? a.atom ?? a.label ?? a.name : a) ?? "").trim(), named = Object.entries(EL).find(([, e]) => e[4] === raw.toLowerCase().replace("sulphur", "sulfur").replace("aluminum", "aluminium")); return named ? named[0] : raw.replace(/^([a-z])/, (c) => c.toUpperCase()); };
// The atoms or bonds came through unusable, but the formula or the title says which molecule is meant.
function commonMolecule(spec) {
  const usable = list(spec.atoms).length >= 2 && list(spec.atoms).every((a) => EL[atomSymbol(a)]) && list(spec.bonds).length;
  if (usable) return spec;
  const title = String(spec.title || "").toLowerCase(), name = Object.keys(COMMON_NAMES).filter((n) => new RegExp(`\\b${n}\\b`).test(title)).sort((a, b) => b.length - a.length)[0];
  const formula = [plainFormula(spec.formula), plainFormula(spec.equation), ...String(spec.title || "").split(/[\s,()]+/).map(plainFormula)].find((x) => COMMON[x]) || (spec.formula ? "" : COMMON_NAMES[name]);
  if (!formula || (has(spec.charge) && num(spec.charge) !== 0)) return spec;
  const [atoms, bonds] = COMMON[formula];
  return { ...spec, formula, charge: undefined, atoms: atoms.split(" ").map((el) => ({ el })), bonds: bonds.split(" ").map((b) => { const m = b.match(/(\d)([-=#])(\d)/); return { a: Number(m[1]), b: Number(m[3]), order: { "-": 1, "=": 2, "#": 3 }[m[2]] }; }) };
}
function molecule(given) {
  const spec = commonMolecule(given);
  const atoms = list(spec.atoms).map((a, i) => {
    const el = atomSymbol(a);
    need(EL[el] && !["He", "Ne", "Ar"].includes(el), `Atom ${i + 1}: "${el || "nothing"}" is not an element this can check in a structure. It knows ${Object.keys(EL).filter((e) => !["He", "Ne", "Ar"].includes(e)).join(", ")}. Send atoms as [{"el":"C"},{"el":"O"}] and bonds as [{"a":1,"b":2,"order":2}].`);
    return { el, charge: has(a?.charge) ? num(a.charge) : 0, n: i + 1, bonds: 0, nb: [] };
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
  if (shape) facts.electron_groups_around_central_atom = `${c.nb.length + Math.floor(c.lone / 2)} (a double or triple bond counts as one group): ${c.bonds} bonding pair${c.bonds === 1 ? "" : "s"} and ${Math.floor(c.lone / 2)} lone pair${Math.floor(c.lone / 2) === 1 ? "" : "s"}`;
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
  const parts = String(spec.equation || "").replace(/\\(?:long)?rightarrow|\\to\b|-{1,4}>|={1,3}>|[→⟶⟹⇒➝]/g, (a, at, all) => (all[at - 1] === "<" ? a : " -> ")).replace(/<\s*-+>|<\s*=+>|\\rightleftharpoons|\\leftrightarrow|[⇌⇄⇆⇋↔⟷]|<\s*->/g, " <=> ").replace(/\s=\s/, " -> ").split(/\s*(?:<=>|->|=)\s*/);
  need(parts.length === 2 && parts[0].trim() && parts[1].trim(), 'Write the equation with an arrow, like "2H2 + O2 -> 2H2O". Put spaces around each +, and write charges as ^2+ or ^-.');
  const reversible = /<\s*[-=]+>|\\rightleftharpoons|\\leftrightarrow|[⇌⇄⇆⇋↔⟷]/.test(spec.equation), left = parseSide(parts[0]), right = parseSide(parts[1]);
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
  return finish(p, { scale: "schematic", note: `${cap(type)}.`, facts: { delta_H: dH, type, activation_energy_forward: Ea, ...(has(spec.catalysed_activation_energy) ? { activation_energy_forward_without_catalyst: Ea, activation_energy_forward_with_catalyst: num(spec.catalysed_activation_energy), changed_by_the_catalyst: "only the activation energy; delta_H is the same on both paths" } : {}), activation_energy_reverse: Ea - dH, peak_energy: hi } });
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
  // A junior course names only the main parts; a senior one names them all.
  const BASIC = ["nucleus", "cell_membrane", "cytoplasm", "mitochondrion", "cell_wall", "chloroplast", "vacuole", "central_vacuole", "nucleoid", "flagellum"];
  if (!labels.length) labels = Object.keys(C.parts).filter((k) => word(spec.level) !== "basic" || BASIC.includes(k));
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
  // "3' TAC GGA TTC 5'" is a normal way to write a strand: the ends say which way it runs.
  const written = String(spec.sequence || "").toUpperCase().replace(/[′’`´]/g, "'"), seq = written.replace(/[35]\s*'?/g, "").replace(/[\s\-–—'.,|()]/g, ""), process = word(spec.process) || "structure";
  need(/^[ACGT]{3,30}$/.test(seq), "Give a DNA sequence of 3 to 30 bases using only A, C, G and T (DNA has T, not U).");
  need(["structure", "replication", "transcription", "translation"].includes(process), 'process must be "structure", "replication", "transcription" or "translation".');
  const template = /^\s*3/.test(written) ? true : /^\s*5/.test(written) && word(spec.strand) !== "template" ? false : word(spec.strand) === "template";
  need(!(/^\s*5/.test(written) && word(spec.strand) === "template"), "Write the template strand from its 3′ end to its 5′ end (turn the bases round), so the mRNA can be read 5′ to 3′ beside it.");
  // the given strand is the template, written 3′→5′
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
// X-linked crosses: a mother such as XHXh and a father such as XhY. The allele rides on the X; the Y carries none.
const SUP = { A: "ᴬ", B: "ᴮ", D: "ᴰ", E: "ᴱ", G: "ᴳ", H: "ᴴ", N: "ᴺ", R: "ᴿ", T: "ᵀ", W: "ᵂ", a: "ᵃ", b: "ᵇ", d: "ᵈ", e: "ᵉ", g: "ᵍ", h: "ʰ", n: "ⁿ", r: "ʳ", t: "ᵗ", w: "ʷ" };
function sexLinked(parents) {
  const mum = parents.find((g) => /^X[A-Za-z]X[A-Za-z]$/.test(g)), dad = parents.find((g) => /^X[A-Za-z]Y$/.test(g));
  need(mum && dad, 'For a sex-linked cross give the mother as two X chromosomes with their alleles and the father as one X and a Y, for example "XHXh" and "XhY".');
  const L = mum[1].toUpperCase();
  need([mum[1], mum[3], dad[1]].every((c) => c.toUpperCase() === L), "Use the same letter for the gene on every X (capital for dominant, small for recessive).");
  need(SUP[L] && SUP[L.toLowerCase()], `Use one of these letters for the allele so it can be written as a superscript: ${Object.keys(SUP).filter((k) => k === k.toUpperCase()).join(", ")}.`);
  const X = (c) => `X${SUP[c]}`, eggs = [mum[1], mum[3]].sort(), sperm = [dad[1], "Y"], S = 92, p = pen(), counts = {};
  eggs.forEach((a, c) => p.text((c + 1.5) * S, S * 0.66, X(a), { anchor: "middle", size: 24, bold: true, c: "red", free: true }));
  sperm.forEach((b, r) => p.text(S * 0.5, (r + 1.6) * S, b === "Y" ? "Y" : X(b), { anchor: "middle", size: 24, bold: true, c: "blue", free: true }));
  for (let i = 0; i <= 2; i++) { p.line([[(i + 1) * S, S], [(i + 1) * S, 3 * S]], { w: 2.5 }); p.line([[S, (i + 1) * S], [3 * S, (i + 1) * S]], { w: 2.5 }); }
  sperm.forEach((b, r) => eggs.forEach((a, c) => {
    const son = b === "Y", dom = a === L || (!son && b === L), carrier = !son && dom && a !== b;
    const g = son ? `${X(a)}Y` : [a, b].sort().map(X).join(""), what = `${son ? "son" : "daughter"}: ${dom ? (carrier ? "carrier (dominant trait shows)" : "dominant trait") : "recessive trait"}`;
    counts[what] = (counts[what] || 0) + 1;
    p.text((c + 1.5) * S, (r + 1.52) * S, g, { anchor: "middle", size: 22, free: true }); p.text((c + 1.5) * S, (r + 1.82) * S, son ? "son" : "daughter", { anchor: "middle", size: 13, c: "#6b6880", free: true });
  }));
  p.text(2 * S, 20, `Mother: ${X(mum[1])}${X(mum[3])}`, { anchor: "middle", c: "red", size: 19 }); p.text(S * 0.4, 3 * S + 32, `Father: ${X(dad[1])}Y`, { c: "blue", size: 19 });
  return finish(p, { scale: "model", note: "The gene is on the X chromosome. A son gets his only X from his mother, so one recessive allele is enough for the trait to show in him.", facts: { eggs: eggs.map(X), sperm: sperm.map((b) => (b === "Y" ? "Y" : X(b))), offspring: Object.entries(counts).map(([k, v]) => `${k}: ${v} of 4`), sons_get_their_X_from: "the mother", fathers_pass_their_X_to: "daughters only" } });
}
function punnett(spec) {
  const parents = list(spec.parents).map((g) => String(g || "").replace(/\s+/g, ""));
  if (parents.some((g) => /^X.*[XY]$/.test(g) && /^X[A-Za-z][XY]/.test(g))) return sexLinked(parents);
  const dominance = word(spec.dominance);
  need(!dominance || ["complete", "incomplete", "codominant"].includes(dominance), 'dominance must be "complete", "incomplete" or "codominant".');
  const blend = dominance === "incomplete" || dominance === "codominant";
  need(parents.length === 2 && parents.every((g) => /^[A-Za-z]{2,4}$/.test(g) && g.length % 2 === 0), 'Give two parents as genotypes like "Aa" and "Aa", or "AaBb" and "aabb" (one or two genes). For a sex-linked cross use "XHXh" and "XhY".');
  need(!blend || parents.every((g) => g.length === 2), "Incomplete dominance and codominance are drawn for one gene.");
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
    const g = join(a, b), ph = blend ? `${g}: ${g[0] !== g[1] ? (dominance === "incomplete" ? "in-between trait" : "both traits show") : g[0] === g[0].toUpperCase() ? "first trait" : "second trait"}` : g.match(/../g).map((pair) => (pair[0] === pair[0].toUpperCase() ? `${pair[0]}_` : pair)).join(" ");
    geno[g] = (geno[g] || 0) + 1; pheno[ph] = (pheno[ph] || 0) + 1;
    p.text((c + 1.5) * S, (r + 1.62) * S, g, { anchor: "middle", size: g.length > 2 ? 18 : 23, free: true });
  }));
  p.text((g1.length / 2 + 1) * S, 16, `Parent 1: ${parents[0]}`, { anchor: "middle", c: "blue", size: 19 });
  p.text(S * 0.5, (g2.length + 1) * S + 30, `Parent 2: ${parents[1]}`, { c: "red", size: 19 });
  const total = g1.length * g2.length, ratio = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v} of ${total}`);
  return finish(p, { scale: "model", note: blend ? (dominance === "incomplete" ? "Incomplete dominance: neither allele wins, so the heterozygote is in between (red × white gives pink)." : "Codominance: both alleles show fully in the heterozygote (like blood type AB).") : `A capital letter is the dominant allele. "A_" means at least one dominant allele, so the dominant trait shows.`, facts: { gametes_parent_1: [...new Set(g1)], gametes_parent_2: [...new Set(g2)], genotypes: ratio(geno), phenotypes: ratio(pheno) } });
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


/* ======================================================================================
   MORE OF EACH SUBJECT
   Circle sectors, solids and box plots; collisions, torque, electric fields and double-slit
   interference; electron configurations, the periodic table and titration curves; meiosis,
   body systems, photosynthesis and respiration.
   ====================================================================================== */
(() => {
const { pen, finish, fail, need, num, has, fmt, near, list, word, rad } = diagrams._kit;
const rrect = (x, y, w, h, r) => { const pts = []; for (const [cx, cy, a0] of [[x + w - r, y + r, 0], [x + r, y + r, 90], [x + r, y + h - r, 180], [x + w - r, y + h - r, 270]]) for (let a = a0; a <= a0 + 90; a += 15) pts.push([cx + r * Math.cos((a * Math.PI) / 180), cy - r * Math.sin((a * Math.PI) / 180)]); return pts; };
const boxed = (p, x, y, w, h, name, fill, size = 19) => { p.line(rrect(x - w / 2, y - h / 2, w, h, 10), { close: true, fill, op: 0.9, w: 2.5 }); p.text(x, y + size * 0.36, name, { anchor: "middle", bold: true, size, free: true }); };
const sup = (s) => String(s).replace(/[0-9+\-]/g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻"["0123456789+-".indexOf(c)]);
const minus = (v, d = 2) => fmt(v, d).replace("-", "−");
const ell = (cx, cy, rx, ry, a0, a1) => Array.from({ length: 25 }, (_, i) => { const a = rad(a0 + ((a1 - a0) * i) / 24); return [cx + rx * Math.cos(a), cy - ry * Math.sin(a)]; });

/* ----- Mathematics ----- */
function sector(spec) {
  const r = num(spec.radius), th = num(spec.angle_deg);
  need(r > 0, "Give the radius of the circle.");
  need(th > 0 && th < 360, "The angle at the centre must be more than 0° and less than 360°.");
  const u = spec.unit ? ` ${spec.unit}` : "", R = 170, p = pen(), arc = r * rad(th), area = 0.5 * r * r * rad(th), chord = 2 * r * Math.sin(rad(th) / 2);
  p.circle(0, 0, R, { w: 2.5 });
  p.line([[0, 0], ...Array.from({ length: Math.ceil(th / 3) + 1 }, (_, i) => p.P(0, 0, R, Math.min(th, i * 3)))], { close: true, fill: "#bcd6f2", op: 0.6, w: 0 });
  p.line([p.P(0, 0, R, 0), [0, 0], p.P(0, 0, R, th)], { w: 3, c: "blue" });
  p.arc(0, 0, R, 0, th, { w: 5.5, c: "red" }); p.arc(0, 0, 34, 0, th, { w: 2, c: "blue" }); p.dot(0, 0);
  p.text(R / 2, 26, `r = ${fmt(r)}${u}`, { anchor: "middle", c: "blue", size: 20 });
  { const [x, y] = p.P(0, 0, 66, th / 2); p.text(x, y + 7, `${fmt(th, 1)}°`, { anchor: "middle", c: "blue", size: 20 }); }
  { const [x, y] = p.P(0, 0, R + 22, th / 2), c = Math.cos(rad(th / 2)); p.text(x, y + 7, `arc = ${fmt(arc)}${u}`, { anchor: c > 0.3 ? "start" : c < -0.3 ? "end" : "middle", c: "red", size: 20, bold: true }); }
  return finish(p, { scale: "scale", note: "Arc length = rθ and sector area = ½r²θ, with θ in radians.", facts: { angle_rad: Number(fmt(rad(th), 4)), arc_length: Number(fmt(arc, 3)), sector_area: Number(fmt(area, 3)), chord_length: Number(fmt(chord, 3)), fraction_of_circle: `${fmt(th, 1)}/360` } });
}
function solid(spec) {
  const shape = word(spec.shape), u = spec.unit || "", p = pen(), n = (k) => num(spec[k]);
  const lab = (v) => `${fmt(v)}${u ? ` ${u}` : ""}`;
  let facts, note;
  if (shape === "rectangular_prism" || shape === "cube") {
    const l = n("length"), w = shape === "cube" ? l : n("width"), h = shape === "cube" ? l : n("height");
    need(l > 0 && w > 0 && h > 0, "Give length, width and height (for a cube, just length).");
    const k = 230 / Math.max(l, h, w), L = l * k, H = h * k, dx = w * k * 0.45, dy = w * k * 0.3;
    p.line([[0, 0], [L, 0], [L, -H], [0, -H]], { close: true, fill: "#bcd6f2", op: 0.45, w: 3 });
    p.line([[0, -H], [dx, -H - dy], [L + dx, -H - dy], [L, -H]], { w: 3 }); p.line([[L + dx, -H - dy], [L + dx, -dy], [L, 0]], { w: 3 });
    p.line([[0, 0], [dx, -dy], [dx, -H - dy]], { w: 1.6, dash: "6 6", c: "#6b6880" }); p.line([[dx, -dy], [L + dx, -dy]], { w: 1.6, dash: "6 6", c: "#6b6880" });
    p.text(L / 2, 26, `length ${lab(l)}`, { anchor: "middle", size: 19 }); p.text(-10, -H / 2, `height ${lab(h)}`, { anchor: "end", size: 19 }); p.text(L + dx / 2 + 14, -dy / 2 + 14, `width ${lab(w)}`, { size: 19 });
    facts = { volume: Number(fmt(l * w * h, 3)), surface_area: Number(fmt(2 * (l * w + l * h + w * h), 3)) }; note = "V = length × width × height. Surface area = 2(lw + lh + wh).";
  } else if (shape === "cylinder" || shape === "cone") {
    const r = n("radius"), h = n("height");
    need(r > 0 && h > 0, "Give the radius and the height.");
    const k = 230 / Math.max(2 * r, h), R = r * k, H = h * k, e = R * 0.3;
    p.line(ell(0, 0, R, e, 180, 360), { w: 3 }); p.line(ell(0, 0, R, e, 0, 180), { w: 1.6, dash: "6 6", c: "#6b6880" });
    if (shape === "cylinder") { p.line([...ell(0, -H, R, e, 0, 360)], { close: true, fill: "#bcd6f2", op: 0.45, w: 3 }); p.line([[-R, 0], [-R, -H]], { w: 3 }); p.line([[R, 0], [R, -H]], { w: 3 }); p.line([[0, -H], [R, -H]], { w: 2, c: "blue" }); p.text(R / 2, -H - 8, `r = ${lab(r)}`, { anchor: "middle", c: "blue", size: 19 }); }
    else { p.line([[-R, 0], [0, -H], [R, 0]], { w: 3 }); p.line([[0, 0], [R, 0]], { w: 2, c: "blue" }); p.line([[0, 0], [0, -H]], { w: 1.6, dash: "6 6", c: "#6b6880" }); p.text(R / 2, -8, `r = ${lab(r)}`, { anchor: "middle", c: "blue", size: 19 }); p.text(R / 2 + 16, -H / 2, `slant ${lab(Math.hypot(r, h))}`, { size: 19 }); }
    p.text(-R - 12, -H / 2, `h = ${lab(h)}`, { anchor: "end", size: 19 });
    const sl = Math.hypot(r, h);
    facts = shape === "cylinder" ? { volume: Number(fmt(Math.PI * r * r * h, 3)), surface_area: Number(fmt(2 * Math.PI * r * (r + h), 3)) } : { volume: Number(fmt((Math.PI * r * r * h) / 3, 3)), slant_height: Number(fmt(sl, 3)), surface_area: Number(fmt(Math.PI * r * (r + sl), 3)) };
    note = shape === "cylinder" ? "V = πr²h. Surface area = 2πr² + 2πrh." : "V = ⅓πr²h. Surface area = πr² + πr × slant height.";
  } else if (shape === "sphere") {
    const r = n("radius"); need(r > 0, "Give the radius.");
    const R = 130; p.circle(0, 0, R, { fill: "#bcd6f2", op: 0.4, w: 3 }); p.line(ell(0, 0, R, R * 0.3, 180, 360), { w: 2 }); p.line(ell(0, 0, R, R * 0.3, 0, 180), { w: 1.6, dash: "6 6", c: "#6b6880" });
    p.line([[0, 0], [R, 0]], { w: 2.5, c: "blue" }); p.dot(0, 0); p.text(R / 2, -10, `r = ${lab(r)}`, { anchor: "middle", c: "blue", size: 19 });
    facts = { volume: Number(fmt((4 / 3) * Math.PI * r ** 3, 3)), surface_area: Number(fmt(4 * Math.PI * r * r, 3)) }; note = "V = ⁴⁄₃πr³. Surface area = 4πr².";
  } else fail('shape must be "rectangular_prism", "cube", "cylinder", "cone" or "sphere".');
  return finish(p, { scale: "schematic", note, facts: { shape, ...facts, units: u ? `volume in ${u}³, area in ${u}²` : "volume in cubic units, area in square units" } });
}
function boxPlot(spec) {
  const data = list(spec.data).map(num).sort((a, b) => a - b);
  need(data.length >= 4 && data.length <= 80 && data.every(Number.isFinite), "Give between 4 and 80 numbers in data.");
  need(data[data.length - 1] > data[0], "All the values are the same, so there is nothing to plot.");
  const med = (a) => (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2), half = Math.floor(data.length / 2);
  const q1 = med(data.slice(0, half)), q2 = med(data), q3 = med(data.slice(data.length - half)), iqr = q3 - q1, lowF = q1 - 1.5 * iqr, highF = q3 + 1.5 * iqr;
  const inside = data.filter((v) => v >= lowF && v <= highF), out = data.filter((v) => v < lowF || v > highF), lo = inside[0], hi = inside[inside.length - 1];
  const range = data[data.length - 1] - data[0]; let step = 1; for (let e = -3; e < 7; e++) for (const m of [1, 2, 5]) { if (range / (m * 10 ** e) <= 10) { step = m * 10 ** e; e = 9; break; } }
  const a0 = Math.floor(data[0] / step) * step, a1 = Math.ceil(data[data.length - 1] / step) * step, W = 520, X = (v) => ((v - a0) / (a1 - a0)) * W, p = pen();
  p.line([[0, 0], [W, 0]], { w: 2.5 });
  for (let k = 0, v = a0; v <= a1 + step * 1e-6; v = a0 + ++k * step) { p.line([[X(v), 0], [X(v), 8]], { w: 2 }); p.text(X(v), 28, minus(v, 6), { anchor: "middle", size: 15, c: "#6b6880", free: true }); }
  const y = -80, h = 34;
  p.line([[X(q1), y - h], [X(q3), y - h], [X(q3), y + h], [X(q1), y + h]], { close: true, fill: "#bcd6f2", op: 0.6, w: 3 }); p.line([[X(q2), y - h], [X(q2), y + h]], { w: 4, c: "red" });
  p.line([[X(lo), y], [X(q1), y]], { w: 3 }); p.line([[X(q3), y], [X(hi), y]], { w: 3 }); p.line([[X(lo), y - 16], [X(lo), y + 16]], { w: 3 }); p.line([[X(hi), y - 16], [X(hi), y + 16]], { w: 3 });
  out.forEach((v) => p.circle(X(v), y, 5, { w: 2, c: "orange" }));
  p.text(X(q1), y - h - 12, `Q1 = ${minus(q1)}`, { anchor: "end", size: 18 }); p.text(X(q3), y - h - 12, `Q3 = ${minus(q3)}`, { anchor: "start", size: 18 }); p.text(X(q2), y - h - 40, `median = ${minus(q2)}`, { anchor: "middle", size: 18, c: "red", bold: true });
  p.text(X(lo), y + h + 10, `${minus(lo)}`, { anchor: "middle", size: 18 }); p.text(X(hi), y + h + 10, `${minus(hi)}`, { anchor: "middle", size: 18 });
  if (spec.unit) p.text(W, 56, String(spec.unit), { anchor: "end", size: 16, c: "#6b6880" });
  const mean = data.reduce((t, v) => t + v, 0) / data.length;
  return finish(p, { scale: "scale", note: `Quartiles are the medians of the lower and upper halves (the middle value is left out when the count is odd).${out.length ? " Open circles are outliers: more than 1.5 × IQR beyond the box." : ""}`, facts: { count: data.length, minimum: data[0], q1, median: q2, q3, maximum: data[data.length - 1], iqr, mean: Number(fmt(mean, 3)), outliers: out, whiskers_reach: [lo, hi] } });
}

/* ----- Physics ----- */
function collision(spec) {
  const m1 = num(spec.m1), m2 = num(spec.m2), u1 = num(spec.v1), u2 = has(spec.v2) ? num(spec.v2) : 0;
  need(m1 > 0 && m2 > 0 && Number.isFinite(u1), "Give m1, m2 (kg) and v1, v2 (m/s; right is positive, left is negative). Object 1 starts on the left.");
  need(u1 > u2, "Object 1 is on the left, so it has to be closing in on object 2 (v1 greater than v2), or they never meet.");
  let type = word(spec.collision), v1, v2;
  const given = has(spec.v1_after) || has(spec.v2_after), pB = m1 * u1 + m2 * u2, keB = 0.5 * m1 * u1 * u1 + 0.5 * m2 * u2 * u2;
  if (given) {
    v1 = num(spec.v1_after); v2 = num(spec.v2_after);
    need(Number.isFinite(v1) && Number.isFinite(v2), "Give both v1_after and v2_after, or neither and say whether the collision is elastic or inelastic.");
    need(near(m1 * v1 + m2 * v2, pB, 0.01), `Momentum is not conserved: it is ${fmt(pB)} kg·m/s before but ${fmt(m1 * v1 + m2 * v2)} kg·m/s after. With v1 after = ${fmt(v1)} m/s, v2 after must be ${fmt((pB - m1 * v1) / m2)} m/s.`);
    need(v2 >= v1 - 1e-9, "After the collision object 1 can't be moving right faster than object 2: it would have to pass through it.");
    const keA = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2;
    need(keA <= keB * 1.005 + 1e-9, `These speeds would create kinetic energy (${fmt(keB)} J before, ${fmt(keA)} J after). That can't happen in a collision.`);
    type = near(keA, keB, 0.005) ? "elastic" : Math.abs(v1 - v2) < 1e-9 ? "perfectly inelastic" : "inelastic";
  } else if (type === "elastic") { v1 = ((m1 - m2) * u1 + 2 * m2 * u2) / (m1 + m2); v2 = ((m2 - m1) * u2 + 2 * m1 * u1) / (m1 + m2); }
  else if (/inelastic|stick/.test(type)) { v1 = v2 = pB / (m1 + m2); type = "perfectly inelastic"; }
  else fail('Say what kind of collision it is: collision "elastic" or "perfectly_inelastic" (they stick together), or give v1_after and v2_after.');
  const keA = 0.5 * m1 * v1 * v1 + 0.5 * m2 * v2 * v2, big = Math.max(Math.abs(u1), Math.abs(u2), Math.abs(v1), Math.abs(v2), 1e-9), side = (m) => 46 + 44 * Math.sqrt(m / Math.max(m1, m2)), p = pen(), s1 = side(m1), s2 = side(m2);
  const stuck = Math.abs(v1 - v2) < 1e-9;
  const row = (y, title, a, b, gap) => {
    p.text(-290, y - 46, title, { size: 21, bold: true });
    p.line([[-290, y], [290, y]], { w: 2.5 }); for (let x = -280; x <= 280; x += 28) p.line([[x, y], [x - 10, y + 12]], { w: 1.3, c: "#9a98ab" });
    [[-gap / 2 - s1 / 2, s1, a, m1, "#c9d8f0", "blue", "1"], [gap / 2 + s2 / 2, s2, b, m2, "#f6c9c9", "red", "2"]].forEach(([x, s, v, m, fill, c, name]) => {
      p.line([[x - s / 2, y], [x + s / 2, y], [x + s / 2, y - s], [x - s / 2, y - s]], { close: true, fill, op: 0.9, w: 3 }); p.text(x, y - s / 2 + 7, `${fmt(m)} kg`, { anchor: "middle", size: 17, bold: true, free: true });
      const len = 26 + 84 * (Math.abs(v) / big), ay = y - s - 22;
      if (Math.abs(v) < 1e-9) p.text(x, ay + 4, `${name}: at rest`, { anchor: "middle", size: 18, c });
      else { const d = Math.sign(v); p.arrow(x - (d * len) / 2, ay, x + (d * len) / 2, ay, { c, w: 4 }); p.text(x, ay - 14, `v${name} = ${minus(v)} m/s`, { anchor: "middle", size: 18, c, bold: true }); }
    });
  };
  row(0, "Before", u1, u2, 200); row(230, "After", v1, v2, stuck ? 0 : 150);
  return finish(p, { scale: "schematic", note: `Right is positive. Total momentum is the same before and after: ${fmt(pB)} kg·m/s.${stuck ? " The objects stick and move together." : ""}`, facts: { type, v1_after: Number(fmt(v1, 3)), v2_after: Number(fmt(v2, 3)), momentum_before: Number(fmt(pB, 3)), momentum_after: Number(fmt(m1 * v1 + m2 * v2, 3)), kinetic_energy_before_J: Number(fmt(keB, 3)), kinetic_energy_after_J: Number(fmt(keA, 3)), kinetic_energy_lost_J: Number(fmt(Math.max(0, keB - keA), 3)) } });
}
function torque(spec) {
  const fs = list(spec.forces).map((f, i) => ({ x: num(f?.position), mag: num(f?.magnitude), up: /^up/.test(word(f?.direction)), dir: word(f?.direction), label: String(f?.label || `F${i + 1}`) }));
  need(fs.length >= 1 && fs.length <= 5, "Give between 1 and 5 forces, each with a position (metres from the pivot: right is positive, left is negative), a magnitude and a direction (up or down).");
  fs.forEach((f) => { need(Number.isFinite(f.x) && f.mag > 0, `${f.label} needs a position and a magnitude above 0.`); need(f.dir === "up" || f.dir === "down", `${f.label}: direction must be "up" or "down" (forces at right angles to the beam).`); });
  need(new Set(fs.map((f) => `${f.x}|${f.up}`)).size === fs.length, "Two forces are at the same place in the same direction: add them into one.");
  fs.forEach((f) => { f.t = f.x * (f.up ? 1 : -1) * f.mag; });
  const net = fs.reduce((t, f) => t + f.t, 0), scale = Math.max(...fs.map((f) => Math.abs(f.t)), 1e-9), balanced = Math.abs(net) < 1e-6 * scale + 1e-9;
  if (spec.balanced === true || spec.balanced === "true") need(balanced, `The beam does not balance: the net torque about the pivot is ${fmt(net)} N·m (${net > 0 ? "anticlockwise" : "clockwise"}), not zero.`);
  const far = Math.max(...fs.map((f) => Math.abs(f.x)), 0.5), k = 240 / far, big = Math.max(...fs.map((f) => f.mag)), p = pen(), u = spec.unit || "N";
  p.line([[-far * k - 30, -9], [far * k + 30, -9], [far * k + 30, 9], [-far * k - 30, 9]], { close: true, fill: "#e6d2b0", op: 1, w: 2.5 });
  p.line([[0, 9], [-30, 62], [30, 62]], { close: true, fill: "#9a98ab", op: 0.9, w: 2.5 }); p.text(0, 86, "pivot", { anchor: "middle", size: 17, c: "#6b6880" });
  fs.forEach((f, i) => {
    const x = f.x * k, len = 50 + 80 * (f.mag / big), c = ["red", "blue", "green", "purple", "orange"][i];
    if (f.up) p.arrow(x, 9 + len, x, 11, { c, w: 4.5 }); else p.arrow(x, -9 - len, x, -11, { c, w: 4.5 });
    p.text(x, f.up ? 9 + len + 24 : -9 - len - 10, `${f.label} = ${fmt(f.mag)} ${u}`, { anchor: "middle", size: 19, c, bold: true, of: [x, f.up ? 9 + len : -9 - len], group: "force" });
    // How far from the pivot, written at the beam on the side the arrow isn't.
    p.line([[x, -9], [x, 9]], { w: 2, c });
    if (Math.abs(f.x) > 1e-9) p.text(x, f.up ? -18 : 32, `${fmt(Math.abs(f.x))} m ${f.x < 0 ? "left" : "right"}`, { anchor: "middle", size: 16, c: "#4a4860" });
  });
  return finish(p, { scale: "schematic", note: "Torque = force × distance from the pivot. Anticlockwise is positive.", facts: { torques_Nm: fs.map((f) => ({ force: f.label, torque: Number(fmt(f.t, 3)), turns: f.t > 0 ? "anticlockwise" : f.t < 0 ? "clockwise" : "no turning effect (it acts at the pivot)" })), net_torque_Nm: Number(fmt(net, 3)), balanced, turns: balanced ? "it stays level" : net > 0 ? "anticlockwise" : "clockwise" } });
}
function electricField(spec) {
  const kind = word(spec.arrangement), p = pen();
  if (kind === "parallel_plates") {
    p.line([[-200, -120], [200, -120]], { w: 7, c: "red" }); p.line([[-200, 120], [200, 120]], { w: 7, c: "blue" });
    for (let x = -160; x <= 160; x += 64) { p.arrow(x, -112, x, 0, { c: "#3b62b8", w: 2.2, head: 10 }); p.line([[x, 0], [x, 112]], { c: "#3b62b8", w: 2.2 }); p.line([[x, -112], [x, 112]], { w: 0, bg: true, flow: 1 }); p.text(x - 32, -134, "+", { anchor: "middle", c: "red", bold: true, free: true }); p.text(x - 32, 148, "−", { anchor: "middle", c: "blue", bold: true, free: true }); }
    return finish(p, { scale: "schematic", note: "Between the plates the field is uniform: evenly spaced, parallel lines from + to −.", facts: { direction: "from the positive plate to the negative plate", field: "uniform between the plates (same strength and direction everywhere)", strength: "E = V/d" } });
  }
  const SETS = { positive: [[0, 0, 1]], negative: [[0, 0, -1]], dipole: [[-95, 0, 1], [95, 0, -1]], two_positive: [[-95, 0, 1], [95, 0, 1]], two_negative: [[-95, 0, -1], [95, 0, -1]] };
  const qs = SETS[kind];
  need(qs, 'arrangement must be "positive", "negative", "dipole" (one + and one −), "two_positive", "two_negative" or "parallel_plates".');
  const E = (x, y) => { let ex = 0, ey = 0; for (const [qx, qy, q] of qs) { const dx = x - qx, dy = y - qy, r3 = Math.hypot(dx, dy) ** 3 || 1e-9; ex += (q * dx) / r3; ey += (q * dy) / r3; } const L = Math.hypot(ex, ey) || 1e-12; return [ex / L, ey / L]; };
  const anyPos = qs.some((q) => q[2] > 0), N = qs.length === 1 ? 12 : 10;
  for (const [qx, qy, q] of qs) {
    if (anyPos && q < 0) continue; // lines that start on a + end here
    for (let i = 0; i < N; i++) {
      const a = rad(((i + 0.5) * 360) / N); let x = qx + 20 * Math.cos(a), y = qy + 20 * Math.sin(a); const path = [[x, y]], dir = q > 0 ? 1 : -1;
      for (let s = 0; s < 500; s++) { const [ex, ey] = E(x, y); x += dir * ex * 3; y += dir * ey * 3; if (Math.abs(x) > 250 || Math.abs(y) > 180) break; path.push([x, y]); if (qs.some(([ox, oy]) => (ox !== qx || oy !== qy) && Math.hypot(x - ox, y - oy) < 20)) break; }
      if (path.length < 8) continue;
      p.line(path, { c: "#3b62b8", w: 2 });
      p.line(path, { w: 0, bg: true, flow: dir }); // dots move the way the field points
      const m = Math.min(path.length - 2, Math.max(4, Math.floor(path.length * 0.4))), [a1, a2] = dir > 0 ? [path[m - 3], path[m]] : [path[m], path[m - 3]];
      p.arrow(a1[0], a1[1], a2[0], a2[1], { c: "#3b62b8", w: 2, head: 10 });
    }
  }
  for (const [qx, qy, q] of qs) { p.circle(qx, qy, 18, { fill: q > 0 ? "#f6c9c9" : "#c9d8f0", op: 1, w: 3 }); p.text(qx, qy + 9, q > 0 ? "+" : "−", { anchor: "middle", bold: true, size: 26, free: true }); }
  const says = { positive: "straight out from the positive charge in every direction", negative: "straight in towards the negative charge from every direction", dipole: "out of the positive charge and round into the negative one", two_positive: "out of both charges, bending away from each other; there is a point of zero field midway between them", two_negative: "into both charges, bending away from each other between them; there is a point of zero field midway between them" };
  return finish(p, { scale: "schematic", note: "Field lines show the force on a small positive test charge: away from +, towards −. Closer lines mean a stronger field. Lines never cross.", facts: { arrangement: kind, lines_run: says[kind] } });
}
function interference(spec) {
  const lam = num(spec.wavelength_nm), d = num(spec.slit_separation_mm), L = num(spec.screen_distance_m);
  need(lam >= 100 && lam <= 2000, "Give wavelength_nm (visible light is about 400 to 700 nm)."); need(d > 0 && L > 0, "Give slit_separation_mm and screen_distance_m.");
  need((lam * 1e-9) / (d * 1e-3) < 0.05, "With slits that close together the small-angle formula Δx = λL/d is not accurate enough to draw. Use a larger slit separation.");
  const dx = (lam * 1e-9 * L) / (d * 1e-3) * 1000, p = pen(), s = 46, sx = -230, scr = 190;
  for (const [y0, y1] of [[-190, -22], [-10, 10], [22, 190]]) p.line([[sx, y0], [sx, y1]], { w: 6 });
  p.line([[scr, -190], [scr, 190]], { w: 4 });
  p.line([[sx, -16], [scr, -s]], { w: 1.4, c: "#d9781f" }); p.line([[sx, 16], [scr, -s]], { w: 1.4, c: "#d9781f" });
  p.line(Array.from({ length: 121 }, (_, i) => { const y = -180 + i * 3; return [scr + 12 + 60 * Math.cos((Math.PI * y) / s) ** 2, y]; }), { w: 2.5, c: "orange" });
  for (let m = -3; m <= 3; m++) { p.line([[scr - 8, -m * s], [scr + 8, -m * s]], { w: 3, c: "orange" }); p.text(scr + 84, -m * s + 6, m === 0 ? "m = 0: the centre" : `m = ${minus(m)}: ${minus(m * dx, 3)} mm`, { size: 17, c: "#4a4860", free: true }); }
  p.text(sx, -204, "two slits", { anchor: "middle", size: 17 }); p.text(scr, -204, "screen", { anchor: "middle", size: 17 }); p.text(sx - 12, 6, `d = ${fmt(d, 3)} mm`, { anchor: "end", size: 17 });
  p.arrow(sx, 214, scr, 214, { w: 1.6, c: "#6b6880", both: true, head: 8 }); p.text((sx + scr) / 2, 236, `L = ${fmt(L, 3)} m`, { anchor: "middle", size: 17, c: "#6b6880" });
  return finish(p, { scale: "schematic", note: "Bright fringes are where the two waves arrive in step (path difference = mλ). The orange curve shows brightness.", facts: { fringe_spacing_mm: Number(fmt(dx, 4)), formula: "Δx = λL/d", bright_fringes_at_mm: [0, 1, 2, 3].map((m) => Number(fmt(m * dx, 4))), first_dark_fringe_mm: Number(fmt(dx / 2, 4)) } });
}

/* ----- Chemistry ----- */
const SYM = "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og".split(" ");
const zOf = (s) => { const t = String(s || "").trim(), i = SYM.findIndex((x) => x.toLowerCase() === t.toLowerCase()); return i + 1; };
function orbitals(spec) {
  const Z = zOf(spec.element);
  need(Z >= 1 && Z <= 36, "Orbital diagrams are drawn for the first 36 elements (hydrogen to krypton). Give the element's symbol.");
  const order = ["1s", "2s", "2p", "3s", "3p", "4s", "3d", "4p"], size = { s: 1, p: 3, d: 5 }, fill = {};
  let left = Z; for (const o of order) { const c = Math.min(left, size[o[1]] * 2); fill[o] = c; left -= c; }
  const special = Z === 24 || Z === 29; if (special) { fill["4s"] = 1; fill["3d"] += 1; }
  const used = order.filter((o) => fill[o] > 0), p = pen(), bw = 40;
  used.forEach((o, row) => {
    const y = -row * 58, n = size[o[1]];
    p.text(-16, y + 8, o, { anchor: "end", size: 20, bold: true, free: true });
    for (let b = 0; b < n; b++) {
      const x = b * (bw + 6); p.line([[x, y - 18], [x + bw, y - 18], [x + bw, y + 18], [x, y + 18]], { close: true, w: 1.8 });
      const e = fill[o], up = b < Math.min(e, n), down = e > n && b < e - n; // one in each box first (Hund's rule), then pair up
      if (up) p.arrow(x + 14, y + 13, x + 14, y - 13, { c: "red", w: 2.4, head: 8 });
      if (down) p.arrow(x + 26, y - 13, x + 26, y + 13, { c: "blue", w: 2.4, head: 8 });
    }
  });
  p.arrow(-78, 20, -78, -(used.length - 1) * 58 - 20, { w: 1.8, c: "#6b6880", head: 9 }); p.text(-88, -((used.length - 1) * 58) / 2, "energy", { anchor: "end", size: 16, c: "#6b6880" });
  const written = [...used].sort((a, b) => a[0] - b[0] || "spd".indexOf(a[1]) - "spd".indexOf(b[1])).map((o) => `${o}${sup(fill[o])}`).join(" ");
  const unpaired = used.reduce((t, o) => { const n = size[o[1]], e = fill[o]; return t + (e <= n ? e : 2 * n - e); }, 0);
  p.text(0, 56, `${SYM[Z - 1]} (${Z} electrons): ${written}`, { size: 19, bold: true });
  return finish(p, { scale: "model", note: `Lower rows fill first. Within a sublevel each box gets one electron before any box gets two, and a pair has opposite spins.${special ? ` ${SYM[Z - 1]} is an exception: one electron moves from 4s to 3d, because a half-full or full 3d sublevel is more stable.` : ""}`, facts: { element: SYM[Z - 1], atomic_number: Z, configuration: written, unpaired_electrons: unpaired, filling_order: used.join(" → "), ...(special ? { exception: "4s¹ instead of 4s²" } : {}) } });
}
const placeOf = (Z) => {
  if (Z === 1) return [1, 1]; if (Z === 2) return [1, 18];
  if (Z <= 10) return [2, Z <= 4 ? Z - 2 : Z + 8]; if (Z <= 18) return [3, Z <= 12 ? Z - 10 : Z];
  if (Z <= 36) return [4, Z - 18]; if (Z <= 54) return [5, Z - 36];
  if (Z <= 56) return [6, Z - 54]; if (Z <= 71) return [9, Z - 57 + 3, 6]; if (Z <= 86) return [6, Z - 68];
  if (Z <= 88) return [7, Z - 86]; if (Z <= 103) return [10, Z - 89 + 3, 7]; return [7, Z - 100];
};
const NONMETAL = new Set([1, 6, 7, 8, 15, 16, 34, 9, 17, 35, 53, 2, 10, 18, 36, 54, 86]), METALLOID = new Set([5, 14, 32, 33, 51, 52, 85]);
const FAMILY = { alkali_metals: (Z, g) => g === 1 && Z !== 1, alkaline_earth_metals: (Z, g) => g === 2, transition_metals: (Z, g, row) => row <= 7 && g >= 3 && g <= 12, halogens: (Z, g) => g === 17, noble_gases: (Z, g) => g === 18, metalloids: (Z) => METALLOID.has(Z), nonmetals: (Z) => NONMETAL.has(Z), metals: (Z) => !NONMETAL.has(Z) && !METALLOID.has(Z), lanthanides: (Z) => Z >= 57 && Z <= 71, actinides: (Z) => Z >= 89 && Z <= 103 };
function periodicTable(spec) {
  const want = list(spec.highlight).length ? list(spec.highlight) : spec.highlight ? [spec.highlight] : [], fam = want.length === 1 && FAMILY[word(want[0])] ? word(want[0]) : null;
  const els = fam ? [] : want.map((s) => { const z = zOf(s); need(z > 0, `"${s}" is not an element symbol or a family. Families: ${Object.keys(FAMILY).join(", ")}.`); return z; });
  const grp = has(spec.group) ? num(spec.group) : null, per = has(spec.period) ? num(spec.period) : null;
  need(grp === null || (Number.isInteger(grp) && grp >= 1 && grp <= 18), "group must be a whole number from 1 to 18."); need(per === null || (Number.isInteger(per) && per >= 1 && per <= 7), "period must be a whole number from 1 to 7.");
  const p = pen(), cw = 36, ch = 40, lit = [];
  const upTo = word(spec.level) === "basic" ? 20 : 118; // a junior course works with the first 20 elements
  for (let Z = 1; Z <= upTo; Z++) {
    const [row, g, realPeriod] = placeOf(Z), period = realPeriod || row, group = realPeriod ? null : g, x = (g - 1) * cw, y = (row - 1) * ch + (row > 7 ? 14 : 0);
    const on = fam ? FAMILY[fam](Z, group, row) : els.includes(Z) || (grp !== null && group === grp) || (per !== null && period === per);
    if (on) lit.push(SYM[Z - 1]);
    p.line([[x, y], [x + cw, y], [x + cw, y + ch], [x, y + ch]], { close: true, w: 1.2, c: "#6b6880", fill: on ? "#ffd866" : NONMETAL.has(Z) ? "#cfe9c0" : METALLOID.has(Z) ? "#f6d6a8" : "#d6e2f5", op: on ? 1 : 0.75 });
    p.text(x + cw / 2, y + 30, SYM[Z - 1], { anchor: "middle", size: 15, bold: true, free: true, quiet: true, tick: true }); p.text(x + 3, y + 11, String(Z), { size: 8.5, c: "#4a4860", free: true, quiet: true, tick: true });
  }
  for (let g = 1; g <= 18; g++) p.text((g - 0.5) * cw, (g === 1 || g === 18 ? 0 : g === 2 || g >= 13 ? ch : 3 * ch) - 6, String(g), { anchor: "middle", size: 11, c: "#6b6880", free: true, quiet: true, tick: true });
  for (let r = 1; r <= (upTo === 118 ? 7 : 4); r++) p.text(-8, (r - 1) * ch + 26, String(r), { anchor: "end", size: 11, c: "#6b6880", free: true, quiet: true, tick: true });
  if (upTo === 118) p.text(2 * cw + cw / 2, 5 * ch + 25, "57–71", { anchor: "middle", size: 9, c: "#4a4860", free: true, quiet: true, tick: true }); if (upTo === 118) p.text(2 * cw + cw / 2, 6 * ch + 25, "89–103", { anchor: "middle", size: 9, c: "#4a4860", free: true, quiet: true, tick: true });
  [["#d6e2f5", "metals"], ["#f6d6a8", "metalloids"], ["#cfe9c0", "non-metals"], ...(lit.length ? [["#ffd866", "highlighted"]] : [])].forEach(([c, name], i) => { const x = 2 * cw + i * 130, y = (upTo === 118 ? 10 : 4) * ch + 32; p.line([[x, y], [x + 16, y], [x + 16, y + 16], [x, y + 16]], { close: true, w: 1.2, fill: c, op: 1 }); p.text(x + 22, y + 14, name, { size: 14, c: "#4a4860", free: true, quiet: true, tick: true }); });
  const facts = { rows: "periods 1 to 7 run across; groups 1 to 18 run down", highlighted: lit };
  if (els.length === 1 && !fam) { const Z = els[0], [row, g, rp] = placeOf(Z); Object.assign(facts, { element: SYM[Z - 1], atomic_number: Z, period: rp || row, group: rp ? "f-block (no group number)" : g, kind: NONMETAL.has(Z) ? "non-metal" : METALLOID.has(Z) ? "metalloid" : "metal", ...(!rp && (g <= 2 || g >= 13) ? { valence_electrons: Z === 2 ? 2 : g <= 2 ? g : g - 10 } : {}) }); }
  return finish(p, { scale: "schematic", note: "Group numbers are along the top, periods down the side. A few elements beside the staircase (such as polonium and astatine) are classed differently in different textbooks.", facts });
}
function titration(spec) {
  const Ca = num(spec.acid_concentration), Va = num(spec.acid_volume_ml), Cb = num(spec.base_concentration), weak = has(spec.ka), Ka = num(spec.ka);
  need(Ca > 0 && Va > 0 && Cb > 0, "Give acid_concentration and base_concentration (mol/L) and acid_volume_ml. The acid is in the flask; a strong base is added from the burette.");
  need(Ca <= 5 && Cb <= 5, "Use concentrations of 5 mol/L or less."); need(!weak || (Ka > 1e-12 && Ka < 1), "ka for a weak acid should be between 1e-12 and 1 (leave it out for a strong acid).");
  const Veq = (Ca * Va) / Cb, Kw = 1e-14;
  const pH = (Vb) => { const Na = (Cb * Vb) / (Va + Vb), Ct = (Ca * Va) / (Va + Vb); let lo = 0, hi = 14; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2, H = 10 ** -mid, f = H + Na - Kw / H - (weak ? (Ct * Ka) / (Ka + H) : Ct); if (f > 0) lo = mid; else hi = mid; } return (lo + hi) / 2; };
  const Vmax = 2 * Veq, W = 460, H = 320, X = (v) => (v / Vmax) * W, Y = (ph) => -(ph / 14) * H, p = pen(), vs = [];
  for (let i = 0; i <= 120; i++) vs.push((Vmax * i) / 120); for (let k = -30; k <= 30; k++) vs.push(Veq * (1 + (Math.sign(k) * 10 ** (-4 + Math.abs(k) / 10)) / 10));
  const curve = [...new Set(vs.filter((v) => v >= 0 && v <= Vmax))].sort((a, b) => a - b).map((v) => [X(v), Y(pH(v))]);
  p.line([[0, 0], [W, 0]], { w: 2.5 }); p.line([[0, 0], [0, -H]], { w: 2.5 });
  for (let ph = 0; ph <= 14; ph += 2) { p.line([[-6, Y(ph)], [0, Y(ph)]], { w: 2 }); p.text(-12, Y(ph) + 5, String(ph), { anchor: "end", size: 15, c: "#6b6880", free: true, quiet: true, tick: true }); if (ph) p.line([[0, Y(ph)], [W, Y(ph)]], { w: 1, c: "#dcd9e8", bg: true }); }
  for (let i = 0; i <= 4; i++) { const v = (Vmax * i) / 4; p.line([[X(v), 0], [X(v), 6]], { w: 2 }); p.text(X(v), 24, fmt(v, 1), { anchor: "middle", size: 15, c: "#6b6880", free: true, quiet: true, tick: true }); }
  p.text(W / 2, 52, "Volume of base added (mL)", { anchor: "middle", size: 17 }); p.text(-14, -H - 14, "pH", { anchor: "end", size: 18, bold: true });
  p.line(curve, { w: 3.5, c: "blue" });
  const pe = pH(Veq); p.line([[X(Veq), 0], [X(Veq), Y(pe)]], { w: 1.6, dash: "6 6", c: "red" }); p.dot(X(Veq), Y(pe), { c: "red" });
  p.text(X(Veq) + 14, Y(pe) + 6, `equivalence point: ${fmt(Veq)} mL, pH ${fmt(pe, 2)}`, { size: 17, c: "red", bold: true });
  if (weak) { p.dot(X(Veq / 2), Y(pH(Veq / 2)), { c: "green" }); p.text(X(Veq / 2) + 10, Y(pH(Veq / 2)) + 26, `half-way: pH = pKa = ${fmt(-Math.log10(Ka), 2)}`, { size: 16, c: "green", bold: true }); }
  return finish(p, { scale: "scale", note: weak ? "A weak acid with a strong base: the curve starts higher, has a buffer region, and the equivalence point is above pH 7." : "A strong acid with a strong base: the equivalence point is at pH 7.", facts: { equivalence_volume_ml: Number(fmt(Veq, 3)), ph_at_start: Number(fmt(pH(0), 2)), ph_at_equivalence: Number(fmt(pe, 2)), ...(weak ? { pKa: Number(fmt(-Math.log10(Ka), 2)), ph_at_half_equivalence: Number(fmt(pH(Veq / 2), 2)) } : {}), suitable_indicator: weak ? "phenolphthalein (changes around pH 8 to 10)" : "bromothymol blue or phenolphthalein" } });
}

/* ----- Biology ----- */
function meiosis() {
  const p = pen(), R = 64, gap = 190, red = "#cf3434", blue = "#1f5fbf";
  const X = (x, y, len, col) => { p.line([[x - 5, y - len], [x + 5, y + len]], { w: 3.6, c: col }); p.line([[x + 5, y - len], [x - 5, y + len]], { w: 3.6, c: col }); };
  const I = (x, y, len, col) => p.line([[x, y - len], [x, y + len]], { w: 3.6, c: col });
  const poles = (cx, cy, r) => { for (const d of [-1, 1]) p.circle(cx + d * (r - 9), cy, 3.5, { fill: "#2b2a3a", op: 1, w: 0.5 }); };
  const steps = [
    ["Prophase I", "Matching pairs join up", (cx, cy) => { p.circle(cx, cy, R, { fill: "#fde3cf", op: 0.9, w: 3 }); p.circle(cx, cy, 46, { w: 2, dash: "6 6", fill: "#d9cdf0", op: 0.6 }); X(cx - 8, cy - 18, 13, red); X(cx + 8, cy - 18, 13, blue); X(cx - 8, cy + 22, 8, red); X(cx + 8, cy + 22, 8, blue); }],
    ["Metaphase I", "Pairs line up in the middle", (cx, cy) => { p.circle(cx, cy, R, { fill: "#fde3cf", op: 0.9, w: 3 }); poles(cx, cy, R); for (const [y, len] of [[-22, 13], [22, 8]]) { for (const d of [-1, 1]) p.line([[cx + d * (R - 9), cy], [cx + d * 11, cy + y]], { w: 1, c: "#9a98ab" }); X(cx - 11, cy + y, len, red); X(cx + 11, cy + y, len, blue); } }],
    ["Anaphase I", "Whole chromosomes separate", (cx, cy) => { p.circle(cx, cy, R, { fill: "#fde3cf", op: 0.9, w: 3 }); poles(cx, cy, R); X(cx - 32, cy - 22, 13, red); X(cx + 32, cy - 22, 13, blue); X(cx - 32, cy + 22, 8, blue); X(cx + 32, cy + 22, 8, red); }],
    ["Telophase I", "Two cells, each n = 2", (cx, cy) => { for (const d of [-1, 1]) p.circle(cx + d * 36, cy, 35, { fill: "#fde3cf", op: 0.9, w: 3 }); X(cx - 42, cy - 4, 12, red); X(cx - 28, cy + 6, 7, blue); X(cx + 30, cy - 4, 12, blue); X(cx + 44, cy + 6, 7, red); }],
    ["Anaphase II", "Chromatids separate", (cx, cy) => { for (const d of [-1, 1]) { p.circle(cx + d * 36, cy, 35, { fill: "#fde3cf", op: 0.9, w: 3 }); const [a, b] = d < 0 ? [red, blue] : [blue, red]; for (const v of [-1, 1]) { I(cx + d * 36 - 8, cy + v * 17, 8, a); I(cx + d * 36 + 8, cy + v * 17, 5, b); } } }],
    ["Four cells", "All different, each n = 2", (cx, cy) => { [[-34, -30, red, blue], [34, -30, red, blue], [-34, 30, blue, red], [34, 30, blue, red]].forEach(([x, y, a, b]) => { p.circle(cx + x, cy + y, 27, { fill: "#fde3cf", op: 0.9, w: 2.5 }); p.circle(cx + x, cy + y, 17, { fill: "#d9cdf0", op: 0.8, w: 1.5 }); I(cx + x - 5, cy + y, 9, a); I(cx + x + 6, cy + y, 5, b); }); }],
  ];
  steps.forEach(([name, note, draw], i) => {
    const cx = (i % 3) * gap, cy = Math.floor(i / 3) * 236;
    if (i % 3) p.arrow(cx - gap + R + 16, cy, cx - R - 16, cy, { w: 2.5, c: "#6b6880" });
    draw(cx, cy);
    p.text(cx, cy + R + 34, `${i + 1}. ${name}`, { anchor: "middle", bold: true, size: 21, free: true }); p.text(cx, cy + R + 58, note, { anchor: "middle", size: 16, c: "#6b6880", free: true });
  });
  return finish(p, { scale: "model", note: "A cell with 4 chromosomes (2n = 4); red came from one parent, blue from the other. Two divisions make four cells with half the chromosomes. Crossing over in prophase I, which swaps pieces between a pair, is not drawn.", facts: { order: ["prophase I", "metaphase I", "anaphase I", "telophase I", "prophase II", "metaphase II", "anaphase II", "telophase II"], shown: steps.map((s) => s[0]), divisions: 2, chromosome_number: "halves (2n → n)", daughter_cells: 4, identical: false, separates_in_meiosis_I: "homologous chromosomes", separates_in_meiosis_II: "sister chromatids", versus_mitosis: "mitosis: one division, two identical 2n cells" } });
}
const SYSTEMS = {
  digestive: { name: "Digestive system", chain: [["Mouth", "Teeth break food up; amylase in saliva starts on starch"], ["Esophagus", "Muscle waves (peristalsis) push food down"], ["Stomach", "Acid and pepsin start breaking down protein"], ["Small intestine", "Most digestion; nutrients absorbed into the blood"], ["Large intestine", "Water absorbed"], ["Rectum and anus", "Waste stored, then leaves the body"]], side: [["Liver", "makes bile", 3], ["Pancreas", "makes enzymes", 3]] },
  respiratory: { name: "Respiratory system", chain: [["Nose and mouth", "Air is warmed, moistened and filtered"], ["Pharynx and larynx", "Throat and voice box"], ["Trachea", "Windpipe, held open by rings of cartilage"], ["Bronchi", "One branch to each lung"], ["Bronchioles", "Smaller and smaller branches"], ["Alveoli", "Oxygen passes into the blood; carbon dioxide passes out"]], side: [["Diaphragm", "contracts: air in", 5]] },
  nervous: { name: "Nervous system: a reflex arc", chain: [["Stimulus", "For example, touching something hot"], ["Receptor", "Sense cells in the skin detect it"], ["Sensory neuron", "Carries the signal to the spinal cord"], ["Interneuron in the spinal cord", "Passes it straight on, without waiting for the brain"], ["Motor neuron", "Carries the signal out to a muscle"], ["Effector (muscle)", "Contracts: the hand pulls away"]], side: [["Brain", "is told afterwards", 3]] },
  endocrine: { name: "Endocrine system: controlling blood glucose", chain: [["Blood glucose rises", "For example, after a meal"], ["Pancreas (beta cells)", "Detects the rise and releases insulin into the blood"], ["Liver and muscle cells", "Take in glucose; the liver stores it as glycogen"], ["Blood glucose falls", "Back to normal, so less insulin is released: negative feedback"]], side: [["Glucagon", "does the opposite", 2]] },
  urinary: { name: "Urinary (excretory) system", chain: [["Renal arteries", "Bring blood to the kidneys"], ["Kidneys", "Nephrons filter the blood and make urine"], ["Ureters", "Carry urine to the bladder"], ["Bladder", "Stores urine"], ["Urethra", "Urine leaves the body"]], side: [] },
};
function bodySystem(spec) {
  const key = word(spec.system).replace(/_system$/, "").replace(/^excretory$/, "urinary"), S = SYSTEMS[key];
  need(S, `system must be "digestive", "respiratory", "urinary", "nervous" (a reflex arc) or "endocrine" (blood glucose control). The circulation has its own diagram: kind "circulation". Other systems are not drawn yet: explain them in words.`);
  const basic = word(spec.level) === "basic"; // a junior course: the order only, without the helper organs
  const p = pen(), bw = Math.max(210, ...S.chain.map((c) => c[0].length * 10.5 + 30)), bh = 46, gap = 80;
  S.chain.forEach(([name, does], i) => {
    const y = i * gap; boxed(p, 0, y, bw, bh, name, "#fde3cf");
    if (i) p.arrow(0, y - gap + bh / 2 + 2, 0, y - bh / 2 - 3, { w: 3, c: "#d9781f" });
    const lines = [""]; for (const w of does.split(" ")) { if ((lines[lines.length - 1] + " " + w).trim().length <= 32) lines[lines.length - 1] = (lines[lines.length - 1] + " " + w).trim(); else lines.push(w); }
    lines.forEach((t, k) => p.text(bw / 2 + 16, y + 6 + (k - (lines.length - 1) / 2) * 20, t, { size: 17, c: "#4a4860", free: true }));
  });
  (basic ? [] : S.side).forEach(([name, does, to], i) => { const y = to * gap - 34 + i * 68, x = -bw / 2 - 150; boxed(p, x, y, 150, 40, name, "#cfe9c0", 17); p.text(x, y + 38, does, { anchor: "middle", size: 14, c: "#4a4860", free: true }); p.arrow(x + 77, y, -bw / 2 - 4, to * gap + (i ? 10 : -10), { w: 2.2, c: "#3f8f3f", dash: "7 5" }); });
  return finish(p, { scale: "schematic", note: `${S.name}: the order things pass through, not a drawing of the body.`, facts: { system: S.name, order: S.chain.map((c) => c[0]), jobs: Object.fromEntries(S.chain.map(([n, d]) => [n, d])), ...(S.side.length && !basic ? { helpers: S.side.map(([n, d, to]) => `${n} ${d} (acts at the ${S.chain[to][0].toLowerCase()})`) } : {}) } });
}
const PROCESSES = {
  photosynthesis: { equation: "6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂", where: "in the chloroplast", stages: [{ name: "Light reactions", at: "thylakoid membranes", ins: ["light", "H₂O"], outs: ["O₂"] }, { name: "Calvin cycle", at: "stroma", ins: ["CO₂"], outs: ["glucose"] }], links: ["ATP + NADPH"], back: "ADP + NADP⁺ go back" },
  cellular_respiration: { equation: "C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + energy (ATP)", where: "starts in the cytoplasm, finishes in the mitochondrion", stages: [{ name: "Glycolysis", at: "cytoplasm", ins: ["glucose"], outs: ["2 ATP"] }, { name: "Krebs cycle", at: "mitochondrial matrix", ins: [], outs: ["CO₂", "2 ATP"] }, { name: "Electron transport", at: "inner membrane", ins: ["O₂"], outs: ["H₂O", "most of the ATP"] }], links: ["pyruvate", "NADH + FADH₂"], back: "" },
};
// The Grade 12 course names every stage: pyruvate oxidation is its own step, and the two halves of photosynthesis carry their full names.
const PROCESSES_12 = {
  photosynthesis: { stages: [{ name: "Light-dependent reactions", at: "thylakoid membranes", ins: ["light", "H₂O"], outs: ["O₂"] }, { name: "Light-independent reactions", at: "stroma: the Calvin cycle", ins: ["CO₂"], outs: ["G3P → glucose"] }], links: ["ATP + NADPH"], back: "ADP + NADP⁺ go back" },
  cellular_respiration: { stages: [{ name: "Glycolysis", at: "cytoplasm", ins: ["glucose"], outs: ["2 ATP"] }, { name: "Pyruvate oxidation", at: "mitochondrial matrix", ins: [], outs: ["CO₂"] }, { name: "Krebs cycle", at: "mitochondrial matrix", ins: [], outs: ["CO₂", "2 ATP"] }, { name: "Electron transport", at: "inner membrane", ins: ["O₂"], outs: ["H₂O", "most ATP"] }], links: ["pyruvate", "acetyl-CoA", "NADH + FADH₂"], back: "" },
};
function energyProcess(spec) {
  const key = word(spec.process).replace(/^respiration$|^aerobic_respiration$/, "cellular_respiration"), P0 = PROCESSES[key];
  need(P0, 'process must be "photosynthesis" or "cellular_respiration".');
  // A junior course sees one box: what goes in and what comes out. A senior one sees the stages.
  const senior = ["grade12", "grade_12", "senior", "12"].includes(word(spec.level));
  const P = word(spec.level) === "basic" ? { ...P0, stages: [{ name: key === "photosynthesis" ? "Photosynthesis" : "Cellular respiration", at: key === "photosynthesis" ? "chloroplast" : "mitochondrion", ins: key === "photosynthesis" ? ["light", "CO₂", "H₂O"] : ["glucose", "O₂"], outs: key === "photosynthesis" ? ["glucose", "O₂"] : ["CO₂", "H₂O", "ATP"] }], links: [], back: "" } : senior ? { ...P0, ...PROCESSES_12[key] } : P0;
  const n = P.stages.length, p = pen(), bw = senior ? (n > 2 ? 214 : 256) : n > 2 ? 186 : n === 1 ? 300 : 200, bh = 76, gap = n > 2 ? 112 : 150;
  p.text(((n - 1) * (bw + gap)) / 2, -150, P.equation, { anchor: "middle", size: 23, bold: true });
  P.stages.forEach((s, i) => {
    const x = i * (bw + gap);
    p.line(rrect(x - bw / 2, -bh / 2, bw, bh, 12), { close: true, fill: key === "photosynthesis" ? "#cfe9c0" : "#fde3cf", op: 0.9, w: 2.5 });
    p.text(x, -4, s.name, { anchor: "middle", size: senior ? 17 : 20, bold: true, free: true }); p.text(x, 20, `(${s.at})`, { anchor: "middle", size: 14, c: "#4a4860", free: true });
    s.ins.forEach((t, k) => { const ax = x + (k - (s.ins.length - 1) / 2) * 84; p.arrow(ax, -bh / 2 - 56, ax, -bh / 2 - 4, { w: 3, c: "#1f5fbf" }); p.text(ax, -bh / 2 - 64, t, { anchor: "middle", size: 18, c: "#1f5fbf", bold: true, free: true }); });
    s.outs.forEach((t, k) => { const ax = x + (k - (s.outs.length - 1) / 2) * 104; p.arrow(ax, bh / 2 + 4, ax, bh / 2 + 56, { w: 3, c: "#cf3434" }); p.text(ax, bh / 2 + 78, t, { anchor: "middle", size: 18, c: "#cf3434", bold: true, free: true }); });
    if (i) { p.arrow(x - bw / 2 - gap + 6, -8, x - bw / 2 - 6, -8, { w: 3, c: "#6a3fb0" }); p.text(x - bw / 2 - gap / 2, -18, P.links[i - 1], { anchor: "middle", size: n > 2 ? 13 : 15, c: "#6a3fb0", bold: true, free: true }); if (P.back) { p.arrow(x - bw / 2 - 6, 18, x - bw / 2 - gap + 6, 18, { w: 2, c: "#9a98ab", dash: "6 5" }); p.text(x - bw / 2 - gap / 2, 38, P.back, { anchor: "middle", size: 12.5, c: "#6b6880", free: true }); } }
  });
  return finish(p, { scale: "schematic", note: `Blue arrows go in, red arrows come out. It happens ${P.where}.${key === "cellular_respiration" ? " The total ATP per glucose is given as about 30 to 38, depending on the textbook." : ""}${senior && key === "cellular_respiration" ? " NADH made in glycolysis and pyruvate oxidation also feeds the electron transport chain, where most of the ATP is made by chemiosmosis." : ""}`, facts: { process: key.replace("_", " "), equation: P.equation, where: P.where, stages: P.stages.map((s) => ({ stage: s.name, where: s.at, takes_in: s.ins, gives_out: s.outs })), opposite_of: key === "photosynthesis" ? "cellular respiration (its equation runs the other way)" : "photosynthesis (its equation runs the other way)" } });
}

for (const [name, subject, fn] of [["sector", "mathematics", sector], ["solid", "mathematics", solid], ["box_plot", "mathematics", boxPlot], ["collision", "physics", collision], ["torque", "physics", torque], ["electric_field", "physics", electricField], ["interference", "physics", interference], ["orbitals", "chemistry", orbitals], ["periodic_table", "chemistry", periodicTable], ["titration", "chemistry", titration], ["meiosis", "biology", meiosis], ["body_system", "biology", bodySystem], ["energy_process", "biology", energyProcess]]) diagrams._add(name, subject, fn);
})();

/* ======================================================================================
   THE LAST GAPS
   Histograms, scatter plots and circle theorems; diffraction gratings and thin films;
   skeletal formulas with rings.
   ====================================================================================== */
(() => {
const { pen, finish, fail, need, num, has, fmt, list, word, rad } = diagrams._kit;
const minus = (v, d = 2) => fmt(v, d).replace("-", "−");
const sub = (s) => String(s).replace(/\d/g, (c) => "₀₁₂₃₄₅₆₇₈₉"[c]);
const nice = (range, most) => { for (let e = -6; e < 9; e++) for (const m of [1, 2, 5]) if (range / (m * 10 ** e) <= most) return m * 10 ** e; return range; };
// axes for a plot to scale: returns the two functions that turn a value into a place on the page
function axes(p, x0, x1, y0, y1, W, H, xl, yl) {
  const X = (v) => ((v - x0) / (x1 - x0)) * W, Y = (v) => -((v - y0) / (y1 - y0)) * H, sx = nice(x1 - x0, 8), sy = nice(y1 - y0, 7);
  p.line([[0, 0], [W, 0]], { w: 2.5 }); p.line([[0, 0], [0, -H]], { w: 2.5 });
  for (let k = Math.ceil(x0 / sx - 1e-9); k * sx <= x1 + sx * 1e-6; k++) { const v = k * sx; p.line([[X(v), 0], [X(v), 6]], { w: 2 }); p.text(X(v), 24, minus(v, 6), { anchor: "middle", size: 15, c: "#6b6880", free: true, quiet: true, tick: true }); }
  for (let k = Math.ceil(y0 / sy - 1e-9); k * sy <= y1 + sy * 1e-6; k++) { const v = k * sy; p.line([[-6, Y(v)], [0, Y(v)]], { w: 2 }); p.text(-12, Y(v) + 5, minus(v, 6), { anchor: "end", size: 15, c: "#6b6880", free: true, quiet: true, tick: true }); if (v > y0) p.line([[0, Y(v)], [W, Y(v)]], { w: 1, c: "#dcd9e8", bg: true }); }
  if (xl) p.text(W / 2, 52, String(xl).slice(0, 40), { anchor: "middle", size: 17, free: true }); if (yl) p.text(-8, -H - 16, String(yl).slice(0, 30), { size: 17, free: true });
  return { X, Y };
}
function histogram(spec) {
  const data = list(spec.data).map(num).sort((a, b) => a - b);
  need(data.length >= 4 && data.length <= 200 && data.every(Number.isFinite), "Give between 4 and 200 numbers in data.");
  const lo = data[0], hi = data[data.length - 1]; need(hi > lo, "All the values are the same, so there is nothing to group.");
  const w = has(spec.bin_width) ? num(spec.bin_width) : nice(hi - lo, 7); need(w > 0, "bin_width must be more than 0.");
  const start = has(spec.bin_start) ? num(spec.bin_start) : Math.floor(lo / w) * w; need(start <= lo, `bin_start must be at or below the smallest value (${lo}).`);
  const n = Math.floor((hi - start) / w + 1e-9) + 1; need(n >= 2 && n <= 14, `That gives ${n} bars. Choose a bin_width that gives between 2 and 14.`);
  const counts = Array(n).fill(0); for (const v of data) counts[Math.min(n - 1, Math.floor((v - start) / w + 1e-9))]++;
  const top = Math.max(...counts), p = pen(), { X, Y } = axes(p, start, start + n * w, 0, Math.ceil(top * 1.1), 480, 300, spec.x_label || "value", "frequency");
  counts.forEach((c, i) => { if (c) p.line([[X(start + i * w), 0], [X(start + (i + 1) * w), 0], [X(start + (i + 1) * w), Y(c)], [X(start + i * w), Y(c)]], { close: true, fill: "#bcd6f2", op: 0.85, w: 2.2 }); if (c) p.text(X(start + (i + 0.5) * w), Y(c) - 8, String(c), { anchor: "middle", size: 16, bold: true, free: true }); });
  const modal = counts.indexOf(top);
  return finish(p, { scale: "scale", note: `Each bar counts the values from its left edge up to, but not including, its right edge. Bars touch because the data is continuous.`, facts: { count: data.length, bin_width: w, classes: counts.map((c, i) => ({ from: Number(fmt(start + i * w, 6)), to: Number(fmt(start + (i + 1) * w, 6)), frequency: c })), modal_class: `${fmt(start + modal * w, 6)} to ${fmt(start + (modal + 1) * w, 6)}`, mean: Number(fmt(data.reduce((t, v) => t + v, 0) / data.length, 3)) } });
}
function scatter(spec) {
  const pts = list(spec.points).map((q) => [num(q?.x), num(q?.y)]);
  need(pts.length >= 3 && pts.length <= 60 && pts.every((q) => q.every(Number.isFinite)), "Give between 3 and 60 points, each with x and y.");
  const n = pts.length, mx = pts.reduce((t, q) => t + q[0], 0) / n, my = pts.reduce((t, q) => t + q[1], 0) / n, sxx = pts.reduce((t, q) => t + (q[0] - mx) ** 2, 0), syy = pts.reduce((t, q) => t + (q[1] - my) ** 2, 0), sxy = pts.reduce((t, q) => t + (q[0] - mx) * (q[1] - my), 0);
  need(sxx > 0, "Every point has the same x, so no line of best fit can be drawn.");
  const m = sxy / sxx, b = my - m * mx, r = syy > 0 ? sxy / Math.sqrt(sxx * syy) : 0;
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), pad = (a, z) => { const s = nice(z - a || 1, 8); return [Math.floor(a / s) * s, Math.ceil(z / s + 1e-9) * s || s]; };
  const [x0, x1] = pad(Math.min(...xs), Math.max(...xs)); let [y0, y1] = pad(Math.min(...ys), Math.max(...ys)); if (y1 === y0) y1 = y0 + 1;
  const p = pen(), { X, Y } = axes(p, x0, x1, y0, y1, 460, 320, spec.x_label || "x", spec.y_label || "y");
  // the line, cut to the plot
  const cut = [[x0, m * x0 + b], [x1, m * x1 + b]].map(([x, y]) => (y > y1 && m ? [(y1 - b) / m, y1] : y < y0 && m ? [(y0 - b) / m, y0] : [x, y]));
  if (syy > 0) p.line(cut.map(([x, y]) => [X(x), Y(y)]), { w: 2.5, c: "red", dash: Math.abs(r) < 0.3 ? "8 6" : undefined });
  pts.forEach(([x, y]) => p.circle(X(x), Y(y), 5.5, { fill: "#1f5fbf", op: 1, w: 1.2 }));
  p.text(X(x1), -338, `line of best fit: y = ${minus(m, 3)}x ${b < 0 ? "−" : "+"} ${fmt(Math.abs(b), 3)}`, { anchor: "end", size: 17, c: "red", bold: true, free: true });
  const a = Math.abs(r), strength = a >= 0.8 ? "strong" : a >= 0.5 ? "moderate" : a >= 0.3 ? "weak" : "little or no";
  return finish(p, { scale: "scale", note: `r = ${minus(r, 3)}: ${strength} ${a >= 0.3 ? (r > 0 ? "positive " : "negative ") : ""}linear correlation. A correlation does not show that one thing causes the other.`, facts: { points: n, slope: Number(fmt(m, 4)), y_intercept: Number(fmt(b, 4)), r: Number(fmt(r, 3)), r_squared: Number(fmt(r * r, 3)), correlation: `${strength}${a >= 0.3 ? (r > 0 ? " positive" : " negative") : ""}`, method: "least squares" } });
}
function circleTheorem(spec) {
  const th = word(spec.theorem), R = 160, p = pen(), on = (a) => p.P(0, 0, R, a);
  const ang = (V, A, B) => { const u = [A[0] - V[0], A[1] - V[1]], v = [B[0] - V[0], B[1] - V[1]]; return (Math.acos((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))) * 180) / Math.PI; };
  const dirOf = (V, A) => (Math.atan2(-(A[1] - V[1]), A[0] - V[0]) * 180) / Math.PI;
  const mark = (V, A, B, c, name) => { const a0 = dirOf(V, A), a1 = dirOf(V, B); let d = ((a1 - a0 + 540) % 360) - 180; const v = ang(V, A, B); if (Math.abs(v - 90) < 1e-6) { const s = 16, u = p.P(V[0], V[1], s, a0), w = p.P(V[0], V[1], s, a0 + d), m = [u[0] + w[0] - V[0], u[1] + w[1] - V[1]]; p.line([u, m, w], { w: 2, c }); } else p.arc(V[0], V[1], 30, a0, a0 + d, { w: 2, c }); const [x, y] = p.P(V[0], V[1], 54, a0 + d / 2); p.text(x, y + 6, `${fmt(v, 1)}°`, { anchor: "middle", size: 19, c, bold: true, of: V, group: "angle" }); return v; };
  const dotAt = (P, name, out = 20) => { p.dot(P[0], P[1]); const L = Math.hypot(P[0], P[1]) || 1; p.text(P[0] + (P[0] / L) * out, P[1] + (P[1] / L) * out + 7, name, { anchor: "middle", size: 20, bold: true }); };
  p.circle(0, 0, R, { w: 2.5 }); p.dot(0, 0); p.text(-14, -8, "O", { size: 18, anchor: "end" });
  let facts, note;
  if (th === "central_angle") {
    const t = has(spec.angle_deg) ? num(spec.angle_deg) : 35; need(t >= 15 && t <= 80, "angle_deg is the angle at the circumference: use a value from 15° to 80°.");
    const A = on(-90 - t), B = on(-90 + t), P = on(90 + 12);
    p.line([A, P, B], { w: 3, c: "blue" }); p.line([A, [0, 0], B], { w: 3, c: "red" }); const i = mark(P, A, B, "blue"), c = mark([0, 0], A, B, "red"); dotAt(A, "A"); dotAt(B, "B"); dotAt(P, "P");
    facts = { angle_at_circumference: Number(fmt(i, 2)), angle_at_centre: Number(fmt(c, 2)) }; note = "The angle at the centre is twice the angle at the circumference standing on the same arc.";
  } else if (th === "semicircle") {
    const a = has(spec.angle_deg) ? num(spec.angle_deg) : 60; need(a >= 20 && a <= 160, "angle_deg places P on the circle: use a value from 20° to 160°.");
    const A = on(180), B = on(0), P = on(a); p.line([A, B], { w: 3, c: "red" }); p.line([A, P, B], { w: 3, c: "blue" }); const v = mark(P, A, B, "blue"); mark(A, P, B, "#6b6880"); mark(B, A, P, "#6b6880"); dotAt(A, "A"); dotAt(B, "B"); dotAt(P, "P");
    facts = { angle_APB: Number(fmt(v, 2)), AB: "a diameter" }; note = "The angle in a semicircle is a right angle: any triangle drawn on a diameter with its third corner on the circle is right-angled there.";
  } else if (th === "same_segment") {
    const t = has(spec.angle_deg) ? num(spec.angle_deg) : 40; need(t >= 20 && t <= 75, "angle_deg is the angle at the circumference: use a value from 20° to 75°.");
    const A = on(-90 - t), B = on(-90 + t), P = on(125), Q = on(60); p.line([A, B], { w: 2, c: "#6b6880" }); p.line([A, P, B], { w: 3, c: "blue" }); p.line([A, Q, B], { w: 3, c: "green" }); const v1 = mark(P, A, B, "blue"), v2 = mark(Q, A, B, "green"); dotAt(A, "A"); dotAt(B, "B"); dotAt(P, "P"); dotAt(Q, "Q");
    facts = { angle_APB: Number(fmt(v1, 2)), angle_AQB: Number(fmt(v2, 2)) }; note = "Angles at the circumference standing on the same chord, on the same side of it, are equal.";
  } else if (th === "cyclic_quadrilateral") {
    const t = has(spec.angle_deg) ? num(spec.angle_deg) : 75; need(t >= 50 && t <= 125, "angle_deg is the angle at A: use a value from 50° to 125°.");
    const A = on(180), B = on(-t), C = on(18), D = on(t), q = [A, B, C, D]; p.line(q, { close: true, w: 3, c: "blue" });
    const v = q.map((V, i) => mark(V, q[(i + 3) % 4], q[(i + 1) % 4], i % 2 ? "green" : "red")); q.forEach((V, i) => dotAt(V, "ABCD"[i]));
    facts = { angles: { A: Number(fmt(v[0], 2)), B: Number(fmt(v[1], 2)), C: Number(fmt(v[2], 2)), D: Number(fmt(v[3], 2)) }, A_plus_C: Number(fmt(v[0] + v[2], 2)), B_plus_D: Number(fmt(v[1] + v[3], 2)) }; note = "Opposite angles of a quadrilateral with all four corners on a circle add to 180°.";
  } else if (th === "tangent") {
    const T = on(-40), d = [Math.sin(rad(-40)), Math.cos(rad(-40))], E = [T[0] + d[0] * 150, T[1] + d[1] * 150], F = [T[0] - d[0] * 150, T[1] - d[1] * 150];
    p.line([E, F], { w: 3, c: "blue" }); p.line([[0, 0], T], { w: 3, c: "red" }); const v = mark(T, [0, 0], E, "red"); dotAt(T, "T", 24);
    facts = { angle_between_radius_and_tangent: Number(fmt(v, 2)) }; note = "A tangent meets the radius at the point of contact at a right angle.";
  } else fail('theorem must be "central_angle", "semicircle", "same_segment", "cyclic_quadrilateral" or "tangent".');
  return finish(p, { scale: "scale", note, facts: { theorem: th.replace(/_/g, " "), ...facts, measured: "the angles are measured from the drawing itself" } });
}
function grating(spec) {
  const lam = num(spec.wavelength_nm), N = num(spec.lines_per_mm);
  need(lam >= 100 && lam <= 2000 && N > 0, "Give wavelength_nm and lines_per_mm.");
  const d = 1e6 / N, top = Math.floor(d / lam + 1e-9); need(top >= 1, `No bright orders besides the centre: the slit spacing (${fmt(d, 1)} nm) is smaller than the wavelength.`);
  const p = pen(), show = Math.min(top, 3), orders = [];
  p.line([[0, -150], [0, 150]], { w: 7 }); for (let y = -140; y <= 140; y += 14) p.line([[-4, y], [4, y]], { w: 2, c: "#fbfaf5" });
  p.arrow(-170, 0, -8, 0, { w: 3, c: "orange" }); p.text(-90, -14, "light in", { anchor: "middle", size: 17 });
  for (let m = -show; m <= show; m++) { const t = (Math.asin((m * lam) / d) * 180) / Math.PI; orders.push({ m, t }); const e = p.P(0, 0, 250, t); p.arrow(0, 0, e[0], e[1], { w: m ? 2.6 : 3.4, c: m ? "orange" : "red" }); const [x, y] = p.P(0, 0, 268, t); p.text(x, y + 6, m ? `m = ${minus(m)}: ${minus(t, 1)}°` : "m = 0: straight on", { size: 17, free: true }); }
  return finish(p, { scale: "angles", note: "Each bright beam is where light from every slit arrives in step: d sin θ = mλ.", facts: { slit_spacing_nm: Number(fmt(d, 2)), highest_order: top, angles_deg: orders.filter((o) => o.m >= 0).map((o) => ({ order: o.m, angle: Number(fmt(o.t, 2)) })), formula: "d sin θ = mλ, with d = 1 ÷ (lines per metre)" } });
}
function thinFilm(spec) {
  const n = num(spec.n_film), nb = has(spec.n_below) ? num(spec.n_below) : 1, lam = num(spec.wavelength_nm), t = num(spec.thickness_nm);
  need(n > 1 && nb >= 1 && n !== nb, "Give n_film (more than 1) and n_below (what the film sits on; 1 for air). They must differ."); need(lam >= 100 && lam <= 2000 && t > 0, "Give wavelength_nm (in air) and thickness_nm.");
  const flipTop = true, flipBottom = nb > n, flips = 1 + (flipBottom ? 1 : 0), path = (2 * n * t) / lam, eff = path + (flips === 1 ? 0.5 : 0), frac = eff - Math.floor(eff + 1e-9);
  const result = Math.abs(frac) < 0.02 || frac > 0.98 ? "constructive: the film looks bright in this colour" : Math.abs(frac - 0.5) < 0.02 ? "destructive: this colour is cancelled" : "in between: partly bright";
  const p = pen(), W = 420;
  p.line([[0, 0], [W, 0], [W, 90], [0, 90]], { close: true, fill: "#bcd6f2", op: 0.6, w: 2.5 }); p.line([[0, 90], [W, 90], [W, 170], [0, 170]], { close: true, fill: nb > 1 ? "#e6d2b0" : "#fbfaf5", op: 0.6, w: 1.5 });
  p.text(W - 10, -14, "air, n = 1", { anchor: "end", size: 16, c: "#6b6880", free: true }); p.text(W - 10, 52, `film, n = ${fmt(n, 3)}`, { anchor: "end", size: 16, free: true }); p.text(W - 10, 136, `below, n = ${fmt(nb, 3)}`, { anchor: "end", size: 16, c: "#6b6880", free: true });
  p.arrow(60, -130, 120, 0, { w: 3, c: "orange" }); p.arrow(120, 0, 180, -130, { w: 3, c: "red" }); p.line([[120, 0], [150, 90], [180, 0]], { w: 2.4, c: "orange" }); p.arrow(180, 0, 240, -130, { w: 3, c: "blue" });
  p.text(150, -146, "ray 1", { anchor: "middle", size: 16, c: "red", free: true }); p.text(250, -146, "ray 2", { anchor: "middle", size: 16, c: "blue", free: true });
  p.arrow(-26, 0, -26, 90, { w: 1.6, c: "#6b6880", both: true, head: 8 }); p.text(-36, 50, `${fmt(t, 1)} nm`, { anchor: "end", size: 16, c: "#6b6880" });
  p.text(20, 196, `Ray 1 flips at the top surface. Ray 2 ${flipBottom ? "also flips, at the bottom" : "does not flip at the bottom"}.`, { size: 16, free: true });
  const mins = flips === 1 ? { bright: lam / (4 * n), dark: lam / (2 * n) } : { bright: lam / (2 * n), dark: lam / (4 * n) };
  return finish(p, { scale: "schematic", note: "Light flips (a half-wavelength shift) when it reflects off something with a higher refractive index. Ray 2 also travels an extra 2 × thickness inside the film.", facts: { phase_flips: flips, extra_path_in_wavelengths: Number(fmt(path, 3)), result, thinnest_film_for_bright_nm: Number(fmt(mins.bright, 2)), thinnest_film_for_dark_nm: Number(fmt(mins.dark, 2)), condition_for_bright: flips === 1 ? "2nt = (m + ½)λ" : "2nt = mλ" } });
}
const GROUPS = { OH: { O: 1, H: 1, uses: 1 }, NH2: { N: 1, H: 2, uses: 1 }, F: { F: 1, uses: 1 }, CL: { Cl: 1, uses: 1 }, BR: { Br: 1, uses: 1 }, I: { I: 1, uses: 1 }, CH3: { C: 1, H: 3, uses: 1 }, "=O": { O: 1, uses: 2 }, COOH: { O: 2, H: 1, uses: 3 } };
const SHOW = { OH: "OH", NH2: "NH₂", F: "F", CL: "Cl", BR: "Br", I: "I", CH3: "CH₃", "=O": "O", COOH: "OH" };
function skeletal(spec) {
  const ring = word(spec.ring), p = pen(), L = 54;
  if (ring === "naphthalene") {
    const V = [[0, -30], [-52, -60], [-104, -30], [-104, 30], [-52, 60], [0, 30], [52, -60], [104, -30], [104, 30], [52, 60]], B = [[0, 1], [1, 2, 2], [2, 3], [3, 4, 2], [4, 5], [5, 0, 2], [0, 6], [6, 7, 2], [7, 8], [8, 9, 2], [9, 5]];
    need(!list(spec.groups).length, "Naphthalene is drawn without substituents.");
    for (const [a, b, o] of B) { p.line([V[a], V[b]], { w: 3 }); if (o === 2) { const cx = (V[a][0] + V[b][0]) / 2 > 1 ? 52 : (V[a][0] + V[b][0]) / 2 < -1 ? -52 : -52, m = (q) => [q[0] + (cx - q[0]) * 0.16, q[1] - q[1] * 0.16]; p.line([m(V[a]), m(V[b])], { w: 2.2 }); } }
    return finish(p, { scale: "schematic", note: "A skeletal formula: every corner is a carbon, and hydrogens on carbon are not drawn. Two benzene rings share one side.", facts: { formula: "C₁₀H₈", carbons: 10, hydrogens: 8, rings: 2, family: "aromatic hydrocarbon (two fused rings)", shared_carbons: 2 } });
  }
  const cyc = ring === "benzene" || ring === "cyclohexane"; need(!ring || ring === "none" || cyc, 'ring must be "benzene", "cyclohexane" or "naphthalene" (or leave it out for a chain).');
  const n = cyc ? 6 : num(spec.carbons); need(Number.isInteger(n) && n >= 2 && n <= 12, "Give carbons: the number of carbons in the main chain, from 2 to 12.");
  const order = Array(n).fill(1), nb = cyc ? n : n - 1; // order[i] is the bond from carbon i+1 to the next one
  const setB = (arr, o, what) => list(arr).map(num).forEach((k) => { need(Number.isInteger(k) && k >= 1 && k <= nb, `A ${what} bond at ${k} is not on this ${cyc ? "ring" : "chain"}: positions run from 1 to ${nb} (position k is the bond after carbon k).`); need(order[k - 1] === 1, `Two multiple bonds are given at position ${k}.`); order[k - 1] = o; });
  if (ring === "benzene") { need(!list(spec.double_bonds).length && !list(spec.triple_bonds).length, "Benzene's ring bonds are fixed: leave double_bonds out."); [0, 2, 4].forEach((i) => { order[i] = 2; }); }
  else { setB(spec.double_bonds, 2, "double"); setB(spec.triple_bonds, 3, "triple"); need(!cyc || !order.includes(3), "A six-membered ring can't hold a triple bond."); }
  const groups = list(spec.groups).map((g) => ({ at: num(g?.carbon), g: String(g?.group || "").toUpperCase().replace(/^O$|^C=O$|^OXO$/, "=O").replace(/^METHYL$/, "CH3").replace(/^HYDROXYL$/, "OH") }));
  groups.forEach((g) => { need(GROUPS[g.g], `"${g.g}" is not a group this draws. Use OH, NH2, F, Cl, Br, I, CH3, =O or COOH.`); need(Number.isInteger(g.at) && g.at >= 1 && g.at <= n, `There is no carbon ${g.at}: carbons are numbered 1 to ${n}.`); need(g.g !== "COOH" || (!cyc && (g.at === 1 || g.at === n)), "COOH turns an end carbon into a carboxylic acid: put it on carbon 1 or the last carbon of a chain."); });
  const used = Array.from({ length: n }, (_, i) => (cyc ? order[i] + order[(i + n - 1) % n] : (i < n - 1 ? order[i] : 0) + (i > 0 ? order[i - 1] : 0)) + groups.filter((g) => g.at === i + 1).reduce((t, g) => t + GROUPS[g.g].uses, 0));
  used.forEach((u, i) => need(u <= 4, `Carbon ${i + 1} would have ${u} bonds. Carbon makes exactly 4.`));
  const H = used.map((u) => 4 - u), count = { C: n, H: H.reduce((t, v) => t + v, 0) };
  for (const g of groups) for (const [el, k] of Object.entries(GROUPS[g.g])) if (el !== "uses") count[el] = (count[el] || 0) + k;
  const V = cyc ? Array.from({ length: n }, (_, i) => p.P(0, 0, 62, 90 - i * 60)) : Array.from({ length: n }, (_, i) => [i * L * 0.866, i % 2 ? -L / 2 : 0]);
  const C0 = cyc ? [0, 0] : [((n - 1) * L * 0.866) / 2, -L / 4];
  for (let i = 0; i < nb; i++) { const a = V[i], b = V[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let nx = -dy / len, ny = dx / len; if ((C0[0] - mid[0]) * nx + (C0[1] - mid[1]) * ny < 0) { nx = -nx; ny = -ny; } p.line([a, b], { w: 3 }); for (let k = 1; k < order[i]; k++) { const o = (order[i] === 3 ? (k === 1 ? 7 : -7) : 7), sh = order[i] === 3 ? 0 : 0.14; p.line([[a[0] + nx * o + dx * sh, a[1] + ny * o + dy * sh], [b[0] + nx * o - dx * sh, b[1] + ny * o - dy * sh]], { w: 2.2 }); } }
  const seen = {};
  for (const g of groups) {
    const i = g.at - 1, v = V[i], k = (seen[i] = (seen[i] || 0) + 1), outA = cyc ? 90 - i * 60 : i % 2 ? 90 : -90, parts = g.g === "COOH" ? [["=O", outA + (i === 0 ? 40 : -40)], ["OH", i === 0 ? 180 + (outA > 0 ? -30 : 30) : outA > 0 ? -30 : 30]] : [[g.g, outA + (k === 1 ? (groups.filter((q) => q.at === g.at).length > 1 ? -35 : 0) : 35) + (!cyc && k === 1 && groups.filter((q) => q.at === g.at).length === 1 && (i === 0 || i === n - 1) ? (i === 0 ? (outA > 0 ? 60 : -60) : (outA > 0 ? -60 : 60)) : 0)]];
    for (const [name, a] of parts) { const e = p.P(v[0], v[1], 40, a), t = p.P(v[0], v[1], 58, a); p.line([v, e], { w: 3 }); if (name === "=O") { const px = -Math.sin(rad(a)) * 6, py = -Math.cos(rad(a)) * 6; p.line([[v[0] + px, v[1] + py], [e[0] + px, e[1] + py]], { w: 2.2 }); } p.text(t[0], t[1] + 7, SHOW[name === "=O" ? "=O" : name === "OH" ? "OH" : g.g], { anchor: "middle", size: 21, bold: true, c: /O|OH/.test(name) ? "red" : name === "NH2" ? "blue" : name === "CH3" ? "black" : "green", free: true }); }
  }
  const formula = ["C", "H", "Br", "Cl", "F", "I", "N", "O"].filter((e) => count[e]).map((e) => `${e}${count[e] > 1 ? sub(count[e]) : ""}`).join("");
  const has2 = order.includes(2) && ring !== "benzene", gs = new Set(groups.map((g) => g.g)), carbonyl = groups.find((g) => g.g === "=O");
  const family = ring === "benzene" ? (groups.length ? "substituted benzene (aromatic)" : "aromatic hydrocarbon") : gs.has("COOH") ? "carboxylic acid" : carbonyl ? (!cyc && (carbonyl.at === 1 || carbonyl.at === n) ? "aldehyde" : "ketone") : gs.has("OH") ? "alcohol" : gs.has("NH2") ? "amine" : [...gs].some((g) => ["F", "CL", "BR", "I"].includes(g)) ? "haloalkane (alkyl halide)" : order.includes(3) ? "alkyne" : has2 ? "alkene" : cyc ? "cycloalkane" : "alkane";
  return finish(p, { scale: "schematic", note: "A skeletal formula: every corner and line end is a carbon, and hydrogens on carbon are not drawn. Carbons are numbered from the left (round a ring: clockwise from the top).", facts: { formula, family, hydrogens_on_each_carbon: H, carbons_in_main_chain: n, ...(ring === "benzene" ? { ring: "benzene (the three double bonds are shared round the ring)" } : {}) } });
}
for (const [name, subject, fn] of [["histogram", "mathematics", histogram], ["scatter_plot", "mathematics", scatter], ["circle_theorem", "mathematics", circleTheorem], ["diffraction_grating", "physics", grating], ["thin_film", "physics", thinFilm], ["skeletal", "chemistry", skeletal]]) diagrams._add(name, subject, fn);
})();

/* ======================================================================================
   ATLAS 2.0
   Function graphs with labelled curves, wave superposition in three panels, single-slit
   diffraction, and concept maps whose structure is checked for topics with no exact drawing.
   ====================================================================================== */
(() => {
const { pen, finish, fail, need, num, has, fmt, list, word, rad } = diagrams._kit;
const minus = (v, d = 2) => fmt(v, d).replace("-", "−");
const nice = (range, most) => { for (let e = -6; e < 9; e++) for (const m of [1, 2, 5]) if (range / (m * 10 ** e) <= most) return m * 10 ** e; return range; };
// 1.5708 → "π/2"; used for axis marks and answers so they read the way a student writes them
const piStr = (v) => { const q = v / Math.PI; for (const d of [1, 2, 3, 4, 6]) { const n = Math.round(q * d); if (Math.abs(q * d - n) < 1e-6) { if (n === 0) return "0"; const a = Math.abs(n), s = n < 0 ? "−" : ""; return `${s}${a === 1 ? "" : a}π${d === 1 ? "" : `/${d}`}`; } } return minus(v, 2); };
const rrect = (x, y, w, h, r) => { const pts = []; for (const [cx, cy, a0] of [[x + w - r, y + r, 0], [x + r, y + r, 90], [x + r, y + h - r, 180], [x + w - r, y + h - r, 270]]) for (let a = a0; a <= a0 + 90; a += 15) pts.push([cx + r * Math.cos((a * Math.PI) / 180), cy - r * Math.sin((a * Math.PI) / 180)]); return pts; };

function functionGraph(spec) {
  const art = globalThis.tutorArt;
  need(art?.compile, "The graphing engine isn't loaded. Explain in words.");
  const fns = list(spec.functions).map((f) => (typeof f === "string" ? { expression: f } : f)).filter((f) => f?.expression);
  need(fns.length >= 1 && fns.length <= 3, 'Give 1 to 3 functions, each with an expression in x such as "sin(x)" or "x^2 - 4".');
  const trig = fns.some((f) => /sin|cos|tan/.test(f.expression)), usePi = has(spec.pi_axis) ? spec.pi_axis === true || spec.pi_axis === "true" : trig;
  const x0 = has(spec.x_min) ? num(spec.x_min) : usePi ? -2 * Math.PI : -8, x1 = has(spec.x_max) ? num(spec.x_max) : usePi ? 2 * Math.PI : 8;
  need(x1 > x0, "x_max must be greater than x_min.");
  const N = 480, cols = ["blue", "red", "green"], compiled = fns.map((f, i) => { let fn; try { fn = art.compile(String(f.expression)); } catch (e) { fail(`"${f.expression}" could not be read as a function of x: ${String(e?.message || e).slice(0, 90)}`); } need(typeof fn === "function", `"${f.expression}" could not be read as a function of x.`); return { fn, expr: String(f.expression), label: String(f.label || `y = ${String(f.expression)}`).slice(0, 34), c: cols[i] }; });
  const xs = Array.from({ length: N + 1 }, (_, i) => x0 + ((x1 - x0) * i) / N);
  for (const c of compiled) { c.ys = xs.map((x) => { const y = c.fn(x); return Number.isFinite(y) ? y : NaN; }); need(c.ys.some(Number.isFinite), `"${c.expr}" has no values between x = ${fmt(x0)} and ${fmt(x1)}.`); }
  const all = compiled.flatMap((c) => c.ys.filter(Number.isFinite)).sort((a, b) => a - b);
  let y0 = has(spec.y_min) ? num(spec.y_min) : Math.max(all[0], all[Math.floor(all.length * 0.03)] - 1, -12), y1 = has(spec.y_max) ? num(spec.y_max) : Math.min(all[all.length - 1], all[Math.ceil(all.length * 0.97) - 1] + 1, 12);
  if (!(y1 > y0)) { y0 -= 1; y1 += 1; }
  const padY = (y1 - y0) * 0.08; if (!has(spec.y_min)) y0 = Math.min(y0 - padY, 0); if (!has(spec.y_max)) y1 = Math.max(y1 + padY, 0);
  const W = 560, H = 320, X = (x) => ((x - x0) / (x1 - x0)) * W, Y = (y) => -((y - y0) / (y1 - y0)) * H, p = pen();
  const sy = nice(y1 - y0, 7), sx = usePi ? [Math.PI / 6, Math.PI / 4, Math.PI / 2, Math.PI, 2 * Math.PI].find((s) => (x1 - x0) / s <= 9) || 2 * Math.PI : nice(x1 - x0, 9);
  const ax = x0 <= 0 && x1 >= 0 ? X(0) : 0, ay = y0 <= 0 && y1 >= 0 ? Y(0) : 0;
  for (let k = Math.ceil(x0 / sx - 1e-9); k * sx <= x1 + 1e-9; k++) { const v = k * sx; p.line([[X(v), 0], [X(v), -H]], { w: 1, c: "#dcd9e8", bg: true }); p.text(X(v), 24, usePi ? piStr(v) : minus(v, 6), { anchor: "middle", size: 15, c: "#6b6880", free: true, quiet: true, tick: true }); }
  for (let k = Math.ceil(y0 / sy - 1e-9); k * sy <= y1 + 1e-9; k++) { const v = k * sy; p.line([[0, Y(v)], [W, Y(v)]], { w: 1, c: "#dcd9e8", bg: true }); p.text(-10, Y(v) + 5, minus(v, 6), { anchor: "end", size: 15, c: "#6b6880", free: true, quiet: true, tick: true }); }
  p.line([[0, 0], [W, 0], [W, -H], [0, -H]], { close: true, w: 1.2, c: "#9a98ab", bg: true });
  p.arrow(0, ay, W + 16, ay, { w: 2, head: 10 }); p.arrow(ax, 0, ax, -H - 16, { w: 2, head: 10 }); p.text(W + 22, ay + 6, "x", { size: 18, free: true, quiet: true, tick: true }); p.text(ax + 8, -H - 14, "y", { size: 18, free: true, quiet: true, tick: true });
  const facts = [];
  compiled.forEach((c, i) => {
    const twin = compiled.slice(0, i).find((o) => c.ys.every((y, k) => (!Number.isFinite(y) && !Number.isFinite(o.ys[k])) || Math.abs(y - o.ys[k]) < 1e-6 * Math.max(1, Math.abs(y))));
    const jump = (y1 - y0) * 0.75; let run = [];
    const flush = () => { if (run.length > 1) p.line(run, { w: twin ? 3 : 3.5, c: c.c, dash: twin ? "12 9" : undefined }); run = []; };
    xs.forEach((x, k) => { const y = c.ys[k]; if (!Number.isFinite(y) || y < y0 - 1e-9 || y > y1 + 1e-9 || (k && Number.isFinite(c.ys[k - 1]) && Math.abs(y - c.ys[k - 1]) > jump)) { flush(); if (Number.isFinite(y) && y >= y0 && y <= y1) run.push([X(x), Y(y)]); return; } run.push([X(x), Y(y)]); });
    flush();
    // the label sits beside a high point of its own curve, a different one for each curve
    const inView = xs.map((x, k) => [x, c.ys[k]]).filter(([, y]) => Number.isFinite(y) && y >= y0 && y <= y1), from = Math.floor(inView.length * (0.12 + i * 0.3)), slice = inView.slice(from, from + Math.floor(inView.length * 0.25)), spot = (slice.length ? slice : inView).reduce((m, q) => (q[1] > m[1] ? q : m));
    p.text(X(spot[0]), Y(spot[1]) - 12, `${c.label}${twin ? " (same curve)" : ""}`, { anchor: "middle", size: 19, c: c.c, bold: true, of: [X(spot[0]), Y(spot[1])], group: "curve" });
    const zeros = []; for (let k = 1; k < xs.length && zeros.length < 60; k++) { const a = c.ys[k - 1], b = c.ys[k]; if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(b - a) > jump) continue; if (Math.abs(a) < 1e-12) zeros.push(xs[k - 1]); else if (a * b < 0) { let lo = xs[k - 1], hi = xs[k]; for (let t = 0; t < 50; t++) { const m = (lo + hi) / 2; if (c.fn(lo) * c.fn(m) <= 0) hi = m; else lo = m; } zeros.push((lo + hi) / 2); } }
    if (Math.abs(c.ys[N]) < 1e-9) zeros.push(x1);
    const uniq = zeros.filter((z, k) => k === 0 || Math.abs(z - zeros[k - 1]) > (x1 - x0) / 200).slice(0, 14);
    const fin = c.ys.filter(Number.isFinite), show = (v) => (usePi ? piStr(v) : Number(fmt(v, 3))), hi = Math.max(...fin), lo = Math.min(...fin), breaks = c.ys.some((y, k) => {
      if (k && k < N && !Number.isFinite(y)) return Math.abs(c.fn(xs[k] + 1e-7)) > 1e4; // the break sits exactly on a sample
      if (!k || !Number.isFinite(y) || !Number.isFinite(c.ys[k - 1]) || Math.abs(y - c.ys[k - 1]) <= jump) return false;
      // A steep curve (2^x) is not a broken one: zoom in on the jump, and if it closes up there was no break.
      let a = xs[k - 1], b = xs[k], fa = c.ys[k - 1], fb = y; const first = Math.abs(fb - fa);
      for (let t = 0; t < 40; t++) { const m = (a + b) / 2, fm = c.fn(m); if (!Number.isFinite(fm)) return true; if (Math.abs(fm - fa) > Math.abs(fb - fm)) { b = m; fb = fm; } else { a = m; fa = fm; } }
      return Math.abs(fb - fa) > first * 0.01;
    });
    facts.push({ function: c.label, ...(x0 <= 0 && x1 >= 0 && Number.isFinite(c.fn(0)) ? { y_intercept: Number(fmt(c.fn(0), 4)) } : {}), x_intercepts: uniq.map(show), highest_in_view: hi > y1 ? "rises beyond the top of the window" : Number(fmt(hi, 4)), lowest_in_view: lo < y0 ? "falls beyond the bottom of the window" : Number(fmt(lo, 4)), ...(breaks ? { breaks: "the curve has breaks (vertical asymptotes) where the function is undefined" } : {}), ...(twin ? { identical_to: twin.label } : {}) });
  });
  // ----- calculus and curve analysis, worked out from the first function -----
  const f = compiled[0].fn, more = {}, notes = [], hD = (x1 - x0) * 1e-5, h2 = (x1 - x0) * 1e-3, K = { free: true, quiet: true };
  const d1 = (x) => (f(x + hD) - f(x - hD)) / (2 * hD), d2 = (x) => (f(x + h2) - 2 * f(x) + f(x - h2)) / (h2 * h2);
  const val = (v, dp = 3) => Number(fmt(v, dp)), xy = (x, y) => `(${usePi ? piStr(x) : minus(val(x), 6)}, ${minus(val(y), 6)})`, inY = (y) => Number.isFinite(y) && y >= y0 && y <= y1;
  const across = (x, y, m, o) => { const pts = [[x0, y + m * (x0 - x)], [x1, y + m * (x1 - x)]]; let [a, b] = pts; if (Math.abs(m) > 1e-12) { const clipTo = (q, other) => { const yy = Math.min(Math.max(q[1], y0), y1); return yy === q[1] ? q : [x + (yy - y) / m, yy]; }; a = clipTo(a, b); b = clipTo(b, a); } p.line([[X(a[0]), Y(a[1])], [X(b[0]), Y(b[1])]], o); };
  if (has(spec.secant?.[0])) {
    const [a, b] = list(spec.secant).map(num), fa = f(a), fb = f(b);
    need(Number.isFinite(fa) && Number.isFinite(fb) && a !== b && a >= x0 && b <= x1, "secant needs two different x-values inside the window where the function is defined.");
    const m = (fb - fa) / (b - a);
    across(a, fa, m, { c: "orange", w: 2.5, dash: "10 6" }); [[a, fa], [b, fb]].forEach(([x, y]) => p.circle(X(x), Y(y), 5, { c: "orange", fill: "orange", w: 1, op: 1 }));
    p.text(X(b) + 10, Y(fb) + 22, `secant: slope ${minus(val(m), 6)}`, { size: 17, c: "orange", bold: true, ...K });
    more.secant = { from: [val(a, 4), val(fa, 4)], to: [val(b, 4), val(fb, 4)], average_rate_of_change: val(m, 4) }; notes.push("The secant's slope is the average rate of change between its two points.");
  }
  if (has(spec.tangent_at)) {
    const a = num(spec.tangent_at), fa = f(a), m = d1(a);
    need(Number.isFinite(fa) && Number.isFinite(m) && a >= x0 && a <= x1, "tangent_at must be an x-value inside the window where the function is defined and smooth.");
    across(a, fa, m, { c: "red", w: 2.5 }); p.circle(X(a), Y(fa), 5.5, { c: "red", fill: "red", w: 1, op: 1 });
    p.text(X(a) + 10, Y(fa) - 12, `tangent at ${xy(a, fa)}: slope ${minus(val(m), 6)}`, { size: 17, c: "red", bold: true, ...K });
    more.tangent = { at_x: val(a, 4), point: [val(a, 4), val(fa, 4)], slope: val(m, 4), equation: `y = ${val(m, 4)}(x − ${val(a, 4)}) + ${val(fa, 4)}` }; notes.push("The tangent's slope is the instantaneous rate of change, f′, at that point.");
  }
  if (spec.show_derivative === true || spec.show_derivative === "true") {
    const jump = (y1 - y0) * 0.75; let run = [];
    const flush = () => { if (run.length > 1) p.line(run, { w: 3, c: "purple", dash: "9 7" }); run = []; };
    xs.forEach((x) => { const y = d1(x); if (!inY(y) || (run.length && Math.abs(Y(y) - run[run.length - 1][1]) > (jump / (y1 - y0)) * H)) { flush(); return; } run.push([X(x), Y(y)]); });
    flush();
    p.text(W, -H - 12, "dashed: y = f′(x), the slope of f", { anchor: "end", size: 17, c: "purple", bold: true, ...K });
    more.derivative = { drawn: "dashed purple curve", note: "Where f′ is zero, f has a horizontal tangent; where f′ is positive, f rises." }; notes.push("The dashed curve is the derivative: its height is the slope of the solid curve at the same x.");
  }
  if (spec.features === true || spec.features === "true" || has(spec.tangent_at) || spec.show_derivative === true) {
    const smooth = (k) => Number.isFinite(compiled[0].ys[k]) && Number.isFinite(compiled[0].ys[k - 1]) && Math.abs(compiled[0].ys[k] - compiled[0].ys[k - 1]) < (y1 - y0) * 0.75;
    const bis = (g, lo, hi) => { for (let t = 0; t < 60; t++) { const m = (lo + hi) / 2; if (g(lo) * g(m) <= 0) hi = m; else lo = m; } return (lo + hi) / 2; };
    const turning = [], inflect = [], big = Math.max(...compiled[0].ys.filter(Number.isFinite).map(Math.abs), 1);
    for (let k = 2; k < xs.length - 1; k++) {
      if (!smooth(k) || !smooth(k - 1)) continue;
      const a = d1(xs[k - 1]), b = d1(xs[k]);
      // a sample can land exactly on the point (the slope there is exactly zero): then look one sample further on
      const flips = (u0, u1, next) => Number.isFinite(u0) && Number.isFinite(u1) && (u0 * u1 < 0 || (Math.abs(u1) < 1e-9 && Number.isFinite(next) && u0 * next < 0));
      if (flips(a, b, d1(xs[k + 1])) && turning.length < 8) { const c = Math.abs(b) < 1e-9 ? xs[k] : bis(d1, xs[k - 1], xs[k]), y = f(c); if (Number.isFinite(y)) turning.push({ x: c, y, kind: a > 0 ? "local maximum" : "local minimum" }); }
      const u = d2(xs[k - 1]), w = d2(xs[k]);
      if (flips(u, w, d2(xs[k + 1])) && Math.max(Math.abs(u), Math.abs(d2(xs[k + 1]))) > 1e-4 * big && inflect.length < 8) { const c = Math.abs(w) < 1e-9 ? xs[k] : bis(d2, xs[k - 1], xs[k]), y = f(c); if (Number.isFinite(y) && Math.abs(d2(c)) < 1e-2 * (1 + Math.abs(u) + Math.abs(w))) inflect.push({ x: c, y }); }
    }
    // Places where the function is undefined: a hole if both sides agree, a vertical asymptote if it runs off.
    const holes = [], vas = [], cand = new Set();
    for (let v = Math.ceil(x0 * 4) / 4; v <= x1 + 1e-9; v += 0.25) cand.add(Number(v.toFixed(6)));
    if (trig) for (let v = Math.ceil(x0 / (Math.PI / 4)) * (Math.PI / 4); v <= x1 + 1e-9; v += Math.PI / 4) cand.add(v);
    for (let k = 1; k < xs.length; k++) { const a = compiled[0].ys[k - 1], b = compiled[0].ys[k]; if (Number.isFinite(a) && Number.isFinite(b) && a * b < 0 && Math.abs(b - a) > (y1 - y0) * 0.75) cand.add(bis(f, xs[k - 1], xs[k])); }
    for (const c of [...cand].sort((u, w) => u - w)) {
      const at = f(c), e = (x1 - x0) * 1e-7, l = f(c - e), r = f(c + e);
      if (Number.isFinite(at) && Math.abs(at) < 1e7 * big) continue;
      if (Number.isFinite(l) && Number.isFinite(r) && Math.abs(l - r) < 1e-4 * (1 + Math.abs(l)) && Math.abs(l) < 1e6 * big) { if (!holes.some((q) => Math.abs(q.x - c) < 1e-6)) holes.push({ x: c, y: (l + r) / 2 }); }
      else if ((!Number.isFinite(l) || Math.abs(l) > 1e3 * big) || (!Number.isFinite(r) || Math.abs(r) > 1e3 * big)) { if (!vas.some((q) => Math.abs(q - c) < 1e-6)) vas.push(c); }
    }
    const far = (sgn) => { const a = f(sgn * 1e6), b = f(sgn * 1e8); if (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 1e-4 * (1 + Math.abs(a))) return { horizontal: Math.abs(b) < 1e-7 ? 0 : b }; const m = (f(sgn * 1e6) - f(sgn * 5e5)) / (sgn * 5e5), c0 = f(sgn * 1e6) - m * sgn * 1e6, chk = f(sgn * 1e7) - (m * sgn * 1e7 + c0); const isLine = [1.3, -2.7, 5.1].every((x) => { const y = f(x); return Number.isFinite(y) && Math.abs(y - (m * x + c0)) < 1e-6 * (1 + Math.abs(y)); }); return Number.isFinite(m) && Math.abs(m) > 1e-9 && Number.isFinite(chk) && Math.abs(chk) < 1e-3 * (1 + Math.abs(c0)) && !trig && !isLine ? { oblique: [m, c0] } : {}; };
    const R = far(1), Lf = far(-1), ends = [];
    const round = (v) => (Math.abs(v - Math.round(v * 1e4) / 1e4) < 1e-6 ? Math.round(v * 1e4) / 1e4 : v);
    for (const [side, e] of [["x → ∞", R], ["x → −∞", Lf]]) { if (e.horizontal !== undefined) ends.push({ as: side, horizontal_asymptote: `y = ${val(round(e.horizontal), 4)}` }); else if (e.oblique) ends.push({ as: side, oblique_asymptote: `y = ${val(round(e.oblique[0]), 4) === 1 ? "" : val(round(e.oblique[0]), 4)}x ${round(e.oblique[1]) < 0 ? "−" : "+"} ${Math.abs(val(round(e.oblique[1]), 4))}` }); }
    const hs = [...new Set([R, Lf].filter((e) => e.horizontal !== undefined).map((e) => val(round(e.horizontal), 4)))], ob = [R, Lf].find((e) => e.oblique);
    if (spec.features === true || spec.features === "true") {
      vas.forEach((c) => { p.line([[X(c), Y(y0)], [X(c), Y(y1)]], { dash: "8 7", w: 1.8, c: "#6b6880" }); p.text(X(c) + 6, Y(y1) + 16, `x = ${usePi ? piStr(c) : minus(val(c), 6)}`, { size: 15, c: "#6b6880", ...K }); });
      hs.forEach((yv) => { if (inY(yv)) { p.line([[X(x0), Y(yv)], [X(x1), Y(yv)]], { dash: "8 7", w: 1.8, c: "#6b6880" }); p.text(X(x1) - 6, Y(yv) - 8, `y = ${minus(yv, 6)}`, { anchor: "end", size: 15, c: "#6b6880", ...K }); } });
      if (ob) across(0, round(ob.oblique[1]), round(ob.oblique[0]), { dash: "8 7", w: 1.8, c: "#6b6880" });
      holes.forEach((q) => { if (inY(q.y)) { p.circle(X(q.x), Y(q.y), 6, { c: "blue", w: 2.5, fill: "#fffdf7", op: 1 }); p.text(X(q.x) + 10, Y(q.y) - 10, `hole ${xy(q.x, q.y)}`, { size: 15, c: "blue", ...K }); } });
      turning.forEach((q) => { if (inY(q.y)) { p.circle(X(q.x), Y(q.y), 5, { c: "blue", fill: "blue", w: 1, op: 1 }); p.text(X(q.x), Y(q.y) + (q.kind === "local maximum" ? -12 : 24), `${q.kind === "local maximum" ? "max" : "min"} ${xy(q.x, q.y)}`, { anchor: "middle", size: 15, c: "blue", bold: true, ...K }); } });
      inflect.forEach((q) => { if (inY(q.y)) { p.circle(X(q.x), Y(q.y), 4.5, { c: "green", fill: "#fffdf7", w: 2.5, op: 1 }); const down = d1(q.x) < 0; p.text(X(q.x) + 10, Y(q.y) + (down ? -12 : 22), `inflection ${xy(q.x, q.y)}`, { size: 14, c: "green", ...K }); } });
      notes.push("Dashed grey lines are asymptotes (the curve approaches them); an open circle is a hole (one missing point).");
    }
    more.analysis = { turning_points: turning.map((q) => ({ x: usePi ? piStr(q.x) : val(q.x, 4), y: val(q.y, 4), kind: q.kind })), inflection_points: inflect.map((q) => ({ x: usePi ? piStr(q.x) : val(q.x, 4), y: val(q.y, 4) })), vertical_asymptotes: vas.map((c) => (usePi ? piStr(c) : val(c, 4))), holes: holes.map((q) => ({ x: val(q.x, 4), y: val(q.y, 4) })), end_behaviour: ends, increasing_where: "f′ > 0", decreasing_where: "f′ < 0" };
  }
  return finish(p, { scale: "scale", note: `Each curve is plotted from its formula, point by point.${compiled.some((c, i) => facts[i].identical_to) ? " A dashed curve lies exactly on top of another: they are the same function." : ""}${notes.length ? ` ${notes.join(" ")}` : ""}`, facts: { window: { x: [usePi ? piStr(x0) : x0, usePi ? piStr(x1) : x1], y: [Number(fmt(y0, 3)), Number(fmt(y1, 3))] }, curves: facts, ...more } });
}

function superposition(spec) {
  const A = has(spec.amplitude_a) ? num(spec.amplitude_a) : 1, B = has(spec.amplitude_b) ? num(spec.amplitude_b) : A, phi = has(spec.phase_difference_deg) ? num(spec.phase_difference_deg) : word(spec.interference) === "destructive" ? 180 : 0;
  need(A > 0 && B > 0, "Both amplitudes must be more than 0."); need(Number.isFinite(phi) && Math.abs(phi) <= 360, "phase_difference_deg must be between −360 and 360 (0 is in step, 180 is exactly out of step).");
  const u = spec.unit ? ` ${spec.unit}` : "", R = Math.sqrt(A * A + B * B + 2 * A * B * Math.cos(rad(phi))), big = Math.max(A + B, 1e-9), W = 520, cycles = 2.5, k = 62 / big, p = pen();
  const fA = (t) => A * Math.sin(t), fB = (t) => B * Math.sin(t + rad(phi)), fR = (t) => fA(t) + fB(t);
  const rows = [["Wave A", fA, "blue", A], ["Wave B", fB, "red", B], ["Resultant = A + B", fR, "purple", R]], gap = 168;
  rows.forEach(([name, f, c, amp], i) => {
    const y = i * gap;
    p.line([[0, y], [W, y]], { w: 1.5, c: "#6b6880", dash: "6 6" });
    const flat = amp < 1e-9 * big;
    p.line(Array.from({ length: 201 }, (_, j) => { const t = (j / 200) * cycles * 2 * Math.PI; return [(j / 200) * W, y - f(t) * k]; }), { w: i === 2 ? 4.5 : 3.5, c });
    p.text(0, y - 66, `${name}: ${flat ? "amplitude 0, a flat line" : `amplitude ${fmt(amp, 3)}${u}`}`, { size: 20, bold: true, c, free: true });
    if (i === 0) p.text(W, y - 66, "dashed line = equilibrium", { anchor: "end", size: 14, c: "#6b6880", free: true });
  });
  // guide lines through wave A's crest and trough, right down the three panels, so the eye can compare
  for (const [t, what] of [[Math.PI / 2, "crest of A"], [(3 * Math.PI) / 2, "trough of A"]]) { const x = (t / (cycles * 2 * Math.PI)) * W; p.line([[x, -58], [x, 2 * gap + 70]], { w: 1.2, c: "#9a98ab", dash: "3 5", bg: true }); p.text(x, 2 * gap + 88, what, { anchor: "middle", size: 15, c: "#6b6880", free: true }); }
  const d = ((phi % 360) + 360) % 360, kind = Math.abs(d) < 1e-6 ? "constructive (fully in step)" : Math.abs(d - 180) < 1e-6 ? (Math.abs(A - B) < 1e-9 * big ? "destructive (complete cancellation)" : "destructive (partial: the amplitudes are not equal, so some wave is left)") : R > Math.max(A, B) ? "partly constructive" : "partly destructive";
  return finish(p, { scale: "scale", note: `At every point the resultant is the sum of the two displacements. ${Math.abs(d) < 1e-6 ? "Crest meets crest and trough meets trough." : Math.abs(d - 180) < 1e-6 ? "Crest meets trough, so the displacements are opposite." : `Wave B is ${fmt(d, 1)}° out of step with wave A.`} All three panels share the same horizontal and vertical scale.`, facts: { amplitude_a: A, amplitude_b: B, phase_difference_deg: phi, resultant_amplitude: Number(fmt(R, 4)), interference: kind, rule: "y = y₁ + y₂ at every point (superposition)" } });
}

function diffraction(spec) {
  const lam = has(spec.wavelength_nm) ? num(spec.wavelength_nm) : null, a = has(spec.slit_width_um) ? num(spec.slit_width_um) : null;
  need(lam === null || (lam >= 100 && lam <= 2000), "wavelength_nm should be between 100 and 2000."); need(a === null || a > 0, "slit_width_um must be more than 0.");
  const size = word(spec.wavelength) || "medium", s = { short: 22, medium: 30, long: 40 }[size];
  need(s, 'wavelength must be "short", "medium" or "long" (how far apart the wavefronts are drawn).');
  const p = pen(), H = 190, bx = 0, slit = 9;
  for (let x = -s; x >= -s * 6 - 1; x -= s) p.line([[x, -H + 20], [x, H - 20]], { w: 3, c: "blue" });
  p.line([[bx, -H], [bx, -slit]], { w: 9 }); p.line([[bx, slit], [bx, H]], { w: 9 });
  const rings = Math.floor(250 / s);
  for (let i = 1; i <= rings; i++) { const r = i * s; if (r <= slit + 2) continue; const lim = Math.min(88, (Math.asin(Math.min(1, (H - 6) / r)) * 180) / Math.PI); p.arc(bx, 0, r, -lim, lim, { w: 3, c: "blue" }); }
  p.arrow(-s * 6 - 40, 0, -s * 6 - 6, 0, { w: 3, c: "orange" }); for (const t of [-38, 0, 38]) { const [x1, y1] = p.P(bx, 0, rings * s + 8, t), [x2, y2] = p.P(bx, 0, rings * s + 44, t); p.arrow(x1, y1, x2, y2, { w: 3, c: "orange" }); }
  p.text(-s * 3.5, -H - 6, "straight wavefronts arrive", { anchor: "middle", size: 17, free: true }); p.text(150, -H - 6, "curved wavefronts spread out", { anchor: "middle", size: 17, free: true });
  p.text(bx, H + 26, "barrier with one narrow slit", { anchor: "middle", size: 17, free: true });
  p.arrow(-s * 2, H - 4, -s, H - 4, { w: 1.6, c: "#6b6880", both: true, head: 7 }); p.text(-s * 2 - 10, H + 2, "one wavelength, λ", { anchor: "end", size: 16, c: "#6b6880" });
  const facts = { wavefront_spacing: "one wavelength, the same before and after the slit", after_the_slit: "semicircular wavefronts centred on the slit (it acts like a point source when it is about a wavelength wide or less)", more_spreading_when: "the slit is narrower or the wavelength is longer", wavelength_and_frequency: "unchanged by the slit" };
  if (lam !== null && a !== null) { const ratio = (lam * 1e-9) / (a * 1e-6); facts.first_dark_angle_deg = ratio <= 1 ? Number(fmt((Math.asin(ratio) * 180) / Math.PI, 2)) : "none: the slit is narrower than a wavelength, so the wave spreads through the whole half-plane"; facts.formula = "a sin θ = λ for the first dark band"; }
  return finish(p, { scale: "schematic", note: "Blue lines are wavefronts (lines of crests), not rays; orange arrows show the direction of travel. The spacing between wavefronts is one wavelength on both sides.", facts });
}

function conceptMap(spec) {
  const layout = word(spec.layout) || "sequence", p = pen();
  if (layout === "comparison") {
    const colsIn = list(spec.columns).map((c) => ({ title: String(c?.title || "").trim().slice(0, 26), points: list(c?.points).map((s) => String(s).trim()).filter(Boolean) }));
    need(colsIn.length >= 2 && colsIn.length <= 3 && colsIn.every((c) => c.title && c.points.length >= 1 && c.points.length <= 6), "A comparison needs 2 or 3 columns, each with a title and 1 to 6 short points.");
    need(colsIn.every((c) => c.points.every((s) => s.length <= 46)), "Keep each point to 46 characters or fewer.");
    const cw = 250, fills = ["#c9d8f0", "#f6c9c9", "#cfe9c0"], rows = Math.max(...colsIn.map((c) => c.points.length));
    colsIn.forEach((c, i) => { const x = i * (cw + 20); p.line(rrect(x, 0, cw, 48, 10), { close: true, fill: fills[i], op: 1, w: 2.5 }); p.text(x + cw / 2, 31, c.title, { anchor: "middle", bold: true, size: 20, free: true }); p.line(rrect(x, 56, cw, rows * 58 + 12, 10), { close: true, w: 1.6, c: "#9a98ab" }); c.points.forEach((s, k) => { const words = s.split(" "), lines = [""]; for (const w of words) { if ((lines[lines.length - 1] + " " + w).trim().length <= 24) lines[lines.length - 1] = (lines[lines.length - 1] + " " + w).trim(); else lines.push(w); } lines.slice(0, 2).forEach((t, n) => p.text(x + 14, 90 + k * 58 + n * 21 - (lines.length > 1 ? 8 : 0), `${n === 0 ? "• " : "  "}${t}`, { size: 17, free: true })); }); });
    return finish(p, { scale: "model", note: "A side-by-side comparison. The app has checked its layout, not its facts.", facts: { layout, columns: colsIn.map((c) => ({ title: c.title, points: c.points })) } });
  }
  const nodes = list(spec.nodes).map((n, i) => ({ id: String(n?.id || `n${i + 1}`), label: String(n?.label || "").trim(), note: String(n?.note || "").trim() }));
  need(nodes.length >= 2 && nodes.length <= 9, "Give between 2 and 9 nodes, each with an id and a short label."); need(nodes.every((n) => n.label && n.label.length <= 26), "Every node needs a label of 26 characters or fewer."); need(nodes.every((n) => n.note.length <= 44), "Keep each node's note to 44 characters or fewer.");
  need(new Set(nodes.map((n) => n.id)).size === nodes.length, "Two nodes have the same id."); need(new Set(nodes.map((n) => n.label.toLowerCase())).size === nodes.length, "Two nodes have the same label.");
  const byId = Object.fromEntries(nodes.map((n, i) => [n.id, { ...n, i }])), links = list(spec.links).map((l) => ({ from: String(l?.from), to: String(l?.to), label: String(l?.label || "").trim().slice(0, 24) }));
  links.forEach((l) => { need(byId[l.from] && byId[l.to], `A link goes ${byId[l.from] ? "to" : "from"} "${byId[l.from] ? l.to : l.from}", which is not one of the nodes.`); });
  need(new Set(links.map((l) => `${l.from}>${l.to}`)).size === links.length, "The same link is given twice.");
  need(["sequence", "cycle", "hierarchy"].includes(layout), 'layout must be "sequence" (steps in order, with optional loops back), "cycle", "hierarchy" or "comparison".');
  // a node's note is written inside its box, under the name, so no arrow can ever cross it
  const noted = nodes.some((n) => n.note), bw = Math.max(150, ...nodes.map((n) => Math.max(n.label.length * 11, n.note.length * 7.4) + 30)), bh = noted ? 66 : 50, box = (x, y, n, fill) => { p.line(rrect(x - bw / 2, y - bh / 2, bw, bh, 10), { close: true, fill, op: 0.95, w: 2.5 }); p.text(x, y + (n.note ? -3 : 7), n.label, { anchor: "middle", bold: true, size: 19, free: true }); if (n.note) p.text(x, y + 19, n.note, { anchor: "middle", size: 14, c: "#4a4860", free: true }); };
  if (layout === "sequence") {
    links.forEach((l) => need(l.from !== l.to || true, ""));
    const linked = new Set(links.flatMap((l) => [l.from, l.to])); need(!links.length || nodes.every((n) => linked.has(n.id)), `"${nodes.find((n) => !linked.has(n.id))?.label}" is not linked to anything. Link every node or leave links out to join them in order.`);
    const all = links.length ? links : nodes.slice(1).map((n, i) => ({ from: nodes[i].id, to: n.id, label: "" })), per = nodes.length > 5 ? Math.ceil(nodes.length / 2) : nodes.length, gx = bw + 86, gy = 190;
    const pos = nodes.map((n, i) => { const r = Math.floor(i / per), c = i % per; return [(r % 2 ? per - 1 - c : c) * gx, r * gy]; });
    let above = 0, below = 0;
    for (const l of all) {
      const a = pos[byId[l.from].i], b = pos[byId[l.to].i], step = byId[l.to].i - byId[l.from].i;
      if (l.from === l.to) { const y = a[1] - bh / 2; p.line([[a[0] - 26, y], [a[0] - 34, y - 34], [a[0] + 34, y - 34], [a[0] + 26, y - 5]], { w: 2.5, c: "#6a3fb0", arrowEnd: true }); if (l.label) p.text(a[0], y - 42, l.label, { anchor: "middle", size: 15, c: "#6a3fb0", bold: true }); continue; }
      if (step === 1 && a[1] === b[1]) { const d = Math.sign(b[0] - a[0]); p.arrow(a[0] + d * (bw / 2 + 4), a[1], b[0] - d * (bw / 2 + 5), b[1], { w: 3, c: "#d9781f" }); if (l.label) p.text((a[0] + b[0]) / 2, a[1] - 10, l.label, { anchor: "middle", size: 15, c: "#a8590f", bold: true }); continue; }
      if (step === 1) { p.arrow(a[0], a[1] + bh / 2 + 4, b[0], b[1] - bh / 2 - 5, { w: 3, c: "#d9781f" }); if (l.label) p.text(a[0] + 12, (a[1] + b[1]) / 2 + 5, l.label, { size: 15, c: "#a8590f", bold: true }); continue; }
      // a loop back, or a jump ahead: an arc under (back) or over (ahead) the row, each on its own level
      const back = step < 0, lvl = back ? ++below : ++above, off = (bh / 2 + 34 + lvl * 26) * (back ? 1 : -1), y0 = a[1] + (back ? bh / 2 : -bh / 2), y1 = b[1] + (back ? bh / 2 : -bh / 2), ym = (back ? Math.max(a[1], b[1]) : Math.min(a[1], b[1])) + off, xa = a[0] + (back ? -18 : 18), xb = b[0] + (back ? 18 : -18);
      p.line([[xa, y0 + (back ? 3 : -3)], [xa, ym], [xb, ym], [xb, y1 + (back ? 6 : -6)]], { w: 2.5, c: "#6a3fb0", dash: back ? "8 6" : undefined, arrowEnd: true }); if (l.label) p.text((xa + xb) / 2, ym + (back ? 20 : -8), l.label, { anchor: "middle", size: 15, c: "#6a3fb0", bold: true });
    }
    nodes.forEach((n, i) => box(pos[i][0], pos[i][1], n, "#fde3cf"));
    return finish(p, { scale: "model", note: "Solid arrows show the order; dashed arrows loop back. The app has checked that every link joins two real boxes, not whether the science is right.", facts: { layout, order: nodes.map((n) => n.label), links: all.map((l) => `${byId[l.from].label} → ${byId[l.to].label}${l.label ? ` (${l.label})` : ""}`) } });
  }
  if (layout === "cycle") {
    need(nodes.length >= 3, "A cycle needs at least 3 stages."); need(!links.length || (links.length === nodes.length && nodes.every((n, i) => links.some((l) => l.from === n.id && l.to === nodes[(i + 1) % nodes.length].id))), "In a cycle each stage leads to the next and the last leads back to the first: list the nodes in order and leave links out, or give exactly that ring.");
    const R = Math.max(190, ((nodes.length * (bw + 30)) / (2 * Math.PI)) * 1.2), pos = nodes.map((_, i) => p.P(0, 0, R, 90 - (i * 360) / nodes.length));
    const clear = (q) => pos.every((c) => Math.abs(q[0] - c[0]) > bw / 2 + 12 || Math.abs(q[1] - c[1]) > bh / 2 + 12); // the arc runs only between the boxes
    nodes.forEach((n, i) => { const a = 90 - (i * 360) / nodes.length, step = 360 / nodes.length; const pts = []; for (let t = 0; t <= 60; t++) { const q = p.P(0, 0, R, a - (step * t) / 60); if (clear(q)) pts.push(q); } need(pts.length >= 4, "The cycle's boxes are too wide to leave room for arrows: shorten the labels."); p.line(pts, { w: 3, c: "#d9781f", arrowEnd: true }); const l = links.find((q) => q.from === n.id); if (l?.label) { const [x, y] = p.P(0, 0, R + 22, a - step / 2); p.text(x, y + 5, l.label, { anchor: "middle", size: 15, c: "#a8590f", bold: true }); } });
    nodes.forEach((n, i) => box(pos[i][0], pos[i][1], n, "#cfe9c0"));
    return finish(p, { scale: "model", note: "A cycle: follow the arrows clockwise from the top and you come back to the start. The app has checked the ring is complete, not whether the science is right.", facts: { layout, order: nodes.map((n) => n.label), returns_to: nodes[0].label } });
  }
  // hierarchy: one thing at the top, each other thing under exactly one parent
  need(links.length === nodes.length - 1, `A hierarchy of ${nodes.length} boxes needs exactly ${nodes.length - 1} links, each from a parent to one of its children.`);
  const parent = {}; links.forEach((l) => { need(!parent[l.to], `"${byId[l.to].label}" has two parents. In a hierarchy each box sits under one.`); parent[l.to] = l.from; });
  const roots = nodes.filter((n) => !parent[n.id]); need(roots.length === 1, "A hierarchy needs exactly one box at the top.");
  const depth = (id, seen = new Set()) => { need(!seen.has(id), "The links go round in a loop: a hierarchy can't."); seen.add(id); return parent[id] ? 1 + depth(parent[id], seen) : 0; };
  const kids = (id) => nodes.filter((n) => parent[n.id] === id), leaves = (id) => { const k = kids(id); return k.length ? k.reduce((t, c) => t + leaves(c.id), 0) : 1; };
  need(Math.max(...nodes.map((n) => depth(n.id))) <= 3 && leaves(roots[0].id) <= 6, "Keep a hierarchy to 4 levels and 6 boxes along the bottom so it can be read.");
  const pos = {}, place = (id, x0) => { const k = kids(id), w = leaves(id) * (bw + 24); pos[id] = [x0 + w / 2, depth(id) * 124]; let x = x0; for (const c of k) { place(c.id, x); x += leaves(c.id) * (bw + 24); } };
  place(roots[0].id, 0);
  links.forEach((l) => { const a = pos[l.from], b = pos[l.to], my = (a[1] + b[1]) / 2; p.line([[a[0], a[1] + bh / 2], [a[0], my], [b[0], my], [b[0], b[1] - bh / 2 - 2]], { w: 2.5, c: "#6b6880" }); if (l.label) p.text(b[0] + 8, my + 18, l.label, { size: 14, c: "#4a4860" }); });
  nodes.forEach((n) => box(pos[n.id][0], pos[n.id][1], n, depth(n.id) === 0 ? "#ffd866" : depth(n.id) === 1 ? "#c9d8f0" : "#fde3cf"));
  return finish(p, { scale: "model", note: "The box at the top divides into the ones below it. The app has checked the tree is complete, not whether the science is right.", facts: { layout, top: roots[0].label, tree: nodes.filter((n) => kids(n.id).length).map((n) => `${n.label}: ${kids(n.id).map((c) => c.label).join(", ")}`) } });
}
for (const [name, subject, fn] of [["function_graph", "mathematics", functionGraph], ["superposition", "physics", superposition], ["diffraction", "physics", diffraction], ["concept_map", "any", conceptMap]]) diagrams._add(name, subject, fn);
})();

/* ---------- Grade 12 course kinds: sign charts, motion graphs, circular motion, energy bars, orbits, lines and planes in space, energy levels ---------- */
(() => {
const { pen, finish, fail, need, num, has, fmt, list, word, rad } = diagrams._kit;
const L = { free: true, quiet: true }; // a label placed by hand, where this kind knows there is room
const sci = (v, sig = 3) => { if (!Number.isFinite(v)) return "?"; if (v === 0) return "0"; const e = Math.floor(Math.log10(Math.abs(v))); if (e >= -2 && e < 5) return String(Number(v.toPrecision(sig))).replace("-", "−"); const m = Number((v / 10 ** e).toPrecision(sig)); return `${String(m).replace("-", "−")} × 10${String(e).replace("-", "⁻").replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[d])}`; };
const sig = (v, n = 4) => Number(Number(v).toPrecision(n));
const mns = (v, dp = 3) => fmt(v, dp).replace("-", "−");

// A sign chart for f(x) on a number line, and the solution of an inequality read from it.
function signChart(spec) {
  const art = globalThis.tutorArt;
  need(art?.compile, "The graphing engine isn't loaded. Explain in words.");
  const expr = String(spec.expression || "").trim();
  need(expr, 'Give the expression in x, e.g. "(x + 2)(x - 1)(x - 3)" or "(x - 1)/(x + 2)".');
  let f; try { f = art.compile(expr); } catch (e) { fail(`"${expr}" could not be read as a function of x: ${String(e?.message || e).slice(0, 90)}`); }
  const x0 = has(spec.x_min) ? num(spec.x_min) : -10, x1 = has(spec.x_max) ? num(spec.x_max) : 10;
  need(x1 > x0, "x_max must be greater than x_min.");
  const N = 4000, h = (x1 - x0) / N, xs = Array.from({ length: N }, (_, i) => x0 + (i + 0.5) * h), ys = xs.map((x) => f(x));
  const fin = ys.filter(Number.isFinite).map(Math.abs).sort((a, b) => a - b);
  need(fin.length > N / 2, `"${expr}" has no values over most of x = ${fmt(x0)} to ${fmt(x1)}. A sign chart needs a function defined on intervals.`);
  const scale = 1 + fin[Math.floor(fin.length / 2)], crit = [];
  const add = (x, type) => { const r = Math.abs(x - Math.round(x * 1e4) / 1e4) < 1e-7 ? Math.round(x * 1e4) / 1e4 : x; if (!crit.some((c) => Math.abs(c.x - r) < h * 2)) crit.push({ x: r, type }); };
  const tern = (lo, hi, g) => { for (let i = 0; i < 80; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (g(a) < g(b)) hi = b; else lo = a; } return (lo + hi) / 2; };
  for (let k = 1; k < N; k++) {
    const a = ys[k - 1], b = ys[k];
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (a * b < 0) { let lo = xs[k - 1], hi = xs[k]; for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2, v = f(m); if (!Number.isFinite(v)) { lo = hi = m; break; } if (f(lo) * v <= 0) hi = m; else lo = m; } const c = (lo + hi) / 2, v = f(c); add(c, Number.isFinite(v) && Math.abs(v) < 1e-6 * scale ? "zero" : "undefined"); }
    else if (k < N - 1 && Number.isFinite(ys[k + 1])) {
      const A = Math.abs(a), B = Math.abs(b), C = Math.abs(ys[k + 1]);
      if (B <= A && B <= C && B < 1e-3 * scale) { const c = tern(xs[k - 1], xs[k + 1], (x) => Math.abs(f(x))); if (Math.abs(f(c)) < 1e-9 * scale) add(c, "zero"); }
      else if (B >= A && B >= C && B > 50 * scale) { const c = tern(xs[k - 1], xs[k + 1], (x) => -Math.abs(f(x))), v = f(c); if (!Number.isFinite(v) || Math.abs(v) > 1e8 * scale) add(c, "undefined"); }
    }
  }
  crit.sort((a, b) => a.x - b.x);
  need(crit.length <= 7, "This has too many sign changes in the window to show clearly. Narrow x_min and x_max.");
  const sign = (a, b) => { const m = a === -Infinity ? (b === Infinity ? 0 : b - 1) : b === Infinity ? a + 1 : (a + b) / 2, v = f(m); need(Number.isFinite(v) && v !== 0, "The sign could not be worked out between two of the critical values."); return v > 0 ? 1 : -1; };
  const edges = [-Infinity, ...crit.map((c) => c.x), Infinity], parts = edges.slice(1).map((b, i) => ({ a: edges[i], b, s: sign(edges[i], b) }));
  const want = String(spec.relation || "").replace(/\s/g, "").replace("≥", ">=").replace("≤", "<=").replace(/^f\(x\)/, ""), rel = /^(>=|<=|>|<)0$/.test(want) ? want.slice(0, -1) : /positive/i.test(want) ? ">" : /negative/i.test(want) ? "<" : "";
  const v = (x) => mns(x, 3), closed = rel.includes("=");
  // The solution: the intervals with the right sign, joined across a zero when the zero itself is allowed.
  let solution = "", pieces = [];
  if (rel) {
    const okSign = rel[0] === ">" ? 1 : -1, zeroAt = (x) => crit.some((c) => c.x === x && c.type === "zero"), runs = [];
    parts.forEach((q) => { if (q.s !== okSign) return; const last = runs[runs.length - 1]; if (last && last.b === q.a && closed && zeroAt(q.a)) last.b = q.b; else runs.push({ a: q.a, b: q.b }); });
    const single = closed ? crit.filter((c) => c.type === "zero" && !runs.some((r) => (r.a <= c.x && c.x <= r.b))).map((c) => c.x) : [];
    pieces = [...runs.map((r) => ({ ...r, ca: closed && zeroAt(r.a), cb: closed && zeroAt(r.b) })), ...single.map((x) => ({ a: x, b: x, ca: true, cb: true }))].sort((p, q) => p.a - q.a);
    solution = !pieces.length ? "no solution" : pieces.map((r) => (r.a === r.b ? `x = ${v(r.a)}` : r.a === -Infinity && r.b === Infinity ? "all real x" : r.a === -Infinity ? `x ${r.cb ? "≤" : "<"} ${v(r.b)}` : r.b === Infinity ? `x ${r.ca ? "≥" : ">"} ${v(r.a)}` : `${v(r.a)} ${r.ca ? "≤" : "<"} x ${r.cb ? "≤" : "<"} ${v(r.b)}`)).join("  or  ");
  }
  // Critical values are spaced evenly: a sign chart shows order and sign, not distance.
  const p = pen(), W = 600, n = crit.length, X = (i) => ((i + 1) * W) / (n + 1), px = (x) => (x === -Infinity ? 0 : x === Infinity ? W : X(crit.findIndex((c) => c.x === x)));
  p.text(0, -96, `f(x) = ${expr}${rel ? `     Solve f(x) ${rel.replace(">=", "≥").replace("<=", "≤")} 0` : ""}`, { size: 20, bold: true, ...L, given: true });
  p.arrow(W / 2, 0, W + 22, 0, { w: 2.5, head: 10 }); p.arrow(W / 2, 0, -22, 0, { w: 2.5, head: 10 }); p.text(W + 30, 6, "x", { size: 18, ...L });
  parts.forEach((q) => { const m = (px(q.a) + px(q.b)) / 2; p.text(m, -34, q.s > 0 ? "+" : "−", { anchor: "middle", size: 34, bold: true, c: q.s > 0 ? "green" : "red", ...L }); p.text(m, -64, q.s > 0 ? "positive" : "negative", { anchor: "middle", size: 15, c: "#6b6880", ...L }); });
  pieces.forEach((r) => { if (r.a !== r.b) p.line([[px(r.a), 0], [px(r.b), 0]], { c: "blue", w: 7 }); });
  crit.forEach((c, i) => {
    const inSol = pieces.some((r) => (r.a === c.x && r.ca) || (r.b === c.x && r.cb) || (r.a < c.x && c.x < r.b));
    if (c.type === "undefined") p.line([[X(i), -78], [X(i), 22]], { dash: "6 6", w: 1.8, c: "#6b6880" });
    p.circle(X(i), 0, 7, { c: c.type === "undefined" ? "#6b6880" : "blue", w: 2.5, fill: rel && inSol && c.type === "zero" ? "blue" : "#fffdf7", op: 1 });
    p.text(X(i), 34, v(c.x), { anchor: "middle", size: 19, bold: true, ...L }); p.text(X(i), 54, c.type === "zero" ? "f = 0" : "undefined", { anchor: "middle", size: 14, c: "#6b6880", ...L });
  });
  if (rel) p.text(0, 96, `Solution: ${solution}`, { size: 21, bold: true, c: "blue", ...L });
  const name = (q) => (q.a === -Infinity && q.b === Infinity ? "all x" : q.a === -Infinity ? `x < ${v(q.b)}` : q.b === Infinity ? `x > ${v(q.a)}` : `${v(q.a)} < x < ${v(q.b)}`);
  return finish(p, { scale: "schematic", note: `The critical values are in order but not spaced to scale.${rel ? " A filled dot is included in the solution; an open dot is not." : ""}`, facts: { zeros: crit.filter((c) => c.type === "zero").map((c) => Number(fmt(c.x, 4))), undefined_at: crit.filter((c) => c.type === "undefined").map((c) => Number(fmt(c.x, 4))), intervals: parts.map((q) => ({ interval: name(q), sign: q.s > 0 ? "positive" : "negative" })), ...(rel ? { solution } : {}) } });
}

// Position, velocity and acceleration against time for motion in a line, in stages of constant acceleration.
function motionGraphs(spec) {
  const segs = list(spec.segments).map((s) => ({ T: num(s?.duration), a: has(s?.acceleration) ? num(s.acceleration) : 0 }));
  need(segs.length >= 1 && segs.length <= 5, "Give 1 to 5 segments, each with a duration (s) and an acceleration (m/s²; 0 for constant velocity).");
  segs.forEach((s, i) => need(s.T > 0 && Number.isFinite(s.a), `Segment ${i + 1} needs a duration above 0 and a number for its acceleration.`));
  const v0 = has(spec.initial_velocity) ? num(spec.initial_velocity) : 0, d0 = has(spec.initial_position) ? num(spec.initial_position) : 0;
  need(Number.isFinite(v0) && Number.isFinite(d0), "initial_velocity and initial_position must be numbers.");
  let t = 0, vv = v0, d = d0; const marks = [{ t: 0, v: v0, d: d0 }];
  segs.forEach((s) => { s.t0 = t; s.v0 = vv; s.d0 = d; d += vv * s.T + 0.5 * s.a * s.T * s.T; vv += s.a * s.T; t += s.T; s.v1 = vv; s.d1 = d; marks.push({ t, v: vv, d }); });
  const total = t, at = (tt) => { const s = segs.find((q) => tt <= q.t0 + q.T + 1e-12) || segs[segs.length - 1], u = tt - s.t0; return { d: s.d0 + s.v0 * u + 0.5 * s.a * u * u, v: s.v0 + s.a * u, a: s.a }; };
  const show = list(spec.show).map(word), all = [["position", "d (m)", "d", "blue"], ["velocity", "v (m/s)", "v", "green"], ["acceleration", "a (m/s²)", "a", "red"]].filter(([k]) => !show.length || show.includes(k));
  need(all.length, 'show can list "position", "velocity" and "acceleration".');
  const p = pen(), W = 620, H = 104, gap = 62, X = (tt) => (tt / total) * W;
  all.forEach(([name, axis, key, col], row) => {
    const top = row * (H + gap), samples = Array.from({ length: 241 }, (_, i) => (total * i) / 240), vals = samples.map((tt) => at(tt)[key]);
    let lo = Math.min(0, ...vals, ...(key === "a" ? segs.map((s) => s.a) : [])), hi = Math.max(0, ...vals, ...(key === "a" ? segs.map((s) => s.a) : []));
    if (hi - lo < 1e-9) { hi += 1; lo -= key === "a" ? 1 : 0; }
    const Y = (val) => top + H - ((val - lo) / (hi - lo)) * H;
    p.line([[0, top], [0, top + H]], { w: 2 }); p.line([[0, Y(0)], [W + 14, Y(0)]], { w: 2 });
    p.text(-10, top - 12, axis, { size: 17, bold: true, c: col, ...L }); p.text(W + 20, Y(0) + 6, "t (s)", { size: 15, c: "#6b6880", ...L });
    marks.forEach((m, i) => { if (i) p.line([[X(m.t), top], [X(m.t), top + H]], { dash: "5 6", w: 1.2, c: "#b9b6c9", bg: true }); p.text(X(m.t), top + H + 20, mns(m.t, 2), { anchor: "middle", size: 14, c: "#6b6880", ...L, tick: true }); });
    if (key === "a") segs.forEach((s) => { p.line([[X(s.t0), Y(s.a)], [X(s.t0 + s.T), Y(s.a)]], { c: col, w: 3.5 }); p.text((X(s.t0) + X(s.t0 + s.T)) / 2, Y(s.a) + (s.a >= 0 ? -9 : 20), `${mns(s.a, 2)}`, { anchor: "middle", size: 16, c: col, bold: true, ...L }); });
    else {
      p.line(samples.map((tt, i) => [X(tt), Y(vals[i])]), { c: col, w: 3.5 });
      marks.forEach((m, i) => { const val = m[key]; p.circle(X(m.t), Y(val), 4, { c: col, fill: col, w: 1, op: 1 }); p.text(X(m.t) + (i === marks.length - 1 ? -8 : 8), Y(val) + (val >= (lo + hi) / 2 ? 20 : -10), mns(val, 2), { anchor: i === marks.length - 1 ? "end" : "start", size: 16, c: col, bold: true, ...L }); });
    }
  });
  const disp = d - d0;
  return finish(p, { scale: "scale", note: "The slope of the position graph is the velocity. The slope of the velocity graph is the acceleration, and the area under it is the displacement.", facts: { segments: segs.map((s) => ({ from_s: sig(s.t0), to_s: sig(s.t0 + s.T), acceleration: s.a, velocity_start: sig(s.v0), velocity_end: sig(s.v1), displacement: sig(s.d1 - s.d0) })), final_velocity: sig(vv), total_displacement: sig(disp), final_position: sig(d), total_time_s: sig(total), check: "The total displacement equals the area under the velocity-time graph (areas below the axis count as negative)." } });
}

// Uniform circular motion: velocity along the tangent, acceleration (and net force) towards the centre.
function circularMotion(spec) {
  const r = num(spec.radius); need(r > 0, "Give the radius in metres, above 0.");
  let v = has(spec.speed) ? num(spec.speed) : NaN; const T0 = has(spec.period) ? num(spec.period) : has(spec.frequency) ? 1 / num(spec.frequency) : NaN;
  if (!Number.isFinite(v)) { need(T0 > 0, "Give the speed (m/s), or the period (s), or the frequency (Hz)."); v = (2 * Math.PI * r) / T0; }
  need(v > 0, "The speed must be above 0.");
  if (has(spec.speed) && Number.isFinite(T0)) need(Math.abs((2 * Math.PI * r) / T0 - v) <= 0.01 * v, `That speed and period do not agree for this radius: v = 2πr/T = ${fmt((2 * Math.PI * r) / T0, 3)} m/s.`);
  const T = (2 * Math.PI * r) / v, a = (v * v) / r, m = has(spec.mass) ? num(spec.mass) : NaN; if (has(spec.mass)) need(m > 0, "The mass must be above 0.");
  const p = pen(), R = 150, ang = 35, [ox, oy] = p.P(0, 0, R, ang);
  p.circle(0, 0, R, { w: 2, dash: "7 7", c: "#6b6880" }); p.circle(0, 0, 4, { fill: "#2b2a3a", w: 1, op: 1 }); p.text(-10, 22, "centre", { anchor: "end", size: 15, c: "#6b6880", ...L });
  p.line([[0, 0], [ox, oy]], { w: 1.8, c: "#6b6880" }); p.text(ox / 2 + 6, oy / 2 + 24, `r = ${mns(r, 3)} m`, { size: 17, c: "#6b6880", ...L });
  for (const g of [155, 275]) { const [gx, gy] = p.P(0, 0, R, g), [tx, ty] = p.P(gx, gy, 52, g + 90), [cx, cy] = p.P(gx, gy, 46, g + 180); p.circle(gx, gy, 6, { c: "#9a98ab", fill: "#dcd9e8", w: 1.5, op: 1 }); p.arrow(gx, gy, tx, ty, { c: "green", w: 2.2, op: 0.5 }); p.arrow(gx, gy, cx, cy, { c: "red", w: 2.2, op: 0.5 }); }
  const [tx, ty] = p.P(ox, oy, 120, ang + 90), [cx, cy] = p.P(ox, oy, 84, ang + 180);
  p.arrow(ox, oy, tx, ty, { c: "green", w: 4.5 }); p.arrow(ox, oy, cx, cy, { c: "red", w: 4.5 }); p.circle(ox, oy, 9, { c: "#2b2a3a", fill: "#2b2a3a", w: 1, op: 1 });
  p.text(tx + 12, ty - 4, `v = ${mns(v, 3)} m/s`, { size: 19, c: "green", bold: true, ...L }); p.text(tx + 12, ty + 16, "along the tangent", { size: 15, c: "green", ...L });
  let ly = R + 58; const row = (text, o) => { p.text(-R, ly, text, { size: 18, ...L, ...o }); ly += 26; };
  row(`Acceleration a = v²/r = ${mns(a, 3)} m/s², towards the centre (red)`, { c: "red", bold: true });
  if (Number.isFinite(m)) row(`Net force = ma = ${mns(m * a, 3)} N, towards the centre`, { c: "red" });
  row(`Period T = 2πr/v = ${mns(T, 3)} s`, {});
  return finish(p, { scale: "schematic", note: "The speed stays the same; the direction of the velocity keeps changing, which is why there is an acceleration. Centripetal force is the net force, not an extra force.", facts: { radius_m: r, speed_m_s: sig(v), period_s: sig(T), frequency_Hz: sig(1 / T), centripetal_acceleration_m_s2: sig(a), ...(Number.isFinite(m) ? { net_force_N: sig(m * a) } : {}), velocity_direction: "along the tangent", acceleration_direction: "towards the centre" } });
}

// Energy bar charts for an object at two or more moments. The app works the energies out and checks they add up.
function energyBars(spec) {
  const m = num(spec.mass), g = has(spec.g) ? num(spec.g) : 9.8, k = has(spec.spring_constant) ? num(spec.spring_constant) : 0;
  need(m > 0, "Give the mass in kg, above 0."); need(g > 0 && k >= 0, "g must be above 0 and spring_constant cannot be negative.");
  const st = list(spec.states).map((s, i) => ({ label: String(s?.label || `State ${i + 1}`).slice(0, 22), h: has(s?.height) ? num(s.height) : 0, v: has(s?.speed) ? num(s.speed) : 0, x: has(s?.compression) ? num(s.compression) : 0 }));
  need(st.length >= 2 && st.length <= 4, "Give 2 to 4 states, each with a label and whichever of height (m), speed (m/s) and compression (m) apply.");
  st.forEach((s) => { need([s.h, s.v, s.x].every(Number.isFinite), `State "${s.label}" has a value that is not a number.`); need(!s.x || k > 0, "A compression needs spring_constant (N/m)."); s.Ek = 0.5 * m * s.v * s.v; s.Eg = m * g * s.h; s.Ee = 0.5 * k * s.x * s.x; s.mech = s.Ek + s.Eg + s.Ee; });
  const E0 = st[0].mech, tol = Math.max(Math.abs(E0) * 0.005, 1e-9);
  st.forEach((s) => { need(s.mech <= E0 + tol, `Mechanical energy would rise from ${fmt(E0, 2)} J to ${fmt(s.mech, 2)} J at "${s.label}" with nothing doing work on the object. Check the speeds and heights.`); s.Eth = Math.abs(E0 - s.mech) <= tol ? 0 : E0 - s.mech; });
  const kinds = [["Ek", "kinetic", "blue"], ["Eg", "gravitational", "green"], ["Ee", "elastic", "purple"], ["Eth", "thermal", "orange"]].filter(([key]) => st.some((s) => Math.abs(s[key]) > tol / 10));
  need(kinds.length, "Every energy is zero: there is nothing to chart.");
  const lo = Math.min(0, ...st.flatMap((s) => kinds.map(([key]) => s[key]))), hi = Math.max(E0, ...st.flatMap((s) => kinds.map(([key]) => s[key])), 1e-9);
  const p = pen(), H = 230, bw = 40, groupW = kinds.length * (bw + 8) + 46, Y = (e) => -((e - lo) / (hi - lo)) * H, W = st.length * groupW;
  p.line([[0, Y(0)], [W, Y(0)]], { w: 2 }); p.line([[0, 0], [0, -H - 14]], { w: 2 }); p.text(-8, -H - 22, "Energy (J)", { size: 16, bold: true, ...L });
  st.forEach((s, i) => {
    const gx = i * groupW + 26;
    kinds.forEach(([key, , col], j) => { const x = gx + j * (bw + 8), e = s[key], y = Y(e); p.line([[x, Y(0)], [x + bw, Y(0)], [x + bw, y], [x, y]], { close: true, c: col, w: 2, fill: col, op: 0.75 }); p.text(x + bw / 2, (e >= 0 ? y - 8 : y + 18), mns(e, Math.abs(e) < 10 ? 2 : 1), { anchor: "middle", size: 15, c: col, bold: true, ...L }); p.text(x + bw / 2, Y(0) + 18, key === "Ek" ? "Eₖ" : key === "Eg" ? "Eg" : key === "Ee" ? "Eₑ" : "Eth", { anchor: "middle", size: 14, c: "#6b6880", ...L }); });
    p.text(gx + (kinds.length * (bw + 8)) / 2 - 4, Y(0) + 42, s.label, { anchor: "middle", size: 17, bold: true, ...L }); p.text(gx + (kinds.length * (bw + 8)) / 2 - 4, Y(0) + 62, `total ${mns(s.mech + s.Eth, 1)} J`, { anchor: "middle", size: 15, c: "#6b6880", ...L });
  });
  p.line([[0, Y(E0)], [W, Y(E0)]], { dash: "7 6", w: 1.6, c: "#6b6880" });
  const lost = st.some((s) => s.Eth > 0);
  return finish(p, { scale: "scale", note: `Eₖ = ½mv², Eg = mgh${k ? ", Eₑ = ½kx²" : ""}. The dashed line is the total, which stays the same${lost ? "; energy that leaves the mechanical forms shows up as thermal energy" : ""}.`, facts: { states: st.map((s) => ({ label: s.label, kinetic_J: sig(s.Ek), gravitational_J: sig(s.Eg), ...(k ? { elastic_J: sig(s.Ee) } : {}), thermal_J: sig(s.Eth), total_J: sig(s.mech + s.Eth) })), total_energy_J: sig(E0), mechanical_energy_conserved: !lost } });
}

// A satellite in a circular orbit: field lines point at the planet, velocity is along the tangent, gravity points inward.
const BODIES = { earth: [5.972e24, 6.371e6], moon: [7.342e22, 1.737e6], mars: [6.417e23, 3.39e6], jupiter: [1.898e27, 6.991e7], sun: [1.989e30, 6.957e8] };
function orbit(spec) {
  const G = 6.674e-11, body = word(spec.body), preset = BODIES[body];
  const M = has(spec.central_mass_kg) ? num(spec.central_mass_kg) : preset ? preset[0] : NaN, Rp = has(spec.planet_radius_m) ? num(spec.planet_radius_m) : preset ? preset[1] : NaN;
  need(M > 0, 'Give central_mass_kg, or body: "earth", "moon", "mars", "jupiter" or "sun".');
  const r = has(spec.orbit_radius_m) ? num(spec.orbit_radius_m) : has(spec.altitude_m) && Rp > 0 ? Rp + num(spec.altitude_m) : NaN;
  need(r > 0, "Give orbit_radius_m (from the centre of the planet), or altitude_m together with a body or planet_radius_m."); if (Rp > 0) need(r >= Rp, "That orbit is inside the planet: the orbit radius is measured from the centre.");
  const g = (G * M) / (r * r), v = Math.sqrt((G * M) / r), T = (2 * Math.PI * r) / v, ms = has(spec.satellite_mass_kg) ? num(spec.satellite_mass_kg) : NaN;
  const p = pen(), R = 170, pr = Rp > 0 ? Math.min(Math.max((Rp / r) * R, 20), R * 0.82) : 30, ang = 55, [sx, sy] = p.P(0, 0, R, ang);
  for (let a = 0; a < 360; a += 45) { if (Math.abs(a - 45) < 1) continue; const [x1, y1] = p.P(0, 0, R + 58, a), [x2, y2] = p.P(0, 0, pr + 10, a); p.arrow(x1, y1, x2, y2, { c: "#7a8fd6", w: 1.8, head: 9 }); }
  p.circle(0, 0, pr, { c: "#2b6cb0", w: 2.5, fill: "#bcd6f2", op: 1 }); p.text(0, 6, preset ? body.charAt(0).toUpperCase() + body.slice(1) : "M", { anchor: "middle", size: 16, bold: true, ...L });
  p.circle(0, 0, R, { w: 2, dash: "7 7", c: "#6b6880" });
  const [tx, ty] = p.P(sx, sy, 112, ang + 90), [fx, fy] = p.P(sx, sy, 78, ang + 180);
  p.arrow(sx, sy, tx, ty, { c: "green", w: 4.5 }); p.arrow(sx, sy, fx, fy, { c: "red", w: 4.5 }); p.circle(sx, sy, 8, { c: "#2b2a3a", fill: "#2b2a3a", w: 1, op: 1 });
  let ly = R + 96; const row = (text, o) => { p.text(-R - 58, ly, text, { size: 17, ...L, ...o }); ly += 25; };
  row(`Orbit radius r = ${sci(r)} m, measured from the centre of the planet`, {});
  row(`Field strength g = GM/r² = ${sci(g)} N/kg; field lines point towards the planet`, { c: "#3b54b4", bold: true });
  row(`Orbital speed v = √(GM/r) = ${sci(v)} m/s, along the tangent (green)`, { c: "green", bold: true });
  row(`${Number.isFinite(ms) ? `Gravity on the satellite = ${sci(ms * g)} N` : "Gravity on the satellite"}, towards the centre (red): the centripetal force`, { c: "red", bold: true });
  row(`Period T = 2πr/v = ${sci(T)} s${T > 5400 ? ` (${mns(T / 3600, 2)} h)` : ` (${mns(T / 60, 1)} min)`}`, {});
  return finish(p, { scale: "schematic", note: "Sizes and distances are not to scale. G = 6.674 × 10⁻¹¹ N·m²/kg².", facts: { central_mass_kg: M, orbit_radius_m: sig(r), field_strength_N_per_kg: sig(g), orbital_speed_m_s: sig(v), period_s: sig(T), period_hours: sig(T / 3600), ...(Number.isFinite(ms) ? { gravitational_force_N: sig(ms * g) } : {}), field_direction: "towards the planet", note: "The satellite is in free fall: gravity is the only force and it supplies the centripetal force." } });
}

// Lines and planes in three-space, with what the vectors say about how they meet.
function space3d(spec) {
  const V = (a) => list(a).map(num), ok3 = (a) => a.length === 3 && a.every(Number.isFinite);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => a.map((x, i) => x - b[i]), addv = (a, b, t = 1) => a.map((x, i) => x + t * b[i]), len = (a) => Math.hypot(...a), zero = (a) => len(a) < 1e-9;
  const br = (a) => `[${a.map((x) => mns(Math.abs(x) < 5e-10 ? 0 : x, 2)).join(", ")}]`, pt = (a) => `(${a.map((x) => mns(Math.abs(x) < 5e-10 ? 0 : x, 2)).join(", ")})`;
  const lines = list(spec.lines).map((l, i) => ({ name: String(l?.label || `L${i + 1}`).slice(0, 8), p: V(l?.point), d: V(l?.direction) })), planes = list(spec.planes).map((q, i) => ({ name: String(q?.label || `π${i + 1}`).slice(0, 8), n: V(q?.normal), D: num(q?.d) })), points = list(spec.points).map((q, i) => ({ name: String(q?.label || "PQRS"[i]).slice(0, 6), at: V(q?.at) }));
  need(lines.length + planes.length >= 1, "Give at least one line (point and direction) or one plane (normal [A, B, C] and d, for Ax + By + Cz = d)."); need(lines.length <= 3 && planes.length <= 2 && points.length <= 4, "Show at most 3 lines, 2 planes and 4 points at once.");
  lines.forEach((l) => { need(ok3(l.p) && ok3(l.d), `Line ${l.name} needs a point [x, y, z] and a direction [a, b, c].`); need(!zero(l.d), `Line ${l.name} has the zero vector as its direction, so it has no direction.`); });
  planes.forEach((q) => { need(ok3(q.n) && Number.isFinite(q.D), `Plane ${q.name} needs a normal [A, B, C] and d, for Ax + By + Cz = d.`); need(!zero(q.n), `Plane ${q.name} has the zero vector as its normal.`); q.foot = q.n.map((x) => (x * q.D) / dot(q.n, q.n)); });
  points.forEach((q) => need(ok3(q.at), `Point ${q.name} needs coordinates [x, y, z].`));
  const rel = [], marks = [], extra = [], facts = {};
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const a = lines[i], b = lines[j], c = cross(a.d, b.d), w = sub(b.p, a.p), pair = `${a.name} and ${b.name}`;
    if (zero(c)) { rel.push(zero(cross(w, a.d)) ? `${pair} are the same line.` : `${pair} are parallel and distinct: their direction vectors are scalar multiples.`); continue; }
    const t = dot(cross(w, b.d), c) / dot(c, c), gap = Math.abs(dot(w, c)) / len(c);
    if (gap < 1e-7) { const P = addv(a.p, a.d, t); marks.push(P); rel.push(`${pair} intersect at ${pt(P)}.`); (facts.intersections = facts.intersections || []).push({ of: pair, point: P.map((x) => sig(x)) }); }
    else { rel.push(`${pair} are skew: not parallel, and they never meet. Shortest distance ${mns(gap, 3)}.`); (facts.skew = facts.skew || []).push({ of: pair, distance: sig(gap) }); }
  }
  for (const l of lines) for (const q of planes) {
    const nd = dot(q.n, l.d), pair = `${l.name} and ${q.name}`;
    if (Math.abs(nd) < 1e-9) { rel.push(Math.abs(dot(q.n, l.p) - q.D) < 1e-7 ? `${l.name} lies in ${q.name}.` : `${l.name} is parallel to ${q.name} and never meets it: its direction is perpendicular to the normal.`); continue; }
    const t = (q.D - dot(q.n, l.p)) / nd, P = addv(l.p, l.d, t), angle = (Math.asin(Math.min(1, Math.abs(nd) / (len(q.n) * len(l.d)))) * 180) / Math.PI;
    marks.push(P); rel.push(`${pair} meet at ${pt(P)}, at ${mns(angle, 1)}° to the plane.`); (facts.intersections = facts.intersections || []).push({ of: pair, point: P.map((x) => sig(x)), angle_to_plane_deg: sig(angle, 3) });
  }
  if (planes.length === 2) {
    const [a, b] = planes, c = cross(a.n, b.n), pair = `${a.name} and ${b.name}`;
    if (zero(c)) rel.push(Math.abs(a.D * len(b.n) - b.D * len(a.n) * Math.sign(dot(a.n, b.n))) < 1e-7 * (1 + Math.abs(a.D)) ? `${pair} are the same plane.` : `${pair} are parallel: their normals are scalar multiples, so they never meet.`);
    else { const P = addv(cross(b.n, c).map((x) => (x * a.D) / dot(c, c)), cross(c, a.n).map((x) => (x * b.D) / dot(c, c))), angle = (Math.acos(Math.min(1, Math.abs(dot(a.n, b.n)) / (len(a.n) * len(b.n)))) * 180) / Math.PI; const gcd = (x, y) => (Math.abs(y) < 1e-9 ? Math.abs(x) : gcd(y, x % y)), whole = c.every((x) => Math.abs(x - Math.round(x)) < 1e-9), dv = whole ? c.map((x) => Math.round(x) / (c.map(Math.round).reduce(gcd) || 1)) : c; extra.push({ p: P, d: dv }); rel.push(`${pair} meet in a line with direction ${br(dv)} (the cross product of the normals), through ${pt(P)}. Angle between the planes: ${mns(angle, 1)}°.`); facts.line_of_intersection = { direction: dv.map((x) => sig(x)), point: P.map((x) => sig(x)), angle_between_planes_deg: sig(angle, 3) }; }
  }
  for (const q of points) for (const pl of planes) { const dist = Math.abs(dot(pl.n, q.at) - pl.D) / len(pl.n); rel.push(dist < 1e-9 ? `${q.name} is on ${pl.name}.` : `Distance from ${q.name} to ${pl.name}: ${mns(dist, 3)}.`); (facts.distances = facts.distances || []).push({ from: q.name, to: pl.name, distance: sig(dist) }); }
  // The box that holds everything worth seeing.
  const keyPts = [...lines.flatMap((l) => [l.p, addv(l.p, l.d)]), ...planes.map((q) => q.foot), ...points.map((q) => q.at), ...marks, ...extra.map((e) => e.p)];
  const B = Math.max(3, Math.ceil(Math.max(...keyPts.flat().map(Math.abs)) * 1.25)), k = 150 / B, p = pen();
  const S = (q) => [(q[1] - 0.5 * q[0]) * k, -(q[2] - 0.4 * q[0]) * k], inBox = (q) => q.every((x) => Math.abs(x) <= B + 1e-9);
  const clip = (P, d) => { let lo = -Infinity, hi = Infinity; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-12) { if (Math.abs(P[i]) > B) return null; continue; } const t1 = (-B - P[i]) / d[i], t2 = (B - P[i]) / d[i]; lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2)); } return lo < hi ? [addv(P, d, lo), addv(P, d, hi)] : null; };
  // Planes first (they sit behind): the piece of each plane inside the box.
  const pcols = ["#7fb4e6", "#9bd3a0"];
  planes.forEach((q, i) => {
    const corners = []; const E = [-B, B];
    for (const a of E) for (const b of E) { for (let ax = 0; ax < 3; ax++) { const P0 = [0, 0, 0], d = [0, 0, 0]; d[ax] = 1; P0[(ax + 1) % 3] = a; P0[(ax + 2) % 3] = b; if (Math.abs(q.n[ax]) < 1e-12) continue; const t = (q.D - dot(q.n, P0)) / q.n[ax]; if (Math.abs(t) <= B + 1e-9) { const c = [...P0]; c[ax] = t; corners.push(c); } } }
    need(corners.length >= 3, `Plane ${q.name} is too far from the origin to show with the other things. Check d.`);
    const cen = corners[0].map((_, j) => corners.reduce((s, c) => s + c[j], 0) / corners.length), u = sub(corners[0], cen), w = cross(q.n, u);
    corners.sort((c1, c2) => Math.atan2(dot(sub(c1, cen), w), dot(sub(c1, cen), u)) - Math.atan2(dot(sub(c2, cen), w), dot(sub(c2, cen), u)));
    p.line(corners.map(S), { close: true, c: pcols[i], w: 1.8, fill: pcols[i], op: 0.3 });
    const nu = q.n.map((x) => x / len(q.n)), tip = addv(q.foot, nu, B * 0.42), f = S(q.foot), e = S(tip); p.arrow(f[0], f[1], e[0], e[1], { c: i ? "#2f7d3a" : "#2b6cb0", w: 3 });
    p.text(e[0] + 8, e[1] - 6, `n = ${br(q.n)}`, { size: 16, c: i ? "#2f7d3a" : "#2b6cb0", bold: true, ...L, given: true });
    const lab = S(corners.reduce((best, c) => (S(c)[1] < S(best)[1] ? c : best))); p.text(lab[0] + 6, lab[1] - 8, `${q.name}: ${q.n.map((x, j) => (Math.abs(x) < 1e-12 ? "" : `${x < 0 ? "−" : j && q.n.slice(0, j).some((y) => Math.abs(y) > 1e-12) ? "+" : ""}${Math.abs(x) === 1 ? "" : mns(Math.abs(x), 2)}${"xyz"[j]}`)).filter(Boolean).join(" ")} = ${mns(q.D, 2)}`, { size: 16, c: i ? "#2f7d3a" : "#2b6cb0", bold: true, ...L, given: true });
  });
  // Axes through the origin.
  [[[1, 0, 0], "x"], [[0, 1, 0], "y"], [[0, 0, 1], "z"]].forEach(([d, n]) => { const a = S(d.map((x) => -x * B)), b = S(d.map((x) => x * B * 1.12)); p.line([a, S([0, 0, 0])], { w: 1.4, c: "#9a98ab", dash: "5 5" }); p.arrow(0, 0, b[0], b[1], { w: 1.8, c: "#6b6880", head: 9 }); p.text(b[0] + (n === "x" ? -14 : 8), b[1] + (n === "z" ? -4 : 14), n, { size: 17, c: "#6b6880", bold: true, ...L }); });
  p.text(S([0, B, 0])[0], S([0, B, 0])[1] + 20, mns(B), { anchor: "middle", size: 13, c: "#6b6880", ...L, tick: true });
  const lcols = ["blue", "purple", "orange"];
  lines.forEach((l, i) => { const seg = clip(l.p, l.d); need(seg, `Line ${l.name} does not pass near the origin, so it cannot be shown with the rest.`); const [a, b] = seg.map(S); p.line([a, b], { c: lcols[i], w: 3 }); const P0 = S(l.p), tip = S(addv(l.p, l.d)); if (inBox(addv(l.p, l.d))) p.arrow(P0[0], P0[1], tip[0], tip[1], { c: lcols[i], w: 5 }); p.circle(P0[0], P0[1], 5, { c: lcols[i], fill: lcols[i], w: 1, op: 1 }); p.text(b[0] + 8, b[1] + (i % 2 ? 16 : -6), `${l.name}: ${pt(l.p)} + t${br(l.d)}`, { size: 16, c: lcols[i], bold: true, ...L, given: true }); });
  extra.forEach((e) => { const seg = clip(e.p, e.d); if (seg) { const [a, b] = seg.map(S); p.line([a, b], { c: "red", w: 4 }); p.text(a[0] + 8, a[1] + 18, `where they meet: direction ${br(e.d)}`, { size: 16, c: "red", bold: true, ...L }); } });
  points.forEach((q) => { const s = S(q.at); p.circle(s[0], s[1], 5.5, { c: "#2b2a3a", fill: "#2b2a3a", w: 1, op: 1 }); p.text(s[0] + 9, s[1] - 8, `${q.name}${pt(q.at)}`, { size: 16, bold: true, ...L, given: true }); });
  marks.forEach((P) => { const s = S(P); p.circle(s[0], s[1], 7, { c: "red", fill: "red", w: 1, op: 1 }); p.text(s[0] + 11, s[1] + 20, pt(P), { size: 17, c: "red", bold: true, ...L }); });
  facts.relationships = rel;
  facts.lines = lines.map((l) => ({ name: l.name, point: l.p, direction: l.d })); facts.planes = planes.map((q) => ({ name: q.name, normal: q.n, d: q.D }));
  const wrapped = rel.slice(0, 4).flatMap((r) => { const out = []; for (const w of r.split(" ")) { if (out.length && (out[out.length - 1] + " " + w).length <= 56) out[out.length - 1] += " " + w; else out.push(w); } return out; });
  wrapped.forEach((r, i) => p.text(-B * k * 1.5, B * k * 1.45 + 34 + i * 24, r, { size: 18, ...L }));
  return finish(p, { scale: "schematic", note: "x comes towards you, y goes right, z goes up. A thick arrow on a line is its direction vector; an arrow off a plane is its normal.", facts });
}

// Energy levels of an atom and the photons for jumps between them.
function energyLevels(spec) {
  const custom = list(spec.levels_eV).map(num);
  const lv = custom.length ? custom.slice().sort((a, b) => a - b).map((E, i) => ({ n: i + 1, E })) : Array.from({ length: 6 }, (_, i) => ({ n: i + 1, E: -13.6 / ((i + 1) * (i + 1)) }));
  if (custom.length) need(custom.length >= 2 && custom.length <= 7 && custom.every(Number.isFinite), "Give 2 to 7 level energies in eV (negative for bound levels).");
  const tr = list(spec.transitions).map((t) => ({ from: num(t?.from), to: num(t?.to) }));
  need(tr.length <= 4, "Show at most 4 transitions at once.");
  tr.forEach((t) => { need(lv.some((l) => l.n === t.from) && lv.some((l) => l.n === t.to) && t.from !== t.to, `A transition needs two different levels between n = 1 and n = ${lv.length}.`); });
  const p = pen(), W = 330, gap = 46, Y = (n) => -(n - 1) * gap, band = (nm) => (nm < 380 ? "ultraviolet" : nm <= 750 ? "visible" : "infrared");
  lv.forEach((l) => { p.line([[0, Y(l.n)], [W, Y(l.n)]], { w: 2.5 }); p.text(-12, Y(l.n) + 6, `n = ${l.n}`, { anchor: "end", size: 17, bold: true, ...L, given: true }); p.text(W + 12, Y(l.n) + 6, `${mns(l.E, 2)} eV`, { size: 17, ...L, given: true }); });
  if (!custom.length) { const yTop = Y(lv.length) - gap; p.line([[0, yTop], [W, yTop]], { w: 1.8, dash: "6 6", c: "#6b6880" }); p.text(-12, yTop + 6, "n = ∞", { anchor: "end", size: 16, c: "#6b6880", ...L, given: true }); p.text(W + 12, yTop + 6, "0 eV (ionised)", { size: 16, c: "#6b6880", ...L, given: true }); }
  const out = tr.map((t, i) => {
    const Ea = lv.find((l) => l.n === t.from).E, Eb = lv.find((l) => l.n === t.to).E, dE = Math.abs(Ea - Eb), nm = 1239.84 / dE, emit = Ea > Eb, x = 40 + (i * (W - 80)) / Math.max(tr.length - 1, 1) * (tr.length > 1 ? 1 : 0.5) + (tr.length === 1 ? (W - 80) / 2 : 0), col = emit ? "red" : "blue";
    p.arrow(x, Y(t.from), x, Y(t.to) + (emit ? -3 : 3), { c: col, w: 3.5 });
    p.text(-50, 52 + i * 27, `n = ${t.from} → ${t.to}: ${emit ? "emits" : "absorbs"} a photon of ${mns(dE, 3)} eV, λ = hc/E = ${mns(nm, nm < 1000 ? 1 : 0)} nm (${band(nm)})`, { size: 17, c: col, bold: true, ...L });
    return { from: t.from, to: t.to, photon_energy_eV: sig(dE), wavelength_nm: sig(nm), frequency_Hz: sig((dE * 1.602177e-19) / 6.62607e-34), type: emit ? "emission" : "absorption", region: band(nm) };
  });
  return finish(p, { scale: "schematic", note: `${custom.length ? "" : "Hydrogen: Eₙ = −13.6 eV ÷ n². "}The levels are evenly spaced here for reading; the real gaps shrink quickly towards the top. Only these energies are allowed, so only these photon energies appear.`, facts: { levels: lv.map((l) => ({ n: l.n, energy_eV: sig(l.E) })), transitions: out } });
}

for (const [name, subject, fn] of [["sign_chart", "mathematics", signChart], ["motion_graphs", "physics", motionGraphs], ["circular_motion", "physics", circularMotion], ["energy_bars", "physics", energyBars], ["orbit", "physics", orbit], ["space3d", "mathematics", space3d], ["energy_levels", "physics", energyLevels]]) diagrams._add(name, subject, fn);
})();

/* ---------- Economics kinds (IB Economics): markets, AD/AS, the PPC and the Lorenz curve ---------- */
// Every number on these is worked out from what the tutor gives: equilibria from the demand and supply
// equations (IB's Qd = a − bP and Qs = c + dP), tax and subsidy burdens, surpluses, welfare losses, Gini.
(() => {
const { pen, finish, need, num, has, fmt, list, word } = diagrams._kit;
const L = { free: true, quiet: true };
const sig = (v, n = 4) => Number(Number(v).toPrecision(n));
const m2 = (v) => fmt(v, 2).replace("-", "−");
const area = (pts) => Math.abs(pts.reduce((s, [x, y], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; return s + x * y2 - x2 * y; }, 0)) / 2;
const GREY = "#6b6880";
function axes(p, W, H, xl, yl) {
  p.arrow(0, 0, W + 18, 0, { w: 2.2, head: 10 }); p.arrow(0, 0, 0, -H - 18, { w: 2.2, head: 10 });
  p.text(0, -H - 30, yl, { size: 16, bold: true, ...L }); p.text(W + 18, 44, xl, { size: 16, bold: true, anchor: "end", ...L });
}

// ----- a market: demand and supply lines, with shifts, a tax, a subsidy, a price control or an externality -----
// A line is Q = A + B·P (demand has B < 0). Moving it up by k (a tax, a higher cost) gives Q = A + B(P − k).
const up = (ln, k) => ({ A: ln.A - ln.B * k, B: ln.B });
const meet = (l1, l2) => { const P = (l2.A - l1.A) / (l1.B - l2.B); return { P, Q: l1.A + l1.B * P }; };
const priceAt = (ln, Q) => (Q - ln.A) / ln.B;
function market(spec) {
  const dm = spec.demand || {}, sp = spec.supply || {};
  need(has(dm.a) && has(dm.b) && num(dm.a) > 0 && num(dm.b) > 0, 'Give demand as {"a": 100, "b": 10} for Qd = a − bP, with a and b above 0.');
  need(has(sp.c) && has(sp.d) && num(sp.d) > 0, 'Give supply as {"c": -20, "d": 10} for Qs = c + dP, with d above 0 (c can be negative or 0).');
  const p = pen(), D = { A: num(dm.a), B: -num(dm.b) }, S = { A: num(sp.c), B: num(sp.d) };
  const t = has(spec.tax) ? num(spec.tax) : 0, sub = has(spec.subsidy) ? num(spec.subsidy) : 0, ceil = has(spec.price_ceiling) ? num(spec.price_ceiling) : NaN, floor = has(spec.price_floor) ? num(spec.price_floor) : NaN;
  const ext = spec.externality && typeof spec.externality === "object" ? { type: word(spec.externality.type), k: num(spec.externality.per_unit) } : null;
  const nd = spec.new_demand && typeof spec.new_demand === "object" ? spec.new_demand : null, ns = spec.new_supply && typeof spec.new_supply === "object" ? spec.new_supply : null;
  const modes = [t > 0, sub > 0, Number.isFinite(ceil), Number.isFinite(floor), Boolean(ext), Boolean(nd || ns)].filter(Boolean).length;
  need(modes <= 1, "Show one thing at a time: a shift (new_demand and/or new_supply), a tax, a subsidy, a price ceiling, a price floor or an externality.");
  need(t >= 0 && sub >= 0, "A tax or subsidy is a positive amount per unit.");
  const e = meet(D, S);
  need(e.P > 0 && e.Q > 0, `These lines meet at P = ${m2(e.P)}, Q = ${m2(e.Q)}: the equilibrium must have a positive price and quantity. Check a, b, c and d.`);
  const pl = String(spec.price_label || "Price ($)").slice(0, 26), ql = String(spec.quantity_label || (spec.good ? `Quantity of ${String(spec.good).slice(0, 18)}` : "Quantity")).slice(0, 32);
  const curves = [], marks = [], shade = [], facts = { equilibrium_price: sig(e.P), equilibrium_quantity: sig(e.Q) };
  let note = `Qd = ${m2(D.A)} − ${m2(-D.B)}P and Qs = ${m2(S.A)} + ${m2(S.B)}P meet where Qd = Qs.`;
  const cs = (Dl, pt) => area([[0, -Dl.A / Dl.B], [0, pt.P], [pt.Q, pt.P]]);
  const ps = (Sl, pt) => { const p0 = priceAt(Sl, 0); return p0 >= 0 ? area([[0, p0], [0, pt.P], [pt.Q, pt.P]]) : area([[0, 0], [Sl.A, 0], [pt.Q, pt.P], [0, pt.P]]); };
  const Dc = { ln: D, name: ext && /consumption/.test(ext.type) ? "D = MPB" : ext ? "D = MSB = MPB" : nd ? "D₁" : "D", c: "blue", aka: ["demand", "the demand curve", ...(ext ? ["marginal private benefit", "mpb"] : []), ...(nd ? ["original demand", "d1", "d one"] : [])] };
  const Sc = { ln: S, name: ext && /production/.test(ext.type) ? "S = MPC" : ext ? "S = MPC = MSC" : ns ? "S₁" : "S", c: "red", aka: ["supply", "the supply curve", ...(ext ? ["marginal private cost", "mpc"] : []), ...(ns ? ["original supply", "s1", "s one"] : [])] };
  curves.push(Dc, Sc);
  marks.push({ pt: e, p: nd || ns ? "P₁" : t || sub || ext ? "Pe" : "Pe", q: nd || ns ? "Q₁" : "Qe" });
  if (spec.show_surplus && modes === 0) { shade.push({ pts: [[0, -D.A / D.B], [0, e.P], [e.Q, e.P]], c: "blue", label: "CS" }); const p0 = priceAt(S, 0); shade.push({ pts: p0 >= 0 ? [[0, p0], [0, e.P], [e.Q, e.P]] : [[0, 0], [S.A, 0], [e.Q, e.P], [0, e.P]], c: "red", label: "PS" }); facts.consumer_surplus = sig(cs(D, e)); facts.producer_surplus = sig(ps(S, e)); }
  if (nd || ns) {
    let D2 = D, S2 = S;
    if (nd) { need(has(nd.a) && has(nd.b) && num(nd.b) > 0, 'new_demand needs {"a", "b"} like demand.'); D2 = { A: num(nd.a), B: -num(nd.b) }; curves.push({ ln: D2, name: "D₂", c: "blue", dash: "9 6", base: Dc, aka: ["new demand", "d2", "d two"] }); }
    if (ns) { need(has(ns.c) && has(ns.d) && num(ns.d) > 0, 'new_supply needs {"c", "d"} like supply.'); S2 = { A: num(ns.c), B: num(ns.d) }; curves.push({ ln: S2, name: "S₂", c: "red", dash: "9 6", base: Sc, aka: ["new supply", "s2", "s two"] }); }
    const e2 = meet(D2, S2); need(e2.P > 0 && e2.Q > 0, "After the shift the lines must still meet at a positive price and quantity.");
    marks.push({ pt: e2, p: "P₂", q: "Q₂", from: e });
    const dir = (a, b) => (Math.abs(a - b) < 1e-9 ? "unchanged" : b > a ? "rises" : "falls");
    Object.assign(facts, { new_price: sig(e2.P), new_quantity: sig(e2.Q), price: dir(e.P, e2.P), quantity: dir(e.Q, e2.Q), demand_shift: nd ? (D2.A + D2.B * e.P > D.A + D.B * e.P ? "right (increase in demand)" : "left (decrease in demand)") : "none", supply_shift: ns ? (S2.A + S2.B * e.P > S.A + S.B * e.P ? "right (increase in supply)" : "left (decrease in supply)") : "none" });
    note += ` The shift moves the equilibrium from (${m2(e.Q)}, ${m2(e.P)}) to (${m2(e2.Q)}, ${m2(e2.P)}).`;
  }
  if (t > 0) {
    const St = up(S, t), et = meet(D, St); need(et.Q > 0, "That tax is so large nothing would be sold. Use a smaller tax.");
    const pp = et.P - t; curves.push({ ln: St, name: "S + tax", c: "red", dash: "9 6", base: Sc, aka: ["s plus tax", "the tax", "supply plus tax", "new supply"] });
    marks.push({ pt: et, p: "Pc", q: "Qt", from: e }); marks.push({ pt: { P: pp, Q: et.Q }, p: "Pp", q: null, from: e });
    shade.push({ pts: [[0, pp], [et.Q, pp], [et.Q, et.P], [0, et.P]], c: "green", label: "tax revenue", at: [et.Q / 2, et.P], above: true }); shade.push({ pts: [[et.Q, et.P], [et.Q, pp], [e.Q, e.P]], c: "orange", label: "" });
    Object.assign(facts, { tax_per_unit: t, price_consumers_pay: sig(et.P), price_producers_keep: sig(pp), quantity_after_tax: sig(et.Q), tax_revenue: sig(t * et.Q), consumer_burden_per_unit: sig(et.P - e.P), producer_burden_per_unit: sig(e.P - pp), consumer_share_of_tax: `${fmt(((et.P - e.P) / t) * 100, 1)}%`, deadweight_loss: sig(0.5 * t * (e.Q - et.Q)) });
    note += ` A tax of ${m2(t)} per unit shifts supply up by ${m2(t)}: green is the government's revenue, orange the welfare (deadweight) loss.`;
  }
  if (sub > 0) {
    const Ss = up(S, -sub), es = meet(D, Ss); need(es.P > 0, "That subsidy would push the price below zero. Use a smaller one.");
    const pp = es.P + sub; curves.push({ ln: Ss, name: "S − subsidy", c: "red", dash: "9 6", base: Sc, aka: ["s minus subsidy", "the subsidy", "supply minus subsidy", "new supply"] });
    marks.push({ pt: es, p: "Pc", q: "Qs", from: e }); marks.push({ pt: { P: pp, Q: es.Q }, p: "Pp", q: null, from: e });
    shade.push({ pts: [[0, es.P], [es.Q, es.P], [es.Q, pp], [0, pp]], c: "green", label: "subsidy cost", at: [Math.max(0, D.A + D.B * pp) * 0.45, pp], above: true });
    Object.assign(facts, { subsidy_per_unit: sub, price_consumers_pay: sig(es.P), price_producers_receive: sig(pp), quantity_after_subsidy: sig(es.Q), government_spending: sig(sub * es.Q), deadweight_loss: sig(0.5 * sub * (es.Q - e.Q)) });
    note += ` A subsidy of ${m2(sub)} per unit shifts supply down by ${m2(sub)}: green is what it costs the government.`;
  }
  const flat = []; // price lines that change nothing
  const control = (Pc, isCeil) => {
    need(Pc > 0, "A price control must be above 0.");
    const named = String(spec.title || ""), low = /\bfloor|\bminimum/i.test(named), high = /\bceiling|\bmaximum/i.test(named);
    need(isCeil ? !low || high : !high || low, isCeil ? "The title says price floor but you sent price_ceiling. Use price_floor." : "The title says price ceiling but you sent price_floor. Use price_ceiling.");
    need(Pc <= Math.max(-D.A / D.B, e.P * 2), `At a price of ${m2(Pc)} nobody would buy anything, so it is off the diagram. Demand reaches zero at ${m2(-D.A / D.B)} and the equilibrium price is ${m2(e.P)}: pick a price near those.`);
    if (isCeil ? Pc >= e.P : Pc <= e.P) {
      flat.push({ P: Pc, label: isCeil ? "Pmax (no effect)" : "Pmin (no effect)" });
      Object.assign(facts, isCeil ? { maximum_price: Pc, shortage: 0 } : { minimum_price: Pc, surplus: 0 }, { effect: "none: the market already settles at the equilibrium price, which this control allows", price_people_pay: sig(e.P), quantity_traded: sig(e.Q) });
      note += isCeil ? ` The maximum price of ${m2(Pc)} is at or above the equilibrium price, so it changes nothing: there is no shortage.` : ` The minimum price of ${m2(Pc)} is at or below the equilibrium price, so it changes nothing: there is no surplus.`;
      return null;
    }
    const qd = Math.max(0, D.A + D.B * Pc), qs = Math.max(0, S.A + S.B * Pc);
    marks.push({ pt: { P: Pc, Q: Math.min(qd, qs) }, p: isCeil ? "Pmax" : "Pmin", q: isCeil ? "Qs" : "Qd" }); marks.push({ pt: { P: Pc, Q: Math.max(qd, qs) }, p: null, q: isCeil ? "Qd" : "Qs" });
    Object.assign(facts, isCeil ? { maximum_price: Pc, quantity_demanded: sig(qd), quantity_supplied: sig(qs), shortage: sig(qd - qs) } : { minimum_price: Pc, quantity_demanded: sig(qd), quantity_supplied: sig(qs), surplus: sig(qs - qd) });
    note += isCeil ? ` At a maximum price of ${m2(Pc)}, ${m2(qd)} are demanded but only ${m2(qs)} supplied: a shortage of ${m2(qd - qs)}.` : ` At a minimum price of ${m2(Pc)}, ${m2(qs)} are supplied but only ${m2(qd)} demanded: a surplus of ${m2(qs - qd)}.`;
    return { Pc, qd, qs };
  };
  const ctl = Number.isFinite(ceil) ? control(ceil, true) : Number.isFinite(floor) ? control(floor, false) : null;
  if (ext) {
    const T = { negative_production: ["supply", 1, "MSC"], positive_production: ["supply", -1, "MSC"], negative_consumption: ["demand", -1, "MSB"], positive_consumption: ["demand", 1, "MSB"] }[ext.type];
    need(T, 'externality.type is "negative_production", "negative_consumption", "positive_production" or "positive_consumption".'); need(ext.k > 0, "Give externality.per_unit: the external cost or benefit per unit, above 0.");
    const social = up(T[0] === "supply" ? S : D, T[1] * ext.k), opt = T[0] === "supply" ? meet(D, social) : meet(social, S);
    need(opt.Q > 0 && opt.P > 0, "With that external cost the best quantity would be zero or less. Use a smaller per_unit.");
    curves.push({ ln: social, name: T[2], c: T[0] === "supply" ? "red" : "blue", dash: "9 6", base: T[0] === "supply" ? Sc : Dc, aka: T[2] === "MSC" ? ["marginal social cost", "msc", "social cost"] : ["marginal social benefit", "msb", "social benefit"] });
    marks.push({ pt: opt, p: "P*", q: "Q*", from: e });
    shade.push({ pts: [[e.Q, e.P], [e.Q, priceAt(social, e.Q)], [opt.Q, opt.P]], c: "orange", label: "" });
    Object.assign(facts, { market_quantity: sig(e.Q), market_price: sig(e.P), socially_optimal_quantity: sig(opt.Q), socially_optimal_price: sig(opt.P), market_failure: e.Q > opt.Q ? "overproduction / overconsumption" : "underproduction / underconsumption", welfare_loss: sig(0.5 * ext.k * Math.abs(e.Q - opt.Q)) });
    note += ` The market makes Qe where private costs and benefits meet; society's best is Q*, where ${T[2]} meets the other curve. Orange is the welfare loss.`;
  }
  // The frame: room for every curve's intercepts and every price that matters.
  const Ps = [e.P, ...flat.map((x) => x.P), ...marks.map((m) => m.pt.P), ...curves.filter((c) => c.ln.B < 0).map((c) => -c.ln.A / c.ln.B)];
  const Ptop = Math.max(...Ps) * 1.12, Qtop = Math.max(...curves.filter((c) => c.ln.B < 0).map((c) => c.ln.A), ...marks.map((m) => m.pt.Q)) * 1.1;
  const W = 420, H = 320, X = (q) => (q / Qtop) * W, Y = (pr) => -(pr / Ptop) * H;
  axes(p, W, H, ql, pl);
  for (const c of curves) {
    // the part of Q = A + BP inside the frame
    const P0 = Math.max(0, Math.min((0 - c.ln.A) / c.ln.B, (Qtop - c.ln.A) / c.ln.B)), P1 = Math.min(Ptop, Math.max((0 - c.ln.A) / c.ln.B, (Qtop - c.ln.A) / c.ln.B));
    if (!(P1 > P0)) continue;
    const a = [X(c.ln.A + c.ln.B * P0), Y(P0)], b = [X(c.ln.A + c.ln.B * P1), Y(P1)];
    c.pts = [a, b];
    // a curve that moves (a shift, a tax, a social cost) grows out of the one it moves from
    const li = p.line([a, b], { c: c.c, w: 3, ...(c.dash ? { dash: c.dash } : {}), ...(c.base?.pts ? { from: c.base.pts.map((q) => [...q]) } : {}) });
    const end = c.ln.B < 0 ? a : b; // demand is labelled at its low end, supply at its top
    p.text(end[0] + 8, end[1] + (c.ln.B < 0 ? -10 : 4), c.name, { size: 18, bold: true, c: c.c, aka: c.aka, hl: p.items.indexOf(li) });
  }
  if (ctl) { p.line([[0, Y(ctl.Pc)], [W, Y(ctl.Pc)]], { w: 2.4, c: "purple" }); p.text(X(Math.max(ctl.qd, ctl.qs)) + 12, Y(ctl.Pc) - 8, Number.isFinite(ceil) ? `shortage ${m2(ctl.qd - ctl.qs)}` : `surplus ${m2(ctl.qs - ctl.qd)}`, { size: 16, c: "purple", bold: true }); }
  for (const f of flat) { p.line([[0, Y(f.P)], [W, Y(f.P)]], { w: 2.4, c: "purple" }); p.text(W + 10, Y(f.P) + 5, f.label, { size: 16, c: "purple", bold: true }); p.text(-10, Y(f.P) + 6, m2(f.P), { size: 15, anchor: "end", ...L }); }
  const seenP = [], seenQ = [];
  for (const m of marks) {
    const x = X(m.pt.Q), y = Y(m.pt.P);
    p.line([[0, y], [x, y], [x, 0]], { w: 1.2, dash: "5 5", c: GREY });
    p.dot(x, y, { c: "#2b2a3a", ...(m.from ? { from: [X(m.from.Q), Y(m.from.P)] } : {}) }); // a new equilibrium slides from the old one
    if (m.p && !seenP.some((v) => Math.abs(v - y) < 16)) { seenP.push(y); p.text(-10, y + 6, `${m.p} ${m2(m.pt.P)}`, { size: 15, anchor: "end", ...L }); }
    if (m.q && !seenQ.some((v) => Math.abs(v[0] - x) < 2)) { const row = seenQ.some((v) => Math.abs(v[0] - x) < 62 && v[1] === 22) ? 42 : 22; seenQ.push([x, row]); p.text(x, row, `${m.q} ${m2(m.pt.Q)}`, { size: 15, anchor: "middle", ...L }); }
  }
  // the shaded areas come after the curves and points that make them (the board still paints them underneath)
  for (const s of shade) { p.line(s.pts.map(([q, pr]) => [X(q), Y(pr)]), { close: true, c: s.c, w: 0, fill: s.c, op: 0.22, bg: true }); }
  for (const s of shade) if (s.label) { const [cx, cy] = s.at || [s.pts.reduce((v, q) => v + q[0], 0) / s.pts.length, s.pts.reduce((v, q) => v + q[1], 0) / s.pts.length]; p.text(X(cx), Y(cy) + (s.above ? -8 : 5), s.label, { size: 14, anchor: "middle", bold: true, c: "#2b2a3a", ...(s.at ? L : {}) }); }
  return finish(p, { scale: "scale", note, facts });
}

// ----- AD/AS: the neoclassical (with LRAS) and Keynesian models, with one or two shifts -----
function adas(spec) {
  const model = word(spec.model || "neoclassical"), keyn = model === "keynesian";
  need(keyn || model === "neoclassical", 'model is "neoclassical" or "keynesian".');
  const shifts = list(spec.shifts).map((s) => ({ curve: String(s?.curve || "").toUpperCase(), dir: word(s?.direction) }));
  need(shifts.length <= 2 && shifts.every((s) => /^(AD|SRAS|LRAS|AS)$/.test(s.curve) && /^(right|left)$/.test(s.dir)), 'shifts is up to two of {"curve": "AD", "SRAS", "LRAS" (or "AS" in the Keynesian model), "direction": "right" or "left"}.');
  need(!keyn || shifts.every((s) => s.curve !== "SRAS" && s.curve !== "LRAS"), 'The Keynesian model has one AS curve: shift "AS" or "AD".');
  need(keyn || shifts.every((s) => s.curve !== "AS"), 'In the neoclassical model shift "SRAS" or "LRAS".');
  const by = (c) => shifts.filter((s) => s.curve === c).reduce((v, s) => v + (s.dir === "right" ? 1 : -1), 0);
  const p = pen(), W = 400, H = 320, X = (y) => (y / 10) * W, Yp = (pr) => -(pr / 12) * H, k = 0.9, step = 1.6;
  const facts = {};
  let Yf = keyn ? 7 : 6;
  const start = word(spec.start || (keyn ? "near_full" : "full_employment"));
  axes(p, W, H, "Real output (real GDP)", "Average price level");
  const crossAt = (asf, Pa, yMax) => { let lo = 0, hi = yMax; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (asf(m) < Pa - k * m) lo = m; else hi = m; } return { Y: lo, P: Pa - k * lo }; };
  const draw = (f, y0, y1, o) => { const pts = []; for (let i = 0; i <= 40; i++) { const y = y0 + ((y1 - y0) * i) / 40, pr = f(y); if (pr >= 0 && pr <= 12) pts.push([X(y), Yp(pr)]); } if (pts.length > 1) p.line(pts, o); return pts; };
  let as1, as2, Yf2 = Yf, capY;
  if (keyn) {
    // flat at 3, then a quarter-circle that rises and turns exactly vertical at Yf (at the top of the chart)
    const kas = (shift) => { const yf = Yf + shift; return (y) => (y <= yf - 3 ? 3 : y >= yf ? 99 : 3 + 8.5 * (1 - Math.sqrt(1 - ((y - (yf - 3)) / 3) ** 2))); };
    as1 = kas(0); Yf2 = Yf + by("AS") * 1.2; as2 = kas(Yf2 - Yf); capY = (yf) => yf;
  } else {
    const sras = (shift) => (y) => 1 + 0.75 * (y - shift);
    as1 = sras(0); as2 = sras(by("SRAS") * step); Yf2 = Yf + by("LRAS") * 1.2;
  }
  const gapY = { full_employment: 0, recessionary_gap: -1.6, inflationary_gap: 1.6, recession: 0, near_full: 0, full: 0 }[start];
  need(gapY !== undefined, keyn ? 'start is "recession" (the flat part of AS), "near_full" (the curved part) or "full" (the vertical part).' : 'start is "full_employment", "recessionary_gap" or "inflationary_gap".');
  const y0 = keyn ? { recession: 2.5, near_full: 5.5, full: 6.916 }[start] : Yf + gapY;
  const Pa1 = as1(y0) + k * y0, Pa2 = Pa1 + by("AD") * k * (keyn ? 1.3 : step); // in the Keynesian model a shift from the flat part stays on the flat part
  const yMax1 = keyn ? Yf : 10, yMax2 = keyn ? Yf2 : 10;
  // the Keynesian AS is drawn rising to 7.5 and then straight up at Yf: AD high enough meets the vertical part
  const cross = (asf, Pa, yMax) => crossAt(asf, Pa, yMax);
  const e1 = cross(as1, Pa1, yMax1), e2 = cross(as2, Pa2, yMax2);
  const adChanged = by("AD") !== 0, asChanged = keyn ? by("AS") !== 0 : by("SRAS") !== 0;
  // curves
  if (keyn) {
    // one unbroken line: flat, rising, then straight up at full employment
    const kd = (f, yf, o) => { const pts = [[X(0), Yp(f(0))], [X(yf - 3), Yp(f(yf - 3))]]; for (let i = 1; i <= 80; i++) { const u = i / 80, y = yf - 3 + 3 * (1 - (1 - u) ** 3), pr = f(Math.min(y, yf - 1e-6)); if (pr > 11.5) break; pts.push([X(y), Yp(pr)]); } pts.push([X(yf), Yp(11.5)]); p.line(pts, o); return pts; };
    const k1 = kd(as1, Yf, { c: "red", w: 3 }); p.text(X(Yf) + 8, Yp(11.4), asChanged ? "AS₁" : "AS", { size: 17, bold: true, c: "red" });
    if (asChanged) { kd(as2, Yf2, { c: "red", w: 3, dash: "9 6", from: k1 }); p.text(X(Yf2) + 8, Yp(10.4), "AS₂", { size: 17, bold: true, c: "red" }); }
    p.text(X(Yf), 22, "Yf", { size: 15, anchor: "middle", ...L }); if (asChanged) p.text(X(Yf2), 40, "Yf₂", { size: 15, anchor: "middle", ...L });
  } else {
    p.line([[X(Yf), 0], [X(Yf), Yp(11.5)]], { c: "purple", w: 3 }); p.text(X(Yf) + 6, Yp(11.6), by("LRAS") ? "LRAS₁" : "LRAS", { size: 17, bold: true, c: "purple" });
    if (by("LRAS")) { p.line([[X(Yf2), 0], [X(Yf2), Yp(11.5)]], { c: "purple", w: 3, dash: "9 6", from: [[X(Yf), 0], [X(Yf), Yp(11.5)]] }); p.text(X(Yf2) + 6, Yp(10.6), "LRAS₂", { size: 17, bold: true, c: "purple" }); }
    const s1 = draw(as1, 0, 10, { c: "red", w: 3 }); p.text(s1.at(-1)[0] + 8, s1.at(-1)[1] + 6, asChanged ? "SRAS₁" : "SRAS", { size: 17, bold: true, c: "red" });
    if (asChanged) { const s2 = draw(as2, 0, 10, { c: "red", w: 3, dash: "9 6", from: s1 }); p.text(s2.at(-1)[0] + 8, s2.at(-1)[1] + 6, "SRAS₂", { size: 17, bold: true, c: "red" }); }
    p.text(X(Yf), 22, "Yf", { size: 15, anchor: "middle", ...L }); if (by("LRAS")) p.text(X(Yf2), 22, "Yf₂", { size: 15, anchor: "middle", ...L });
  }
  const adLine = (Pa, o, name) => { const pts = draw((y) => Pa - k * y, 0, 10, o); if (pts.length) p.text(pts.at(-1)[0] + 6, pts.at(-1)[1] - 6, name, { size: 17, bold: true, c: "blue" }); return pts; };
  const ad1 = adLine(Pa1, { c: "blue", w: 3 }, adChanged ? "AD₁" : "AD"); if (adChanged) adLine(Pa2, { c: "blue", w: 3, dash: "9 6", from: ad1 }, "AD₂");
  const changed = adChanged || asChanged || (!keyn && by("LRAS"));
  const pts = changed && (adChanged || asChanged) ? [[e1, "1"], [e2, "2"]] : [[e1, ""]];
  const sameP = pts.length === 2 && Math.abs(Yp(e1.P) - Yp(e2.P)) < 14, sameY = pts.length === 2 && Math.abs(X(e1.Y) - X(e2.Y)) < 3;
  const yfs = [Yf, Yf2];
  for (const [e, n] of pts) {
    const x = X(e.Y), y = Yp(e.P), sub = n === "1" ? "₁" : n === "2" ? "₂" : "e";
    p.line([[0, y], [x, y], [x, 0]], { w: 1.2, dash: "5 5", c: GREY }); p.dot(x, y, { c: "#2b2a3a", ...(n === "2" ? { from: [X(e1.Y), Yp(e1.P)] } : {}) });
    if (!(sameP && n === "2")) p.text(-10, y + 6, sameP ? "P₁ = P₂" : `P${sub}`, { size: 15, anchor: "end", ...L });
    if (!(sameY && n === "2") && !yfs.some((v) => Math.abs(X(v) - x) < 3)) p.text(x, n === "2" ? 40 : 22, sameY ? "Y₁ = Y₂" : `Y${sub}`, { size: 15, anchor: "middle", ...L });
  }
  const dir = (a, b, tol = 0.02) => (Math.abs(a - b) < tol ? "unchanged" : b > a ? "rises" : "falls");
  const gap = (e, yf) => (Math.abs(e.Y - yf) < (keyn ? 0.1 : 0.05) ? "none: at full employment" : e.Y < yf ? "recessionary (deflationary) gap" : "inflationary gap");
  const fin = adChanged || asChanged ? e2 : e1, finYf = keyn ? Yf2 : Yf2;
  Object.assign(facts, { model, start, shifts: shifts.map((s) => `${s.curve} ${s.dir}`), price_level: adChanged || asChanged ? dir(e1.P, e2.P) : "unchanged", real_output: adChanged || asChanged ? dir(e1.Y, e2.Y, keyn ? 0.1 : 0.02) : "unchanged", output_gap_before: gap(e1, Yf), output_gap_after: gap(fin, finYf), ...(keyn ? { section_of_AS: e1.Y <= Yf - 3 + 0.01 ? "flat: spare capacity, so output changes with no inflation" : e1.Y >= Yf - 0.1 ? "vertical: full capacity, so only the price level changes" : "rising: bottlenecks, so output and the price level both rise" } : {}) });
  const note = keyn ? "Keynesian AS: flat while there is spare capacity, rising as bottlenecks appear, vertical at full employment output (Yf). Not to scale: the shapes, not the numbers, matter." : "Neoclassical model: SRAS slopes up; LRAS is vertical at full employment output (Yf), the economy's potential. Not to scale: the shapes, not the numbers, matter.";
  return finish(p, { scale: "schematic", note, facts });
}

// ----- the production possibilities curve -----
function ppc(spec) {
  const xg = String(spec.x_good || "Good X").slice(0, 22), yg = String(spec.y_good || "Good Y").slice(0, 22), Xm = num(spec.x_max), Ym = num(spec.y_max);
  need(Xm > 0 && Ym > 0, "Give x_max and y_max: the most of each good the economy can make if it makes only that good.");
  const straight = word(spec.shape) === "straight", f = (Xmax, Ymax) => (x) => (x >= Xmax ? 0 : straight ? Ymax * (1 - x / Xmax) : Ymax * Math.sqrt(1 - (x / Xmax) ** 2));
  const nX = has(spec.new_x_max) ? num(spec.new_x_max) : NaN, nY = has(spec.new_y_max) ? num(spec.new_y_max) : NaN, moved = Number.isFinite(nX) || Number.isFinite(nY);
  const X2 = Number.isFinite(nX) ? nX : Xm, Y2 = Number.isFinite(nY) ? nY : Ym; need(!moved || (X2 > 0 && Y2 > 0), "new_x_max and new_y_max must be above 0.");
  const top = Math.max(Xm, X2) * 1.12, rgt = Math.max(Ym, Y2) * 1.12, W = 360, H = 300, X = (x) => (x / top) * W, Y = (y) => -(y / rgt) * H;
  const p = pen(); axes(p, W, H, `${xg} (units)`, `${yg} (units)`);
  const curve = (Xmax, Ymax, o) => { const g = f(Xmax, Ymax), pts = []; for (let i = 0; i <= 48; i++) { const x = (Xmax * i) / 48; pts.push([X(x), Y(g(x))]); } p.line(pts, o); return pts; };
  const c1 = curve(Xm, Ym, { c: "blue", w: 3 }); p.text(X(Xm * 0.72) + 10, Y(f(Xm, Ym)(Xm * 0.72)) - 10, moved ? "PPC₁" : "PPC", { size: 17, bold: true, c: "blue" });
  if (moved) { curve(X2, Y2, { c: "green", w: 3, dash: "9 6", from: c1.map((q) => [...q]) }); p.text(X(X2 * 0.8) + 10, Y(f(X2, Y2)(X2 * 0.8)) - 10, "PPC₂", { size: 17, bold: true, c: "green" }); }
  p.text(X(Xm), 22, m2(Xm), { size: 15, anchor: "middle", ...L }); p.text(-10, Y(Ym) + 6, m2(Ym), { size: 15, anchor: "end", ...L });
  const g = f(Xm, Ym), pts = list(spec.points).slice(0, 5).map((q, i) => ({ label: String(q?.label || "ABCDE"[i]).slice(0, 3), x: num(q?.x), y: num(q?.y) }));
  need(pts.every((q) => q.x >= 0 && q.y >= 0), "Each point needs x and y, 0 or more.");
  const status = (q) => { const r = straight ? q.x / Xm + q.y / Ym : (q.x / Xm) ** 2 + (q.y / Ym) ** 2; return Math.abs(r - 1) < 0.02 ? "on the curve: efficient" : r < 1 ? "inside: inefficient (unemployed or wasted resources)" : "outside: unattainable with today's resources and technology"; };
  for (const q of pts) { p.dot(X(q.x), Y(q.y), { c: "#2b2a3a" }); p.text(X(q.x) + 9, Y(q.y) - 9, q.label, { size: 18, bold: true }); }
  const on = pts.filter((q) => /^on/.test(status(q))).sort((a, b) => a.x - b.x);
  const oc = on.slice(1).map((q, i) => { const a = on[i], dx = q.x - a.x, dy = a.y - q.y; return { from: a.label, to: q.label, gain: `${m2(dx)} ${xg}`, cost: `${m2(dy)} ${yg}`, opportunity_cost_per_unit_of_x: dx ? sig(dy / dx) : null }; });
  const facts = { shape: straight ? "straight: constant opportunity cost" : "bowed out: increasing opportunity cost, because resources are not equally good at making both goods", points: pts.map((q) => ({ label: q.label, x: q.x, y: q.y, status: status(q) })), ...(oc.length ? { moves_along_the_curve: oc } : {}), ...(moved ? { shift: X2 >= Xm && Y2 >= Ym ? "outward: economic growth (more or better resources or technology)" : X2 <= Xm && Y2 <= Ym ? "inward: a loss of resources (for example a disaster or war)" : "a pivot: a change affecting one good more than the other" } : {}) };
  return finish(p, { scale: "scale", note: `${straight ? "A straight PPC: each extra unit of one good always costs the same amount of the other." : "A bowed-out PPC: each extra unit of one good costs more and more of the other."} Points on the curve use every resource fully.`, facts });
}

// ----- the Lorenz curve and the Gini coefficient -----
function lorenz(spec) {
  const read = (v, what) => { const s = list(v).map(num); need(s.length >= 2 && s.length <= 10 && s.every((x) => x >= 0), `${what}: give 2 to 10 income shares in %, one per equal group of the population, poorest group first.`); const tot = s.reduce((a, b) => a + b, 0); need(Math.abs(tot - 100) <= 0.6, `${what}: the shares add up to ${m2(tot)}%, but they must add up to 100%.`); need(s.every((x, i) => !i || x >= s[i - 1] - 1e-9), `${what}: list the groups from poorest to richest, so each share is at least the one before.`); return s; };
  const s1 = read(spec.shares, "shares"), s2 = spec.compare ? read(spec.compare.shares, "compare.shares") : null;
  const cum = (s) => { const out = [[0, 0]]; let c = 0; s.forEach((v, i) => { c += v; out.push([((i + 1) / s.length) * 100, c]); }); return out; };
  const gini = (pts) => 1 - pts.slice(1).reduce((v, [x, y], i) => v + ((x - pts[i][0]) / 100) * ((y + pts[i][1]) / 100), 0);
  const c1 = cum(s1), c2 = s2 ? cum(s2) : null, S = 300, X = (x) => (x / 100) * S, Y = (y) => -(y / 100) * S;
  const p = pen();
  p.line([...c1.map(([x, y]) => [X(x), Y(y)]), [X(100), Y(100)], [X(0), Y(0)]], { close: true, w: 0, fill: "orange", op: 0.22, bg: true });
  axes(p, S, S, "Cumulative % of population", "Cumulative % of income");
  p.line([[X(0), Y(0)], [X(100), Y(100)]], { c: "#2b2a3a", w: 2.4 }); p.text(X(16), Y(66), "Line of perfect", { size: 15, ...L }); p.text(X(16), Y(66) + 18, "equality", { size: 15, ...L });
  p.line(c1.map(([x, y]) => [X(x), Y(y)]), { c: "blue", w: 3 }); p.text(X(78) + 6, Y(c1[Math.round(c1.length * 0.8) - 1][1]) + 26, String(spec.label || "Lorenz curve").slice(0, 26), { size: 16, bold: true, c: "blue" });
  if (c2) { p.line(c2.map(([x, y]) => [X(x), Y(y)]), { c: "green", w: 3, dash: "9 6", from: c1.map(([x, y]) => [X(x), Y(y)]) }); p.text(X(30), Y(c2[Math.max(1, Math.round(c2.length * 0.3))][1]) + 48, String(spec.compare.label || "Comparison").slice(0, 26), { size: 16, bold: true, c: "green" }); }
  p.text(X(62), Y(48) + 4, "A", { size: 20, bold: true, anchor: "middle", ...L }); p.text(X(86), Y(16), "B", { size: 20, bold: true, anchor: "middle", ...L });
  for (const v of [50, 100]) { p.text(X(v), 22, `${v}%`, { size: 14, anchor: "middle", tick: true, ...L }); p.text(-8, Y(v) + 5, `${v}%`, { size: 14, anchor: "end", tick: true, ...L }); }
  const g1 = gini(c1), facts = { gini: sig(g1, 3), cumulative_income_shares: c1.slice(1).map(([x, y]) => `${fmt(x, 0)}% of people: ${fmt(y, 1)}%`), poorest_group_share: `${m2(s1[0])}%`, richest_group_share: `${m2(s1.at(-1))}%`, ...(c2 ? { compare_gini: sig(gini(c2), 3), more_equal: gini(c2) < g1 ? String(spec.compare.label || "the comparison") : String(spec.label || "the first") } : {}) };
  return finish(p, { scale: "scale", note: `Gini = A ÷ (A + B) = ${fmt(g1, 2)}${c2 ? ` (${fmt(gini(c2), 2)} for the dashed curve)` : ""}: 0 is perfect equality, 1 is one person having everything. The further the curve bows from the diagonal, the more unequal incomes are.`, facts });
}

for (const [name, fn] of [["market", market], ["ad_as", adas], ["ppc", ppc], ["lorenz", lorenz]]) diagrams._add(name, "economics", fn);
})();

/* ======================================================================================
   GRADE 12 BIOLOGY: population growth, the action potential, feedback loops,
   transport across a membrane and the nephron. Every curve is worked out from the model's
   own equation; every other picture is a fixed drawing whose labels and arrows cannot be
   moved by the request, so a direction can never come out backwards.
   ====================================================================================== */
(() => {
"use strict";
const { pen, finish, need, num, has, fmt, list, word } = diagrams._kit;
const L = { free: true, quiet: true };
const sig = (v, n = 4) => Number(Number(v).toPrecision(n));
const big = (v) => (Math.abs(v) >= 10000 ? Math.round(v).toLocaleString("en-CA") : String(sig(v, 3))).replace("-", "−");
const rrect = (x, y, w, h, r) => { const pts = []; for (const [cx, cy, a0] of [[x + w - r, y + r, 0], [x + r, y + r, 90], [x + r, y + h - r, 180], [x + w - r, y + h - r, 270]]) for (let a = a0; a <= a0 + 90; a += 15) pts.push([cx + r * Math.cos((a * Math.PI) / 180), cy - r * Math.sin((a * Math.PI) / 180)]); return pts; };
const box = (p, x, y, w, h, lines, fill, size = 16) => { p.line(rrect(x - w / 2, y - h / 2, w, h, 10), { close: true, fill, op: 0.92, w: 2.2 }); const ls = [].concat(lines); ls.forEach((s, i) => p.text(x, y + size * 0.36 + (i - (ls.length - 1) / 2) * (size + 3), s, { anchor: "middle", size, bold: i === 0, ...L })); };
const wrap = (s, n) => { const out = [""]; for (const w of String(s).split(" ")) { if ((out[out.length - 1] + " " + w).trim().length <= n) out[out.length - 1] = (out[out.length - 1] + " " + w).trim(); else out.push(w); } return out; };
const nice = (v) => { const e = 10 ** Math.floor(Math.log10(v)), m = v / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e; };

// ---- Population growth: N = N₀e^(rt), and N = K / (1 + ((K − N₀)/N₀)e^(−rt)) ----
function populationGrowth(spec) {
  const model = word(spec.model) || (has(spec.carrying_capacity) ? "both" : "exponential");
  need(["exponential", "logistic", "both"].includes(model), 'model must be "exponential", "logistic" or "both".');
  const N0 = num(spec.initial), r = num(spec.rate), T = num(spec.time), K = num(spec.carrying_capacity), unit = String(spec.time_unit || "years").trim().slice(0, 14) || "years";
  need(N0 > 0 && Number.isFinite(N0), "Give initial, the starting population size (more than 0).");
  need(r > 0 && r <= 5, "Give rate, the growth rate r per unit of time as a decimal (for example 0.5), between 0 and 5.");
  need(T > 0 && r * T <= 40, "Give time, how long to show, so that rate × time is no more than 40.");
  const logi = model !== "exponential", expo = model !== "logistic";
  if (logi) need(K > N0, "A logistic curve needs carrying_capacity, larger than the initial population.");
  const E = (t) => N0 * Math.exp(r * t), G = (t) => K / (1 + ((K - N0) / N0) * Math.exp(-r * t));
  const top = logi ? K * 1.25 : E(T), yStep = nice(top / 5), yMax = Math.ceil(top / yStep - 1e-9) * yStep, xStep = nice(T / 6);
  const W = 520, H = 300, X = (t) => (t / T) * W, Y = (n) => -(n / yMax) * H, p = pen();
  for (let v = 0; v <= yMax + 1e-9; v += yStep) { if (v) p.line([[0, Y(v)], [W, Y(v)]], { w: 1, c: "#dcd9e8", bg: true }); p.text(-10, Y(v) + 6, big(v), { anchor: "end", size: 15, ...L, given: true }); }
  for (let v = 0; v <= T + 1e-9; v += xStep) { if (v) p.line([[X(v), 0], [X(v), -H]], { w: 1, c: "#dcd9e8", bg: true }); p.text(X(v), 22, String(sig(v, 3)), { anchor: "middle", size: 15, ...L, given: true }); }
  p.line([[0, 0], [0, -H - 14]], { w: 2.5 }); p.line([[0, 0], [W + 14, 0]], { w: 2.5 });
  p.text(-58, -H - 26, "Population size (N)", { size: 17, bold: true, ...L }); p.text(W / 2, 48, `Time (${unit})`, { anchor: "middle", size: 17, bold: true, ...L });
  const curve = (f) => { const pts = []; for (let i = 0; i <= 200; i++) { const t = (T * i) / 200, n = f(t); if (n > yMax) { const t0 = (T * (i - 1)) / 200, n0 = f(t0), tt = t0 + ((yMax - n0) / (n - n0)) * (t - t0); pts.push([X(tt), Y(yMax)]); break; } pts.push([X(t), Y(n)]); } return pts; };
  const facts = { model, initial: N0, rate_per_time: r, time_shown: T, time_unit: unit, doubling_time_while_exponential: sig(Math.LN2 / r) };
  let note = "";
  if (logi) {
    p.line([[0, Y(K)], [W, Y(K)]], { w: 2, dash: "8 6", c: "#6b6880" }); p.text(W - 4, Y(K) - 9, `Carrying capacity, K = ${big(K)}`, { anchor: "end", size: 16, c: "#6b6880", bold: true, ...L });
    p.line(curve(G), { c: "blue", w: 3.5 });
    const tHalf = Math.log((K - N0) / N0) / r;
    if (tHalf > 0 && tHalf < T) { p.dot(X(tHalf), Y(K / 2), { c: "blue" }); p.text(X(tHalf) + 12, Y(K / 2) + 20, `fastest growth at N = K/2`, { size: 15, c: "blue", ...L }); }
    p.text(W + 22, Y(G(T)) + 20, "Logistic (S-shaped)", { size: 16, c: "blue", bold: true, ...L });
    Object.assign(facts, { carrying_capacity: K, logistic_size_at_end: sig(G(T)), fastest_growth_at_size: sig(K / 2), fastest_growth_rate_per_time: sig((r * K) / 4), time_to_reach_half_K: tHalf > 0 ? sig(tHalf) : 0 });
    note = "Logistic growth: dN/dt = rN(K − N)/K. Growth is slow at first, fastest at half the carrying capacity, then slows as N nears K.";
  }
  if (expo) {
    const pts = curve(E), end = pts[pts.length - 1];
    p.line(pts, { c: "red", w: 3.5 });
    p.text(Math.min(end[0] + 12, W + 22), end[1] + (logi ? -6 : 6), "Exponential (J-shaped)", { size: 16, c: "red", bold: true, ...L });
    facts.exponential_size_at_end = sig(E(T));
    note = `Exponential growth: dN/dt = rN, with no limit on resources.${note ? " " + note : ""}`;
  }
  return finish(p, { scale: "scale", note: `${note} The numbers are the ones given for this example, not data from a real population.`, facts });
}

// ---- The action potential: membrane potential against time at one point on an axon ----
function actionPotential(spec) {
  const rest = has(spec.resting_mV) ? num(spec.resting_mV) : -70, thr = has(spec.threshold_mV) ? num(spec.threshold_mV) : -55, peak = has(spec.peak_mV) ? num(spec.peak_mV) : 40;
  need(rest >= -95 && rest <= -55 && thr > rest && thr <= -40 && peak >= 20 && peak <= 60, "Use a resting potential between −95 and −55 mV, a threshold above it (up to −40 mV) and a peak between +20 and +60 mV. The usual values are −70, −55 and +40.");
  const sub = word(spec.stimulus) === "subthreshold", under = rest - 10;
  const W = 520, H = 300, lo = -100, hi = 60, X = (t) => (t / 6) * W, Y = (v) => -((v - lo) / (hi - lo)) * H, p = pen();
  const ease = (u) => (1 - Math.cos(Math.PI * u)) / 2;
  // 0–1 ms rest, 1–1.5 the stimulus lifts it to threshold, 1.5–2 depolarization, 2–3 repolarization, 3–3.6 undershoot, 3.6–5 back to rest
  const V = (t) => sub ? (t < 1 ? rest : t < 1.5 ? rest + (thr - rest) * 0.6 * ease((t - 1) / 0.5) : t < 2.5 ? rest + (thr - rest) * 0.6 * (1 - ease((t - 1.5) / 1)) : rest)
    : t < 1 ? rest : t < 1.5 ? rest + (thr - rest) * ease((t - 1) / 0.5) : t < 2 ? thr + (peak - thr) * ease((t - 1.5) / 0.5) : t < 3 ? peak + (under - peak) * ease((t - 2) / 1) : t < 5 ? under + (rest - under) * ease((t - 3) / 2) : rest;
  for (let v = lo; v <= hi; v += 20) { if (v > lo) p.line([[0, Y(v)], [W, Y(v)]], { w: 1, c: "#dcd9e8", bg: true }); p.text(-10, Y(v) + 6, (v > 0 ? "+" : "") + String(v).replace("-", "−"), { anchor: "end", size: 15, ...L, given: true }); }
  for (let t = 0; t <= 6; t++) p.text(X(t), 22, String(t), { anchor: "middle", size: 15, ...L, given: true });
  p.line([[0, 0], [0, -H - 14]], { w: 2.5 }); p.line([[0, 0], [W + 14, 0]], { w: 2.5 });
  p.text(-58, -H - 26, "Membrane potential (mV)", { size: 17, bold: true, ...L }); p.text(W / 2, 48, "Time (ms)", { anchor: "middle", size: 17, bold: true, ...L });
  p.line([[0, Y(thr)], [W, Y(thr)]], { w: 1.8, dash: "7 6", c: "#d9781f" }); p.text(W + 10, Y(thr) + 6, `Threshold (${String(thr).replace("-", "−")} mV)`, { size: 15, c: "#d9781f", bold: true, ...L });
  p.line([[0, Y(rest)], [W, Y(rest)]], { w: 1.4, dash: "3 6", c: "#6b6880" }); p.text(W + 10, Y(rest) + 6, `Resting potential (${String(rest).replace("-", "−")} mV)`, { size: 15, c: "#6b6880", bold: true, ...L });
  p.line(Array.from({ length: 241 }, (_, i) => [X(i / 40), Y(V(i / 40))]), { c: "blue", w: 3.5 });
  p.arrow(X(1), Y(lo) - 4, X(1), Y(rest) + 14, { w: 2.5, c: "#2b2a3a" }); p.text(X(1) + 8, Y(lo) - 10, "stimulus", { size: 15, ...L });
  if (sub) {
    p.text(X(2.6), Y(-20), "No action potential:", { size: 17, bold: true, c: "red", ...L }); p.text(X(2.6), Y(-20) + 22, "the stimulus did not reach threshold", { size: 16, c: "red", ...L }); p.text(X(2.6), Y(-20) + 44, "(all-or-none response)", { size: 16, c: "red", ...L });
    return finish(p, { scale: "schematic", note: "An action potential is all-or-none. A stimulus too weak to bring the membrane to threshold gives only a small local change that dies away.", facts: { fires: false, resting_mV: rest, threshold_mV: thr, reason: "stimulus below threshold: all-or-none" } });
  }
  p.text(X(0.12), Y(22), "1 Depolarization", { size: 15, bold: true, c: "red", ...L }); p.text(X(0.12), Y(22) + 19, "Na⁺ channels", { size: 15, c: "red", ...L }); p.text(X(0.12), Y(22) + 38, "open: Na⁺ enters", { size: 15, c: "red", ...L });
  p.text(X(2.75), Y(10), "2 Repolarization:", { size: 16, bold: true, c: "green", ...L }); p.text(X(2.75), Y(10) + 20, "Na⁺ channels close, K⁺ channels", { size: 15, c: "green", ...L }); p.text(X(2.75), Y(10) + 39, "open, K⁺ leaves", { size: 15, c: "green", ...L });
  p.text(X(3.45), Y(-26), "3 Hyperpolarization:", { size: 15, bold: true, c: "purple", ...L }); p.text(X(3.45), Y(-26) + 19, "the Na⁺/K⁺ pump and leak", { size: 15, c: "purple", ...L }); p.text(X(3.45), Y(-26) + 38, "channels restore rest", { size: 15, c: "purple", ...L });
  p.line([[X(2), Y(peak) - 12], [X(4.6), Y(peak) - 12]], { w: 2, c: "#6b6880" }); p.line([[X(2), Y(peak) - 18], [X(2), Y(peak) - 6]], { w: 2, c: "#6b6880" }); p.line([[X(4.6), Y(peak) - 18], [X(4.6), Y(peak) - 6]], { w: 2, c: "#6b6880" }); p.text(X(3.3), Y(peak) - 20, "refractory period", { anchor: "middle", size: 15, c: "#6b6880", ...L });
  return finish(p, { scale: "schematic", note: "The shape is the standard one; exact times and voltages vary between neurons. The potential is the inside of the axon measured against the outside.", facts: { fires: true, resting_mV: rest, threshold_mV: thr, peak_mV: peak, order: ["resting potential", "depolarization (sodium ions enter)", "repolarization (potassium ions leave)", "hyperpolarization", "resting potential restored (sodium-potassium pump)"], rule: "all-or-none: every action potential in a neuron is the same size" } });
}

// ---- Negative feedback. The loops are fixed, so a hormone can never be drawn doing the opposite of its job. ----
const TWO_WAY = {
  blood_glucose: { name: "Blood glucose", set: ["Normal blood", "glucose"], up: ["Blood glucose rises", "(after a meal)"], upSense: ["Beta cells of the", "pancreas release insulin"], upDo: ["Cells take up glucose; liver", "and muscle store glycogen"], upEnd: "Blood glucose falls", down: ["Blood glucose falls", "(between meals, exercise)"], downSense: ["Alpha cells of the", "pancreas release glucagon"], downDo: ["Liver breaks glycogen", "down into glucose"], downEnd: "Blood glucose rises", facts: { raises: "glucagon (alpha cells)", lowers: "insulin (beta cells)" } },
  body_temperature: { name: "Body temperature", set: ["Normal body", "temperature (~37 °C)"], up: ["Body temperature rises"], upSense: ["Hypothalamus detects", "the rise"], upDo: ["Skin blood vessels dilate;", "sweat glands release sweat"], upEnd: "Heat is lost; temperature falls", down: ["Body temperature falls"], downSense: ["Hypothalamus detects", "the fall"], downDo: ["Skin blood vessels constrict;", "muscles shiver"], downEnd: "Heat is kept and made; it rises", facts: { control_centre: "hypothalamus" } },
  water_balance: { name: "Water balance (osmoregulation)", set: ["Normal blood", "concentration"], up: ["Blood too concentrated", "(too little water)"], upSense: ["Hypothalamus signals the", "posterior pituitary: more ADH"], upDo: ["Distal tubule and collecting duct", "reabsorb more water"], upEnd: "Less, more concentrated urine", down: ["Blood too dilute", "(too much water)"], downSense: ["Hypothalamus signals the", "posterior pituitary: less ADH"], downDo: ["Distal tubule and collecting duct", "reabsorb less water"], downEnd: "More, dilute urine", facts: { hormone: "ADH (antidiuretic hormone)", released_by: "posterior pituitary", acts_on: "distal tubule and collecting duct" } },
};
const AXES = {
  thyroid: { name: "Thyroid hormone", chain: [["Hypothalamus", "TRH (releasing hormone)"], ["Anterior pituitary", "TSH"], ["Thyroid gland", "Thyroxine (T₄)"]], effect: ["Body cells: metabolic", "rate goes up"], hormone: "thyroxine" },
  cortisol: { name: "Long-term stress response", chain: [["Hypothalamus", "CRH (releasing hormone)"], ["Anterior pituitary", "ACTH"], ["Adrenal cortex", "Cortisol"]], effect: ["Liver and other cells:", "blood glucose goes up"], hormone: "cortisol" },
};
function feedbackLoop(spec) {
  const key = word(spec.system).replace(/^glucose$|^blood_sugar$/, "blood_glucose").replace(/^temperature$|^thermoregulation$/, "body_temperature").replace(/^water$|^adh$|^osmoregulation$/, "water_balance").replace(/^thyroxine$/, "thyroid").replace(/^stress$/, "cortisol");
  const p = pen();
  if (AXES[key]) {
    const A = AXES[key], bw = 250, bh = 50, gap = 118;
    A.chain.forEach(([gland, hormone], i) => { const y = i * gap; box(p, 0, y, bw, bh, gland, "#c9d8f0", 18); p.arrow(0, y + bh / 2 + 3, 0, y + gap - bh / 2 - 3, { w: 3, c: "green" }); p.text(14, y + gap / 2 + 5, hormone, { size: 16, c: "green", bold: true, ...L }); p.text(-14, y + gap / 2 + 5, "stimulates", { anchor: "end", size: 14, c: "green", ...L }); });
    box(p, 0, 3 * gap, bw, 58, A.effect, "#cfe9c0", 16);
    // the hormone travels back up in the blood and turns the first two glands down
    const x = bw / 2 + 112, yFrom = 2 * gap + gap / 2;
    p.line([[5, yFrom + 24], [x, yFrom + 24], [x, 0]], { w: 2.6, c: "red", dash: "8 6" });
    p.arrow(x, gap, bw / 2 + 5, gap, { w: 2.6, c: "red" }); p.arrow(x, 0, bw / 2 + 5, 0, { w: 2.6, c: "red" });
    p.text(x + 10, gap / 2 - 8, "Negative feedback:", { size: 15, bold: true, c: "red", ...L }); p.text(x + 10, gap / 2 + 11, `high ${A.hormone} inhibits`, { size: 15, c: "red", ...L }); p.text(x + 10, gap / 2 + 30, "both glands", { size: 15, c: "red", ...L });
    p.text(-bw / 2, -bh / 2 - 22, A.name, { size: 21, bold: true, ...L });
    return finish(p, { scale: "schematic", note: "Solid green arrows stimulate; dashed red arrows inhibit. When the final hormone is high, less of the first two is released, so its level stays steady.", facts: { system: key, pathway: A.chain.map(([g, h]) => `${g} releases ${h.replace(/ \(.*\)/, "")}`), feedback: `${A.hormone} inhibits the hypothalamus and the anterior pituitary (negative feedback)` } });
  }
  const S = TWO_WAY[key];
  need(S, 'system must be "blood_glucose", "body_temperature", "water_balance", "thyroid" or "cortisol" (the long-term stress response). Other loops are not drawn yet: explain them in words, or use concept_map with layout "cycle".');
  const bw = 268, bh = 56, dx = 300, dy = 104;
  box(p, 0, 0, 220, 58, S.set, "#fff3b8", 17);
  const half = (sgn, a, b, c, end, col, fill) => {
    const y = sgn * dy;
    box(p, -dx, y, bw, bh, a, fill); box(p, 0, y + sgn * 8, bw, bh, b, fill); box(p, dx, y, bw, bh, c, fill);
    // out from the set point to the disturbance, along the row, and back to the set point
    p.arrow(-112, sgn * 16, -dx + 60, y - sgn * (bh / 2 + 3), { w: 2.8, c: col });
    p.arrow(-dx + bw / 2 + 2, y + sgn * 4, -bw / 2 - 3, y + sgn * 6, { w: 2.8, c: col }); p.arrow(bw / 2 + 2, y + sgn * 6, dx - bw / 2 - 3, y + sgn * 4, { w: 2.8, c: col });
    p.arrow(dx - 60, y - sgn * (bh / 2 + 3), 112, sgn * 16, { w: 2.8, c: col });
    p.text(dx - 40, sgn * 44 + 5, end, { size: 15, bold: true, c: col, ...L });
  };
  half(-1, S.up, S.upSense, S.upDo, S.upEnd, "red", "#f6c9c9"); half(1, S.down, S.downSense, S.downDo, S.downEnd, "blue", "#c9d8f0");
  p.text(-dx - bw / 2, -dy - bh / 2 - 24, `${S.name}: negative feedback`, { size: 21, bold: true, ...L });
  return finish(p, { scale: "schematic", note: "Each loop undoes the change that started it, so the value returns to its set point. That is what makes the feedback negative.", facts: { system: key, when_it_rises: [S.up.join(" "), S.upSense.join(" "), S.upDo.join(" "), S.upEnd], when_it_falls: [S.down.join(" "), S.downSense.join(" "), S.downDo.join(" "), S.downEnd], ...S.facts } });
}

// ---- Transport across the cell membrane. Outside the cell is always at the top. ----
function bilayer(p, x0, x1, skip = []) {
  for (let x = x0; x <= x1; x += 17) { if (skip.some(([a, b]) => x > a - 9 && x < b + 9)) continue; for (const s of [-1, 1]) { p.circle(x, s * 30, 7, { fill: "#f2b84b", op: 1, w: 1.2 }); p.line([[x - 3, s * 23], [x - 3, s * 4]], { w: 1.3, c: "#8a6a3a" }); p.line([[x + 3, s * 23], [x + 3, s * 4]], { w: 1.3, c: "#8a6a3a" }); } }
}
const dots = (p, pts, col, r = 6) => pts.forEach(([x, y]) => p.circle(x, y, r, { fill: col, op: 1, w: 1 }));
function membraneTransport(spec) {
  const mode = word(spec.process || spec.show).replace(/^na_k_pump$|^sodium_potassium$/, "sodium_potassium_pump") || "overview";
  need(["overview", "sodium_potassium_pump", "osmosis"].includes(mode), 'process must be "overview" (simple diffusion, facilitated diffusion and active transport side by side), "sodium_potassium_pump" or "osmosis".');
  const p = pen();
  if (mode === "osmosis") {
    // a selectively permeable membrane down the middle; water moves towards the side with more solute
    const W = 440, H = 240;
    p.line(rrect(0, 0, W, H, 8), { close: true, w: 2.5 }); p.line([[W / 2, 0], [W / 2, H]], { w: 3, dash: "5 7", c: "#8a6a3a" });
    p.line(rrect(1, 60, W / 2 - 2, H - 61, 6), { close: true, fill: "#c9e3f6", op: 0.8, w: 0 }); p.line(rrect(W / 2 + 1, 60, W / 2 - 2, H - 61, 6), { close: true, fill: "#c9e3f6", op: 0.8, w: 0 });
    dots(p, [[60, 120], [150, 190]], "#7a4fd0", 9); dots(p, [[260, 95], [300, 150], [350, 100], [390, 180], [280, 205], [340, 200], [400, 125], [250, 160]], "#7a4fd0", 9);
    p.arrow(W / 2 - 70, 140, W / 2 + 70, 140, { w: 4.5, c: "blue" }); p.text(W / 2, 126, "net movement of water", { anchor: "middle", size: 16, bold: true, c: "blue", ...L });
    p.text(W / 4, -34, "Low solute concentration", { anchor: "middle", size: 16, bold: true, ...L }); p.text(W / 4, -14, "(hypotonic: more free water)", { anchor: "middle", size: 15, ...L });
    p.text((3 * W) / 4, -34, "High solute concentration", { anchor: "middle", size: 16, bold: true, ...L }); p.text((3 * W) / 4, -14, "(hypertonic: less free water)", { anchor: "middle", size: 15, ...L });
    p.text(W / 2, H + 24, "Selectively permeable membrane: water passes, the solute (purple) cannot", { anchor: "middle", size: 15, c: "#8a6a3a", ...L });
    return finish(p, { scale: "model", note: "Osmosis is the diffusion of water across a selectively permeable membrane, from where solute is less concentrated to where it is more concentrated. It needs no ATP.", facts: { process: "osmosis", water_moves: "from the hypotonic side (low solute) to the hypertonic side (high solute)", energy: "passive: no ATP" } });
  }
  if (mode === "sodium_potassium_pump") {
    bilayer(p, -260, 260, [[-62, 62]]);
    p.line(rrect(-60, -52, 120, 104, 22), { close: true, fill: "#9cc4f0", op: 0.95, w: 2.5 }); p.text(0, -2, "Na⁺/K⁺", { anchor: "middle", size: 16, bold: true, ...L }); p.text(0, 17, "pump", { anchor: "middle", size: 16, bold: true, ...L });
    p.text(-260, -142, "Outside the cell: high Na⁺, low K⁺", { size: 17, bold: true, ...L }); p.text(-260, 150, "Inside the cell (cytoplasm): low Na⁺, high K⁺", { size: 17, bold: true, ...L });
    p.arrow(-44, 66, -44, -66, { w: 3.5, c: "#e0533d" }); dots(p, [[-66, -84], [-46, -102], [-26, -84]], "#e0533d", 8); p.text(-84, -86, "3 Na⁺ pumped out", { anchor: "end", size: 16, bold: true, c: "#e0533d", ...L });
    p.arrow(44, -66, 44, 66, { w: 3.5, c: "#3d8f4a" }); dots(p, [[32, 86], [56, 102]], "#3d8f4a", 8); p.text(76, 100, "2 K⁺ pumped in", { size: 16, bold: true, c: "#3d8f4a", ...L });
    p.text(-78, 102, "ATP → ADP + Pᵢ", { anchor: "end", size: 16, bold: true, c: "#d9781f", ...L }); p.arrow(-74, 92, -58, 58, { w: 2.2, c: "#d9781f" });
    return finish(p, { scale: "model", note: "Active transport: both ions are moved against their concentration gradients, which is why one ATP is used for each cycle. Three positive charges leave for every two that enter, so the inside ends up more negative.", facts: { process: "sodium-potassium pump", sodium_ions_out_per_cycle: 3, potassium_ions_in_per_cycle: 2, atp_per_cycle: 1, type: "active transport (against both gradients)", net_charge: "one positive charge leaves the cell each cycle" } });
  }
  const cols = [-250, 0, 250];
  bilayer(p, -372, 372, [[-18, 18], [232, 268]]);
  p.text(-372, -150, "Outside the cell", { size: 17, bold: true, ...L }); p.text(-372, 126, "Inside the cell (cytoplasm)", { size: 17, bold: true, ...L });
  // simple diffusion: small non-polar molecules straight through the bilayer, high to low
  dots(p, [[-290, -84], [-262, -100], [-234, -82], [-270, -64], [-214, -104]], "#7a4fd0"); dots(p, [[-250, 84]], "#7a4fd0");
  p.arrow(cols[0], -52, cols[0], 62, { w: 4, c: "#7a4fd0" });
  // facilitated diffusion: through a channel protein, still high to low
  p.line(rrect(-18, -50, 13, 100, 6), { close: true, fill: "#9cc4f0", op: 0.95, w: 2 }); p.line(rrect(5, -50, 13, 100, 6), { close: true, fill: "#9cc4f0", op: 0.95, w: 2 });
  dots(p, [[-40, -84], [-12, -100], [16, -82], [40, -100], [-20, -66]], "#e0533d"); dots(p, [[10, 86]], "#e0533d");
  p.arrow(cols[1], -60, cols[1], 68, { w: 4, c: "#e0533d" });
  // active transport: a carrier protein (pump) moves the substance from low to high, using ATP
  p.line(rrect(232, -50, 36, 100, 14), { close: true, fill: "#f2a7c3", op: 0.95, w: 2 });
  dots(p, [[244, -86]], "#3d8f4a"); dots(p, [[200, 92], [226, 108], [318, 92], [300, 112], [252, 76]], "#3d8f4a");
  p.arrow(cols[2], 44, cols[2], -70, { w: 4, c: "#3d8f4a" }); p.text(cols[2] + 28, 62, "ATP", { size: 16, bold: true, c: "#d9781f", ...L });
  [["Simple diffusion", "high → low concentration", "no protein, no ATP"], ["Facilitated diffusion", "high → low concentration", "channel or carrier protein, no ATP"], ["Active transport", "low → high concentration", "carrier protein (pump), uses ATP"]].forEach((t, i) => t.forEach((s, k) => p.text(cols[i], 168 + k * 20, s, { anchor: "middle", size: k ? 14.5 : 17, bold: !k, ...L })));
  return finish(p, { scale: "model", note: "The dots show concentration: many on one side, few on the other. Passive transport runs down the gradient; active transport runs up it and costs energy.", facts: { simple_diffusion: { direction: "high to low concentration", protein: false, atp: false }, facilitated_diffusion: { direction: "high to low concentration", protein: "channel or carrier", atp: false }, active_transport: { direction: "low to high concentration", protein: "carrier (pump)", atp: true } } });
}

// ---- The nephron: a fixed drawing. Labels only ever point at the part that was drawn. ----
function nephron(spec) {
  const p = pen(), tube = { w: 9, c: "#e0a53d" };
  const squig = (x0, x1, y, n) => Array.from({ length: n * 12 + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / (n * 12), y + 16 * Math.sin((i * Math.PI) / 6)]);
  // blood side
  p.arrow(-150, -70, -52, -16, { w: 5, c: "#d9342b" }); p.arrow(-46, 22, -150, 78, { w: 5, c: "#2f5fb8" });
  for (let a = 0; a < 360; a += 45) p.circle(26 * Math.cos((a * Math.PI) / 180) * 0.7, 26 * Math.sin((a * Math.PI) / 180) * 0.7, 9, { fill: "#e0533d", op: 0.95, w: 1 });
  p.circle(0, 0, 9, { fill: "#e0533d", op: 0.95, w: 1 });
  // Bowman's capsule: a cup open towards the arterioles
  p.line(Array.from({ length: 31 }, (_, i) => { const a = (-118 + (236 * i) / 30) * (Math.PI / 180); return [46 * Math.cos(a), 46 * Math.sin(a)]; }), tube);
  // proximal tubule → descending limb → hairpin → ascending limb → distal tubule → collecting duct
  const prox = squig(46, 190, 0, 3); p.line(prox, tube);
  p.line([[190, 0], [214, 0], [214, 250]], tube); p.line(Array.from({ length: 13 }, (_, i) => { const a = (i * Math.PI) / 12; return [244 - 30 * Math.cos(a), 250 + 30 * Math.sin(a)]; }), tube); p.line([[274, 250], [274, -70]], tube);
  p.line(squig(274, 410, -70, 3), tube); p.line([[410, -70], [440, -70], [440, 330]], { w: 12, c: "#c98a2a" });
  p.arrow(440, 334, 440, 372, { w: 4, c: "#c98a2a" });
  p.line([[-190, 150], [560, 150]], { w: 1.6, dash: "9 7", c: "#9a98ab" }); p.text(-190, 140, "Cortex", { size: 15, c: "#6b6880", ...L }); p.text(-190, 170, "Medulla", { size: 15, c: "#6b6880", ...L });
  // the three processes, each with its own arrow in its own colour
  p.arrow(14, -4, 40, -28, { w: 3, c: "purple" }); p.text(-30, -92, "1 Filtration: water and small solutes are", { size: 15, bold: true, c: "purple", ...L }); p.text(-30, -73, "forced out of the blood into the capsule", { size: 15, c: "purple", ...L });
  p.arrow(130, 20, 130, 58, { w: 3, c: "green" }); ["2 Reabsorption:", "glucose, ions and", "water return to", "the blood"].forEach((t, k) => p.text(72, 78 + k * 19, t, { size: 15, bold: !k, c: "green", ...L }));
  p.arrow(342, -128, 342, -90, { w: 3, c: "red" }); p.text(290, -156, "3 Secretion: H⁺, K⁺ and some drugs", { size: 15, bold: true, c: "red", ...L }); p.text(290, -137, "move from the blood into the tubule", { size: 15, c: "red", ...L });
  const lab = (x, y, s, tx, ty, anchor = "start") => { p.line([[tx + (anchor === "end" ? 4 : -4), ty - 5], [x, y]], { w: 1.3, c: "#6b6880" }); p.text(tx, ty, s, { anchor, size: 15, ...L }); };
  lab(-104, -45, "Afferent arteriole (blood in)", -160, -84, "end"); lab(-104, 54, "Efferent arteriole (blood out)", -160, 100, "end");
  lab(-24, 3, "Glomerulus", -166, 8, "end"); lab(12, 46, "Bowman's capsule", 44, 92, "end");
  lab(150, -14, "Proximal tubule", 120, -40); lab(214, 210, "Loop of Henle: descending limb", 196, 300, "end"); lab(274, 190, "ascending limb", 292, 214);
  lab(380, -56, "Distal tubule", 372, -22); lab(440, 250, "Collecting duct", 458, 256); p.text(458, 368, "Urine to the renal pelvis", { size: 15, bold: true, ...L });
  return finish(p, { scale: "schematic", note: "One nephron, simplified. Filtrate flows from Bowman's capsule through the proximal tubule, the loop of Henle and the distal tubule into the collecting duct. The descending limb lets water out; the ascending limb moves salt out and is impermeable to water.", facts: { order_of_flow: ["glomerulus", "Bowman's capsule", "proximal tubule", "loop of Henle (descending limb)", "loop of Henle (ascending limb)", "distal tubule", "collecting duct"], filtration: "in the glomerulus, from blood into Bowman's capsule", reabsorption: "from the tubule back into the blood (most of it in the proximal tubule)", secretion: "from the blood into the tubule (mainly the distal tubule)", blood_in: "afferent arteriole", blood_out: "efferent arteriole" } });
}
for (const [name, fn] of [["population_growth", populationGrowth], ["action_potential", actionPotential], ["feedback_loop", feedbackLoop], ["membrane_transport", membraneTransport], ["nephron", nephron]]) diagrams._add(name, "biology", fn);
})();
