// Cram Arcade © 2026. All rights reserved. See LICENSE.
/* ---------- The tutor's drawing kit ----------
   Loaded before tutor.js. Two things the whiteboard uses:

   1. plotExpression: turns a formula a student would write ("x^3 - 2x", "1/(x-2)", "2sin(3x)+1")
      into exact points, so graphs are computed, not guessed. It is a small parser (no eval).
   2. PICTURES: illustrations the tutor can place on the board (a neuron, a cell, an atom...).
      Each is drawn in a 100×100 box as layers of [fill, path]; the board inks the outline
      first and then lets the colour in, like a whiteboard video. */
(() => {
"use strict";

/* ===== 1. Formulas ===== */
const FUNCS = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, sec: (v) => 1 / Math.cos(v), csc: (v) => 1 / Math.sin(v), cot: (v) => 1 / Math.tan(v),
  asin: Math.asin, acos: Math.acos, atan: Math.atan, arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan,
  sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp, ln: Math.log, log: Math.log10, floor: Math.floor, ceil: Math.ceil,
};
function tokens(src) {
  const s = String(src).toLowerCase().replace(/\s+/g, "").replace(/×|·/g, "*").replace(/÷/g, "/").replace(/−|–/g, "-").replace(/π/g, "pi").replace(/\*\*/g, "^").replace(/^(y|f\(x\))=/, "");
  const out = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/[0-9.]/.test(c)) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; out.push({ t: "n", v: Number(s.slice(i, j)) }); i = j; }
    else if (/[a-z]/.test(c)) {
      let j = i; while (j < s.length && /[a-z0-9_]/.test(s[j])) j++;
      let word = s.slice(i, j);
      // log_2(x), log2(x): a base
      const base = word.match(/^log_?(\d+)$/);
      if (base) { out.push({ t: "f", v: "logb", base: Number(base[1]) }); i = j; continue; }
      // Split runs like "xsin" or "pix" into known names, longest first.
      const names = [...Object.keys(FUNCS), "pi", "e", "x"].sort((a, b) => b.length - a.length);
      while (word) {
        const hit = names.find((n) => word.startsWith(n));
        if (!hit) throw new Error(`Unknown name "${word}"`);
        out.push(FUNCS[hit] ? { t: "f", v: hit } : { t: "v", v: hit });
        word = word.slice(hit.length);
      }
      i = j;
    } else if ("+-*/^(),|".includes(c)) { out.push({ t: c }); i++; }
    else throw new Error(`Unexpected "${c}"`);
  }
  return out;
}
// Recursive descent: expr → term → factor (with implicit multiplication) → power → atom.
function compile(src) {
  const tk = tokens(src);
  let p = 0;
  const peek = () => tk[p], next = () => tk[p++];
  const startsAtom = (t) => t && (t.t === "n" || t.t === "v" || t.t === "f" || t.t === "(");
  function expr() { let a = term(); while (peek() && (peek().t === "+" || peek().t === "-")) { const op = next().t, b = term(), l = a; a = op === "+" ? (x) => l(x) + b(x) : (x) => l(x) - b(x); } return a; }
  function term() {
    let a = unary();
    for (;;) {
      const t = peek();
      if (t && (t.t === "*" || t.t === "/")) { next(); const b = unary(), l = a, div = t.t === "/"; a = div ? (x) => l(x) / b(x) : (x) => l(x) * b(x); }
      else if (startsAtom(t)) { const b = power(), l = a; a = (x) => l(x) * b(x); } // 2x, 3(x+1), x sin(x)
      else return a;
    }
  }
  function unary() { if (peek()?.t === "-") { next(); const a = unary(); return (x) => -a(x); } if (peek()?.t === "+") { next(); return unary(); } return power(); }
  function power() { const a = atom(); if (peek()?.t === "^") { next(); const b = unary(); return (x) => { const u = a(x), v = b(x); return u < 0 && !Number.isInteger(v) && Number.isInteger(1 / v) && Math.round(1 / v) % 2 ? -Math.pow(-u, v) : Math.pow(u, v); }; } return a; }
  function atom() {
    const t = next();
    if (!t) throw new Error("Unfinished formula");
    if (t.t === "n") return () => t.v;
    if (t.t === "v") return t.v === "x" ? (x) => x : t.v === "pi" ? () => Math.PI : () => Math.E;
    if (t.t === "(") { const a = expr(); if (next()?.t !== ")") throw new Error("Missing )"); return a; }
    if (t.t === "|") { const a = expr(); if (next()?.t !== "|") throw new Error("Missing |"); return (x) => Math.abs(a(x)); }
    if (t.t === "f") {
      // sin^2(x)
      let pw = null;
      if (peek()?.t === "^") { next(); pw = unary(); }
      let arg;
      if (peek()?.t === "(") { next(); arg = expr(); if (next()?.t !== ")") throw new Error("Missing )"); } else arg = power(); // sin x
      const f = t.v === "logb" ? (v) => Math.log(v) / Math.log(t.base) : FUNCS[t.v];
      return pw ? (x) => Math.pow(f(arg(x)), pw(x)) : (x) => f(arg(x));
    }
    throw new Error(`Unexpected "${t.t}"`);
  }
  const f = expr();
  if (p < tk.length) throw new Error("Couldn't read the whole formula");
  return f;
}
// Sample a formula into runs of points, broken wherever the curve jumps (an asymptote) or isn't defined.
function plotExpression(src, x0, x1, n = 320) {
  const f = compile(src);
  const raw = [];
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; const y = f(x); raw.push({ x, y: Number.isFinite(y) ? y : NaN }); }
  // A sensible window: the middle 90% of values, so one asymptote doesn't flatten everything else.
  const ys = raw.map((p) => p.y).filter(Number.isFinite).sort((a, b) => a - b);
  if (!ys.length) return { runs: [], lo: -1, hi: 1 };
  let lo = ys[Math.floor(ys.length * 0.05)], hi = ys[Math.ceil(ys.length * 0.95) - 1];
  const spread = hi - lo || Math.abs(hi) || 1;
  lo = Math.max(ys[0], lo - spread * 0.6); hi = Math.min(ys[ys.length - 1], hi + spread * 0.6);
  const runs = [];
  let run = [];
  const limit = (hi - lo) * 1.5 || 1;
  for (let i = 0; i < raw.length; i++) {
    const pt = raw[i], prev = raw[i - 1];
    const jump = prev && Number.isFinite(prev.y) && Number.isFinite(pt.y) && Math.abs(pt.y - prev.y) > limit && Math.sign(pt.y) !== Math.sign(prev.y);
    if (!Number.isFinite(pt.y) || jump) { if (run.length > 1) runs.push(run); run = []; if (!Number.isFinite(pt.y)) continue; }
    run.push(pt);
  }
  if (run.length > 1) runs.push(run);
  return { runs, lo, hi, f };
}

