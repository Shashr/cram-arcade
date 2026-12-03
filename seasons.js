// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// The app changes its look with the time of year. A season is one row in the table below
// plus its styles in style.css (under html[data-season="..."]): to add one, add both.
// It can be turned off in Settings, and it never animates when motion is reduced.
// Only winter exists so far; outside its dates the app looks the way it always has.
const SEASONS = [
  // Dates are month-day, inclusive. A season may run across New Year.
  { id: "winter", name: "Winter", from: "12-01", to: "02-28", until: "the end of February", air: 16 },
];
function seasonOn(date = new Date()) {
  const md = `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return SEASONS.find((s) => (s.from <= s.to ? md >= s.from && md <= s.to : md >= s.from || md <= s.to)) || null;
}
const seasonWanted = () => safeGet("cram-season") !== "off";
function applySeason() {
  const season = seasonWanted() ? seasonOn() : null;
  const root = document.documentElement;
  if (season) root.dataset.season = season.id; else delete root.dataset.season;
  document.querySelector(".season-layer")?.remove();
  if (!season?.air) return;
  // The thing in the air (snow, in winter): a handful of dots moved by the compositor only.
  const layer = el("div", "season-layer");
  layer.setAttribute("aria-hidden", "true");
  const count = innerWidth < 700 ? Math.round(season.air * 0.6) : season.air;
  for (let i = 0; i < count; i++) {
    const flake = document.createElement("i");
    // Spread evenly with a little scatter, so it never clumps or leaves a bare column.
    const x = ((i + 0.5) / count) * 100 + ((i * 37) % 7) - 3;
    const size = 3 + ((i * 5) % 4);
    const time = 15 + ((i * 7) % 12);
    flake.style.cssText = `--x:${x.toFixed(1)}%;--s:${size}px;--o:${(0.25 + (size - 3) * 0.1).toFixed(2)};--t:${time}s;--d:-${((i * 11) % time).toFixed(1)}s;--drift:${((i % 2 ? 1 : -1) * (12 + ((i * 13) % 30)))}px`;
    layer.append(flake);
  }
  document.body.prepend(layer);
}
function renderSeasonSetting() {
  const season = seasonOn();
  setSwitch("set-season", seasonWanted());
  $("set-season-hint").textContent = season
    ? `${season.name} look until ${season.until}: a colder light, snow on the sign, and slow snow behind Home and Progress.`
    : "Nothing seasonal right now. When there is, this turns it on or off.";
}
$("set-season").addEventListener("click", () => {
  safeSet("cram-season", seasonWanted() ? "off" : "on");
  applySeason();
  renderSeasonSetting();
});
applySeason();
