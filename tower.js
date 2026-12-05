// Cram Arcade © 2026. All rights reserved. See LICENSE.
/* ---------- The Tower's world ----------
   Loaded before arcade.js. A pixel-art scene on a canvas: a stone tower over a lava canyon.
   It only draws what the game tells it (arcade.js owns the rules):

     set({ floor, slips, maxSlips, best })   where things stand
     climb()   a right answer: a new block drops onto the top, you climb a floor, the camera follows
     slip()    a wrong answer: you stumble and the lava rises a step
     fall()    out of slips: the lava reaches you

   Drawn at one art pixel per 3 screen pixels, back to front: sky, far spires, near cliffs,
   the tower, you, lava, embers, foreground rock. The layers move at different speeds as the
   camera climbs. With reduced motion it draws a still frame whenever something changes. */
const towerScene = (() => {
  const PX = 3, FLOOR = 30, TW = 64; // art pixels: one floor's height, the tower's width
  const PAL = {
    sky: ["#8a2318", "#b8371b", "#de5c1c", "#f28a25", "#fbb23c", "#fdd266", "#fbb23c", "#f28a25", "#de5c1c"],
    far: "#e06a26", farDark: "#c9541f", mid: "#8f2a22", midDark: "#6e1d1f", vine: "#c43a22",
    stone: "#4a1c24", stoneLit: "#6b2a2a", stoneDark: "#32121b", mortar: "#290e16", ledge: "#8a3a2c", ledgeTop: "#b0503a",
    moss: "#e8452c", mossLit: "#ff7a4a", window: "#1a0810", glowWin: "#ffb347",
    lava: ["#fff3a0", "#ffd04a", "#ff9a1f", "#f0601a", "#c93a16"], ember: ["#fff3a0", "#ffb347", "#ff7a1a"],
    fore: "#1c080f", gold: "#ffc93c", ink: "#12050b",
    hero: { o: "#12050b", s: "#ffcc99", h: "#3a2418", b: "#3ea6ff", d: "#1f6fd1", l: "#2a2550", w: "#ffffff" },
  };
  // The climber, 10 wide. o outline, s skin, h hair, b shirt, d shirt shade, l legs, w eye.
  const HERO = [
    ["..hhhhhh..", ".hhhhhhhh.", ".hsssssss.", ".hswsssws.", ".ssssssss.", "..ssssss..", ".bbbbbbbb.", "sbbbbbbbbs", "sbbddddbbs", ".bbbbbbbb.", "..ll..ll..", "..ll..ll..", ".lll..lll."],
    ["..hhhhhh..", ".hhhhhhhh.", ".hsssssss.", ".hswsssws.", ".ssssssss.", "..ssssss..", "sbbbbbbbb.", "sbbbbbbbbs", ".bbddddbbs", ".bbbbbbbb.", "..ll..ll..", ".ll....ll.", ".ll...lll."],
  ];
  const s = { cv: null, ctx: null, W: 0, H: 0, raf: 0, t: 0, last: 0, on: false,
    floor: 0, slips: 3, maxSlips: 3, best: 0, built: 2,
    camY: 0, heroY: 0, lava: 0, lavaTo: 0, shake: 0, drop: null, embers: [], puffs: [], stumble: 0, falling: 0, cheer: 0 };
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
  const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  // World y grows upward: floor f's ledge is at f * FLOOR. Screen y = groundLine - (worldY - camY).
  const lavaTarget = () => s.floor * FLOOR - (0.6 + (s.slips / s.maxSlips) * 1.35) * FLOOR;

  function size() {
    if (!s.cv) return;
    const r = s.cv.getBoundingClientRect();
    const W = Math.max(60, Math.round(r.width / PX)), H = Math.max(60, Math.round(r.height / PX));
    if (W !== s.W || H !== s.H) { s.W = s.cv.width = W; s.H = s.cv.height = H; s.ctx.imageSmoothingEnabled = false; }
  }
  function mount(canvas) {
    stop();
    s.cv = canvas;
    s.ctx = canvas.getContext("2d");
    s.W = s.H = 0;
    size();
    s.embers = []; s.puffs = []; s.drop = null; s.stumble = s.falling = s.cheer = s.shake = 0;
    s.on = true;
    s.last = performance.now();
    if (still()) draw(); else s.raf = requestAnimationFrame(loop);
  }
  function stop() { s.on = false; cancelAnimationFrame(s.raf); }
  function set({ floor = 0, slips = 3, maxSlips = 3, best = 0 } = {}, snap = false) {
    Object.assign(s, { floor, slips, maxSlips, best });
    s.built = Math.max(s.built, floor + 2);
    if (snap) { s.built = floor + 2; s.heroY = s.camY = floor * FLOOR; s.lava = s.lavaTo = lavaTarget(); s.falling = 0; }
    s.lavaTo = lavaTarget();
    if (still()) { s.heroY = s.camY = floor * FLOOR; s.lava = s.lavaTo; draw(); }
  }
  function climb() { s.drop = { floor: s.built, y: 70, v: 0 }; s.built++; s.cheer = 1; if (still()) draw(); }
  function slip() { s.stumble = 1; s.shake = 1; if (still()) draw(); }
  function fall() { s.falling = 0.001; s.lavaTo = s.floor * FLOOR + 6; if (still()) { s.lava = s.lavaTo; draw(); } }

  function loop(now) {
    if (!s.on || !s.cv?.isConnected) { s.on = false; return; }
    const dt = Math.min(0.05, (now - s.last) / 1000);
    s.last = now;
    s.t += dt;
    const target = s.floor * FLOOR;
    s.heroY += (target - s.heroY) * Math.min(1, dt * 6);
    s.camY += (s.heroY - s.camY) * Math.min(1, dt * 3.5);
    s.lava += (s.lavaTo - s.lava) * Math.min(1, dt * (s.falling ? 2.2 : 1.6));
    s.shake = Math.max(0, s.shake - dt * 3);
    s.stumble = Math.max(0, s.stumble - dt * 2.2);
    s.cheer = Math.max(0, s.cheer - dt * 1.4);
    if (s.falling) s.falling = Math.min(1, s.falling + dt * 0.9);
    if (s.drop) { s.drop.v += dt * 520; s.drop.y -= s.drop.v * dt; if (s.drop.y <= 0) { for (let i = 0; i < 10; i++) s.puffs.push({ x: (rnd(i + s.built) - 0.5) * TW, y: s.drop.floor * FLOOR, vx: (rnd(i * 3.3) - 0.5) * 50, vy: 10 + rnd(i * 7) * 26, life: 0.5 }); s.drop = null; s.shake = Math.max(s.shake, 0.5); } }
    if (s.embers.length < 46 && Math.random() < dt * 22) s.embers.push({ x: Math.random(), y: s.lava + 2, vy: 14 + Math.random() * 26, sway: Math.random() * 6.28, life: 2 + Math.random() * 2.5, c: (Math.random() * 3) | 0 });
    for (const e of s.embers) { e.y += e.vy * dt; e.life -= dt; }
    s.embers = s.embers.filter((e) => e.life > 0);
    for (const p of s.puffs) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    s.puffs = s.puffs.filter((p) => p.life > 0);
    size();
    draw();
    s.raf = requestAnimationFrame(loop);
  }

  function draw() {
    const c = s.ctx;
    if (!c) return;
    size();
    const { W, H } = s;
    const sx = s.shake ? Math.round((rnd(s.t * 60) - 0.5) * 4 * s.shake) : 0;
    const ground = Math.round(H * 0.62) + (s.shake ? Math.round((rnd(s.t * 61) - 0.5) * 3 * s.shake) : 0); // where the climber's ledge sits
    const Y = (wy, par = 1) => Math.round(ground - (wy - s.camY) * par);
    const cx = Math.round(W / 2) + sx, tl = cx - TW / 2;
    const R = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

    // Sky: bands, hottest near the lava. The whole sky cools a little as you climb.
    const heat = Math.max(0, Math.min(1, 1 - s.camY / (FLOOR * 34)));
    const bands = PAL.sky.length;
    for (let i = 0; i < bands; i++) R(PAL.sky[Math.max(0, Math.round(i - (1 - heat) * 2.4))], 0, Math.floor((i * H) / bands), W, Math.ceil(H / bands) + 1);
    // Far spires
    for (let i = -1; i < 7; i++) {
      const bx = Math.round(i * 46 + 10 - ((s.camY * 0.02) % 46)), top = Y(rnd(i + 3) * 500 + 140 + i * 60, 0.12) % (H * 2);
      const w = 16 + Math.round(rnd(i * 2.1) * 16), hgt = H * (0.5 + rnd(i * 5.5) * 0.5);
      const y0 = H - hgt + Math.round(((s.camY * 0.1) % 60));
      R(PAL.far, bx, y0, w, H); R(PAL.farDark, bx + w - 4, y0 + 4, 4, H); R(PAL.far, bx + 3, y0 - 5, w - 8, 5);
    }
    // Near cliffs either side, with hanging vines
    for (const side of [0, 1]) {
      for (let k = -2; k < 9; k++) {
        const wy = Math.floor(s.camY * 0.4 / 44) * 44 + k * 44, y = Math.round(ground + 30 - (wy - s.camY * 0.4)), n = Math.floor(wy / 44) + side * 91;
        const w = Math.round(W * 0.2 + rnd(n) * W * 0.12), x = side ? W - w : 0;
        R(PAL.mid, x, y, w, 45); R(PAL.midDark, side ? x : x + w - 5, y, 5, 45);
        if (rnd(n + 0.5) > 0.45) { R(PAL.midDark, x + (side ? 0 : 4), y, w - 4, 3); for (let v = 0; v < 4; v++) R(PAL.vine, x + 4 + ((rnd(n * 3 + v) * (w - 10)) | 0), y + 3, 1, 5 + ((rnd(n + v * 1.7) * 14) | 0)); }
      }
    }
    // The tower: every floor built so far
    const lo = Math.max(-3, Math.floor((s.camY - (H - ground)) / FLOOR) - 1), hi = Math.min(s.built - 1, Math.ceil((s.camY + ground) / FLOOR) + 1);
    for (let f = lo; f <= hi; f++) {
      const dropping = s.drop && s.drop.floor === f ? s.drop.y : 0;
      const top = Y((f + 1) * FLOOR) - Math.round(dropping), landing = f > 0 && f % 5 === 0, done = f < s.floor, here = f === s.floor;
      R(PAL.stone, tl, top, TW, FLOOR); R(PAL.stoneDark, tl + TW - 7, top, 7, FLOOR); R(PAL.stoneLit, tl, top, 3, FLOOR);
      for (let row = 0; row < 4; row++) { // bricks
        const by = top + 6 + row * 6; R(PAL.mortar, tl + 3, by, TW - 10, 1);
        for (let b = 0; b < 5; b++) R(PAL.mortar, tl + 6 + b * 12 + (row % 2 ? 6 : 0) + ((rnd(f * 9 + row) * 2) | 0), by - 5, 1, 5);
      }
      if (f >= 0) { // a window, lit once you've been through this floor
        const wx = tl + 14 + ((rnd(f * 4.2) * 28) | 0);
        R(PAL.ink, wx - 1, top + 9, 9, 13); R(done || here ? PAL.glowWin : PAL.window, wx, top + 10, 7, 11); R(PAL.ink, wx + 3, top + 10, 1, 11);
        if (done || here) R("#fff3a0", wx + 1, top + 11, 2, 3);
      }
      // the ledge this floor stands on, with red growth along it (wider on a landing)
      const lw = landing ? TW + 28 : TW + 10, lx = cx - lw / 2, ly = top + FLOOR - 4;
      R(PAL.ledge, lx, ly, lw, 4); R(PAL.ledgeTop, lx, ly, lw, 1); R(PAL.stoneDark, lx + 2, ly + 4, lw - 4, 2);
      for (let m = 0; m < lw / 3; m++) if (rnd(f * 13 + m) > 0.4) R(rnd(f + m * 2.2) > 0.6 ? PAL.mossLit : PAL.moss, lx + m * 3, ly - 1 - ((rnd(f * 3 + m) * 2) | 0), 2, 2);
      for (let d = 0; d < 3; d++) if (rnd(f * 5.1 + d) > 0.5) R(PAL.vine, lx + 3 + ((rnd(f * 2.3 + d) * (lw - 6)) | 0), ly + 6, 1, 3 + ((rnd(f + d * 4.4) * 7) | 0));
      if (landing) { R(PAL.gold, lx + 3, ly - 12, 1, 12); R(PAL.moss, lx + 4, ly - 12, 7, 5); R(PAL.gold, lx + lw - 4, ly - 12, 1, 12); R(PAL.moss, lx + lw - 11, ly - 12, 7, 5); }
      if (f === s.best && s.best > 0 && s.best !== s.floor) { R("#ffffff", cx + TW / 2 + 8, ly - 14, 1, 14); R(PAL.gold, cx + TW / 2 + 9, ly - 14, 7, 5); } // your best so far
      // the ladder up to the next floor
      if (f < s.built - 1 && f >= 0) { const ax = tl + TW - 16; R(PAL.ink, ax, top, 1, FLOOR - 4); R(PAL.ink, ax + 6, top, 1, FLOOR - 4); for (let rg = 0; rg < 5; rg++) R("#a8664a", ax + 1, top + 3 + rg * 5, 5, 1); }
    }
    // battlements on the newest block
    if (!s.drop) { const top = Y(s.built * FLOOR); for (let b = 0; b < 5; b++) R(PAL.stone, tl + 2 + b * 13, top - 5, 8, 5); for (let b = 0; b < 5; b++) R(PAL.stoneLit, tl + 2 + b * 13, top - 5, 8, 1); }
    // dust where a block lands
    for (const p of s.puffs) R("#e8b08a", cx + p.x, Y(p.y) - 1, 2, 2);

    // The climber
    const climbing = Math.abs(s.floor * FLOOR - s.heroY) > 1.5;
    const frame = HERO[climbing ? (Math.floor(s.t * 9) % 2) : 0];
    let hx = climbing ? tl + TW - 18 : cx - 12 + Math.round(Math.sin(s.t * 1.2) * 1), hy = Y(s.heroY) - 4 - frame.length;
    if (!climbing && !s.falling) hy -= Math.round(Math.abs(Math.sin(s.t * 2.2)) * 1) + (s.cheer > 0.3 ? Math.round(Math.sin((1 - s.cheer) * 9) * 4) : 0);
    if (s.stumble) hx += Math.round(Math.sin(s.stumble * 20) * 3 * s.stumble);
    if (s.falling) hy += Math.round(s.falling * s.falling * 26);
    if (!(s.falling > 0.85)) {
      R("rgba(0,0,0,.35)", hx + 1, Y(s.heroY) - 5, 8, 1);
      for (let r = 0; r < frame.length; r++) for (let q = 0; q < 10; q++) { const ch = frame[r][q]; if (ch !== ".") R(PAL.hero[ch] || PAL.hero.o, hx + q, hy + r, 1, 1); }
      if (s.stumble > 0.4) { R("#ffffff", hx + 11, hy - 2, 1, 3); R("#ffffff", hx + 11, hy + 2, 1, 1); }
    }

    // Lava: a glow above it, a bright moving crust, then deeper colour with drifting hot patches
    const ly = Y(s.lava);
    for (let g = 0; g < 5; g++) { c.fillStyle = `rgba(255,${150 + g * 18},40,${0.05 + g * 0.035})`; c.fillRect(0, ly - 30 + g * 6, W, 6); }
    for (let x = 0; x < W; x += 2) {
      const wave = Math.round(Math.sin(x * 0.11 + s.t * 2.1) * 2 + Math.sin(x * 0.05 - s.t * 1.3) * 2);
      const y = ly + wave;
      R(PAL.lava[0], x, y, 2, 1); R(PAL.lava[1], x, y + 1, 2, 2); R(PAL.lava[2], x, y + 3, 2, 5); R(PAL.lava[3], x, y + 8, 2, 9); R(PAL.lava[4], x, y + 17, 2, H);
    }
    for (let b = 0; b < 9; b++) { // hot patches and bubbles
      const bx = ((rnd(b * 7.7) * W + s.t * (4 + b)) % (W + 20)) - 10, by = ly + 10 + rnd(b * 2.9) * 26;
      R(PAL.lava[2], bx, by, 8 + rnd(b) * 8, 2);
      const pop = (s.t * (0.5 + rnd(b * 1.3)) + rnd(b * 4.1)) % 1;
      if (pop < 0.5) { const px = rnd(b * 9.3 + Math.floor(s.t * (0.5 + rnd(b * 1.3)))) * W; R(PAL.lava[0], px, ly - Math.round(pop * 8), 2, 2); }
    }
    // the lava lights the stone it has nearly reached
    c.fillStyle = "rgba(255,140,40,.22)"; c.fillRect(tl, ly - 26, TW, 26);
    // Embers
    for (const e of s.embers) R(PAL.ember[e.c], Math.round(e.x * W + Math.sin(e.sway + s.t * 2) * 5), Y(e.y), e.life > 1.6 ? 2 : 1, e.life > 1.6 ? 2 : 1);
    // Foreground rock, darkest, moving fastest
    for (const side of [0, 1]) for (let k = -1; k < 5; k++) {
      const wy = Math.floor(s.camY * 1.3 / 70) * 70 + k * 70, y = Math.round(ground + 60 - (wy - s.camY * 1.3)), n = Math.floor(wy / 70) + side * 37;
      if (rnd(n * 1.9) < 0.45) continue;
      const w = Math.round(10 + rnd(n) * W * 0.1), x = side ? W - w : 0;
      R(PAL.fore, x, y, w, 22 + rnd(n * 3) * 20); R(PAL.fore, x + (side ? -4 : w), y + 6, 4, 8);
    }
    if (s.falling) { c.fillStyle = `rgba(255,90,20,${0.45 * s.falling})`; c.fillRect(0, 0, W, H); }
  }
  return { mount, stop, set, climb, slip, fall, draw, state: s };
})();
