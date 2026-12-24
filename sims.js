// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
/* ---------- Live simulations the tutor opens on the board ----------
   Each one computes its picture from the physics on every frame, so what the student sees is what the
   equations say: field lines are traced through the real field, the projectile follows the real
   equations of motion, the gas pressure is measured from particles really hitting the walls, and the
   light pattern behind one slit, two slits or a grating is worked out from the diffraction equations.
   The tutor opens one with show_demo and can change it while it talks; the student can drag, slide
   and replay everything. tutor.js calls SIMS[key].open(host, args) and keeps the returned handle.  */
(() => {
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const btn = (label, cls, on) => { const b = mk("button", cls, label); b.type = "button"; b.addEventListener("click", on); return b; };
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.body.classList.contains("reduce-motion");
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmt = (v, d = 1) => (Math.abs(v) < 1e-9 ? "0" : Number(v.toFixed(d)).toString());

// The frame every simulation shares: title, set-up chips, the canvas, a legend, a live read-out and controls.
function shell(host, { title, W, H, chips, onChip, label }) {
  host.classList.add("sim");
  const top = mk("div", "demo-top"), close = btn("Back to the board", "btn small ghost", () => { handle.stop(); host.remove(); });
  top.append(mk("p", "demo-title", title), close);
  const row = mk("div", "ripple-setups"); row.setAttribute("role", "radiogroup"); row.setAttribute("aria-label", label || "Set-up");
  const chipBtns = (chips || []).map(([key, text]) => { const b = btn(text, "ripple-setup", () => onChip(key)); b.setAttribute("role", "radio"); b.dataset.value = key; row.append(b); return b; });
  const canvas = mk("canvas", "sim-canvas"), dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.aspectRatio = `${W} / ${H}`; canvas.setAttribute("role", "img");
  const ctx = canvas.getContext("2d"); ctx.scale(dpr, dpr);
  const stage = mk("div", "ripple-stage"); stage.append(canvas);
  const legend = mk("p", "demo-legend sim-legend"), read = mk("p", "demo-read"), controls = mk("div", "demo-controls");
  host.append(top, ...(chips?.length ? [row] : []), stage, legend, read, controls);
  const handle = { stop() {} };
  return { canvas, ctx, legend, read, controls, handle, mark: (key) => chipBtns.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.value === key))) };
}
function slider(label, min, max, step, value, unit, on) {
  const l = mk("label", "demo-slider"), i = mk("input"), out = mk("output", "sim-val");
  Object.assign(i, { type: "range", min: String(min), max: String(max), step: String(step), value: String(value) });
  i.setAttribute("aria-label", label);
  const show = () => { out.textContent = `${i.value}${unit}`; };
  i.addEventListener("input", () => { show(); on(Number(i.value)); });
  l.append(document.createTextNode(`${label} `), i, out); show();
  return { label: l, input: i, set(v) { i.value = String(v); show(); } };
}
function check(label, on, value) { const l = mk("label", "demo-check"), i = mk("input"); i.type = "checkbox"; i.checked = value; i.addEventListener("change", () => on(i.checked)); l.append(i, document.createTextNode(` ${label}`)); return { label: l, input: i }; }
// Runs draw(dt) every frame while the simulation is on screen and playing.
function loop(host, draw) {
  let raf = 0, last = 0, on = false;
  const frame = (now) => {
    if (!on) return;
    if (!host.isConnected) { on = false; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    if (!document.hidden) draw(dt);
    raf = requestAnimationFrame(frame);
  };
  return { play() { if (on) return; on = true; last = 0; raf = requestAnimationFrame(frame); }, pause() { on = false; cancelAnimationFrame(raf); }, get playing() { return on; } };
}
function arrow(ctx, x1, y1, x2, y2, color, w = 3, head = 10) {
  const a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 2) return;
  const h = Math.min(head, len * 0.6);
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = w; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2 - Math.cos(a) * h * 0.6, y2 - Math.sin(a) * h * 0.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - Math.cos(a - 0.45) * h, y2 - Math.sin(a - 0.45) * h); ctx.lineTo(x2 - Math.cos(a + 0.45) * h, y2 - Math.sin(a + 0.45) * h); ctx.closePath(); ctx.fill();
  ctx.restore();
}
const compass = (dx, dy) => { // canvas y points down
  const a = (Math.atan2(-dy, dx) * 180) / Math.PI, names = ["right", "up and to the right", "up", "up and to the left", "left", "down and to the left", "down", "down and to the right"];
  return names[((Math.round(a / 45) % 8) + 8) % 8];
};

