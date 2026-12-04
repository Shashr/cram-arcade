// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// The app changes its look with the time of year. A season is one row in the table below
// plus its styles in style.css (under html[data-season="..."]): to add one, add both.
// It can be turned off in Settings, and nothing moves when motion is reduced.
// Two exist so far: the holidays in December, then plain winter. Outside their dates the
// app looks the way it always has.
const SEASONS = [
  // Dates are month-day, inclusive. `air` is how many things drift down on Home; `lights`
  // hangs a string of lights under the top bar; `scene` adds the tree to Home's greeting.
  { id: "holidays", name: "Holiday", from: "12-01", to: "12-31", until: "the end of December", air: 26, lights: true, hat: true, scene: true,
    what: "lights along the top, a hat and snow on the sign, and a tree and falling snow on Home" },
  { id: "winter", name: "Winter", from: "01-01", to: "02-28", until: "the end of February", air: 16,
    what: "a colder light, snow on the sign, and slow snow behind Home" },
];
function seasonOn(date = new Date()) {
  const md = `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return SEASONS.find((s) => (s.from <= s.to ? md >= s.from && md <= s.to : md >= s.from || md <= s.to)) || null;
}
const seasonWanted = () => safeGet("cram-season") !== "off";
const HAT = '<svg class="season-hat" viewBox="0 0 40 34" aria-hidden="true"><path d="M5 26C7 12 16 3 27 4c5 1 9 5 10 11l-6-3c-5 2-9 7-10 14z" fill="#e5283d" stroke="#1c1240" stroke-width="2" stroke-linejoin="round"/><rect x="2" y="23" width="24" height="8" rx="4" fill="#ffffff" stroke="#1c1240" stroke-width="2"/><circle cx="36" cy="16" r="4" fill="#ffffff" stroke="#1c1240" stroke-width="2"/></svg>';
const SCENE = '<svg class="season-scene" viewBox="0 0 150 120" aria-hidden="true">'
  + '<ellipse cx="75" cy="112" rx="70" ry="7" fill="#dff1ff" opacity="0.9"/>'
  + '<rect x="56" y="94" width="10" height="16" rx="2" fill="#7a4a2b" stroke="#1c1240" stroke-width="2"/>'
  + '<path d="M61 12 86 46H74l20 26H80l20 24H22l20-24H28l20-26H36z" fill="#1fa868" stroke="#1c1240" stroke-width="2.5" stroke-linejoin="round"/>'
  + '<path d="M38 46q10 6 22 0M30 72q16 8 32 0M24 96q20 9 38 0" fill="none" stroke="#dff1ff" stroke-width="3" stroke-linecap="round" opacity="0.85"/>'
  + '<g class="scene-bulbs"><circle cx="52" cy="38" r="3.4" fill="#ffc93c"/><circle cx="72" cy="58" r="3.4" fill="#ff4f5e"/><circle cx="46" cy="64" r="3.4" fill="#3db4f2"/><circle cx="82" cy="84" r="3.4" fill="#ffc93c"/><circle cx="40" cy="88" r="3.4" fill="#ff7ac6"/><circle cx="62" cy="82" r="3.4" fill="#ff4f5e"/></g>'
  + '<path d="M61 2l3 7 7 .6-5.4 4.6 1.8 7L61 17.4l-6.4 3.8 1.8-7L51 9.6l7-.6z" fill="#ffc93c" stroke="#1c1240" stroke-width="2" stroke-linejoin="round"/>'
  + '<g stroke="#1c1240" stroke-width="2" stroke-linejoin="round"><rect x="100" y="88" width="26" height="22" rx="2" fill="#ff4f5e"/><path d="M113 88v22M100 97h26" stroke="#ffc93c" stroke-width="3"/><path d="M113 88c-8-9-12-1-5 0 2 0 5 0 5 0zm0 0c8-9 12-1 5 0-2 0-5 0-5 0z" fill="#ffc93c"/>'
  + '<rect x="126" y="96" width="18" height="14" rx="2" fill="#3db4f2"/><path d="M135 96v14" stroke="#ffffff" stroke-width="3"/></g></svg>';
function applySeason() {
  const season = seasonWanted() ? seasonOn() : null;
  const root = document.documentElement;
  if (season) root.dataset.season = season.id; else delete root.dataset.season;
  document.querySelectorAll(".season-layer, .season-lights, .season-hat, .season-scene").forEach((n) => n.remove());
  if (!season) return;
  if (season.lights) {
    // Two strings of bulbs that take turns glowing. Decoration only: nothing can be clicked.
    const lights = el("div", "season-lights");
    lights.setAttribute("aria-hidden", "true");
    lights.append(el("i", "a"), el("i", "b"));
    document.querySelector(".appbar").append(lights);
  }
  if (season.hat) document.querySelector(".brand").insertAdjacentHTML("beforeend", HAT);
  if (season.scene) $("home-head").querySelector(".page-head-text").insertAdjacentHTML("afterend", SCENE);
  if (!season.air) return;
  // The thing in the air (snow): a handful of dots moved by the compositor only, on Home.
  const layer = el("div", "season-layer");
  layer.setAttribute("aria-hidden", "true");
  const count = innerWidth < 700 ? Math.round(season.air * 0.6) : season.air;
  for (let i = 0; i < count; i++) {
    const flake = document.createElement("i");
    // Spread evenly with a little scatter, so it never clumps or leaves a bare column.
    const x = ((i + 0.5) / count) * 100 + ((i * 37) % 7) - 3;
    const size = 3 + ((i * 5) % 5);
    const time = 13 + ((i * 7) % 12);
    flake.style.cssText = `--x:${x.toFixed(1)}%;--s:${size}px;--o:${(0.3 + (size - 3) * 0.1).toFixed(2)};--t:${time}s;--d:-${((i * 11) % time).toFixed(1)}s;--drift:${((i % 2 ? 1 : -1) * (12 + ((i * 13) % 30)))}px`;
    layer.append(flake);
  }
  document.body.prepend(layer);
}
function renderSeasonSetting() {
  const season = seasonOn();
  setSwitch("set-season", seasonWanted());
  $("set-season-hint").textContent = season
    ? `${season.name} look until ${season.until}: ${season.what}.`
    : "Nothing seasonal right now. When there is, this turns it on or off.";
}
$("set-season").addEventListener("click", () => {
  safeSet("cram-season", seasonWanted() ? "off" : "on");
  applySeason();
  renderSeasonSetting();
});
applySeason();