/* ===== 2. Pictures ===== */
const C = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const E = (x, y, rx, ry) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
const R = (x, y, w, h, r = 3) => `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${-(w - 2 * r)}q${-r} 0 ${-r} ${-r}v${-(h - 2 * r)}q0 ${-r} ${r} ${-r}Z`;
const INK = "ink"; // a line with no fill, in the board's ink colour
const P = {
  sun: [["#ffd54a", C(50, 50, 22)], ["#ffb300", "M50 8v12M50 80v12M8 50h12M80 50h12M20 20l9 9M71 71l9 9M80 20l-9 9M29 71l-9 9"], ["#fff3b0", "M40 42a12 12 0 0 1 12-8"]],
  earth: [["#4aa8ff", C(50, 50, 38)], ["#5fc46a", "M30 24c10-6 22-4 26 4c2 6-6 8-10 12c-4 6-12 8-16 2c-4-6-6-12 0-18ZM62 52c8-4 18 0 20 8c0 10-8 20-16 22c-6-2-4-10-6-16c-2-6-2-10 2-14ZM22 58c6 0 10 6 8 12c-4 2-8-2-10-6Z"], ["#ffffff", "M24 34c6-2 10 0 14-2M58 28c6 0 12 4 16 2"]],
  moon: [["#e6e6ef", C(50, 50, 34)], ["#c3c3d4", C(38, 40, 7) + C(60, 58, 9) + C(58, 32, 4) + C(40, 66, 5)]],
  cloud: [["#ffffff", "M24 66a14 14 0 0 1 2-28a20 20 0 0 1 38-6a16 16 0 0 1 14 34Z"]],
  raindrop: [["#4aa8ff", "M50 14C38 34 28 46 28 60a22 22 0 0 0 44 0C72 46 62 34 50 14Z"], ["#cfe8ff", "M38 60a12 12 0 0 0 8 12"]],
  flame: [["#ff7a1a", "M50 10c6 16 22 24 22 46a22 22 0 0 1-44 0c0-10 6-16 10-24c4 6 6 8 8 6c2-8 0-18 4-28Z"], ["#ffd54a", "M50 46c6 8 10 12 10 20a10 10 0 0 1-20 0c0-8 6-12 10-20Z"]],
  mountain: [["#8d99ae", "M6 84L38 26l18 28l10-14l28 44Z"], ["#ffffff", "M38 26l-8 15l8-4l6 6l5-4Z"]],
  tree: [["#8a5a2b", R(45, 58, 10, 32, 2)], ["#4caf50", C(50, 38, 24) + C(34, 50, 14) + C(66, 50, 14)]],
  plant: [["#c9793f", "M32 70h36l-5 22H37Z"], ["#4caf50", "M50 70V40M50 54c-14 0-20-8-22-18c12 0 20 6 22 18ZM50 44c12 0 20-8 22-20c-12 0-20 8-22 20Z"]],
  leaf: [["#5fc46a", "M16 84C12 44 40 14 86 14c0 46-30 74-70 70Z"], [INK, "M18 82C40 60 58 42 82 18M36 64l-2-18M50 50l-2-18M52 50l18 2M38 64l18 2"]],
  flower: [["#4caf50", "M48 54h4v40h-4Z"], ["#ff8fb8", C(50, 20, 12) + C(72, 36, 12) + C(64, 60, 12) + C(36, 60, 12) + C(28, 36, 12)], ["#ffd54a", C(50, 40, 11)]],
  animal_cell: [["#ffd9c7", "M18 50c0-22 14-36 34-36c22 0 34 16 32 36c-2 22-16 36-34 36c-20 0-32-14-32-36Z"], ["#b388ff", C(46, 48, 14)], ["#7e57c2", C(46, 48, 5)], ["#ff8a65", E(70, 62, 9, 5) + E(30, 68, 8, 4)], ["#4db6ac", C(68, 34, 4) + C(32, 34, 3) + C(58, 74, 3)]],
  plant_cell: [["#8bc34a", R(12, 16, 76, 68, 8)], ["#dcedc8", R(18, 22, 64, 56, 6)], ["#81d4fa", R(40, 36, 34, 34, 8)], ["#b388ff", C(30, 38, 9)], ["#43a047", E(30, 64, 8, 5) + E(64, 28, 7, 4) + E(48, 30, 6, 3.5)]],
  bacteria: [["#81c784", R(22, 34, 56, 32, 16)], [INK, "M78 50c8-2 8 8 16 6M22 44c-6-6-10 2-16-4M30 34l-4-10M46 34l0-12M62 34l4-10M36 66l-2 10M56 66l2 10"], ["#2e7d32", "M36 50c6-6 10 6 16 0s10 6 14 0"]],
  virus: [["#ef5350", C(50, 50, 22)], ["#ef5350", "M50 28V12M50 72v16M28 50H12M72 50h16M34 34L23 23M66 66l11 11M66 34l11-11M34 66L23 77"], ["#b71c1c", C(50, 10, 4) + C(50, 90, 4) + C(10, 50, 4) + C(90, 50, 4) + C(21, 21, 4) + C(79, 79, 4) + C(79, 21, 4) + C(21, 79, 4)], ["#ffcdd2", C(42, 44, 5) + C(58, 56, 4)]],
  neuron: [["#b39ddb", "M30 40c-6-10-16-8-22-16M30 46c-10 0-14 8-24 6M32 54c-6 8-4 16-14 22M40 36c0-10-8-14-6-24M48 38c6-8 2-16 10-22"], ["#9575cd", C(38, 46, 13)], ["#5e35b1", C(38, 46, 5)], ["#ffe082", R(52, 43, 12, 7, 3) + R(66, 43, 12, 7, 3)], [INK, "M50 46h30"], ["#b39ddb", "M80 46c6-2 6-10 14-12M80 46c8 0 8 4 14 4M80 46c6 4 6 10 12 14"]],
  brain: [["#f8a5c2", "M50 20c-8-8-24-6-28 6c-10 4-12 18-4 26c-2 12 8 20 18 18c4 8 14 8 14 0ZM50 20c8-8 24-6 28 6c10 4 12 18 4 26c2 12-8 20-18 18c-4 8-14 8-14 0Z"], [INK, "M50 20v50M30 34c6 0 8 4 8 10M24 52c8-4 14 0 16 6M70 34c-6 0-8 4-8 10M76 52c-8-4-14 0-16 6"], ["#e57399", "M46 70h8v14h-8Z"]],
  heart: [["#ef5350", "M50 86C20 62 10 46 14 32c4-14 22-18 36-2c14-16 32-12 36 2c4 14-6 30-36 54Z"], ["#42a5f5", "M40 26c-2-8 0-14 4-18h6c-4 6-4 12-2 18Z"], ["#ef9a9a", "M24 38c2-8 8-10 14-8"]],
  lungs: [["#f48fb1", "M44 30c-14 2-26 22-26 44c0 8 6 10 14 6c8-4 12-10 12-18ZM56 30c14 2 26 22 26 44c0 8-6 10-14 6c-8-4-12-10-12-18Z"], [INK, "M50 10v24M50 34c-4 4-6 8-6 14M50 34c4 4 6 8 6 14"]],
  eye: [["#ffffff", "M6 50C22 26 78 26 94 50C78 74 22 74 6 50Z"], ["#4aa8ff", C(50, 50, 16)], ["#1a1a2e", C(50, 50, 7)], ["#ffffff", C(45, 45, 3)]],
  dna: [["#42a5f5", "M30 8c0 22 40 20 40 42s-40 20-40 42"], ["#ef5350", "M70 8c0 22-40 20-40 42s40 20 40 42"], [INK, "M36 20h28M32 34h36M36 66h28M32 80h36M40 50h20"]],
  atom: [[INK, E(50, 50, 40, 14)], [INK, "M30 15.4a40 14 60 1 0 40 69.2a40 14 60 1 0 -40-69.2Z"], [INK, "M70 15.4a40 14 -60 1 0 -40 69.2a40 14 -60 1 0 40-69.2Z"], ["#ef5350", C(50, 50, 9)], ["#42a5f5", C(90, 50, 5) + C(30, 15.4, 5) + C(30, 84.6, 5)]],
  water_molecule: [["#ef5350", C(50, 44, 22)], ["#e3f2fd", C(26, 68, 13) + C(74, 68, 13)], [INK, "M44 42h12M21 68h10M69 68h10M74 63v10"]],
  beaker: [["#e3f2fd", "M26 12h48v6h-4v62a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8V18h-4Z"], ["#4dd0e1", "M30 48h40v32a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8Z"], [INK, "M58 30h8M58 40h8M58 58h8M58 68h8"], ["#ffffff", C(42, 60, 3) + C(50, 72, 2.5)]],
  flask: [["#e3f2fd", "M40 10h20v6h-4v22l22 40a8 8 0 0 1-7 12H29a8 8 0 0 1-7-12l22-40V16h-4Z"], ["#ab47bc", "M33 60h34l11 20a6 6 0 0 1-5 8H27a6 6 0 0 1-5-8Z"], ["#ffffff", C(44, 74, 3) + C(56, 68, 2.5)]],
  test_tube: [["#e3f2fd", "M38 10h24v6h-3v58a9 9 0 0 1-18 0V16h-3Z"], ["#66bb6a", "M41 46h18v28a9 9 0 0 1-18 0Z"]],
  thermometer: [["#ffffff", "M43 12a7 7 0 0 1 14 0v46a14 14 0 1 1-14 0Z"], ["#ef5350", "M47 34h6v28a9 9 0 1 1-6 0Z"], [INK, "M61 20h7M61 30h7M61 40h7M61 50h7"]],
  battery: [["#455a64", R(14, 34, 68, 32, 4)], ["#ffca28", R(14, 34, 22, 32, 4)], ["#455a64", R(82, 43, 6, 14, 2)], ["#ffffff", "M46 50h10M51 45v10M66 50h8"]],
  bulb: [["#ffe082", "M50 10a26 26 0 0 0-16 46c4 4 6 8 6 12h20c0-4 2-8 6-12A26 26 0 0 0 50 10Z"], ["#90a4ae", R(40, 68, 20, 14, 3)], [INK, "M42 74h16M44 86h12M44 52l6-12l6 12"], ["#fff8e1", "M36 30a14 14 0 0 1 10-10"]],
  magnet: [["#ef5350", "M18 14h20v36a12 12 0 0 0 24 0V14h20v36a32 32 0 0 1-64 0Z"], ["#eceff1", R(18, 14, 20, 14, 1) + R(62, 14, 20, 14, 1)], [INK, "M24 21h8M28 17v8M68 21h8"]],
  spring: [[INK, "M50 8v8l-16 5l32 9l-32 9l32 9l-32 9l32 9l-16 5v8"], ["#78909c", R(34, 4, 32, 5, 1) + R(34, 79, 32, 13, 2)]],
  pulley: [["#90a4ae", C(50, 30, 20)], ["#eceff1", C(50, 30, 6)], [INK, "M50 4v6M30 30v46M70 30v34"], ["#ffb74d", R(22, 74, 16, 16, 2)], ["#4fc3f7", R(62, 62, 16, 16, 2)]],
  ramp: [["#bcaaa4", "M8 84h84L8 36Z"], ["#4fc3f7", "M36 38l18 10l-8 14l-18-10Z"]],
  ball: [["#ff8a65", C(50, 50, 30)], ["#ffccbc", "M32 38a22 22 0 0 1 14-12"]],
  weight: [["#607d8b", "M30 36h40l12 50H18Z"], ["#607d8b", "M42 36a8 8 0 1 1 16 0"], ["#ffffff", "M38 58h24l-2 16H40Z"]],
  car: [["#42a5f5", "M10 62c0-8 6-10 14-12l10-16c2-3 4-4 8-4h20c6 0 8 2 12 8l8 12c6 2 8 4 8 12v6H10Z"], ["#e3f2fd", "M38 36h12v14H30ZM54 36h8c3 0 4 1 6 4l6 10H54Z"], ["#263238", C(30, 70, 9) + C(72, 70, 9)], ["#cfd8dc", C(30, 70, 4) + C(72, 70, 4)]],
  rocket: [["#eceff1", "M50 6c14 12 18 32 14 56H36C32 38 36 18 50 6Z"], ["#ef5350", "M36 48L22 66l14-4ZM64 48l14 18l-14-4ZM50 6c6 5 10 12 12 18H38c2-6 6-13 12-18Z"], ["#4fc3f7", C(50, 38, 7)], ["#ffb300", "M42 62h16l-8 26Z"]],
  person: [["#ffcc80", C(50, 20, 12)], ["#42a5f5", "M34 36h32l4 30H30Z"], ["#37474f", "M36 66h12v26H36ZM52 66h12v26H52Z"], [INK, "M34 40L22 60M66 40l12 20"]],
  book: [["#5c6bc0", "M12 22c14-6 26-4 38 4v58c-12-8-24-10-38-4Z"], ["#7986cb", "M88 22c-14-6-26-4-38 4v58c12-8 24-10 38-4Z"], ["#ffffff", "M20 36c8-2 14-1 22 3M20 48c8-2 14-1 22 3M58 39c8-4 14-5 22-3M58 51c8-4 14-5 22-3"]],
  clock: [["#ffffff", C(50, 50, 34)], [INK, "M50 50V28M50 50l16 10M50 20v4M50 76v4M20 50h4M76 50h4"], ["#ef5350", C(50, 50, 3)]],
  coin: [["#ffca28", C(50, 50, 30)], ["#ffb300", "M50 34c-10 0-12 14 0 15s10 16 0 16M50 28v44"]],
  house: [["#ffcc80", "M22 46h56v40H22Z"], ["#ef5350", "M12 48L50 14l38 34Z"], ["#8d6e63", R(44, 62, 14, 24, 1)], ["#81d4fa", R(28, 54, 12, 12, 1) + R(62, 54, 12, 12, 1)]],
  factory: [["#90a4ae", "M10 86V50l22 12V50l22 12V30h12v56Z"], ["#78909c", R(70, 18, 12, 68, 1)], ["#cfd8dc", "M72 14c-4-8 6-8 2-14M80 12c6-6-2-10 4-12"], ["#ffe082", R(18, 68, 8, 8, 1) + R(36, 68, 8, 8, 1) + R(54, 68, 8, 8, 1)]],
  globe_grid: [["#e3f2fd", C(50, 50, 38)], [INK, E(50, 50, 16, 38) + "M12 50h76M18 30h64M18 70h64"]],
  wave: [["#4aa8ff", "M4 50c8-24 16-24 23 0s15 24 23 0s15-24 23 0s15 24 23 0"], [INK, "M4 50h92"]],
  right_triangle: [["#ffe0b2", "M14 82h70V22Z"], [INK, "M74 82V72h10"]],
  unit_circle: [[INK, C(50, 50, 38) + "M6 50h88M50 6v88"], ["#ef5350", "M50 50L77 23"], ["#42a5f5", "M77 23v27"], ["#66bb6a", "M50 50h27"], ["#ef5350", C(77, 23, 3)]],
  scale: [[INK, "M50 16v64M20 26h60"], ["#90a4ae", "M34 84h32l-4-6H38Z"], ["#ffca28", "M8 50h24a12 8 0 0 1-24 0ZM68 50h24a12 8 0 0 1-24 0Z"], [INK, "M20 26L8 50M20 26l12 24M80 26L68 50M80 26l12 24"]],
  magnifier: [["#e3f2fd", C(42, 42, 24)], [INK, C(42, 42, 24)], ["#8d6e63", "M58 62l6-6l26 26l-6 6Z"]],
  lightning: [["#ffca28", "M56 6L22 54h22L38 94l40-54H54Z"]],
  star: [["#ffca28", "M50 8l12 28l30 3l-23 20l7 30l-26-16l-26 16l7-30L8 39l30-3Z"]],
  check: [["#66bb6a", C(50, 50, 38)], ["#ffffff", "M30 52l14 14l28-30"]],
  cross: [["#ef5350", C(50, 50, 38)], ["#ffffff", "M34 34l32 32M66 34L34 66"]],
  money: [["#81c784", R(8, 28, 84, 44, 4)], ["#c8e6c9", C(50, 50, 13)], [INK, "M50 42v16M46 46c2-3 8-2 8 1s-8 2-8 5s6 4 8 1"]],
  crown: [["#ffca28", "M12 76L8 30l22 20L50 18l20 32l22-20l-4 46Z"], ["#ef5350", C(50, 62, 5)], ["#42a5f5", C(30, 64, 4) + C(70, 64, 4)]],
  scroll: [["#ffe0b2", "M22 14h52a8 8 0 0 1 8 8v52H30a8 8 0 0 1-8-8Z"], ["#ffcc80", "M22 66a8 8 0 0 0 8 8h52a8 8 0 0 1-8 12H26a10 10 0 0 1-10-12Z"], [INK, "M34 28h36M34 40h36M34 52h24"]],
};
const ALIAS = { cell: "animal_cell", lightbulb: "bulb", light_bulb: "bulb", water: "water_molecule", molecule: "water_molecule", triangle: "right_triangle", drop: "raindrop", fire: "flame", planet: "earth", globe: "earth", microscope: "magnifier", battery_cell: "battery", dollar: "money", man: "person", student: "person", tube: "test_tube" };
const pictureNames = Object.keys(P);
const picture = (name) => { const k = String(name || "").toLowerCase().trim().replace(/[\s-]+/g, "_"); return P[k] || P[ALIAS[k]] || null; };

window.tutorArt = { compile, plotExpression, picture, pictureNames, INK };
})();