/* ===== Electric field: charges you can drag, field lines traced through the real field ===== */
const FIELD_SETUPS = { single: "One charge", dipole: "+ and −", like_charges: "Two + charges", plates: "Parallel plates" };
function electricField(host, args) {
  const W = 720, H = 440, K = 20000;
  const cfg = { setup: FIELD_SETUPS[args.setup] ? args.setup : "dipole", test: args.test_charge !== false };
  let charges = [], lines = [], phase = 0, drag = null;
  const probe = { x: 360, y: 110 };
  const ui = shell(host, { title: "Electric field", W, H, chips: Object.entries(FIELD_SETUPS), onChip: (k) => set({ setup: k }), label: "Which charges" });
  const build = () => {
    const s = cfg.setup;
    if (s === "single") charges = [{ x: 360, y: 230, q: 1 }];
    if (s === "dipole") charges = [{ x: 250, y: 230, q: 1 }, { x: 470, y: 230, q: -1 }];
    if (s === "like_charges") charges = [{ x: 250, y: 230, q: 1 }, { x: 470, y: 230, q: 1 }];
    if (s === "plates") { charges = []; for (let i = 0; i < 61; i++) { const x = 60 + i * 10; charges.push({ x, y: 150, q: 0.12, plate: true, line: i % 3 === 0 && i > 2 && i < 58 }, { x, y: 310, q: -0.12, plate: true }); } }
    if (s === "plates") Object.assign(probe, { x: 360, y: 230 }); else Object.assign(probe, { x: 360, y: 110 });
    trace();
  };
  const field = (x, y) => { let ex = 0, ey = 0; for (const c of charges) { const dx = x - c.x, dy = y - c.y, r2 = Math.max(dx * dx + dy * dy, 64), r = Math.sqrt(r2); ex += (K * c.q * dx) / (r2 * r); ey += (K * c.q * dy) / (r2 * r); } return [ex, ey]; };
  // Lines start on positive charges and end on negative ones (or leave the picture).
  function trace() {
    lines = [];
    const pos = charges.filter((c) => c.q > 0), from = pos.length ? pos : charges, sign = pos.length ? 1 : -1;
    for (const c of from) {
      if (c.plate && !c.line) continue;
      const angles = c.plate ? [Math.PI / 2] : Array.from({ length: Math.round(14 * Math.abs(c.q)) }, (_, k) => (k * 2 * Math.PI) / Math.round(14 * Math.abs(c.q)) + 0.12);
      for (const a of angles) {
        let x = c.x + Math.cos(a) * 18 * Math.sign(c.q) * sign, y = c.y + Math.sin(a) * 18;
        if (c.plate) { x = c.x; y = c.y + 10; }
        const pts = [[x, y]];
        for (let k = 0; k < 700; k++) {
          const [ex, ey] = field(x, y), m = Math.hypot(ex, ey);
          if (m < 1e-6) break;
          x += (sign * 3 * ex) / m; y += (sign * 3 * ey) / m;
          pts.push([x, y]);
          if (x < -40 || x > W + 40 || y < -40 || y > H + 40) break;
          if (charges.some((o) => o.q * sign < 0 && Math.hypot(x - o.x, y - o.y) < (o.plate ? 8 : 15))) break;
        }
        if (pts.length > 4) lines.push(pts);
      }
    }
  }
  const strength = () => { const [ex, ey] = field(probe.x, probe.y); return { ex, ey, m: Math.hypot(ex, ey) / (K / 10000) }; }; // 1 = one charge's field 100 px away
  function draw(dt) {
    const ctx = ui.ctx;
    phase = (phase + dt * 46) % 34;
    ctx.fillStyle = "#0f1729"; ctx.fillRect(0, 0, W, H);
    // faint grid of little arrows: the field's direction everywhere
    ctx.save(); ctx.globalAlpha = 0.22;
    for (let y = 22; y < H; y += 44) for (let x = 22; x < W; x += 44) { const [ex, ey] = field(x, y), m = Math.hypot(ex, ey); if (m < 1e-3) continue; const l = clamp(Math.log10(1 + m) * 8, 4, 16); arrow(ctx, x - (ex / m) * l / 2, y - (ey / m) * l / 2, x + (ex / m) * l / 2, y + (ey / m) * l / 2, "#9ec5ff", 1.4, 5); }
    ctx.restore();
    // the field lines, with dots flowing the way a positive charge would be pushed
    ctx.save(); ctx.strokeStyle = "rgba(158, 197, 255, 0.75)"; ctx.lineWidth = 1.7;
    for (const pts of lines) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
    ctx.fillStyle = "#ffd866";
    for (const pts of lines) for (let d = phase; d < pts.length * 3; d += 34) { const p = pts[Math.floor(d / 3)]; if (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 2.6, 0, 2 * Math.PI); ctx.fill(); } }
    ctx.restore();
    if (cfg.setup === "plates") { ctx.fillStyle = "#e0565b"; ctx.fillRect(52, 144, 616, 12); ctx.fillStyle = "#4f8df5"; ctx.fillRect(52, 304, 616, 12); }
    for (const c of charges) {
      if (c.plate) continue;
      const g = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 34); g.addColorStop(0, c.q > 0 ? "rgba(224, 86, 91, 0.55)" : "rgba(79, 141, 245, 0.55)"); g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, 34, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = c.q > 0 ? "#e0565b" : "#4f8df5"; ctx.beginPath(); ctx.arc(c.x, c.y, 16, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = "bold 22px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(c.q > 0 ? "+" : "−", c.x, c.y + 1);
    }
    if (cfg.setup === "plates") { ctx.fillStyle = "#fff"; ctx.font = "bold 15px system-ui, sans-serif"; ctx.textAlign = "left"; ctx.textAlign = "center"; ctx.fillText("+ + + + + + positive plate + + + + + +", 360, 134); ctx.fillText("− − − − − − negative plate − − − − − −", 360, 336); }
    if (cfg.test) {
      const s = strength(), m = Math.hypot(s.ex, s.ey), l = clamp(Math.log10(1 + s.m * 9) * 46, 0, 120);
      if (m > 1e-6) arrow(ctx, probe.x, probe.y, probe.x + (s.ex / m) * l, probe.y + (s.ey / m) * l, "#7ee081", 4, 13);
      ctx.fillStyle = "#7ee081"; ctx.beginPath(); ctx.arc(probe.x, probe.y, 8, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = "#0f1729"; ctx.font = "bold 13px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("+", probe.x, probe.y + 1);
    }
    paintRead();
  }
  function paintRead() {
    const s = strength();
    ui.read.textContent = cfg.test ? `Small positive test charge (green): force ${fmt(s.m, 2)} units, pointing ${compass(s.ex, s.ey)}.${cfg.setup === "plates" ? " Between the plates it is the same everywhere: drag it and see." : " Twice as far from a charge, the force is a quarter as strong."}` : "Drag the charges to see the field change.";
    ui.canvas.setAttribute("aria-label", `Electric field of ${FIELD_SETUPS[cfg.setup].toLowerCase()}. ${ui.read.textContent}`);
    host.dataset.setup = cfg.setup; host.dataset.force = s.m.toFixed(3); host.dataset.lines = String(lines.length);
  }
  // Dragging: charges and the test charge follow the pointer.
  const at = (e) => { const r = ui.canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  ui.canvas.addEventListener("pointerdown", (e) => {
    const [x, y] = at(e);
    const hit = (cfg.test && Math.hypot(x - probe.x, y - probe.y) < 22 && probe) || charges.find((c) => !c.plate && Math.hypot(x - c.x, y - c.y) < 26);
    if (!hit) return;
    drag = hit; ui.canvas.setPointerCapture(e.pointerId); e.preventDefault();
  });
  ui.canvas.addEventListener("pointermove", (e) => { if (!drag) return; const [x, y] = at(e); drag.x = clamp(x, 20, W - 20); drag.y = clamp(y, 20, H - 20); if (drag !== probe) trace(); if (!anim.playing) draw(0); });
  ui.canvas.addEventListener("pointerup", () => { drag = null; });
  ui.canvas.style.touchAction = "none";
  const anim = loop(host, draw);
  const flip = btn("Swap + and −", "btn small ghost", () => { for (const c of charges) c.q = -c.q; trace(); if (!anim.playing) draw(0); });
  const test = check("Test charge", (v) => { cfg.test = v; if (!anim.playing) draw(0); }, cfg.test);
  const pause = btn("Pause", "btn small", () => { if (anim.playing) { anim.pause(); pause.textContent = "Play"; } else { anim.play(); pause.textContent = "Pause"; } });
  ui.controls.append(pause, flip, test.label);
  function set(a) {
    if (a.setup && FIELD_SETUPS[a.setup] && a.setup !== cfg.setup) { cfg.setup = a.setup; build(); }
    if (typeof a.test_charge === "boolean") { cfg.test = a.test_charge; test.input.checked = a.test_charge; }
    ui.mark(cfg.setup);
    ui.legend.textContent = "Field lines start on + and end on −. Where they crowd together the field is stronger. The yellow dots flow the way a positive charge would be pushed. Drag any charge.";
    draw(0);
    if (still() && !anim.playing) pause.textContent = "Play"; else if (!anim.playing) anim.play();
    return result();
  }
  const result = () => ({ ok: true, shown: true, demo: "electric_field", setup: cfg.setup, on_screen: ui.read.textContent, facts: { field_lines: "start on positive charges and end on negative charges; they never cross", direction: "the force on a positive test charge points along the field line", strength: cfg.setup === "plates" ? "uniform between the plates (same strength and direction everywhere), bending only at the edges" : "falls as 1/r²: twice as far away, a quarter as strong", spacing: "closer lines mean a stronger field" }, controls: "the student can drag the charges and the green test charge, swap the signs, and switch set-ups" });
  ui.handle.stop = () => anim.pause();
  build();
  return { set, stop: () => anim.pause(), result };
}

/* ===== Projectile: launch it and watch horizontal and vertical motion carry on separately ===== */
const PLANETS = { earth: ["Earth", 9.8], moon: ["Moon", 1.62] };
function projectile(host, args) {
  const W = 720, H = 420, L = 64, B = 52; // left and bottom margins
  const cfg = { v: clamp(Number(args.speed_ms) || 18, 2, 40), angle: clamp(Number(args.angle_deg ?? 50), 0, 90), h: clamp(Number(args.height_m) || 0, 0, 40), planet: PLANETS[args.planet] ? args.planet : "earth" };
  let shot = null, ghost = null;
  const ui = shell(host, { title: "Projectile motion", W, H, chips: Object.entries(PLANETS).map(([k, [n]]) => [k, n]), onChip: (k) => set({ planet: k }), label: "Where" });
  const solve = () => {
    const g = PLANETS[cfg.planet][1], a = (cfg.angle * Math.PI) / 180, vx = cfg.v * Math.cos(a), vy = cfg.v * Math.sin(a);
    const T = (vy + Math.sqrt(vy * vy + 2 * g * cfg.h)) / g;
    return { g, vx, vy, T, range: vx * T, top: cfg.h + (vy * vy) / (2 * g), at: (t) => [vx * t, cfg.h + vy * t - 0.5 * g * t * t], vyAt: (t) => vy - g * t };
  };
  let view = null; // metres to pixels, fitted to the flight
  const fit = (s) => { const span = Math.max(s.range * 1.12, 8), up = Math.max(s.top * 1.18, 4); const k = Math.min((W - L - 24) / span, (H - B - 30) / up); view = { k, X: (x) => L + x * k, Y: (y) => H - B - y * k }; };
  const niceStep = (span) => { const raw = span / 6, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw); };
  function draw(dt) {
    const ctx = ui.ctx, s = shot?.s || solve();
    if (!view) fit(s);
    if (shot && !shot.done) { shot.t += dt * shot.rate; if (shot.t >= s.T) { shot.t = s.T; shot.done = true; anim.pause(); launchBtn.textContent = "Launch again"; } }
    ctx.fillStyle = "#f6f3ea"; ctx.fillRect(0, 0, W, H);
    // axes in metres
    const { X, Y, k } = view, xs = niceStep((W - L) / k), ys = niceStep((H - B) / k);
    ctx.font = "12px system-ui, sans-serif"; ctx.fillStyle = "#6b6880"; ctx.strokeStyle = "#e2ded2"; ctx.lineWidth = 1;
    for (let x = 0; X(x) < W; x += xs) { ctx.beginPath(); ctx.moveTo(X(x), Y(0)); ctx.lineTo(X(x), 10); ctx.stroke(); ctx.textAlign = "center"; ctx.fillText(`${fmt(x, 1)}`, X(x), Y(0) + 27); }
    for (let y = 0; Y(y) > 0; y += ys) { ctx.beginPath(); ctx.moveTo(L, Y(y)); ctx.lineTo(W, Y(y)); ctx.stroke(); ctx.textAlign = "right"; ctx.fillText(`${fmt(y, 1)}`, L - 22, Y(y) + 4); }
    ctx.textAlign = "center"; ctx.fillText("distance (m)", (W + L) / 2, H - 8);
    ctx.save(); ctx.translate(14, (H - B) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText("height (m)", 0, 0); ctx.restore();
    ctx.fillStyle = "#7a9e5a"; ctx.fillRect(L, Y(0), W - L, 3);
    if (cfg.h > 0) { ctx.fillStyle = "#b9a88a"; ctx.fillRect(L - 14, Y(cfg.h), 14, Y(0) - Y(cfg.h)); }
    if (ghost) { ctx.save(); ctx.setLineDash([5, 6]); ctx.strokeStyle = "rgba(107, 104, 128, 0.55)"; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i <= 60; i++) { const [x, y] = ghost.at((ghost.T * i) / 60); i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); } ctx.stroke(); ctx.restore(); }
    if (!shot) { // aim line before launch
      const a = (cfg.angle * Math.PI) / 180; arrow(ctx, X(0), Y(cfg.h), X(0) + Math.cos(a) * cfg.v * 3.2, Y(cfg.h) - Math.sin(a) * cfg.v * 3.2, "#2b2a3a", 3, 11);
      ctx.fillStyle = "#2b2a3a"; ctx.beginPath(); ctx.arc(X(0), Y(cfg.h), 7, 0, 2 * Math.PI); ctx.fill();
    } else {
      // equal time steps: the dots and their shadows on the ground and the wall
      const n = 12, now = shot.t;
      for (let i = 0; i <= n; i++) {
        const t = (s.T * i) / n; if (t > now + 1e-9) break;
        const [x, y] = s.at(t);
        ctx.fillStyle = "rgba(31, 95, 191, 0.9)"; ctx.beginPath(); ctx.arc(X(x), Y(0) + 9, 3.2, 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = "rgba(207, 52, 52, 0.9)"; ctx.beginPath(); ctx.arc(L - 9, Y(y), 3.2, 0, 2 * Math.PI); ctx.fill();
        ctx.fillStyle = "rgba(43, 42, 58, 0.35)"; ctx.beginPath(); ctx.arc(X(x), Y(y), 4, 0, 2 * Math.PI); ctx.fill();
      }
      ctx.strokeStyle = "#2b2a3a"; ctx.lineWidth = 2.4; ctx.beginPath();
      for (let i = 0; i <= 80; i++) { const [x, y] = s.at((now * i) / 80); i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); }
      ctx.stroke();
      const [x, y] = s.at(now), vyNow = shot.done ? s.vyAt(s.T) : s.vyAt(now), ak = 3.2;
      arrow(ctx, X(x), Y(y), X(x) + s.vx * ak, Y(y), "#1f5fbf", 3.2, 11);
      arrow(ctx, X(x), Y(y), X(x), Y(y) - vyNow * ak, "#cf3434", 3.2, 11);
      arrow(ctx, X(x), Y(y), X(x) + s.vx * ak, Y(y) - vyNow * ak, "#2b2a3a", 2, 9);
      ctx.fillStyle = "#ffb703"; ctx.strokeStyle = "#2b2a3a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(x), Y(y), 8, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#2b2a3a"; ctx.font = "bold 14px system-ui, sans-serif"; ctx.textAlign = "right"; ctx.fillText(`t = ${now.toFixed(2)} s`, W - 12, 22);
    }
    paintRead();
  }
  function paintRead() {
    const s = shot?.s || solve();
    if (!shot) ui.read.textContent = `Ready: ${cfg.v} m/s at ${cfg.angle}° from ${cfg.h ? `${cfg.h} m up` : "the ground"} on the ${PLANETS[cfg.planet][0]}. It will land after ${fmt(s.T, 2)} s, ${fmt(s.range, 1)} m away.`;
    else if (!shot.done) { const vy = s.vyAt(shot.t); ui.read.textContent = `t = ${shot.t.toFixed(2)} s. Sideways speed ${fmt(s.vx, 1)} m/s (it never changes). Up-down speed ${fmt(Math.abs(vy), 1)} m/s ${Math.abs(vy) < 0.05 ? "(zero: the top of the flight)" : vy > 0 ? "upward, shrinking" : "downward, growing"}.`; }
    else ui.read.textContent = `Landed: flight time ${fmt(s.T, 2)} s, range ${fmt(s.range, 1)} m, highest point ${fmt(s.top, 1)} m. The blue dots on the ground are evenly spaced; the red ones up the side are not.`;
    ui.canvas.setAttribute("aria-label", `Projectile launched at ${cfg.v} metres per second and ${cfg.angle} degrees. ${ui.read.textContent}`);
    host.dataset.state = !shot ? "ready" : shot.done ? "landed" : "flying"; host.dataset.range = s.range.toFixed(3); host.dataset.t = shot ? shot.t.toFixed(3) : "0";
  }
  const anim = loop(host, draw);
  const launch = () => { if (shot?.done) ghost = shot.s; const s = solve(); fit(s); if (ghost) { const span = Math.max(s.range, ghost.range) * 1.12, up = Math.max(s.top, ghost.top) * 1.18; const k = Math.min((W - L - 24) / Math.max(span, 8), (H - B - 30) / Math.max(up, 4)); view = { k, X: (x) => L + x * k, Y: (y) => H - B - y * k }; } shot = { s, t: 0, done: false, rate: s.T / clamp(s.T, 1.8, 4.5) }; launchBtn.textContent = "Flying…"; if (still()) { shot.t = s.T; shot.done = true; draw(0); launchBtn.textContent = "Launch again"; } else anim.play(); };
  const launchBtn = btn("Launch", "btn small", launch);
  const changed = () => { if (shot?.done) ghost = shot.s; shot = null; view = null; anim.pause(); launchBtn.textContent = "Launch"; draw(0); };
  const sv = slider("Speed", 2, 40, 1, cfg.v, " m/s", (v) => { cfg.v = v; changed(); });
  const sa = slider("Angle", 0, 90, 1, cfg.angle, "°", (v) => { cfg.angle = v; changed(); });
  const sh = slider("Height", 0, 40, 1, cfg.h, " m", (v) => { cfg.h = v; changed(); });
  ui.controls.append(launchBtn, sv.label, sa.label, sh.label);
  ui.legend.innerHTML = '<span style="color:#1f5fbf">— sideways speed</span> <span style="color:#cf3434">— up-down speed</span> <span>— actual velocity</span> · dots are equal time steps';
  function set(a) {
    let moved = false;
    if (a.speed_ms != null) { cfg.v = clamp(Number(a.speed_ms) || cfg.v, 2, 40); sv.set(cfg.v); moved = true; }
    if (a.angle_deg != null) { cfg.angle = clamp(Number(a.angle_deg), 0, 90); sa.set(cfg.angle); moved = true; }
    if (a.height_m != null) { cfg.h = clamp(Number(a.height_m) || 0, 0, 40); sh.set(cfg.h); moved = true; }
    if (a.planet && PLANETS[a.planet]) { moved = moved || a.planet !== cfg.planet; cfg.planet = a.planet; }
    ui.mark(cfg.planet);
    if (moved || !shot) changed();
    if (a.launch) launch();
    return result();
  }
  const result = () => { const s = solve(); return { ok: true, shown: true, demo: "projectile", on_screen: ui.read.textContent, computed: { speed_ms: cfg.v, angle_deg: cfg.angle, launch_height_m: cfg.h, g: s.g, horizontal_speed_ms: Number(s.vx.toFixed(2)), initial_vertical_speed_ms: Number(s.vy.toFixed(2)), flight_time_s: Number(s.T.toFixed(2)), range_m: Number(s.range.toFixed(2)), max_height_m: Number(s.top.toFixed(2)) }, note: "Use these computed values when you speak. Ask the student to predict before launching (pass launch: true to launch it yourself), then compare with the result. A dashed path shows the previous launch for comparison.", controls: "the student can launch it and drag speed, angle and launch height" }; };
  ui.handle.stop = () => anim.pause();
  return { set, stop: () => anim.pause(), result };
}

/* ===== Gas particles: pressure measured from real collisions with the walls ===== */
function gas(host, args) {
  const W = 720, H = 420, top = 40, bottom = H - 30, left = 40, maxRight = W - 40, R = 4.2;
  const cfg = { T: clamp(Number(args.temperature_k) || 300, 50, 900), V: clamp(Number(args.volume_l) || 20, 8, 24), N: clamp(Math.round(Number(args.particles) || 100), 10, 240), follow: false };
  const SPEED = 7.2; // pixels per second for each √kelvin: 300 K gives an average of about 125 px/s
  let ps = [], hits = [], bumps = 0, collisions = [], heat = 0;
  const ui = shell(host, { title: "Gas particles", W, H });
  const right = () => left + ((maxRight - left) * cfg.V) / 24;
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const sigma = (T) => (SPEED * Math.sqrt(T)) / Math.SQRT2;
  const spawn = (n) => { for (let i = 0; i < n; i++) ps.push({ x: left + R + Math.random() * (right() - left - 2 * R), y: top + R + Math.random() * (bottom - top - 2 * R), vx: gauss() * sigma(cfg.T), vy: gauss() * sigma(cfg.T), trail: [] }); };
  const setN = (n) => { if (n > ps.length) spawn(n - ps.length); else ps.length = n; ps[0] && (ps[0].trail = []); };
  const setT = (T) => { const f = Math.sqrt(T / cfg.T); for (const p of ps) { p.vx *= f; p.vy *= f; } heat = T > cfg.T ? 1 : T < cfg.T ? -1 : 0; cfg.T = T; };
  // In 2D, pressure is the push per unit length of wall, and an ideal gas gives P·A = N·m·σ²·2/2 (σ² per direction).
  // KPA turns the measured push into kilopascals, scaled so that 100 particles at 300 K in 20 L read 101 kPa.
  const AREA_PER_L = ((maxRight - left) * (bottom - top)) / 24;
  const KPA = (101 * 20 * 2 * AREA_PER_L) / (100 * 300 * SPEED * SPEED);
  const step = (dt) => {
    const r = right();
    for (const p of ps) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      let imp = 0;
      // A hit counts only when the particle is moving into the wall: one squeezed against it by its neighbours isn't hitting it
      if (p.x < left + R) { p.x = left + R; if (p.vx < 0) { imp -= 2 * p.vx; p.vx = -p.vx; } }
      if (p.x > r - R) { p.x = r - R; if (p.vx > 0) { imp += 2 * p.vx; p.vx = -p.vx; } }
      if (p.y < top + R) { p.y = top + R; if (p.vy < 0) { imp -= 2 * p.vy; p.vy = -p.vy; } }
      if (p.y > bottom - R) { p.y = bottom - R; if (p.vy > 0) { imp += 2 * p.vy; p.vy = -p.vy; } }
      if (imp) { bumps += imp; hits.push(performance.now()); }
    }
    // equal-mass elastic collisions: velocities swap along the line between centres
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= 4 * R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      a.vx -= rel * nx; a.vy -= rel * ny; b.vx += rel * nx; b.vy += rel * ny;
      const push = (2 * R - d) / 2; a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      collisions.push(performance.now());
    }
  };
  // a two-second window of wall impulses gives the measured pressure
  let win = [];
  const measure = (dt) => { win.push([dt, bumps]); bumps = 0; let tt = 0, imp = 0; for (let i = win.length - 1; i >= 0; i--) { tt += win[i][0]; imp += win[i][1]; if (tt > 2) { win = win.slice(i); break; } } const perim = 2 * ((right() - left) + (bottom - top)); return tt > 0.4 ? (imp / tt / perim) : null; };
  let shown = null;
  function draw(dt) {
    const ctx = ui.ctx, r = right();
    // small, fixed physics steps however slowly the frames come: big steps let particles sink into each other, and
    // pushing them apart then drives them into the walls, which reads as extra pressure on a busy computer
    const sub = Math.max(3, Math.ceil(dt / (1 / 240))); for (let k = 0; k < sub; k++) step(dt / sub);
    const raw = measure(dt);
    // measured pressure: wall impulse per second per unit length, turned into kPa with the same scale as theory
    if (raw != null) { const kpa = raw * KPA; shown = shown == null ? kpa : shown + (kpa - shown) * Math.min(1, dt * 2); }
    const now = performance.now(); hits = hits.filter((t) => now - t < 1000); collisions = collisions.filter((t) => now - t < 1000);
    ctx.fillStyle = "#0f1729"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = heat > 0 ? "rgba(255, 120, 60, 0.10)" : heat < 0 ? "rgba(90, 160, 255, 0.10)" : "rgba(255, 255, 255, 0.03)"; ctx.fillRect(left, top, r - left, bottom - top);
    ctx.strokeStyle = "#cfd6e6"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(r, top); ctx.lineTo(left, top); ctx.lineTo(left, bottom); ctx.lineTo(r, bottom); ctx.stroke();
    ctx.fillStyle = "#8d96ab"; ctx.fillRect(r, top - 8, 12, bottom - top + 16); ctx.fillRect(r + 12, (top + bottom) / 2 - 4, W - r, 8); // the piston
    if (cfg.follow && ps[0]) { const p = ps[0]; p.trail.push([p.x, p.y]); if (p.trail.length > 240) p.trail.shift(); ctx.strokeStyle = "rgba(255, 216, 102, 0.7)"; ctx.lineWidth = 1.5; ctx.beginPath(); p.trail.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
    const vMean = SPEED * Math.sqrt(300);
    for (const p of ps) { const v = Math.hypot(p.vx, p.vy), k = clamp(v / (2.2 * vMean), 0, 1); ctx.fillStyle = `rgb(${Math.round(80 + 175 * k)}, ${Math.round(160 - 60 * k)}, ${Math.round(255 - 190 * k)})`; ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, 2 * Math.PI); ctx.fill(); }
    if (cfg.follow && ps[0]) { ctx.strokeStyle = "#ffd866"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(ps[0].x, ps[0].y, R + 3, 0, 2 * Math.PI); ctx.stroke(); }
    heat *= 0.97; if (Math.abs(heat) < 0.02) heat = 0;
    paintRead();
  }
  function paintRead() {
    const P = shown, theoryKpa = (101 * cfg.N * cfg.T * 20) / (100 * 300 * cfg.V);
    ui.read.textContent = `${cfg.N} particles at ${cfg.T} K in ${cfg.V} L. Pressure ${P == null ? "measuring…" : `${Math.round(P)} kPa`} (the gas law predicts ${Math.round(theoryKpa)} kPa). Wall hits ${hits.length} a second, collisions between particles ${collisions.length} a second.`;
    ui.canvas.setAttribute("aria-label", `Gas in a box. ${ui.read.textContent}`);
    host.dataset.pressure = P == null ? "" : P.toFixed(1); host.dataset.theory = theoryKpa.toFixed(1); host.dataset.hits = String(hits.length);
  }
  const anim = loop(host, draw);
  const st = slider("Temperature", 50, 900, 10, cfg.T, " K", (v) => { setT(v); shown = null; win = []; });
  // Particles the piston passes are spread through the smaller box, not stacked against the piston (a stack overlaps and flies apart).
  const squeeze = () => { const r = right(); for (const p of ps) if (p.x > r - R) p.x = left + R + Math.random() * (r - left - 2 * R); };
  const sv = slider("Volume", 8, 24, 1, cfg.V, " L", (v) => { cfg.V = v; squeeze(); shown = null; win = []; });
  const sn = slider("Particles", 10, 240, 10, cfg.N, "", (v) => { cfg.N = v; setN(v); shown = null; win = []; });
  const fl = check("Follow one", (v) => { cfg.follow = v; if (ps[0]) ps[0].trail = []; }, false);
  const pause = btn("Pause", "btn small", () => { if (anim.playing) { anim.pause(); pause.textContent = "Play"; } else { anim.play(); pause.textContent = "Pause"; } });
  ui.controls.append(pause, st.label, sv.label, sn.label, fl.label);
  ui.legend.textContent = "Each dot is a particle: blue is slow, orange is fast. Pressure is measured from the particles hitting the walls.";
  function set(a) {
    if (a.temperature_k != null) { const T = clamp(Number(a.temperature_k) || cfg.T, 50, 900); setT(T); st.set(T); }
    if (a.volume_l != null) { cfg.V = clamp(Number(a.volume_l) || cfg.V, 8, 24); sv.set(cfg.V); squeeze(); shown = null; win = []; }
    if (a.particles != null) { cfg.N = clamp(Math.round(Number(a.particles) || cfg.N), 10, 240); sn.set(cfg.N); setN(cfg.N); }
    if (typeof a.follow === "boolean") { cfg.follow = a.follow; fl.input.checked = a.follow; }
    shown = null; win = [];
    if (still() && !anim.playing) { pause.textContent = "Play"; for (let i = 0; i < 90; i++) draw(1 / 60); } else { draw(0); if (!anim.playing) anim.play(); }
    return result();
  }
  const result = () => ({ ok: true, shown: true, demo: "gas_particles", on_screen: ui.read.textContent, computed: { particles: cfg.N, temperature_k: cfg.T, volume_l: cfg.V, predicted_pressure_kpa: Math.round((101 * cfg.N * cfg.T * 20) / (100 * 300 * cfg.V)) }, facts: { pressure: "comes from particles hitting the walls: more hits, or harder hits, mean more pressure", temperature: "is the average kinetic energy of the particles: hotter means faster", boyle: "halve the volume at the same temperature and the pressure doubles (twice as many hits on each bit of wall)", charles_gay_lussac: "raise the kelvin temperature and the particles hit harder and more often, so pressure rises in proportion" }, note: "The measured pressure takes a couple of seconds to settle after a change. Ask the student to predict first.", controls: "the student can change temperature, volume and the number of particles, and follow one particle" });
  ui.handle.stop = () => anim.pause();
  spawn(cfg.N);
  return { set, stop: () => anim.pause(), result };
}

/* ===== Light through slits: one engine for single-slit diffraction, Young's double slit and a grating =====
   The brightness at every point on the screen comes from the Fraunhofer equations, with the exact angle
   to that point (no small-angle shortcut):
     single slit   I = (sin β / β)²                      β = π a sin θ / λ
     double slit   I = cos²(δ/2) · (sin β / β)²          δ = 2π d sin θ / λ
     N slits       I = (sin(Nδ/2) / (N sin(δ/2)))² · (sin β / β)²
   The tutor sends settings (which set-up, the wavelength, the slit width and spacing, the distance to
   the screen); it never draws anything itself. */
const LIGHT_SETUPS = { single_slit: "Single slit", double_slit: "Double slit", grating: "Grating" };
// Roughly the colour the eye sees for a wavelength in nanometres.
function lightColour(nm) {
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = (440 - nm) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; } else if (nm < 510) { g = 1; b = (510 - nm) / 20; }
  else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = (645 - nm) / 65; } else r = 1;
  const edge = nm < 420 ? 0.45 + (0.55 * (nm - 380)) / 40 : nm > 680 ? 0.45 + (0.55 * (750 - nm)) / 70 : 1;
  return [r, g, b].map((v) => Math.round(255 * Math.pow(clamp(v * edge, 0, 1), 0.8)));
}
const colourName = (nm) => (nm < 450 ? "violet" : nm < 495 ? "blue" : nm < 570 ? "green" : nm < 590 ? "yellow" : nm < 620 ? "orange" : "red");
function lightSlits(host, args) {
  const W = 720, H = 420, L0 = 56, R0 = 20, PW = W - L0 - R0, GT = 34, GB = 236, ST = 262, SB = 330;
  const cfg = { setup: "double_slit", nm: 650, a: 40, d: 0.25, lines: 300, N: 8, L: 2, envelope: true };
  const ui = shell(host, { title: "Light through slits", W, H, chips: Object.entries(LIGHT_SETUPS), onChip: (k) => set({ setup: k }), label: "What the light passes through" });
  let probe = null; // where the student is pointing, as a position on the screen in metres
  // everything in metres from here on
  const lam = () => cfg.nm * 1e-9;
  const spacing = () => (cfg.setup === "grating" ? 1e-3 / cfg.lines : cfg.d * 1e-3);
  const width = () => (cfg.setup === "grating" ? spacing() * 0.3 : cfg.setup === "double_slit" ? Math.min(cfg.a * 1e-6, spacing() * 0.9) : cfg.a * 1e-6);
  const half = () => (cfg.setup === "grating" ? 2 : 0.04); // half the width of screen shown: 2 m for a grating, 40 mm otherwise
  const sinc2 = (b) => (Math.abs(b) < 1e-9 ? 1 : (Math.sin(b) / b) ** 2);
  const envelopeAt = (s) => sinc2((Math.PI * width() * s) / lam());
  function intensity(y) {
    const s = y / Math.hypot(y, cfg.L), env = envelopeAt(s);
    if (cfg.setup === "single_slit") return env;
    const hd = (Math.PI * spacing() * s) / lam(); // δ/2
    if (cfg.setup === "double_slit") return Math.cos(hd) ** 2 * env;
    const den = Math.sin(hd);
    return (Math.abs(den) < 1e-9 ? 1 : (Math.sin(cfg.N * hd) / (cfg.N * den)) ** 2) * env;
  }
  const X = (y) => L0 + ((y + half()) / (2 * half())) * PW, Yof = (px) => ((px - L0) / PW) * 2 * half() - half();
  const yAt = (sinT) => (Math.abs(sinT) >= 1 ? null : (cfg.L * sinT) / Math.sqrt(1 - sinT * sinT)); // where the ray at that angle lands
  const mm = (y, dp = 1) => `${fmt(y * 1000, dp)} mm`, len = (y) => (cfg.setup === "grating" ? `${fmt(y, 2)} m` : mm(y, Math.abs(y) < 0.01 ? 2 : 1));
  // the numbers a student would calculate, from the exact angles
  function numbers() {
    const a = width(), d = spacing(), l = lam(), out = { setup: cfg.setup, wavelength_nm: cfg.nm, screen_distance_m: cfg.L };
    if (cfg.setup === "single_slit") {
      const y1 = yAt(l / a);
      return { ...out, slit_width_um: Number((a * 1e6).toFixed(1)), first_minimum_mm: y1 == null ? null : Number((y1 * 1000).toFixed(2)), central_maximum_width_mm: y1 == null ? null : Number((2 * y1 * 1000).toFixed(2)), first_minimum_angle_deg: Number(((Math.asin(Math.min(1, l / a)) * 180) / Math.PI).toFixed(3)) };
    }
    const maxOrder = Math.floor(d / l - 1e-9), ratio = d / a, missing = [];
    for (let m = 1; m <= maxOrder; m++) if (Math.abs((m * a) / d - Math.round((m * a) / d)) < 1e-6 && Math.round((m * a) / d) >= 1) missing.push(m);
    if (cfg.setup === "double_slit") {
      const y1 = yAt(l / d), dark1 = yAt(l / (2 * d));
      return { ...out, why: "Light from the two slits travels different distances to each spot. Where the difference is a whole number of wavelengths the waves arrive in step: bright. Where it is half a wavelength off they arrive exactly out of step and cancel: dark. With the slits closer together you must go to a bigger angle before the distances differ by one more wavelength, so the fringes are further apart.", slit_spacing_mm: Number((d * 1e3).toFixed(3)), slit_width_um: Number((a * 1e6).toFixed(1)), fringe_spacing_mm: Number((y1 * 1000).toFixed(3)), first_bright_fringe_mm: Number((y1 * 1000).toFixed(3)), first_dark_fringe_mm: Number((dark1 * 1000).toFixed(3)), bright_fringes_inside_central_envelope: 2 * Math.ceil(ratio - 1e-9) - 1, missing_orders: missing.slice(0, 4) };
    }
    const orders = [];
    for (let m = 1; m <= Math.min(maxOrder, 4); m++) orders.push({ order: m, angle_deg: Number(((Math.asin((m * l) / d) * 180) / Math.PI).toFixed(2)), position_m: Number(yAt((m * l) / d).toFixed(3)) });
    return { ...out, lines_per_mm: cfg.lines, slit_spacing_um: Number((d * 1e6).toFixed(3)), slits_lit: cfg.N, highest_order: maxOrder, orders, missing_orders: missing.slice(0, 4) };
  }
  function readText() {
    const n = numbers(), who = `${cfg.nm} nm (${colourName(cfg.nm)}) light, screen ${fmt(cfg.L, 1)} m away.`;
    if (cfg.setup === "single_slit") return `${who} Slit ${fmt(n.slit_width_um, 0)} µm wide: the first dark band is ${n.first_minimum_mm == null ? "off the screen" : `${fmt(n.first_minimum_mm, 1)} mm`} from the centre (a sin θ = λ), so the central bright band is ${n.central_maximum_width_mm == null ? "wider than the screen" : `${fmt(n.central_maximum_width_mm, 1)} mm wide`}.`;
    if (cfg.setup === "double_slit") return `${who} Slits ${fmt(n.slit_spacing_mm, 2)} mm apart: bright fringes are ${fmt(n.fringe_spacing_mm, 2)} mm apart (Δy = λL/d).${n.missing_orders.length && n.missing_orders[0] * n.fringe_spacing_mm < 39 ? ` Fringe ${n.missing_orders[0]} is missing: it falls on a dark band of each slit's own pattern.` : ""}`;
    return `${who} ${cfg.lines} lines per mm, so d = ${fmt(n.slit_spacing_um, 2)} µm; ${cfg.N} slits lit. ${n.orders.length ? `First order at ${fmt(n.orders[0].angle_deg, 1)}° (d sin θ = mλ); highest order ${n.highest_order}.` : "No orders besides the centre: d is smaller than λ."}`;
  }
  function probeText() {
    if (probe == null) return "";
    const s = probe / Math.hypot(probe, cfg.L), I = intensity(probe), ang = (Math.asin(s) * 180) / Math.PI;
    const where = `At ${len(probe)} (${fmt(ang, cfg.setup === "grating" ? 1 : 3)}°): brightness ${Math.round(I * 100)}% of the centre.`;
    if (cfg.setup === "single_slit") return `${where} From edge to edge of the slit, the path differs by ${fmt(Math.abs((width() * s) / lam()), 2)} λ.`;
    const pd = Math.abs((spacing() * s) / lam()), frac = pd - Math.floor(pd);
    return `${where} Neighbouring slits differ in path by ${fmt(pd, 2)} λ: ${frac < 0.08 || frac > 0.92 ? "a whole number of wavelengths, so the waves arrive in step (bright)" : Math.abs(frac - 0.5) < 0.08 && cfg.setup === "double_slit" ? "half a wavelength out, so they cancel (dark)" : "partly out of step"}.`;
  }
  function draw() {
    const ctx = ui.ctx, [cr, cg, cb] = lightColour(cfg.nm), Yh = half(), col = `rgb(${cr}, ${cg}, ${cb})`;
    ctx.fillStyle = "#0f1729"; ctx.fillRect(0, 0, W, H);
    // axes: brightness up, position on the screen across
    ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 1; ctx.font = "12px system-ui, sans-serif"; ctx.fillStyle = "#aab3c7"; ctx.textBaseline = "middle";
    for (const f of [0, 0.5, 1]) { const y = GB - f * (GB - GT); ctx.beginPath(); ctx.moveTo(L0, y); ctx.lineTo(L0 + PW, y); ctx.stroke(); ctx.textAlign = "right"; ctx.fillText(`${f * 100}%`, L0 - 8, y); }
    ctx.save(); ctx.translate(14, (GT + GB) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = "center"; ctx.fillText("Brightness", 0, 0); ctx.restore();
    const ticks = cfg.setup === "grating" ? [-2, -1, 0, 1, 2] : [-0.04, -0.02, 0, 0.02, 0.04];
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (const t of ticks) { ctx.beginPath(); ctx.moveTo(X(t), SB + 2); ctx.lineTo(X(t), SB + 8); ctx.strokeStyle = "#aab3c7"; ctx.stroke(); ctx.fillText(cfg.setup === "grating" ? `${t} m` : `${t * 1000} mm`, clamp(X(t), L0 + 16, L0 + PW - 18), SB + 11); }
    ctx.fillText("Position on the screen, measured from the centre", L0 + PW / 2, SB + 30);
    // brightness at each pixel across the screen, averaged over the pixel so fine fringes don't shimmer
    const SUB = 6, vals = new Float32Array(PW + 1);
    for (let i = 0; i <= PW; i++) { let sum = 0; for (let k = 0; k < SUB; k++) sum += intensity(Yof(L0 + i + (k + 0.5) / SUB - 0.5)); vals[i] = sum / SUB; }
    // the screen as the eye sees it (the eye responds to dim light more than a straight scale would show)
    ctx.fillStyle = "#000"; ctx.fillRect(L0, ST, PW, SB - ST);
    for (let i = 0; i <= PW; i++) { const v = Math.pow(vals[i], 0.6); ctx.fillStyle = `rgb(${Math.round(cr * v)}, ${Math.round(cg * v)}, ${Math.round(cb * v)})`; ctx.fillRect(L0 + i, ST, 1, SB - ST); }
    ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.strokeRect(L0 + 0.5, ST + 0.5, PW - 1, SB - ST - 1);
    ctx.fillStyle = "#aab3c7"; ctx.textAlign = "left"; ctx.textBaseline = "bottom"; ctx.fillText("What you see on the screen", L0, ST - 4);
    // each slit's own diffraction pattern, which sets how bright the fringes can be
    if (cfg.setup !== "single_slit" && cfg.envelope) {
      ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.setLineDash([5, 5]); ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i <= PW; i++) { const y = Yof(L0 + i), e = envelopeAt(y / Math.hypot(y, cfg.L)), py = GB - e * (GB - GT); i ? ctx.lineTo(L0 + i, py) : ctx.moveTo(L0 + i, py); }
      ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i <= PW; i++) { const py = GB - vals[i] * (GB - GT); i ? ctx.lineTo(L0 + i, py) : ctx.moveTo(L0 + i, py); }
    ctx.stroke();
    // labels on the features the equations predict
    ctx.font = "bold 12px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillStyle = "#fff";
    const tag = (y, text, top = GT - 4) => { if (y == null || Math.abs(y) > Yh * 0.985) return false; ctx.fillText(text, X(y), top); return true; };
    const marks = [];
    if (cfg.setup === "single_slit") {
      for (let m = 1; m <= 3; m++) for (const sg of [-1, 1]) { const y = yAt((sg * m * lam()) / width()); if (y != null && Math.abs(y) < Yh * 0.985) { marks.push({ m: sg * m, y, kind: "dark" }); ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(X(y), GT); ctx.lineTo(X(y), SB); ctx.stroke(); ctx.setLineDash([]); tag(y, `dark ${m}`); } }
    } else {
      const d = spacing(), top = Math.min(Math.floor(d / lam() - 1e-9), cfg.setup === "grating" ? 6 : 40), gapPx = X(yAt(lam() / d) ?? Yh) - X(0), every = gapPx >= 26 ? 1 : gapPx >= 13 ? 2 : gapPx >= 6 ? 5 : 10;
      for (let m = -top; m <= top; m++) { const y = yAt((m * lam()) / d); if (y == null || Math.abs(y) > Yh * 0.985) continue; marks.push({ m, y, kind: "bright" }); if (m % every === 0) tag(y, cfg.setup === "grating" ? (m === 0 ? "centre" : `order ${Math.abs(m)}`) : `m = ${Math.abs(m)}`); }
    }
    host._marks = marks;
    // where the student is pointing
    if (probe != null) { ctx.strokeStyle = "#ffd866"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X(probe), GT); ctx.lineTo(X(probe), SB); ctx.stroke(); ctx.fillStyle = "#ffd866"; ctx.beginPath(); ctx.arc(X(probe), GB - intensity(probe) * (GB - GT), 4.5, 0, 2 * Math.PI); ctx.fill(); }
    const text = readText(), pt = probeText();
    ui.read.textContent = pt ? `${text} ${pt}` : text;
    ui.canvas.setAttribute("aria-label", `${LIGHT_SETUPS[cfg.setup]} pattern. ${ui.read.textContent}`);
    const n = numbers();
    Object.assign(host.dataset, { setup: cfg.setup, wavelength: String(cfg.nm), colour: col, centre: vals[Math.round(PW / 2)].toFixed(3), fringe: n.fringe_spacing_mm != null ? String(n.fringe_spacing_mm) : "", firstMin: n.first_minimum_mm != null ? String(n.first_minimum_mm) : "", firstOrder: n.orders?.[0] ? String(n.orders[0].angle_deg) : "" });
  }
  const sl = {
    nm: slider("Wavelength", 400, 700, 10, cfg.nm, " nm", (v) => { cfg.nm = v; draw(); }),
    a: slider("Slit width", 10, 200, 5, cfg.a, " µm", (v) => { cfg.a = v; draw(); }),
    d: slider("Slit spacing", 0.05, 1, 0.05, cfg.d, " mm", (v) => { cfg.d = v; draw(); }),
    lines: slider("Lines per mm", 200, 1000, 50, cfg.lines, "", (v) => { cfg.lines = v; draw(); }),
    N: slider("Slits lit", 2, 30, 1, cfg.N, "", (v) => { cfg.N = v; draw(); }),
    L: slider("Screen distance", 0.5, 3, 0.1, cfg.L, " m", (v) => { cfg.L = v; draw(); }),
  };
  const env = check("Show one slit's pattern", (v) => { cfg.envelope = v; draw(); }, true);
  ui.controls.append(sl.nm.label, sl.a.label, sl.d.label, sl.lines.label, sl.N.label, sl.L.label, env.label);
  const point = (e) => { const r = ui.canvas.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W; probe = clamp(Yof(clamp(px, L0, L0 + PW)), -half(), half()); draw(); };
  ui.canvas.addEventListener("pointerdown", (e) => { ui.canvas.setPointerCapture?.(e.pointerId); point(e); });
  ui.canvas.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" || e.buttons) point(e); });
  ui.canvas.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { probe = null; draw(); } });
  function layout() {
    sl.a.label.hidden = cfg.setup === "grating"; sl.d.label.hidden = cfg.setup !== "double_slit"; sl.lines.label.hidden = sl.N.label.hidden = cfg.setup !== "grating"; env.label.hidden = cfg.setup === "single_slit";
    ui.mark(cfg.setup);
    ui.legend.textContent = cfg.setup === "single_slit" ? "The curve is the brightness across the screen; the strip below is what you would see. Point at the screen to read any spot."
      : cfg.setup === "double_slit" ? "Solid curve: the fringes. Dashed curve: the pattern one slit makes alone, which limits how bright each fringe can be. Point at the screen to read any spot."
      : "More slits make each order sharper without moving it. The dashed curve is one slit's own pattern. Point at the screen to read any spot.";
  }
  function set(a) {
    const key = { single: "single_slit", double: "double_slit", single_gap: "single_slit", double_gap: "double_slit", diffraction_grating: "grating" }[a.setup] || a.setup;
    if (LIGHT_SETUPS[key] && key !== cfg.setup) { cfg.setup = key; probe = null; }
    const num = (v, lo, hi, was, step) => { const n = Number(v); return v == null || !Number.isFinite(n) ? was : clamp(step ? Math.round(n / step) * step : n, lo, hi); };
    cfg.nm = num(a.wavelength_nm, 400, 700, cfg.nm, 10); cfg.a = num(a.slit_width_um, 10, 200, cfg.a, 5); cfg.d = Number(num(a.slit_spacing_mm, 0.05, 1, cfg.d, 0.05).toFixed(2));
    cfg.lines = num(a.lines_per_mm, 200, 1000, cfg.lines, 50); cfg.N = num(a.slits, 2, 30, cfg.N, 1); cfg.L = Number(num(a.screen_distance_m, 0.5, 3, cfg.L, 0.1).toFixed(1));
    if (typeof a.envelope === "boolean") { cfg.envelope = a.envelope; env.input.checked = a.envelope; }
    sl.nm.set(cfg.nm); sl.a.set(cfg.a); sl.d.set(cfg.d); sl.lines.set(cfg.lines); sl.N.set(cfg.N); sl.L.set(cfg.L);
    layout(); draw();
    return result();
  }
  const result = () => ({ ok: true, shown: true, demo: "light_interference", on_screen: readText(), computed: numbers(),
    facts: cfg.setup === "single_slit" ? { dark_bands: "where a sin θ = mλ (m = 1, 2, 3…)", narrower_slit: "spreads the pattern wider", longer_wavelength: "spreads the pattern wider" }
      : cfg.setup === "double_slit" ? { bright_fringes: "where d sin θ = mλ, so on a distant screen they are Δy = λL/d apart", dark_fringes: "where d sin θ = (m + ½)λ", slits_closer_together: "fringes further apart", longer_wavelength: "fringes further apart", dashed_curve: "one slit's own diffraction pattern; a fringe that lands on its dark band is missing" }
      : { orders: "where d sin θ = mλ", more_slits: "sharper, brighter orders in the same places", more_lines_per_mm: "smaller d, so orders at larger angles", longer_wavelength: "larger angle, which is how a grating separates colours" },
    controls: "set-up buttons; sliders for wavelength, slit width, slit spacing (or lines per mm and slits lit) and screen distance; pointing at the screen reads the position, brightness and path difference there",
    note: "The settings may have been rounded to the nearest slider step: use the numbers in computed, not the ones you sent. Ask the student to predict what a change will do before you make it, then call show_demo again with demo light_interference and only the setting that changes." });
  return { set, stop() {}, result };
}

window.SIMS = {
  light_interference: { title: "Light through slits", open: lightSlits },
  electric_field: { title: "Electric field", open: electricField },
  projectile: { title: "Projectile motion", open: projectile },
  gas_particles: { title: "Gas particles", open: gas },
};
})();
