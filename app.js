// Study Saga © 2026 Shashank J Reddy. All rights reserved. Not licensed for reuse; see LICENSE.
// Study Saga front end: flashcards, quiz, and a matching game.

// In the Android app (Capacitor) the page runs from the phone itself, so server calls
// go to the live site. On the website they stay on the same site.
const NATIVE = !!window.Capacitor?.isNativePlatform?.();
const API = NATIVE ? "https://cram-arcade.vercel.app" : "";
const PHONE = NATIVE ? window.Capacitor.Plugins : {};
const SITE = NATIVE ? API : location.origin; // the public address, for links people share
if (NATIVE) document.documentElement.classList.add("native");

// Example sets: ready to play with no AI, for someone new or anyone who wants to try a basic science topic.
const BIOLOGY_SET = {
  title: "Biology basics: cells",
  subject: "Biology",
  cards: [
    { front: "Cell", back: "The smallest unit of life. All living things are made of cells." },
    { front: "Nucleus", back: "Holds the cell's DNA and controls what the cell does." },
    { front: "Cell membrane", back: "A thin layer around the cell that controls what goes in and out." },
    { front: "Cell wall", back: "A stiff outer layer in plant cells that supports the cell." },
    { front: "Mitochondria", back: "Release energy from food by cellular respiration." },
    { front: "Chloroplast", back: "Found in plant cells; captures light energy for photosynthesis." },
    { front: "DNA", back: "The molecule that carries the instructions for building and running a living thing." },
    { front: "Photosynthesis", back: "Plants use light, water and carbon dioxide to make glucose and oxygen." },
    { front: "Mitosis", back: "Cell division that makes two identical cells, for growth and repair." },
    { front: "Diffusion", back: "Particles spread from where there are many to where there are few." },
  ],
  quiz: [
    { question: "Which part is found in plant cells but not in animal cells?", options: ["Nucleus", "Mitochondria", "Chloroplast", "Cell membrane"], answer: 2, explanation: "Chloroplasts capture light for photosynthesis. Animals get their food by eating instead." },
    { question: "Which gas do plants give off during photosynthesis?", options: ["Carbon dioxide", "Oxygen", "Nitrogen", "Hydrogen"], answer: 1, explanation: "Plants take in carbon dioxide and give off oxygen." },
    { question: "Where is most of a cell's DNA kept?", options: ["Nucleus", "Cell wall", "Cell membrane", "Chloroplast"], answer: 0, explanation: "The nucleus holds the DNA, the cell's instructions." },
    { question: "What does mitosis make?", options: ["Four different cells", "Two identical cells", "One bigger cell", "Sperm and egg cells"], answer: 1, explanation: "Mitosis copies the DNA, then splits into two identical cells. (Sperm and egg cells come from meiosis.)" },
    { question: "Which part controls what enters and leaves a cell?", options: ["Cell wall", "Nucleus", "Cell membrane", "Mitochondria"], answer: 2, explanation: "The cell membrane lets some things through and keeps others out." },
    { question: "In diffusion, particles move from…", options: ["low concentration to high", "high concentration to low", "the cell wall to the nucleus", "nowhere unless energy is used"], answer: 1, explanation: "Particles spread out from crowded areas to less crowded ones, with no energy needed." },
  ],
};
const CHEMISTRY_SET = {
  title: "Chemistry basics: atoms and bonds",
  subject: "Chemistry",
  cards: [
    { front: "Atom", back: "The smallest particle of an element, made of protons, neutrons and electrons." },
    { front: "Proton", back: "A positive particle in the nucleus. The number of protons decides the element." },
    { front: "Neutron", back: "A particle with no charge, found in the nucleus." },
    { front: "Electron", back: "A tiny negative particle that moves around the nucleus." },
    { front: "Atomic number", back: "The number of protons in an atom." },
    { front: "Element", back: "A pure substance made of only one kind of atom, like oxygen or iron." },
    { front: "Compound", back: "Two or more elements chemically joined, like water (H₂O)." },
    { front: "Ionic bond", back: "Forms when a metal gives electrons to a non-metal, like in table salt (NaCl)." },
    { front: "Covalent bond", back: "Forms when non-metal atoms share electrons, like in water." },
    { front: "pH scale", back: "Measures acidity: below 7 is acidic, 7 is neutral, above 7 is basic." },
  ],
  quiz: [
    { question: "An atom has 6 protons. What is its atomic number?", options: ["6", "12", "3", "It depends on its neutrons"], answer: 0, explanation: "The atomic number is the number of protons. An atom with 6 protons is carbon." },
    { question: "Which particle has a negative charge?", options: ["Proton", "Neutron", "Electron", "Nucleus"], answer: 2, explanation: "Electrons are negative, protons are positive and neutrons have no charge." },
    { question: "Water (H₂O) is an example of…", options: ["an element", "a compound", "a single atom", "a metal"], answer: 1, explanation: "Water is hydrogen and oxygen chemically joined, so it is a compound." },
    { question: "A liquid has a pH of 3. It is…", options: ["acidic", "neutral", "basic", "pure water"], answer: 0, explanation: "Anything below 7 on the pH scale is acidic." },
    { question: "What kind of bond holds sodium chloride (NaCl) together?", options: ["Covalent", "Ionic", "Metallic", "Hydrogen"], answer: 1, explanation: "Sodium, a metal, gives an electron to chlorine, a non-metal. That makes an ionic bond." },
    { question: "In a chemical reaction, the total mass…", options: ["goes up", "goes down", "stays the same", "doubles"], answer: 2, explanation: "Atoms are rearranged, never created or destroyed, so mass is conserved." },
  ],
};
const PHYSICS_SET = {
  title: "Physics basics: motion and energy",
  subject: "Physics",
  cards: [
    { front: "Speed", back: "How far something goes each second: speed = distance ÷ time." },
    { front: "Velocity", back: "Speed in a particular direction." },
    { front: "Acceleration", back: "How quickly velocity changes, measured in m/s²." },
    { front: "Force", back: "A push or a pull, measured in newtons (N)." },
    { front: "Newton's first law", back: "An object keeps doing what it's doing unless an unbalanced force acts on it." },
    { front: "Newton's second law", back: "Force equals mass times acceleration: F = ma." },
    { front: "Newton's third law", back: "When one object pushes another, the second pushes back equally hard in the opposite direction." },
    { front: "Kinetic energy", back: "The energy of a moving object: Eₖ = ½mv²." },
    { front: "Gravitational potential energy", back: "Energy an object has because of its height: Eₚ = mgh." },
    { front: "Conservation of energy", back: "Energy is never created or destroyed; it only changes form." },
  ],
  quiz: [
    { question: "A car travels 100 m in 5 s. What is its average speed?", options: ["20 m/s", "500 m/s", "0.05 m/s", "95 m/s"], answer: 0, explanation: "Speed = distance ÷ time = 100 ÷ 5 = 20 m/s." },
    { question: "What force gives a 2 kg mass an acceleration of 3 m/s²?", options: ["5 N", "6 N", "1.5 N", "0.67 N"], answer: 1, explanation: "F = ma = 2 × 3 = 6 N." },
    { question: "What is the unit of force?", options: ["Joule", "Watt", "Newton", "Metre"], answer: 2, explanation: "Force is measured in newtons (N). Energy is in joules." },
    { question: "A ball falls from a shelf. Its gravitational potential energy mostly turns into…", options: ["kinetic energy", "chemical energy", "nuclear energy", "nothing; it disappears"], answer: 0, explanation: "As it falls, it loses height and speeds up, so potential energy becomes kinetic energy." },
    { question: "You push on a wall and the wall pushes back on you. Which law is this?", options: ["Newton's first law", "Newton's second law", "Newton's third law", "The law of gravity"], answer: 2, explanation: "Forces come in equal and opposite pairs: Newton's third law." },
    { question: "Velocity is different from speed because it also includes…", options: ["mass", "direction", "time", "energy"], answer: 1, explanation: "Velocity is speed in a direction, like 20 m/s north." },
  ],
};
const LOGIC_SET = {
  title: "Digital logic basics",
  subject: "Computer science",
  cards: [
    { front: "AND gate", back: "Outputs 1 only when all inputs are 1." },
    { front: "OR gate", back: "Outputs 1 when at least one input is 1." },
    { front: "NOT gate", back: "Flips its input: 0 becomes 1, 1 becomes 0." },
    { front: "XOR gate", back: "Outputs 1 when the inputs are different." },
    { front: "NAND gate", back: "AND followed by NOT; can build any other gate." },
    { front: "Truth table", back: "Lists a circuit's output for every input combination." },
    { front: "Binary 1011", back: "Equals 11 in decimal (8 + 2 + 1)." },
    { front: "Half adder", back: "Adds two bits; sum from XOR, carry from AND." },
    { front: "Flip-flop", back: "A circuit that stores one bit of memory." },
    { front: "Clock signal", back: "A steady 0/1 pulse that keeps circuit steps in sync." },
  ],
  quiz: [
    { question: "Which gate outputs 1 only when its two inputs differ?", options: ["AND", "OR", "XOR", "NAND"], answer: 2, explanation: "XOR means exclusive OR: one input or the other, not both." },
    { question: "What is binary 1011 in decimal?", options: ["9", "11", "13", "10"], answer: 1, explanation: "8 + 0 + 2 + 1 = 11." },
    { question: "Which gate is called universal because it can build every other gate?", options: ["NAND", "XOR", "OR", "NOT"], answer: 0, explanation: "Any logic circuit can be made from NAND gates alone." },
    { question: "In a half adder, which gate produces the carry bit?", options: ["OR", "XOR", "NOT", "AND"], answer: 3, explanation: "Carry is 1 only when both bits are 1, which is AND." },
    { question: "What does a flip-flop do?", options: ["Amplifies a signal", "Stores one bit", "Converts AC to DC", "Adds two numbers"], answer: 1, explanation: "Flip-flops are the basic memory element in digital circuits." },
    { question: "How many rows does a truth table for 3 inputs have?", options: ["3", "6", "8", "9"], answer: 2, explanation: "Each input has 2 states, so 2 × 2 × 2 = 8 rows." },
  ],
};
const EXAMPLE_SETS = [BIOLOGY_SET, CHEMISTRY_SET, PHYSICS_SET, LOGIC_SET];
const EXAMPLE_SET = BIOLOGY_SET;
const isExampleSet = (x) => EXAMPLE_SETS.some((e) => e.title === x?.title);

const $ = (id) => document.getElementById(id);
const state = { set: EXAMPLE_SET, order: [], index: 0, known: new Set(), learning: new Set() };

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function safeGet(key) { try { return localStorage.getItem(key); } catch { return null; } }
function safeSet(key, value) { try { localStorage.setItem(key, value); } catch { /* storage blocked */ } }

/* ---------- Sound and effects ---------- */
// Display settings (Settings sheet). Applied as early as possible so the page doesn't jump.
const TEXT_SIZES = { normal: "", large: "112.5%", largest: "125%" };
function applyDisplay() {
  const size = safeGet("cram-text-size");
  document.documentElement.style.fontSize = TEXT_SIZES[size] || "";
  if (TEXT_SIZES[size]) document.documentElement.dataset.text = size; else delete document.documentElement.dataset.text;
  if (safeGet("cram-motion") === "reduce") document.documentElement.dataset.motion = "reduce"; else delete document.documentElement.dataset.motion;
}
applyDisplay();
// True when the device asks for less motion, or the student turned it on in Settings.
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";

// Tiny synth sound effects made with the Web Audio API (no sound files needed).
const SOUNDS = {
  flip:   [[520, 0.05, "triangle"]],
  click:  [[700, 0.03, "triangle"]],
  good:   [[660, 0.08], [880, 0.12, "square", 0.08]],
  bad:    [[180, 0.22, "sawtooth"]],
  pair:   [[784, 0.06], [1047, 0.1, "square", 0.06]],
  hit:    [[300, 0.06, "square"], [180, 0.08, "square", 0.04]],
  crit:   [[900, 0.05, "square"], [1200, 0.05, "square", 0.05], [1600, 0.14, "square", 0.1]],
  hurt:   [[140, 0.25, "sawtooth"], [100, 0.2, "sawtooth", 0.12]],
  enrage: [[220, 0.12, "sawtooth"], [233, 0.12, "sawtooth", 0.13], [247, 0.3, "sawtooth", 0.26]],
  win:    [[523, 0.1], [659, 0.1, "square", 0.1], [784, 0.1, "square", 0.2], [1047, 0.35, "square", 0.3]],
  lose:   [[392, 0.18, "triangle"], [330, 0.18, "triangle", 0.2], [262, 0.4, "triangle", 0.4]],
  // Boss battle moves
  jab:    [[520, 0.04, "square"], [260, 0.06, "square", 0.03]],
  slam:   [[160, 0.08, "sawtooth"], [90, 0.22, "sawtooth", 0.07], [60, 0.3, "triangle", 0.12]],
  blast:  [[300, 0.09, "sawtooth"], [500, 0.09, "sawtooth", 0.08], [800, 0.09, "square", 0.16], [1300, 0.1, "square", 0.24], [120, 0.45, "sawtooth", 0.32]],
  chop:   [[700, 0.04, "square"], [240, 0.1, "sawtooth", 0.04]],
  guard:  [[1100, 0.04, "triangle"], [760, 0.1, "triangle", 0.04]],
  charge: [[620, 0.05, "triangle"], [930, 0.09, "triangle", 0.05]],
  phase:  [[110, 0.3, "sawtooth"], [165, 0.3, "sawtooth", 0.1], [220, 0.4, "sawtooth", 0.22]],
};
const fx = {
  on: safeGet("cram-sound") !== "off",
  ctx: null,
  play(name) {
    if (!this.on || !SOUNDS[name]) return;
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      const now = this.ctx.currentTime;
      for (const [freq, dur, type = "square", delay = 0] of SOUNDS[name]) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.06, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + dur + 0.02);
      }
    } catch { /* audio not available */ }
  },
};

// Android app: a small buzz to go with the game sounds (works even with sound off).
if (NATIVE && PHONE.Haptics) {
  const BUZZ = {
    good: () => PHONE.Haptics.impact({ style: "LIGHT" }),
    pair: () => PHONE.Haptics.impact({ style: "LIGHT" }),
    flip: () => PHONE.Haptics.selectionChanged?.(),
    bad: () => PHONE.Haptics.impact({ style: "HEAVY" }),
    hurt: () => PHONE.Haptics.vibrate({ duration: 220 }),
    enrage: () => PHONE.Haptics.vibrate({ duration: 400 }),
    win: () => PHONE.Haptics.notification({ type: "SUCCESS" }),
    lose: () => PHONE.Haptics.notification({ type: "ERROR" }),
  };
  const playSound = fx.play.bind(fx);
  fx.play = (name) => {
    playSound(name);
    try { BUZZ[name]?.()?.catch?.(() => {}); } catch { /* no vibration motor */ }
  };
}
function renderSoundBtn() {
  $("sound-btn").setAttribute("aria-pressed", String(fx.on));
  $("sound-state").textContent = fx.on ? "On" : "Off";
}
$("sound-btn").addEventListener("click", () => {
  fx.on = !fx.on;
  safeSet("cram-sound", fx.on ? "on" : "off");
  renderSoundBtn();
  fx.play("click");
});
renderSoundBtn();

function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

function confetti(count = 90) {
  if (reducedMotion()) return;
  const layer = document.createElement("div");
  layer.className = "confetti";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);
  const colors = ["--accent", "--navy", "--good", "--bad"].map(cssVar);
  for (let i = 0; i < count; i++) {
    const piece = document.createElement("span");
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    if (i % 3 === 0) piece.style.borderRadius = "50%";
    layer.append(piece);
    const drift = (Math.random() - 0.5) * 240;
    piece.animate(
      [{ transform: "translate(0, -20px) rotate(0deg)", opacity: 1 },
       { transform: `translate(${drift}px, 105vh) rotate(${(Math.random() - 0.5) * 900}deg)`, opacity: 0.9 }],
      { duration: 1800 + Math.random() * 1400, delay: Math.random() * 300, easing: "cubic-bezier(.25,.6,.45,1)", fill: "forwards" },
    );
  }
  setTimeout(() => layer.remove(), 3800);
}

// Little sparks that burst out of a point inside `container`.
function sparks(container, count = 10, color = cssVar("--accent")) {
  if (reducedMotion()) return;
  for (let i = 0; i < count; i++) {
    const s = document.createElement("span");
    s.className = "spark";
    s.style.background = color;
    container.append(s);
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const dist = 40 + Math.random() * 50;
    s.animate(
      [{ transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
       { transform: `translate(calc(-50% + ${Math.cos(angle) * dist}px), calc(-50% + ${Math.sin(angle) * dist}px)) scale(0.2)`, opacity: 0 }],
      { duration: 500 + Math.random() * 250, easing: "cubic-bezier(.2,.8,.3,1)", fill: "forwards" },
    );
    setTimeout(() => s.remove(), 800);
  }
}

// Pixel-art break-apart: the defeated boss shatters into square "pixels" that scatter and
// fall in stepped, 8-bit style motion.
function pixelBreak(node) {
  if (reducedMotion() || !node) return;
  const box = node.getBoundingClientRect();
  const stage = node.parentElement;
  const origin = stage.getBoundingClientRect();
  const fills = [...node.querySelectorAll("[fill], .paper, .body, path, rect, circle")]
    .map((e) => getComputedStyle(e).fill).filter((f) => f && f !== "none" && !/0, 0, 0, 0/.test(f));
  const colors = fills.length ? fills : [cssVar("--red"), "#0d0726"];
  const size = Math.max(8, Math.round(box.width / 9));
  const layer = el("div", "pixel-layer");
  layer.setAttribute("aria-hidden", "true");
  stage.append(layer);
  for (let y = 0; y < box.height; y += size) {
    for (let x = 0; x < box.width; x += size) {
      if (Math.random() < 0.35) continue;
      const p = el("span", "pixel");
      p.style.cssText = `left:${box.left - origin.left + x}px;top:${box.top - origin.top + y}px;width:${size}px;height:${size}px;background:${colors[(x + y) % colors.length]}`;
      layer.append(p);
      const dx = (x - box.width / 2) * (0.6 + Math.random());
      const dy = -40 - Math.random() * 60;
      p.animate([
        { transform: "translate(0, 0)", opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${dy}px)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${dx}px, ${box.height}px)`, opacity: 0 },
      ], { duration: 900 + Math.random() * 300, easing: "steps(9, end)", fill: "forwards" });
    }
  }
  setTimeout(() => layer.remove(), 1400);
}

// Restart a CSS animation class on an element.
function replay(node, cls, ms) {
  node.classList.remove(cls);
  void node.offsetWidth;
  node.classList.add(cls);
  setTimeout(() => node.classList.remove(cls), ms);
}

// Count a number up from 0 for a result screen.
function countUp(node, to, suffix = "", ms = 700) {
  if (reducedMotion()) { node.textContent = to + suffix; return; }
  const start = performance.now();
  const step = (now) => {
    const t = Math.min(1, (now - start) / ms);
    node.textContent = Math.round(to * (1 - Math.pow(1 - t, 3))) + suffix;
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- Quiz questions made from flashcards ---------- */
// Used for sets you type yourself (they have no AI quiz) and for the boss battle.
function cardQuestions(cards) {
  if (cards.length < 4) return [];
  return cards.map((c, i) => {
    const wrong = shuffle(cards.filter((_, j) => j !== i && cards[j].back !== c.back)).slice(0, 3).map((x) => x.back);
    const options = shuffle([c.back, ...wrong]);
    return { question: c.front, options, answer: options.indexOf(c.back), explanation: `${c.front}: ${c.back}`, fromCard: true };
  }).filter((q) => q.options.length === 4);
}

/* ---------- Saved sets (kept in this browser) ---------- */
/* ---------- Screens ----------
   The app has five screens, like other study apps: Home (your player card and the modes),
   Learn (the AI teacher), Create (make a set), Study (the four games for one set) and
   Library (everything you've saved). The address bar shows which one (#learn, #library …),
   so the browser's back button works. The notes box is shared: it moves between Learn
   and Create, so anything typed or attached stays when you switch. */
const PAGES = ["home", "learn", "practice", "games", "assess", "progress", "create", "study", "library"];
let currentPage = "home";
const makeForm = $("make-form");
function goPage(name, { fromHash = false } = {}) {
  if (!PAGES.includes(name)) name = "home";
  const changed = name !== currentPage;
  currentPage = name;
  if (changed && typeof trackEvent === "function") trackEvent(`view_${name}`); // for the developers' totals
  for (const page of PAGES) $(`page-${page}`).hidden = page !== name;
  document.body.dataset.page = name;
  if (name === "create" && $("make-subject").refill) $("make-subject").refill($("make-subject").value);
  if (name === "create" && $("own-subject").refill) $("own-subject").refill($("own-subject").value);
  if (name === "home") renderHome();
  if (name === "progress") renderTests(); // also redraws the charts
  if (name === "create") renderFormNote();
  // Learn is the live tutor (tutor.js, loaded after this file).
  // (tutor.js loads after this file; until then window.tutor is just the #tutor element.)
  if (name === "learn" && typeof window.tutor?.opened === "function") window.tutor.opened();
  if (name === "library") renderSaved();
  // Practice and Assess live in practice.js (loaded after this file).
  if ((name === "practice" || name === "games") && typeof renderPractice === "function") renderPractice(); // Games shares Practice's set picker
  if (typeof helperPage === "function") helperPage(name); // quick help steps aside on Learn and during games
  if (name === "assess" && typeof renderAssess === "function") renderAssess();
  if (!fromHash && location.hash.slice(1) !== name) history.pushState(null, "", `#${name}`);
  markTab(null);
  if (changed) scrollTo({ top: 0 });
}
function goStudy(view) {
  goPage("study");
  if (view) showView(view);
}
// Which game you last played, so Home's "Continue" takes you back to it.
const GAME_NAMES = { cards: "Flashcards", quiz: "Quiz", match: "Match", boss: "Boss battle", blitz: "Blitz", tower: "The Tower" };
const lastGame = () => (GAME_KINDS.includes(safeGet("cram-last-game")) ? safeGet("cram-last-game") : "cards"); // a game that has since been removed (Blitz) falls back to Flashcards
window.addEventListener("hashchange", () => {
  const name = location.hash.slice(1);
  if (PAGES.includes(name)) goPage(name, { fromHash: true });
});
// "Try an example set": load that set, then go to Practice.
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-example]");
  const set = b && EXAMPLE_SETS.find((x) => x.subject === b.dataset.example);
  if (set) loadSet(set, "example");
}, true);
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-go]");
  if (!btn) return;
  e.preventDefault();
  goPage(btn.dataset.go);
  if (btn.dataset.make) document.querySelector(`.mode-switch .tab[data-mode="${btn.dataset.make}"]`)?.click();
  fx.play("click");
});
$("brand-home")?.addEventListener("click", (e) => { e.preventDefault(); goPage("home"); });
// For the developers' totals: which of the main buttons get pressed (a count, never what was typed).
const CLICK_NAMES = [
  ["#nav-create, #library-new, [data-go='create'][data-make]", "new_set"], ["#make-btn", "make_set"], ["#file-input, label[for='file-input']", "attach_file"],
  ["#voice-btn, #home-voice", "speak"], ["[data-example], #try-example", "try_example"], ["#tutor-start", "tutor_start"], ["#tutor-lost", "tutor_lost"],
  ["#tutor-tab-videos", "tutor_videos"], ["#tutor-vgo", "find_videos"], ["#courses button", "learn_chapter"], ["#quick-start, #set-quick", "quick_practice"],
  ["#pb-start", "practice_start"], ["#eb-start", "exam_start"], ["#eb-ktac .seg-btn, #eb-ktac-on", "ktac"], ["#open-shop", "prizes"], ["#open-crew", "crew"],
  ["#open-class", "class"], ["#open-calendar, #side-calendar", "calendar"], ["#open-settings, #account-settings", "settings"],
];
document.addEventListener("click", (e) => {
  if (typeof trackEvent !== "function" || !e.target.closest) return;
  const hit = CLICK_NAMES.find(([sel]) => e.target.closest(sel));
  if (hit) trackEvent(`click_${hit[1]}`);
}, true);
// Side-rail shortcuts press the button that already does the job (Calendar).
document.addEventListener("click", (e) => { const b = e.target.closest("[data-open]"); if (b) $(b.dataset.open)?.click(); });

// On wide screens the navigation lives in a rail down the left side: the same buttons as
// the top bar and Home's last row, moved rather than copied, so there's only ever one of each.
const wideNav = matchMedia("(min-width: 1100px)");
const setBarHeight = () => document.documentElement.style.setProperty("--bar-h", `${document.querySelector(".appbar").offsetHeight}px`);
function placeNav() {
  const rail = $("sidenav"), tabs = document.querySelector(".tabbar"), more = document.querySelector(".more-links");
  const wide = wideNav.matches;
  rail.hidden = !wide;
  if (wide) { $("side-tabs").append(tabs); $("side-more").append(more); }
  else { document.querySelector(".appbar-right").before(tabs); $("account-links").append(more); }
  setBarHeight();
}
wideNav.addEventListener("change", placeNav);
addEventListener("resize", setBarHeight);
placeNav();

// The note under the notes box says exactly where the notes go, for this screen.
function renderFormNote() {
  const note = $("form-note");
  const where = "Your notes and files are sent to Anthropic's Claude to make the set, and Study Saga doesn't keep them.";
  note.replaceChildren(document.createTextNode(`${where} Don't include passwords or private details. `));
  const a = document.createElement("a");
  a.href = "privacy.html";
  a.textContent = "Privacy Policy";
  note.append(a);
}

// Home: the next thing to do, and your latest sets. Someone new (only the example set,
// nothing saved yet) gets a welcome that points at the AI teacher instead.
// Home: making a set comes first, then the sets you've been studying.
function renderHome() {
  if (!state.set) return;
  const all = savedSets();
  const recent = all.slice(0, 3);
  $("create-try").hidden = recent.length > 0; // the example set is only offered to someone new
  $("continue").hidden = !recent.length;
  $("recent-list").replaceChildren(...recent.map((s, i) => resumeCard(s, i === 0)));
  // Someone with sets gets a small "New study set" bar; someone new gets the full welcome.
  const hero = $("create-hero");
  hero.classList.toggle("is-bar", recent.length > 0);
  $("create-hero-title").textContent = recent.length ? "New study set" : "What are you studying today?";
  // The four ways to use a set stay on Home for everyone: it is how the games and mock exams get found.
  if (typeof renderDash === "function") renderDash();
}
// The most recent result on a set (practice, exam or game), read straight from this device.
function lastResultFor(title) {
  try { return (JSON.parse(safeGet("cram-results") || "[]")).find((r) => r.title === title && r.marks > 0) || null; } catch { return null; }
}
// What a saved thing is called everywhere: "Lesson" or "Study set". A small AI badge says the
// AI wrote it; a class set says which class. `withSubject` adds the subject after the label.
function setTag(s, withSubject = false) {
  const kind = s.lesson ? "lesson" : s.kind || "ai";
  const tag = el("span", "set-card-tag", kind === "lesson" ? "Lesson" : kind === "example" ? "Example set" : "Study set");
  if (kind === "lesson" || kind === "ai") { const badge = el("span", "ai-badge", "AI"); badge.title = "Written by AI. Check anything important."; tag.append(" ", badge); }
  if (kind === "class") tag.append(` from ${s.className || "your class"}`);
  if (withSubject && typeof subjectOf === "function" && subjectOf(s) !== NO_SUBJECT) tag.append(el("span", "set-card-subject", subjectOf(s)));
  return tag;
}
// One set on Home: what it is, how the last round went, and a way back in.
function resumeCard(s, first) {
  const kind = s.lesson ? "lesson" : s.kind || "ai";
  const card = el("article", `resume-card${first ? " is-first" : ""}`);
  const info = el("div", "resume-info");
  // The set's name opens it (on phones this is the only "open", to keep the row short).
  const name = el("h3", "resume-title");
  const openName = el("button", "resume-open", s.title);
  openName.type = "button";
  openName.addEventListener("click", () => { loadSet(s, s.kind); goStudy(lastGame()); fx.play("click"); });
  name.append(openName);
  const rt = setTag(s, true);
  rt.className = "resume-tag";
  rt.append(el("span", "resume-count", `${s.cards.length} terms`));
  info.append(rt, name);
  const last = lastResultFor(s.title);
  const prog = el("div", "resume-progress");
  if (last) {
    const names = { practice: "practice session", exam: "mock exam", quiz: "quiz", boss: "boss battle", match: "match", cards: "flashcards" };
    const bar = el("span", "resume-bar");
    const fill = el("span", "");
    fill.style.width = `${last.pct}%`;
    bar.append(fill);
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", `${last.pct}%`);
    prog.append(bar, el("span", "resume-last", `Last ${names[last.mode] || "round"}: ${last.pct}%`));
  } else {
    prog.append(el("span", "resume-last", "Not practised yet"));
  }
  info.append(prog);
  const acts = el("div", "resume-actions");
  const status = el("p", "status resume-status");
  status.setAttribute("role", "status");
  const quick = el("button", first ? "btn btn-primary" : "btn", "Quick practice");
  quick.type = "button";
  quick.setAttribute("aria-label", `Quick practice on ${s.title}`);
  quick.addEventListener("click", () => { loadSet(s, s.kind); fx.play("click"); quickPractice(s, { statusEl: status, button: quick }); });
  const open = el("button", "btn btn-quiet", "Open");
  open.type = "button";
  open.setAttribute("aria-label", `Open ${s.title}`);
  open.addEventListener("click", () => { loadSet(s, s.kind); goStudy(lastGame()); fx.play("click"); });
  acts.append(quick, open);
  card.append(info, acts, status);
  return card;
}

// Creating a set straight from Home: a topic goes to the AI; the other ways open Create.
$("home-create-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const topic = $("home-topic").value.trim();
  goPage("create");
  document.querySelector('.mode-switch .tab[data-mode="ai"]')?.click();
  fx.play("click");
  if (!topic) { source.focus(); return; }
  source.value = topic;
  source.dispatchEvent(new Event("input", { bubbles: true }));
  $("home-topic").value = "";
  makeForm.requestSubmit();
});
$("home-upload").addEventListener("click", () => {
  goPage("create");
  document.querySelector('.mode-switch .tab[data-mode="ai"]')?.click();
  $("file-input").click(); // opens the file picker (this click allows it)
});
$("home-voice").addEventListener("click", () => {
  goPage("create");
  document.querySelector('.mode-switch .tab[data-mode="ai"]')?.click();
  $("voice-btn").click();
});

// Every term in the set, in a plain list, so a new set can be checked before studying it.
function renderTerms() {
  const cards = state.set?.cards || [];
  $("set-terms").open = false;
  $("set-terms-label").textContent = `See all ${cards.length} terms`;
  $("terms-list").replaceChildren(...cards.map((c) => {
    const li = el("li", "");
    li.append(el("strong", "", c.front), el("span", "", c.back));
    if (c.source) li.append(el("span", "term-source", `From: ${c.source}`));
    return li;
  }));
  $("terms-foot").hidden = !canEditSet();
  window.paintOrigin?.();
}
// The example set and sets a teacher assigned can't be changed by the student.
function canEditSet(kind = state.kind, set = state.set) {
  return Boolean(set) && kind !== "example" && kind !== "class" && savedSets().some((s) => s.title === set.title);
}
// Shown once, right after a set is made: it's saved, here's what's in it, here's what next.
function showSetReady(note = "") {
  const set = state.set;
  $("set-ready-title").textContent = "Your set is ready and saved to your Library";
  $("set-ready-meta").textContent = `${set.cards.length} flashcards${set.quiz?.length ? ` and ${set.quiz.length} quiz questions` : ""}.${state.kind === "ai" ? " AI can make mistakes, so give the terms a quick check." : ""}${note ? ` ${note}` : ""}`;
  $("set-ready-accuracy").hidden = true;
  if (state.kind === "ai") window.accuracyNote?.($("set-ready-accuracy"));
  $("set-ready").hidden = false;
}
$("set-ready-x").addEventListener("click", () => { $("set-ready").hidden = true; });
$("set-ready-go").addEventListener("click", () => { $("set-ready").hidden = true; goPage("practice"); });
$("set-ready-check").addEventListener("click", () => { $("set-terms").open = true; $("set-terms").scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" }); });

// A small card for a saved set (Home's recent sets).
function setCard(s) {
  const kind = s.lesson ? "lesson" : s.kind || "ai";
  const b = el("button", `set-card kind-${kind}`);
  b.type = "button";
  b.append(setTag(s, true), el("span", "set-card-title", s.title), el("span", "set-card-meta", `${s.cards.length} cards${s.quiz?.length ? ` · ${s.quiz.length} questions` : ""}`));
  b.addEventListener("click", () => {
    loadSet(s, s.kind);
    goStudy("cards");
    fx.play("click");
  });
  return b;
}

const SAVED_KEY = "cram-sets";
function savedSets() {
  try { return JSON.parse(safeGet(SAVED_KEY) || "[]"); } catch { return []; }
}
/* ---------- Subjects ----------
   Every study set and lesson belongs to a subject, stored on the set as the subject's name.
   A student's subjects are the ones they picked when setting up, plus any they've added or
   used since. The Library, Practice and Assess all group by them, in the same order. */
const NO_SUBJECT = "No subject";
const STANDARD_SUBJECTS = ["Mathematics", "Physics", "Chemistry", "Biology", "English", "History", "Geography", "Computer science", "Economics", "Psychology", "French", "Spanish", "Art", "Music", "Health"];
// Common slips, fixed wherever a subject's name is read, so one spelling is shown everywhere.
const SUBJECT_SPELLING = { pysch: "Psychology", psych: "Psychology", pyschology: "Psychology", psycology: "Psychology", phsyics: "Physics", physic: "Physics", chemisty: "Chemistry", biolgy: "Biology", mathmatics: "Mathematics", geograpy: "Geography", "comp sci": "Computer science", compsci: "Computer science" };
function tidySubject(name) {
  const clean = String(name || "").replace(/\s+/g, " ").trim().slice(0, 40);
  if (!clean || clean.toLowerCase() === "other" || clean === NO_SUBJECT) return "";
  return SUBJECT_SPELLING[clean.toLowerCase()] || clean[0].toUpperCase() + clean.slice(1);
}
const sameSubject = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const subjectOf = (set) => tidySubject(set?.subject) || NO_SUBJECT;
function mySubjects() {
  const out = [];
  const add = (n) => { const t = tidySubject(n); if (t && !out.some((x) => sameSubject(x, t))) out.push(t); };
  for (const c of player.profile?.courses || []) add(c.name);
  [...new Set(savedSets().map((x) => tidySubject(x.subject)).filter(Boolean))].sort((a, b) => a.localeCompare(b)).forEach(add);
  return out;
}
// [[subject, sets], ...] in the student's subject order, with anything unsorted last.
function bySubject(sets) {
  const order = mySubjects();
  const groups = new Map();
  for (const x of sets) { const k = subjectOf(x); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); }
  const rank = (k) => (k === NO_SUBJECT ? 1e9 : order.findIndex((o) => sameSubject(o, k)) + 1 || 1e8);
  return [...groups.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
}
// A new subject joins the student's list (their profile, when they have one), so it's offered next time.
function addSubject(name) {
  const tidy = tidySubject(name);
  if (!tidy) return "";
  const known = mySubjects().find((x) => sameSubject(x, tidy));
  if (known) return known;
  if (player.profile) {
    player.profile.courses = [...(player.profile.courses || []), { id: newPlayerId().slice(0, 8), name: tidy, subject: "Other" }];
    player.profile.updatedAt = Date.now();
    savePlayer();
  }
  return tidy;
}
function setSubject(title, name) {
  const list = savedSets();
  const mine = list.find((x) => x.title === title);
  if (!mine) return;
  const tidy = tidySubject(name);
  if (tidy) mine.subject = tidy; else delete mine.subject;
  mine.changedAt = Date.now(); // so this change wins when devices sync, without moving it up "newest first"
  if (state.set?.title === title) state.set.subject = mine.subject;
  writeSets(list);
}
// Renames a subject everywhere: the student's list, and every set filed under it.
function renameSubject(from, to) {
  const tidy = tidySubject(to);
  if (!tidy) return 0;
  let changed = 0;
  const list = savedSets();
  for (const x of list) if (x.subject && sameSubject(x.subject, from)) { x.subject = tidy; x.changedAt = Date.now(); changed++; }
  for (const c of player.profile?.courses || []) if (sameSubject(c.name, from)) { c.name = tidy; player.profile.updatedAt = Date.now(); changed++; }
  if (changed) { savePlayer(); writeSets(list); }
  return changed;
}
// A subject <select>: the student's subjects first, then the usual school ones, then "Add a subject".
// `auto` adds a first choice that lets the AI file it.
function fillSubjectSelect(select, { value = select.value, auto = false, none = "Choose a subject" } = {}) {
  const mine = mySubjects();
  const rest = STANDARD_SUBJECTS.filter((n) => !mine.some((m) => sameSubject(m, n) || (n === "Mathematics" && /^maths?$/i.test(m))));
  const group = (label, names) => { const g = document.createElement("optgroup"); g.label = label; g.append(...names.map((n) => new Option(n, n))); return g; };
  select.replaceChildren(new Option(auto ? "Subject: pick for me" : none, ""));
  if (mine.length) select.append(group("Your subjects", mine));
  select.append(group(mine.length ? "More subjects" : "Subjects", rest), new Option("Add a subject…", "__new"));
  const want = tidySubject(value);
  const match = [...select.options].find((o) => o.value && sameSubject(o.value, want));
  if (want && !match) select.insertBefore(new Option(want, want), select.lastElementChild);
  select.value = match ? match.value : want || "";
}
// Wires a subject <select> up: choosing "Add a subject" swaps in a box to type one.
function subjectField(select, options = {}) {
  select.classList.add("subject-select");
  let last = "";
  const box = el("span", "subject-new");
  box.hidden = true;
  const input = document.createElement("input");
  input.className = "text-input";
  input.maxLength = 40;
  input.placeholder = "Subject name";
  input.setAttribute("aria-label", "New subject name");
  const ok = el("button", "btn btn-small", "Add");
  ok.type = "button";
  const no = el("button", "link-btn", "Cancel");
  no.type = "button";
  box.append(input, ok, no);
  const close = (value) => { box.hidden = true; select.hidden = false; fillSubjectSelect(select, { ...options, value }); select.dispatchEvent(new Event("change", { bubbles: true })); select.focus(); };
  ok.addEventListener("click", () => { const name = addSubject(input.value); if (!name) return input.focus(); input.value = ""; close(name); });
  no.addEventListener("click", () => close(last));
  input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); ok.click(); } if (e.key === "Escape") { e.stopPropagation(); no.click(); } });
  select.addEventListener("change", () => {
    if (select.value !== "__new") { last = select.value; return; }
    if (!box.isConnected) select.after(box); // (the select may not have been on the page when this was set up)
    select.hidden = true; box.hidden = false; input.focus();
  });
  select.refill = (value) => { fillSubjectSelect(select, { ...options, ...(value === undefined ? {} : { value }) }); last = select.value; };
  select.refill(options.value || "");
  return select;
}
const pickedSubjectFor = (id) => { const v = $(id)?.value || ""; return v === "__new" ? "" : tidySubject(v); };
// What the AI may choose from when it files a new set: the student's own subjects.
const subjectChoices = () => (mySubjects().length ? mySubjects() : STANDARD_SUBJECTS).slice(0, 16);

const MAX_SETS = 40;
function saveSet(set, kind, extra = {}) {
  const list = savedSets().filter((s) => s.title !== set.title);
  // Practice questions already built for this set (see practice.js) stay with it, and so does its pin.
  const old = savedSets().find((s) => s.title === set.title);
  list.unshift({
    title: set.title, cards: set.cards, quiz: set.quiz, kind,
    ...(tidySubject(set.subject) || old?.subject ? { subject: tidySubject(set.subject) || old.subject } : {}),
    ...(set.trace?.id ? { trace: set.trace } : {}), // which AI model and instructions wrote it (report.js)
    ...(old?.bank ? { bank: old.bank } : {}), ...(old?.pinned ? { pinned: true } : {}),
    ...extra, savedAt: Date.now(),
  });
  // Pinned sets are never the ones dropped when the Library is full.
  while (list.length > MAX_SETS) { let i = list.length - 1; while (i > 0 && list[i].pinned) i--; list.splice(i, 1); }
  safeSet(SAVED_KEY, JSON.stringify(list));
  renderSaved();
  renderTests();
  scheduleSync();
}
// Three separate questions: what kind of thing, where it came from, which subject.
const library = { search: "", sort: safeGet("cram-library-sort") || "recent", subject: "", type: "all", source: "all" };
const isLesson = (x) => Boolean(x.lesson) || x.kind === "lesson";
const sourceOf = (x) => (x.kind === "class" ? "class" : x.kind === "own" ? "own" : "ai");
document.querySelectorAll("#library-type [data-type]").forEach((b) => b.addEventListener("click", () => {
  library.type = b.dataset.type;
  document.querySelectorAll("#library-type [data-type]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
  renderSaved();
}));
$("library-source").addEventListener("change", (e) => { library.source = e.target.value; renderSaved(); });
$("library-subject").addEventListener("change", (e) => { library.subject = e.target.value; renderSaved(); });
$("library-clear").addEventListener("click", () => {
  Object.assign(library, { search: "", subject: "", type: "all", source: "all" });
  $("library-search").value = ""; $("library-source").value = "all";
  document.querySelectorAll("#library-type [data-type]").forEach((x) => x.setAttribute("aria-checked", String(x.dataset.type === "all")));
  renderSaved();
});
$("library-search").addEventListener("input", (e) => { library.search = e.target.value.trim().toLowerCase(); renderSaved(); });
$("library-sort").value = ["recent", "az", "size", "weak"].includes(library.sort) ? library.sort : "recent";
$("library-sort").addEventListener("change", (e) => { library.sort = e.target.value; safeSet("cram-library-sort", library.sort); renderSaved(); });
const matchesFilter = (x) => (library.type === "all" || (library.type === "lesson") === isLesson(x)) && (library.source === "all" || sourceOf(x) === library.source);
// Search looks at the set's name, its subject and every term and answer in it.
function matchesSearch(x) {
  if (!library.search) return true;
  const hay = [x.title, subjectOf(x), ...x.cards.flatMap((c) => [c.front, c.back])].join("\n").toLowerCase();
  return library.search.split(/\s+/).every((word) => hay.includes(word));
}
function writeSets(list) {
  safeSet(SAVED_KEY, JSON.stringify(list));
  renderSaved();
  renderTests();
  scheduleSync();
}
const ICON = {
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8z"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4l10-10-4-4L4 16zM13.5 6.5l4 4"/></svg>',
  bin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>',
};
// One row in the Library: open it, file it under a subject, pin it, edit it, or delete it.
function libraryRow(x) {
  const kind = x.lesson ? "lesson" : x.kind || "ai";
  const card = el("div", `lib-card kind-${kind}${x.pinned ? " is-pinned" : ""}`);
  const open = el("button", "saved-open");
  open.type = "button";
  const when = x.savedAt ? new Date(x.savedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
  const last = lastResultFor(x.title);
  const prog = el("span", "lib-progress");
  if (last) {
    const bar = el("span", "resume-bar");
    const fill = el("span", "");
    fill.style.width = `${last.pct}%`;
    bar.append(fill);
    prog.append(bar, el("span", "", `Last score ${last.pct}%`));
  } else {
    prog.append(el("span", "", "Not practised yet"));
  }
  open.append(setTag(x), el("span", "set-card-title", x.title),
    el("span", "set-card-meta", `${x.cards.length} cards${x.quiz?.length ? ` · ${x.quiz.length} questions` : ""}${when ? ` · ${when}` : ""}`), prog);
  open.addEventListener("click", () => { loadSet(x, x.kind); showView("cards"); fx.play("click"); goStudy(); });
  const tools = el("div", "lib-tools");
  // Filing: a small menu of subjects, so sorting a pile of sets is one tap each.
  const file = document.createElement("select");
  file.className = "lib-subject";
  file.setAttribute("aria-label", `Subject for ${x.title}`);
  subjectField(file, { value: tidySubject(x.subject), none: NO_SUBJECT });
  file.addEventListener("change", () => { if (file.value !== "__new" && tidySubject(file.value) !== tidySubject(x.subject)) setSubject(x.title, file.value); });
  tools.append(file);
  const pin = el("button", "lib-tool lib-pin");
  pin.type = "button";
  pin.innerHTML = ICON.pin;
  pin.setAttribute("aria-pressed", String(Boolean(x.pinned)));
  pin.setAttribute("aria-label", x.pinned ? `Unpin ${x.title}` : `Pin ${x.title} to the top`);
  pin.title = x.pinned ? "Unpin" : "Pin to the top";
  pin.addEventListener("click", () => {
    const list = savedSets();
    const mine = list.find((y) => y.title === x.title);
    if (!mine) return;
    if (mine.pinned) delete mine.pinned; else mine.pinned = true;
    writeSets(list);
  });
  tools.append(pin);
  if (canEditSet(x.kind, x)) {
    const edit = el("button", "lib-tool");
    edit.type = "button";
    edit.innerHTML = ICON.edit;
    edit.setAttribute("aria-label", `Edit ${x.title}`);
    edit.title = "Edit or rename";
    edit.addEventListener("click", () => openEditor(x.title));
    tools.append(edit);
  }
  const del = el("button", "lib-tool saved-del");
  del.type = "button";
  del.setAttribute("aria-label", `Delete ${x.title}`);
  del.title = "Delete";
  del.innerHTML = ICON.bin;
  let armed = false;
  del.addEventListener("click", () => {
    if (!armed) {
      armed = true;
      del.classList.add("armed");
      del.textContent = "Delete?";
      del.setAttribute("aria-label", `Click again to delete ${x.title}`);
      setTimeout(() => { if (del.isConnected && armed) renderSaved(); }, 3500);
      return;
    }
    forgetSet(x.title); // its remembered mistakes go with it
    writeSets(savedSets().filter((y) => y.title !== x.title));
  });
  tools.append(del);
  card.append(open, tools);
  return card;
}
function renderSaved() {
  const all = savedSets();
  const box = $("saved-list");
  box.innerHTML = "";
  if (typeof renderHome === "function" && currentPage === "home") renderHome();
  // The subject menu lists only subjects that have something in them.
  const subjects = bySubject(all).map(([name]) => name);
  if (library.subject && !subjects.includes(library.subject)) library.subject = "";
  const pick = $("library-subject");
  pick.replaceChildren(new Option("Every subject", ""), ...subjects.map((name) => new Option(name, name)));
  pick.value = library.subject;
  pick.hidden = subjects.length < 2;
  const score = (x) => lastResultFor(x.title)?.pct ?? 101; // sets never practised go last when sorting by score
  const sorters = {
    recent: (a, b) => (b.savedAt || 0) - (a.savedAt || 0),
    az: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base", numeric: true }),
    size: (a, b) => b.cards.length - a.cards.length,
    weak: (a, b) => score(a) - score(b),
  };
  const shown = all
    .filter((x) => matchesFilter(x) && matchesSearch(x) && (!library.subject || subjectOf(x) === library.subject))
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (sorters[library.sort] || sorters.recent)(a, b));
  const filtered = Boolean(library.search || library.subject || library.type !== "all" || library.source !== "all");
  $("library-clear").hidden = !filtered;
  $("library-count").textContent = all.length ? (filtered ? `${shown.length} of ${all.length}` : `${all.length} ${all.length === 1 ? "item" : "items"}`) : "";
  const empty = $("saved-empty");
  empty.hidden = shown.length > 0;
  empty.textContent = !all.length
    ? "Nothing here yet. Study sets you make are saved here automatically."
    : library.search ? `Nothing matches “${$("library-search").value.trim()}”${library.subject || library.type !== "all" || library.source !== "all" ? " with those filters" : ""}.` : "Nothing matches those filters.";
  // Grouped by subject, each under its own heading, in the same order as Practice and Assess.
  const groups = bySubject(shown);
  const headed = groups.length > 1 || (groups.length === 1 && groups[0][0] !== NO_SUBJECT);
  for (const [name, sets] of groups) {
    const section = el("section", "lib-group");
    section.dataset.subject = name;
    if (headed) {
      const head = el("h3", "lib-group-head");
      head.append(el("span", "", name), el("span", "lib-group-count", String(sets.length)));
      section.append(head);
      if (name === NO_SUBJECT) section.append(el("p", "muted small lib-group-note", "Pick a subject for each of these and they'll be grouped with the rest."));
    }
    const grid = el("div", "lib-rows");
    grid.append(...sets.map(libraryRow));
    section.append(grid);
    box.append(section);
  }
}

/* ---------- Make-your-own editor ---------- */
document.querySelectorAll(".mode-switch .tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    const own = tab.dataset.mode === "own";
    document.querySelectorAll(".mode-switch .tab").forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
    $("make-form").hidden = own;
    $("own-form").hidden = !own;
    if (own && !$("own-rows").children.length) for (let i = 0; i < 4; i++) addOwnRow();
  });
});

function addOwnRow(front = "", back = "", focus = false) {
  const row = document.createElement("div");
  row.className = "own-row";
  const n = $("own-rows").children.length + 1;
  row.innerHTML = `
    <input class="text-input" maxlength="200" placeholder="Term" aria-label="Term">
    <input class="text-input" maxlength="300" placeholder="Answer" aria-label="Answer">
    <button type="button" class="own-remove" aria-label="Remove card">×</button>`;
  const [termIn, ansIn, remove] = row.children;
  termIn.value = front;
  ansIn.value = back;
  remove.addEventListener("click", () => {
    row.classList.add("leaving");
    setTimeout(() => { row.remove(); updateOwnCount(); }, reducedMotion() ? 0 : 180);
  });
  ansIn.addEventListener("keydown", (e) => {
    // Tab out of the last answer box makes a new row, like a spreadsheet.
    if (e.key === "Tab" && !e.shiftKey && row === $("own-rows").lastElementChild && ansIn.value.trim()) {
      e.preventDefault();
      addOwnRow("", "", true);
    }
  });
  row.addEventListener("input", updateOwnCount);
  $("own-rows").append(row);
  if (focus) termIn.focus();
  updateOwnCount();
  return n;
}

function ownCards() {
  return [...$("own-rows").children]
    .map((row) => ({ front: row.children[0].value.trim(), back: row.children[1].value.trim() }))
    .filter((c) => c.front && c.back);
}
function updateOwnCount() {
  const n = ownCards().length;
  $("own-count").textContent = `${n} card${n === 1 ? "" : "s"} ready`;
}

// Splits "term - answer" lines. Tabs (Quizlet export), " - ", ":", "=" all work.
function parseCardList(text) {
  const cards = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^(.+?)(?:\t|\s+[-–—=]\s+|:\s+)(.+)$/);
    if (m) cards.push({ front: m[1].trim(), back: m[2].trim() });
  }
  return cards;
}

$("own-add").addEventListener("click", () => addOwnRow("", "", true));
$("own-paste-toggle").addEventListener("click", () => {
  const box = $("own-paste");
  box.hidden = !box.hidden;
  $("own-paste-toggle").setAttribute("aria-expanded", String(!box.hidden));
  if (!box.hidden) $("own-paste-text").focus();
});
$("own-paste-add").addEventListener("click", () => {
  const cards = parseCardList($("own-paste-text").value);
  const status = $("own-status");
  status.className = "status";
  if (!cards.length) {
    status.classList.add("error");
    status.textContent = "Couldn't find any cards. Put one per line, like: term - answer";
    return;
  }
  // Fill empty rows first, then add new ones.
  const empty = [...$("own-rows").children].filter((r) => !r.children[0].value.trim() && !r.children[1].value.trim());
  cards.forEach((c, i) => {
    if (empty[i]) { empty[i].children[0].value = c.front; empty[i].children[1].value = c.back; }
    else addOwnRow(c.front, c.back);
  });
  $("own-paste-text").value = "";
  $("own-paste").hidden = true;
  $("own-paste-toggle").setAttribute("aria-expanded", "false");
  updateOwnCount();
  status.textContent = `Added ${cards.length} card${cards.length === 1 ? "" : "s"}.`;
  fx.play("pair");
});

$("own-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const cards = ownCards();
  const status = $("own-status");
  status.className = "status";
  if (cards.length < 4) {
    status.classList.add("error");
    status.textContent = `Add at least 4 cards with both a term and an answer (you have ${cards.length}).`;
    fx.play("bad");
    return;
  }
  if (!pickedSubjectFor("own-subject")) {
    status.classList.add("error");
    status.textContent = "Choose a subject for this set, so it's filed with the others.";
    $("own-subject").focus();
    fx.play("bad");
    return;
  }
  const title = $("own-title").value.trim() || "My study set";
  const set = { title, cards, quiz: shuffle(cardQuestions(cards)).slice(0, 8), subject: addSubject(pickedSubjectFor("own-subject")) };
  saveSet(set, "own");
  if (typeof trackEvent === "function") trackEvent("set_own");
  linkNewSet(set.title);
  loadSet(set, "own");
  showView("cards");
  status.textContent = `Ready: ${cards.length} flashcards, saved on this device.`;
  fx.play("good");
  goStudy();
  showSetReady();
});

/* ---------- Player: tickets, prizes, crew ----------
   Win tickets in games, spend them at the prize counter, and compete with friends
   on a crew leaderboard. Everything about you is kept in this browser; only your
   nickname, nameplate and tickets earned are sent to your crew's leaderboard. */
const PLAYER_KEY = "cram-player";
const POWERUPS = [
  { id: "heart", name: "Extra heart", price: 60, desc: "Get one heart back during a boss fight (once per fight).", color: "red",
    icon: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>' },
  { id: "freeze", name: "Time freeze", price: 40, desc: "Stop the timer on one question.", color: "blue",
    icon: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>' },
  { id: "fifty", name: "50/50", price: 30, desc: "Remove two wrong answers.", color: "green",
    icon: '<rect x="3" y="4" width="7.5" height="7" rx="1.5"/><rect x="13.5" y="4" width="7.5" height="7" rx="1.5"/><path d="M4 20l6-6M14 14l6 6M20 14l-6 6"/>' },
];
const PLATES = [
  { id: "classic", name: "Classic", price: 0 },
  { id: "gold", name: "Gold", price: 150 },
  { id: "neon", name: "Neon", price: 250 },
  { id: "flame", name: "Flame", price: 400 },
  { id: "galaxy", name: "Galaxy", price: 600 },
];

function newPlayerId() {
  // Player and device ids work like passwords for crews and classes, so they come from the
  // browser's secure random generator, never Math.random.
  if (crypto.randomUUID) return crypto.randomUUID();
  return "p-" + Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}
function loadPlayer() {
  let saved = {};
  try { saved = JSON.parse(safeGet(PLAYER_KEY) || "{}"); } catch { /* start fresh */ }
  return {
    id: newPlayerId(), name: "", tickets: 0, earned: 0,
    inventory: { heart: 0, freeze: 0, fifty: 0 }, plates: ["classic"], plate: "classic",
    crew: null, pending: 0, pendingWins: 0,
    ...saved,
  };
}
const player = loadPlayer();
function savePlayer() {
  safeSet(PLAYER_KEY, JSON.stringify(player));
  scheduleSync(); // also save to the player's account if they're signed in
  schedulePhoneReminders(); // Android app: keep the phone's notifications in step
}
safeSet(PLAYER_KEY, JSON.stringify(player));

function renderTickets() {
  flapTo($("ticket-num"), player.tickets);
  $("shop-tickets").textContent = player.tickets;
  renderHud();
}

// Player card: name, avatar and a level that grows with every ticket you've ever earned.
// Level L starts at 50 x L x (L - 1) tickets: level 2 at 100, 3 at 300, 4 at 600 ...
const levelStart = (L) => 50 * L * (L - 1);
function levelFor(earned) {
  let L = 1;
  while (earned >= levelStart(L + 1)) L++;
  return L;
}
function renderHud() {
  if (!$("hud-name")) return;
  let profile = null;
  try { profile = account.profile; } catch { /* account isn't set up yet on first load */ }
  const name = profile?.name || player.name || "Guest player";
  $("hud-name").textContent = name;
  const avatar = $("hud-avatar");
  const pic = profile?.picture;
  if (pic && /^https:\/\//.test(pic)) {
    if (avatar.querySelector("img")?.src !== pic) {
      const img = document.createElement("img");
      img.src = pic; img.alt = ""; img.referrerPolicy = "no-referrer";
      avatar.replaceChildren(img);
    }
  } else {
    avatar.textContent = name === "Guest player" ? "?" : name.slice(0, 1).toUpperCase();
  }
  const earned = player.earned || 0;
  const L = levelFor(earned);
  const from = levelStart(L), to = levelStart(L + 1);
  const pct = Math.round(((earned - from) / (to - from)) * 100);
  $("hud-lvl").textContent = `Level ${L}`;
  $("hud-xp").style.width = `${pct}%`;
  $("hud-xp-bar").setAttribute("aria-valuenow", String(pct));
  $("hud-xp-text").textContent = `${to - earned} more tickets to level ${L + 1}`;
  // The same level, small, beside the tickets in the header.
  $("chip-level").textContent = `Level ${L}`;
  $("chip-xp").style.width = `${pct}%`;
  const word = player.tickets === 1 ? "ticket" : "tickets";
  document.querySelector("#ticket-count .ticket-word").textContent = word;
  $("ticket-count").setAttribute("aria-label", `${player.tickets} ${word}, level ${L}. Open the prize counter`);
}

// Split-flap counter, like an arcade scoreboard: each digit that changes flips over.
// The element's text is still just the number, so screen readers read it normally.
function flapTo(node, value) {
  const next = String(value);
  const prev = node.dataset.value ?? next;
  node.dataset.value = next;
  const old = prev.padStart(next.length, " ");
  node.replaceChildren(...[...next].map((ch, i) => {
    const d = el("span", "flap", ch);
    if (!reducedMotion() && ch !== old[old.length - next.length + i]) {
      d.classList.add("flip");
      d.style.animationDelay = `${(next.length - 1 - i) * 70}ms`; // ones digit first, like a real board
    }
    return d;
  }));
}

// Repeat plays of the same set on the same day earn fewer tickets (100%, 50%, then 25%),
// so the leaderboard rewards studying, not replaying the easiest set forever.
function playLog() {
  const today = new Date().toDateString();
  let log = {};
  try { log = JSON.parse(safeGet("cram-plays") || "{}"); } catch { /* ignore */ }
  if (log.day !== today) log = { day: today, plays: {} };
  return log;
}
function repeatFactor(game) {
  const log = playLog();
  const key = `${game}:${state.set.title}`;
  const count = log.plays[key] || 0;
  log.plays[key] = count + 1;
  safeSet("cram-plays", JSON.stringify(log));
  return [1, 0.5, 0.25][Math.min(count, 2)];
}

// Games are here to help you study, not instead of it. Each day the first few game rounds
// earn tickets; after that, a practice session, a lesson or a mock exam earns more rounds.
// The games themselves are never locked: only their tickets wait for some real study.
const GAME_KINDS = ["cards", "quiz", "match", "boss", "tower"], STUDY_KINDS = ["lesson", "practice", "exam"];
const FREE_ROUNDS = 3, ROUNDS_PER_STUDY = 3, MAX_ROUNDS = 12;
function gameRoundsLeft(log = playLog()) {
  return Math.max(0, Math.min(MAX_ROUNDS, FREE_ROUNDS + ROUNDS_PER_STUDY * (log.study || 0)) - (log.games || 0));
}
function countRound(game) {
  const log = playLog();
  if (GAME_KINDS.includes(game)) log.games = (log.games || 0) + 1;
  else if (STUDY_KINDS.includes(game)) { log.study = (log.study || 0) + 1; if (typeof questEvent === "function") questEvent("study"); }
  safeSet("cram-plays", JSON.stringify(log));
  if (typeof paintRounds === "function") paintRounds();
}

let toastTimer = 0;
function ticketToast(amount, reason) { showToast(`+${amount} tickets ${reason}`); }
function showToast(text) {
  const toast = $("ticket-toast");
  toast.textContent = text;
  toast.classList.remove("show");
  void toast.offsetWidth;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  replay($("ticket-count"), "bump", 300);
}

// Give the player tickets. Returns how many they actually got after repeat-play scaling.
function award(base, reason, game, { win = false } = {}) {
  if (typeof noteActivity === "function") noteActivity(game);
  if (GAME_KINDS.includes(game) && gameRoundsLeft() <= 0) {
    setTimeout(() => showToast("No tickets for this round. A practice session, lesson or mock exam earns game tickets again."), 400);
    return 0;
  }
  countRound(game);
  const amount = Math.round(base * repeatFactor(game));
  if (amount <= 0) return 0;
  player.tickets += amount;
  player.earned += amount;
  if (player.crew) {
    player.pending += amount;
    if (win) player.pendingWins += 1;
  }
  savePlayer();
  renderTickets();
  setTimeout(() => { ticketToast(amount, reason); fx.play("pair"); }, 400);
  flushScores();
  return amount;
}

/* ----- Talking to the crew leaderboard ----- */
async function crewApi(body) {
  const res = body ? await fetch(API + "/api/crew", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  }) : await fetch(API + "/api/crew", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action: "board", code: player.crew.code, playerId: player.id }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Couldn't reach the leaderboard. Check your connection.");
  return data;
}

let flushing = false;
let crewBoard = null;
async function flushScores() {
  if (flushing || !player.crew || (player.pending <= 0 && player.pendingWins <= 0)) return;
  flushing = true;
  try {
    while (player.pending > 0 || player.pendingWins > 0) {
      const tickets = Math.min(400, player.pending);
      const win = player.pendingWins > 0;
      crewBoard = await crewApi({ action: "score", code: player.crew.code, playerId: player.id, tickets, win });
      player.pending -= tickets;
      if (win) player.pendingWins -= 1;
      savePlayer();
    }
    if ($("crew").open) renderCrew();
  } catch { /* keep them pending and try again later */ }
  flushing = false;
}

/* ----- Prize counter ----- */
// The price on a prize, with a ticket, and (when you can't afford it yet) how close you are.
function priceTag(price) {
  const tag = el("span", "price-tag");
  tag.innerHTML = '<svg class="ticket-icon" viewBox="0 0 26 16" aria-hidden="true"><path d="M2 3h22v3a2 2 0 0 0 0 4v3H2v-3a2 2 0 0 0 0-4z"/><path class="ticket-dash" d="M17 4v8"/></svg>';
  tag.append(el("strong", "", String(price)));
  tag.setAttribute("aria-label", `${price} tickets`);
  return tag;
}
function saveUp(price) {
  const have = Math.min(player.tickets, price);
  const wrap = el("div", "save-up");
  const bar = el("span", "save-bar");
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", String(price));
  bar.setAttribute("aria-valuenow", String(have));
  bar.setAttribute("aria-label", `${have} of ${price} tickets saved`);
  const fill = el("span", "save-fill");
  fill.style.width = `${(have / price) * 100}%`;
  bar.append(fill);
  wrap.append(bar, el("span", "save-text", `${price - have} more tickets`));
  return wrap;
}
function plateTag(name, plate) {
  return el("span", `plate plate-${plate}`, name || "Your name");
}
function renderShop() {
  renderTickets();
  const ups = $("shop-powerups");
  ups.innerHTML = "";
  for (const item of POWERUPS) {
    const afford = player.tickets >= item.price;
    const owned = player.inventory[item.id] || 0;
    const card = el("div", `prize prize-${item.color}${afford ? "" : " locked"}`);
    const icon = el("span", "prize-icon");
    icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${item.icon}</svg>`;
    const head = el("div", "prize-head");
    head.append(icon, el("span", `prize-owned${owned ? "" : " none"}`, owned ? `× ${owned}` : "None yet"));
    card.append(head, el("strong", "prize-name", item.name), el("p", "prize-desc", item.desc));
    const foot = el("div", "prize-foot");
    const buy = el("button", "btn btn-buy", afford ? "Buy" : "Locked");
    buy.type = "button";
    buy.disabled = !afford;
    buy.setAttribute("aria-label", afford ? `Buy ${item.name} for ${item.price} tickets` : `${item.name}: you need ${item.price - player.tickets} more tickets`);
    buy.addEventListener("click", () => {
      if (player.tickets < item.price) return;
      player.tickets -= item.price;
      player.inventory[item.id] = (player.inventory[item.id] || 0) + 1;
      savePlayer();
      fx.play("good");
      renderShop();
      ups.querySelector(`.prize-${item.color}`)?.classList.add("just-bought");
    });
    foot.append(priceTag(item.price), buy);
    card.append(foot);
    if (!afford) card.append(saveUp(item.price));
    ups.append(card);
  }

  const plates = $("shop-plates");
  plates.innerHTML = "";
  for (const item of PLATES) {
    const owned = player.plates.includes(item.id) || item.price === 0;
    const equipped = player.plate === item.id || (!player.plate && item.id === "classic");
    const afford = player.tickets >= item.price;
    const card = el("div", `plate-card${equipped ? " equipped" : ""}${!owned && !afford ? " locked" : ""}`);
    const preview = el("div", "plate-preview");
    preview.append(plateTag(player.name || "Your name", item.id));
    const foot = el("div", "prize-foot");
    foot.append(el("strong", "plate-name", item.name));
    const btn = el("button", "btn btn-buy");
    btn.type = "button";
    if (equipped) { btn.textContent = "Wearing"; btn.disabled = true; btn.classList.add("btn-done"); }
    else if (owned) btn.textContent = "Wear";
    else if (!afford) { btn.textContent = "Locked"; btn.disabled = true; }
    else btn.textContent = "Buy";
    btn.setAttribute("aria-label", equipped ? `Wearing the ${item.name} nameplate` : owned ? `Wear the ${item.name} nameplate`
      : afford ? `Buy the ${item.name} nameplate for ${item.price} tickets` : `${item.name} nameplate: you need ${item.price - player.tickets} more tickets`);
    btn.addEventListener("click", async () => {
      if (!owned) {
        if (player.tickets < item.price) return;
        player.tickets -= item.price;
        player.plates.push(item.id);
        confetti(50);
        fx.play("win");
      } else fx.play("click");
      player.plate = item.id;
      savePlayer();
      renderShop();
      if (player.crew) crewApi({ action: "profile", code: player.crew.code, playerId: player.id, name: player.name, plate: player.plate })
        .then((b) => { crewBoard = b; }).catch(() => {});
    });
    const right = el("div", "plate-buy");
    if (!owned) right.append(priceTag(item.price));
    right.append(btn);
    foot.append(right);
    card.append(preview, foot);
    if (!owned && !afford) card.append(saveUp(item.price));
    plates.append(card);
  }
}

/* ----- Crew leaderboard ----- */
let crewTab = "week";
function crewForm() {
  const wrap = el("div", "crew-start");
  wrap.innerHTML = `
    <p>Start a crew and share its code with friends. Everyone's tickets go on one leaderboard, and it resets every Monday.</p>
    <label class="label" for="crew-name-me">Your nickname</label>
    <input id="crew-name-me" class="text-input" maxlength="20" autocomplete="nickname" placeholder="What your friends call you">
    <p class="muted small form-note">Your nickname, nameplate and tickets show on the crew's leaderboard. Leaving the crew deletes them. <a href="privacy.html">Privacy Policy</a></p>
    <div class="crew-choices">
      <form class="crew-choice" id="crew-create">
        <h3 class="sheet-sub">Start a crew</h3>
        <input class="text-input" id="crew-new-name" maxlength="20" placeholder="Crew name, like Chem gang" aria-label="Crew name">
        <button class="btn btn-primary" type="submit">Start a crew</button>
      </form>
      <form class="crew-choice" id="crew-join">
        <h3 class="sheet-sub">Join a crew</h3>
        <input class="text-input code-input" id="crew-code" maxlength="5" placeholder="5-letter code" aria-label="Crew code" autocomplete="off">
        <button class="btn" type="submit">Join</button>
      </form>
    </div>
    <p class="status" id="crew-status" role="status"></p>`;
  const nameIn = wrap.querySelector("#crew-name-me");
  nameIn.value = player.name;
  const go = async (e, body) => {
    e.preventDefault();
    const status = wrap.querySelector("#crew-status");
    status.className = "status";
    const name = nameIn.value.trim();
    if (!name) { status.classList.add("error"); status.textContent = "Type a nickname first."; nameIn.focus(); return; }
    player.name = name;
    savePlayer();
    status.textContent = "Connecting…";
    try {
      crewBoard = await crewApi({ ...body, playerId: player.id, name, plate: player.plate });
      player.crew = { code: crewBoard.code, name: crewBoard.crewName };
      savePlayer();
      fx.play("win");
      renderCrew();
    } catch (err) {
      status.classList.add("error");
      status.textContent = err.message;
      fx.play("bad");
    }
  };
  wrap.querySelector("#crew-create").addEventListener("submit", (e) =>
    go(e, { action: "create", crewName: wrap.querySelector("#crew-new-name").value }));
  wrap.querySelector("#crew-join").addEventListener("submit", (e) =>
    go(e, { action: "join", code: wrap.querySelector("#crew-code").value }));
  return wrap;
}

function chaseLine(players, me, key) {
  const myIndex = players.findIndex((p) => p.me);
  if (myIndex < 0 || players.length < 2) return "Share your crew code so friends can join.";
  if (myIndex === 0) {
    const gap = me[key] - players[1][key];
    return gap === 0 ? `You're tied with ${players[1].name} for first. Win one more fight to pull ahead.`
      : `You're in first place, ${gap} tickets ahead of ${players[1].name}.`;
  }
  const above = players[myIndex - 1];
  return `You're ${above[key] - me[key] + 1} tickets away from passing ${above.name}. A boss win could do it.`;
}

function renderCrewBoard(body) {
  const b = crewBoard;
  const head = el("div", "crew-head");
  const title = el("div");
  title.append(el("p", "crew-name", b.crewName));
  const codeRow = el("p", "muted small");
  codeRow.append("Crew code ", el("strong", "crew-code", b.code));
  title.append(codeRow);
  const copy = el("button", "btn", "Copy code");
  copy.type = "button";
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(b.code); copy.textContent = "Copied"; } catch { copy.textContent = b.code; }
    setTimeout(() => { copy.textContent = "Copy code"; }, 1500);
  });
  head.append(title, copy);
  body.append(head);

  const tabs = el("div", "switch");
  tabs.setAttribute("role", "tablist");
  for (const [id, label] of [["week", "This week"], ["total", "All time"]]) {
    const t = el("button", "tab", label);
    t.type = "button";
    t.setAttribute("role", "tab");
    t.setAttribute("aria-selected", String(crewTab === id));
    t.addEventListener("click", () => { crewTab = id; renderCrew(); });
    tabs.append(t);
  }
  body.append(tabs);

  const players = [...b.players].sort((x, y) => y[crewTab] - x[crewTab] || y.wins - x.wins);
  const me = players.find((p) => p.me);
  const list = el("ol", "board");
  players.forEach((p, i) => {
    const row = el("li", p.me ? "board-row me" : "board-row");
    row.append(el("span", `board-rank rank-${i + 1}`, String(i + 1)));
    const who = el("span", "board-who");
    const nameRow = el("span", "board-name-row");
    nameRow.append(plateTag(p.name, p.plate));
    if (p.me) nameRow.append(el("span", "board-you", "You"));
    who.append(nameRow, el("span", "muted small", `${p.wins} boss win${p.wins === 1 ? "" : "s"}`));
    const score = el("span", "board-score");
    score.append(el("strong", "", String(p[crewTab])), el("span", "", "tickets"));
    row.append(who, score);
    list.append(row);
  });
  body.append(list);
  // A small crew: say how to fill it, rather than leave an empty-looking board.
  if (players.length < 3) {
    const invite = el("p", "board-invite");
    invite.append("Share the code ", el("strong", "crew-code", b.code), " with friends to get them on the board.");
    body.append(invite);
  }
  if (me) body.append(el("p", "chase", chaseLine(players, me, crewTab)));
  if (b.mode === "test") {
    body.append(el("p", "muted small test-note",
      "Test mode: this leaderboard only lives on this computer until the server restarts. Connect a database when you put the site online so friends can join (see the README)."));
  }

  const actions = el("div", "maker-row");
  const refresh = el("button", "btn", "Refresh");
  refresh.type = "button";
  refresh.addEventListener("click", () => renderCrew(true));
  const leave = el("button", "btn btn-quiet", "Leave crew");
  leave.type = "button";
  leave.addEventListener("click", () => {
    // Remove your nickname and scores from the crew's board too (best effort when offline).
    crewApi({ action: "leave", code: player.crew.code, playerId: player.id }).catch(() => {});
    player.crew = null;
    player.pending = 0;
    player.pendingWins = 0;
    crewBoard = null;
    savePlayer();
    renderCrew();
  });
  actions.append(refresh, leave);
  body.append(actions);
}

async function renderCrew(reload = false) {
  const body = $("crew-body");
  if (!player.crew) { body.innerHTML = ""; body.append(crewForm()); return; }
  if (!crewBoard || reload || crewBoard.code !== player.crew.code) {
    body.innerHTML = '<p class="muted">Loading the leaderboard…</p>';
    try {
      await flushScores();
      crewBoard = await crewApi();
    } catch (err) {
      body.innerHTML = "";
      body.append(el("p", "status error", err.message));
      const leave = el("button", "btn btn-quiet", "Leave this crew");
      leave.type = "button";
      leave.addEventListener("click", () => { player.crew = null; savePlayer(); renderCrew(); });
      body.append(leave);
      return;
    }
  }
  body.innerHTML = "";
  renderCrewBoard(body);
}

/* ---------- Google sign-in and cloud sync ----------
   Signing in keeps tickets, saved sets, tests and best times in the player's account,
   so they follow you between your phone and laptop. Only name, email and picture are
   requested for sign-in; the calendar is a separate, optional, read-only permission. */
const SESSION_KEY = "cram-session";
const account = { config: null, profile: null, syncedAt: 0, syncing: false, error: "" };
try { account.profile = JSON.parse(safeGet("cram-profile") || "null"); } catch { /* ignore */ }
// A name without a sign-in token isn't really signed in: don't show it as if it were.
if (account.profile && !safeGet(SESSION_KEY)) { account.profile = null; safeSet("cram-profile", "null"); }

async function getConfig() {
  if (account.config) return account.config;
  try {
    const res = await fetch(API + "/api/config");
    account.config = res.ok ? await res.json() : {};
  } catch {
    account.config = {};
  }
  return account.config;
}

let googleScript = null;
function loadGoogle() {
  googleScript ||= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve(window.google);
    s.onerror = () => { googleScript = null; reject(new Error("Couldn't load Google sign-in. Check your connection.")); };
    document.head.append(s);
  });
  return googleScript;
}

function bestTimes() {
  const out = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith("cram-best:") || k.startsWith("cram-boss:")) out[k] = Number(localStorage.getItem(k));
    }
  } catch { /* storage blocked */ }
  return out;
}
function localData() {
  // Built practice questions stay on this device (they can be rebuilt, and would crowd the account's storage).
  return { player: { ...player }, sets: savedSets().map(({ bank, ...s }) => s), bests: bestTimes(), study: studyData(), games: typeof gameData === "function" ? gameData() : undefined };
}
// Learning progress: recent results, the last few exams in full, and remembered mistakes.
const STUDY_KEYS = { results: "cram-results", exams: "cram-exams", memory: "cram-memory", activity: "cram-activity", courses: "cram-course-progress", practised: "cram-practised" };
function readJson(key, fallback) { try { return JSON.parse(safeGet(key) || "null") ?? fallback; } catch { return fallback; } }
function studyData({ exams = true } = {}) {
  return { results: readJson(STUDY_KEYS.results, []), exams: exams ? readJson(STUDY_KEYS.exams, []).slice(0, 3) : [], memory: readJson(STUDY_KEYS.memory, {}), activity: readJson(STUDY_KEYS.activity, {}), courses: readJson(STUDY_KEYS.courses, {}), practised: readJson(STUDY_KEYS.practised, {}) };
}
// Results and exams from both sides are combined by id (so nothing is counted twice); for a
// remembered question, whichever side saw it most recently wins.
function mergeStudy(local = {}, cloud = {}) {
  const byId = (a = [], b = [], max) => {
    const seen = new Set(), out = [];
    for (const r of [...a, ...b]) { if (!r || !r.id || seen.has(r.id)) continue; seen.add(r.id); out.push(r); }
    return out.sort((x, y) => (y.when || 0) - (x.when || 0)).slice(0, max);
  };
  const memory = { ...(cloud.memory || {}) };
  for (const [id, m] of Object.entries(local.memory || {})) if (!memory[id] || (m.last || 0) >= (memory[id].last || 0)) memory[id] = m;
  // Activity is a count per day and kind. Two devices can't be added up without counting the
  // same day twice after a sync, so the larger count for each day and kind is kept.
  const activity = {};
  for (const side of [cloud.activity || {}, local.activity || {}]) {
    for (const [day, kinds] of Object.entries(side)) {
      activity[day] ||= {};
      for (const [k, n] of Object.entries(kinds || {})) activity[day][k] = Math.max(activity[day][k] || 0, Number(n) || 0);
    }
  }
  // Course sections (Learn by chapter): for each section keep the larger count from either side,
  // for the same reason as activity, and the earliest time it was first opened.
  const courses = {};
  for (const side of [cloud.courses || {}, local.courses || {}]) {
    for (const [course, secs] of Object.entries(side)) {
      if (!secs || typeof secs !== "object") continue;
      courses[course] ||= {};
      for (const [sec, v] of Object.entries(secs)) {
        const was = courses[course][sec] || {};
        courses[course][sec] = { opened: Math.min(was.opened || Infinity, Number(v?.opened) || Infinity) === Infinity ? 0 : Math.min(was.opened || Infinity, Number(v?.opened) || Infinity), asked: Math.max(was.asked || 0, Number(v?.asked) || 0), right: Math.max(was.right || 0, Number(v?.right) || 0) };
      }
    }
  }
  // Sets practised (which opens their boss battles): on either device counts, keeping the earlier time.
  const practised = { ...(cloud.practised || {}) };
  for (const [t, when] of Object.entries(local.practised || {})) practised[t] = Math.min(practised[t] || Infinity, Number(when) || Date.now());
  return { results: byId(local.results, cloud.results, 30), exams: byId(local.exams, cloud.exams, 5), memory, activity, courses, practised };
}

// Combine this device's progress with the account's. The side that has earned more
// tickets wins for tickets and power-ups; sets, tests, nameplates and records are merged.
function mergeData(local, cloud) {
  if (!cloud || !cloud.player) return local;
  const base = (cloud.player.earned || 0) >= (local.player.earned || 0) ? cloud.player : local.player;
  const other = base === cloud.player ? local.player : cloud.player;
  // The same test on both sides: the copy changed most recently wins (so a result typed in on
  // one device isn't lost to an older copy), and a test removed on either side stays removed.
  const gone = new Set([...(base.testsGone || []), ...(other.testsGone || [])]);
  const tests = (base.tests || []).filter((t) => !gone.has(t.id));
  for (const t of other.tests || []) {
    if (gone.has(t.id)) continue;
    const at = tests.findIndex((x) => x.id === t.id);
    if (at < 0) tests.push(t);
    else if ((t.updatedAt || 0) > (tests[at].updatedAt || 0)) tests[at] = t;
  }
  const newer = (a, b) => (!a ? b : !b ? a : (b.updatedAt || 0) > (a.updatedAt || 0) ? b : a);
  const byCode = (a = [], b = []) => [...a, ...b.filter((x) => !a.some((y) => y.code === x.code))];
  const sessions = [...(base.sessions || [])];
  for (const t of other.sessions || []) {
    const mine = sessions.find((x) => x.id === t.id);
    if (!mine) sessions.push(t);
    else if (t.done) mine.done = true; // finished on either device counts
  }
  // The same set on both sides: the copy saved most recently wins (so an edit made on this
  // device isn't undone by an older copy in the account, and the other way round).
  const sets = [...(cloud.sets || [])];
  for (const s of local.sets || []) {
    const at = sets.findIndex((x) => x.title === s.title);
    if (at < 0) sets.push(s);
    else if (Math.max(s.savedAt || 0, s.changedAt || 0) > Math.max(sets[at].savedAt || 0, sets[at].changedAt || 0)) sets[at] = s;
  }
  sets.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  // Keep this device's built practice questions for sets that came back from the account.
  const banks = new Map(savedSets().filter((x) => x.bank).map((x) => [x.title, x.bank]));
  for (const x of sets) if (!x.bank && banks.has(x.title)) x.bank = banks.get(x.title);
  const bests = { ...(cloud.bests || {}) };
  for (const [k, v] of Object.entries(local.bests || {})) if (!bests[k] || (v && v < bests[k])) bests[k] = v;
  return {
    player: {
      ...base,
      plates: [...new Set([...(base.plates || []), ...(other.plates || [])])],
      tests,
      testsGone: [...gone].slice(-60),
      profile: newer(base.profile, other.profile),
      sessions,
      classes: byCode(base.classes, other.classes),
      teaching: byCode(base.teaching, other.teaching),
      name: base.name || other.name,
      pending: local.player.pending, // tickets this device hasn't sent to the crew yet
      pendingWins: local.player.pendingWins,
    },
    sets: sets.slice(0, MAX_SETS),
    bests,
    study: mergeStudy(local.study, cloud.study),
    games: typeof mergeGames === "function" ? mergeGames(local.games, cloud.games) : local.games,
  };
}
function applyData(data) {
  Object.assign(player, data.player);
  safeSet(PLAYER_KEY, JSON.stringify(player));
  safeSet(SAVED_KEY, JSON.stringify(data.sets || []));
  for (const [k, v] of Object.entries(data.bests || {})) if (v) safeSet(k, String(v));
  if (data.study) {
    safeSet(STUDY_KEYS.results, JSON.stringify(data.study.results || []));
    safeSet(STUDY_KEYS.exams, JSON.stringify(data.study.exams || []));
    safeSet(STUDY_KEYS.memory, JSON.stringify(data.study.memory || {}));
    safeSet(STUDY_KEYS.activity, JSON.stringify(data.study.activity || {}));
    safeSet(STUDY_KEYS.courses, JSON.stringify(data.study.courses || {}));
    safeSet(STUDY_KEYS.practised, JSON.stringify(data.study.practised || {}));
    if (typeof paintBossLock === "function") paintBossLock();
    if (typeof renderProgress === "function") renderProgress();
    if (typeof renderCourses === "function") renderCourses();
  }
  if (typeof applyGames === "function") applyGames(data.games);
  renderTickets();
  renderSaved();
  renderTests();
  renderReminders();
  if ($("calendar").open) renderCalendar();
  showBest();
}

// Where this browser first came from (a campaign tag, or the site that linked here), worked out
// once and kept on this device. It's counted as one visit now, and sent with the first sign-in so
// the developers can see which places bring students who stay. Only the site's name is kept, never the full link.
const SOURCE_KEY = "cram-source";
function firstSource() {
  try {
    const kept = JSON.parse(safeGet(SOURCE_KEY) || "null");
    if (kept) return kept;
    const q = new URLSearchParams(location.search);
    let r = "";
    try { const h = document.referrer ? new URL(document.referrer).hostname : ""; r = h && h !== location.hostname ? h : ""; } catch { /* no referrer */ }
    const src = { s: q.get("utm_source") || q.get("ref") || "", m: q.get("utm_medium") || "", c: q.get("utm_campaign") || "", r, p: NATIVE ? "android" : "web" };
    safeSet(SOURCE_KEY, JSON.stringify(src));
    if (!safeGet(SESSION_KEY)) fetch(API + "/api/admin", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "visit", src }), keepalive: true }).catch(() => {});
    return src;
  } catch { return {}; }
}
setTimeout(firstSource, 1200);

async function accountApi(body) {
  if (["signin", "signin-microsoft", "signup"].includes(body?.action)) body = { ...body, src: firstSource() };
  const session = safeGet(SESSION_KEY);
  const headers = { "content-type": "application/json" };
  if (session) headers.authorization = `Bearer ${session}`;
  const res = body
    ? await fetch(API + "/api/account", { method: "POST", headers, body: JSON.stringify(body) })
    : await fetch(API + "/api/account", { headers });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !["signin", "signin-microsoft", "signup", "login", "reset"].includes(body?.action)) signOut(true);
  if (!res.ok) throw new Error(data.error || "Couldn't reach your account.");
  return data;
}

let syncTimer = 0;
function scheduleSync() {
  if (!safeGet(SESSION_KEY)) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(pushSync, 1500);
}
async function pushSync() {
  if (!safeGet(SESSION_KEY) || account.syncing) return;
  account.syncing = true;
  try {
    try {
      await accountApi({ action: "save", data: localData() });
    } catch (err) {
      // Too big for the account: full exam papers are the heaviest part and can be left on this device.
      if (!/Too much data/.test(err.message)) throw err;
      await accountApi({ action: "save", data: { ...localData(), study: studyData({ exams: false }) } });
    }
    account.syncedAt = Date.now();
    account.error = "";
  } catch (err) {
    account.error = err.message;
  }
  account.syncing = false;
  if ($("account").open) renderAccount();
}
async function pullSync() {
  if (!safeGet(SESSION_KEY)) return;
  try {
    const reply = await accountApi();
    const { data } = reply;
    if (typeof noteAccount === "function") noteAccount(reply);
    applyData(mergeData(localData(), data));
    await pushSync();
  } catch (err) {
    account.error = err.message;
  }
}

// payload is { action: "signin", credential } (Google), { action: "signin-microsoft", accessToken },
// or an email one: { action: "signup" | "login" | "reset", email, password, ... }.
// Returns true when it worked.
async function signIn(payload, status = $("account-status")) {
  if (status) { status.className = "status"; status.textContent = payload.action === "signup" ? "Creating your account…" : "Signing in…"; }
  try {
    const reply = await accountApi(payload);
    const { session, profile, data, recoveryCode } = reply;
    if (typeof noteAccount === "function") noteAccount(reply);
    account.recoveryCode = recoveryCode || "";
    account.error = "";
    safeSet(SESSION_KEY, session);
    safeSet("cram-profile", JSON.stringify(profile));
    account.profile = profile;
    if (!player.name && profile.name) player.name = profile.name;
    applyData(mergeData(localData(), data));
    await pushSync();
    loadAiLimit();
    fx.play("win");
    renderAccountChip();
    renderAccount();
    if (typeof afterSignIn === "function") afterSignIn();
    return true;
  } catch (err) {
    if (status) { status.classList.add("error"); status.textContent = err.message; }
    fx.play("bad");
    return false;
  }
}
// Signing out saves everything to the account first, then clears this device back to a
// fresh guest (so the next person on this phone or computer doesn't see your tickets).
// Signing in again brings it all back. If the session expired we can't save, so we keep
// the progress here and merge it when you sign in again.
const LOCAL_KEYS = [PLAYER_KEY, SAVED_KEY, "cram-plays", "cram-asked-notify", "cram-hide-promo", "cram-results", "cram-exams", "cram-memory", "cram-seen-questions", "cram-activity", "cram-course-progress", "cram-practised"];
async function signOut(expired = false) {
  if (!expired && safeGet(SESSION_KEY)) {
    const status = $("account-status");
    if (status) { status.className = "status"; status.textContent = "Saving your progress…"; }
    clearTimeout(syncTimer);
    try {
      while (account.syncing) await new Promise((r) => setTimeout(r, 200));
      await accountApi({ action: "save", data: localData() });
    } catch {
      if (status) { status.classList.add("error"); status.textContent = "Couldn't save your progress, so you're still signed in. Check your connection and try again."; }
      return;
    }
  }
  safeSet(SESSION_KEY, "");
  safeSet("cram-profile", "null");
  account.profile = null;
  try { window.google?.accounts.id.disableAutoSelect(); } catch { /* ignore */ }
  if (expired) {
    account.error = "Your sign-in expired. Sign in again to keep syncing.";
    renderAccountChip();
    if (typeof loadStreak === "function") loadStreak();
    if ($("account").open) renderAccount();
    return;
  }
  try {
    for (const k of LOCAL_KEYS) localStorage.removeItem(k);
    for (const k of Object.keys(localStorage)) if (/^cram-(best|boss|blitz|tower|skill):/.test(k) || ["cram-boss-wins", "cram-quests", "cram-game-stats"].includes(k)) localStorage.removeItem(k);
  } catch { /* storage blocked */ }
  safeSet("cram-signed-out", "yes");
  location.reload();
}

// "Delete my account": removes everything about you from the database (your account,
// your name and results in classes, your crew scores, and any classes you teach),
// then clears this device back to a fresh guest.
function deleteAccountBox() {
  const box = el("div", "danger-zone");
  const start = el("button", "link-btn danger-link", "Delete my account");
  start.type = "button";
  start.addEventListener("click", () => {
    box.innerHTML = "";
    const teaching = (player.teaching || []).length;
    box.append(el("p", "small", "This deletes your account for good: your name, email, synced study sets, tickets and records, your results in any class, your crew scores"
      + (teaching ? `, and the ${teaching === 1 ? "class" : `${teaching} classes`} you teach (with all their students' results)` : "") + ". It can't be undone."));
    const row = el("div", "maker-row");
    const yes = el("button", "btn btn-danger", "Delete everything");
    yes.type = "button";
    const no = el("button", "btn btn-quiet", "Keep my account");
    no.type = "button";
    no.addEventListener("click", () => renderAccount());
    const status = el("p", "status");
    yes.addEventListener("click", async () => {
      yes.disabled = no.disabled = true;
      status.className = "status";
      status.textContent = "Deleting…";
      clearTimeout(syncTimer);
      const id = player.id;
      // Classes and crews first (they use this device's player id), then the account.
      const cleanup = [
        ...(player.classes || []).map((c) => classApi({ action: "leave", code: c.code, playerId: id })),
        ...(player.teaching || []).map((c) => classApi({ action: "deleteClass", code: c.code, teacherKey: c.key })),
        player.crew ? crewApi({ action: "leave", code: player.crew.code, playerId: id }) : null,
      ].filter(Boolean);
      await Promise.allSettled(cleanup);
      try {
        await accountApi({ action: "delete" });
      } catch (err) {
        yes.disabled = no.disabled = false;
        status.classList.add("error");
        status.textContent = `${err.message} Nothing was deleted from your account yet, so try again.`;
        return;
      }
      safeSet(SESSION_KEY, "");
      safeSet("cram-profile", "null");
      account.profile = null;
      try { window.google?.accounts.id.disableAutoSelect(); } catch { /* ignore */ }
      try {
        for (const k of LOCAL_KEYS) localStorage.removeItem(k);
        for (const k of Object.keys(localStorage)) if (/^cram-(best|boss|blitz|tower|skill):/.test(k) || ["cram-boss-wins", "cram-quests", "cram-game-stats"].includes(k)) localStorage.removeItem(k);
      } catch { /* storage blocked */ }
      safeSet("cram-deleted", "yes");
      location.reload();
    });
    row.append(yes, no);
    box.append(row, status);
  });
  box.append(start);
  return box;
}

// Official sign-in marks, used on the sign-in buttons and next to your name once signed in.
const LOGOS = {
  microsoft: `<svg class="brand-logo" viewBox="0 0 21 21" aria-hidden="true"><rect x="1" y="1" width="9" height="9" fill="#f25022"/><rect x="11" y="1" width="9" height="9" fill="#7fba00"/><rect x="1" y="11" width="9" height="9" fill="#00a4ef"/><rect x="11" y="11" width="9" height="9" fill="#ffb900"/></svg>`,
  google: `<svg class="brand-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>`,
};

function renderAccountChip() {
  const chip = $("open-account");
  chip.innerHTML = "";
  if (account.profile) {
    // Your initial in a circle, and your first name where there's room. How you signed in is said inside the account screen.
    const name = (account.profile.name || "").trim();
    chip.append(el("span", "chip-avatar", (name || "?").slice(0, 1).toUpperCase()), el("span", "chip-name", name.split(/\s+/)[0] || "Account"));
    chip.setAttribute("aria-label", `Your account: ${account.profile.name || ""}, signed in with ${{ microsoft: "Microsoft", google: "Google" }[account.profile.provider] || "email"}`);
  } else {
    chip.textContent = "Sign in";
    chip.removeAttribute("aria-label");
  }
  chip.classList.toggle("signed-in", !!account.profile);
  renderHud();
}

// A sign-in button with the provider's logo. Without setup it shows as a disabled preview.
function brandButton(provider, enabled) {
  const b = el("button", `brand-btn brand-${provider}`);
  b.type = "button";
  b.id = provider === "microsoft" ? "ms-signin" : "google-preview";
  b.innerHTML = `${LOGOS[provider]}<span>Sign in with ${provider === "microsoft" ? "Microsoft" : "Google"}</span>`;
  b.disabled = !enabled;
  return b;
}

async function renderAccount() {
  const body = $("account-body");
  const config = await getConfig();
  body.innerHTML = "";
  const signedIn = Boolean(account.profile && safeGet(SESSION_KEY));
  $("account-title").textContent = signedIn ? "Your account" : "Sign in";
  // "gate" is the popup a visitor gets for trying something that needs an account (school.js).
  const gated = typeof gateFor === "string" && gateFor;
  $("account").dataset.view = !signedIn ? (gated ? "gate" : "signin") : account.recoveryCode ? "code" : "account";
  if (!config.googleClientId && !config.microsoftClientId && !config.emailSignIn) {
    body.append(el("p", "", "Sign-in isn't switched on for this site yet. Everything still works and saves on this device."));
    const preview = el("div", "signin-buttons");
    preview.append(brandButton("microsoft", false), brandButton("google", false));
    body.append(preview);
    body.append(el("p", "muted small", "If this is your site: add MICROSOFT_CLIENT_ID and/or GOOGLE_CLIENT_ID, plus SESSION_SECRET (see the README)."));
    return;
  }
  if (account.profile && safeGet(SESSION_KEY)) {
    // Straight after creating an account or resetting a password: the recovery code, once.
    if (account.recoveryCode && typeof recoveryPanel === "function") { body.append(recoveryPanel()); return; }
    const who = el("div", "who");
    const avatar = el("span", "avatar", (account.profile.name || "?").slice(0, 1).toUpperCase());
    if (account.profile.picture) {
      const img = document.createElement("img");
      img.src = account.profile.picture;
      img.alt = "";
      img.referrerPolicy = "no-referrer";
      img.onerror = () => img.remove();
      avatar.append(img);
    }
    const names = el("div");
    const via = el("span", "signed-via small");
    if (LOGOS[account.profile.provider]) via.insertAdjacentHTML("beforeend", LOGOS[account.profile.provider]);
    via.append(account.profile.provider === "microsoft" ? "Signed in with Microsoft" : account.profile.provider === "google" ? "Signed in with Google" : "Signed in with email");
    names.append(el("strong", "", account.profile.name || "Signed in"), el("span", "muted small", account.profile.email || ""), via);
    who.append(avatar, names);
    body.append(who);
    body.append(el("p", "", "Your tickets, saved sets, tests and records sync to your account, so they're the same on every device."));
    const note = account.error ? el("p", "status error", account.error)
      : el("p", "muted small", account.syncing ? "Syncing…" : account.syncedAt ? `Synced at ${new Date(account.syncedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.` : "");
    note.id = "account-status";
    body.append(note);
    const row = el("div", "maker-row");
    const sync = el("button", "btn", "Sync now");
    sync.type = "button";
    sync.addEventListener("click", async () => { await pullSync(); renderAccount(); });
    const out = el("button", "btn btn-quiet", "Sign out");
    out.type = "button";
    out.addEventListener("click", () => signOut());
    body.append(el("p", "muted small", "Signing out saves your progress to your account and clears it from this device."));
    row.append(sync, out);
    body.append(row);
    if (typeof planRow === "function") body.append(planRow());
    if (account.profile.provider === "email" && typeof passwordBox === "function") body.append(passwordBox());
    body.append(deleteAccountBox());
    return;
  }
  if (typeof renderSignedOut === "function") return renderSignedOut(body, config);
  if (NATIVE) {
    // Google doesn't allow its web sign-in inside apps; the app gets its own sign-in next.
    body.append(el("p", "", "Signing in from the Android app is coming in the next update. Until then, your tickets, study sets and crew are saved on this phone."));
    return;
  }
  body.append(el("p", "", "Sign in to keep your tickets, study sets and crew on every device. Everything you've done on this device comes with you."));
  if (account.error) body.append(el("p", "status error", account.error));
  const buttons = el("div", "signin-buttons");
  body.append(buttons);
  const consent = el("p", "muted small form-note");
  consent.innerHTML = 'By signing in, you agree to the <a href="terms.html">Terms of Use</a>. We save your name, email, profile picture link and progress so they sync between devices. <a href="privacy.html">Privacy Policy</a>';
  buttons.after(consent);
  if (config.microsoftClientId) {
    const ms = brandButton("microsoft", true);
    ms.addEventListener("click", () => microsoftLogin("signin"));
    buttons.append(ms);
  }
  const holder = el("div", "gsi-holder");
  holder.id = "gsi-button";
  if (config.googleClientId) buttons.append(holder);
  if (config.microsoftClientId) body.append(el("p", "muted small", "Use your school Microsoft account if your school uses Outlook and Teams."));
  const status = el("p", "status", "");
  status.id = "account-status";
  status.setAttribute("role", "status");
  body.append(status);
  if (!config.googleClientId) return;
  try {
    const google = await loadGoogle();
    google.accounts.id.initialize({ client_id: config.googleClientId, callback: (r) => signIn({ action: "signin", credential: r.credential }) });
    google.accounts.id.renderButton(holder, { theme: "filled_black", size: "large", shape: "pill", text: "signin_with" });
  } catch (err) {
    status.classList.add("error");
    status.textContent = err.message;
  }
}

/* ---------- Microsoft sign-in, Outlook calendar ----------
   Uses Microsoft's standard sign-in for web apps (authorization code with PKCE): the page
   goes to Microsoft's sign-in page and comes back with a one-time code, which this page
   swaps for a short-lived token. Works for school/work and personal Microsoft accounts. */
const MS_AUTHORITY = "https://login.microsoftonline.com/common/oauth2/v2.0";
const MS_SCOPES = {
  signin: ["openid", "profile", "email", "User.Read"],
  calendar: ["User.Read", "Calendars.Read"],
};
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const msRedirect = () => `${location.origin}/`;

async function microsoftLogin(intent) {
  const config = await getConfig();
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));
  try { sessionStorage.setItem("cram-ms", JSON.stringify({ verifier, state, intent })); } catch { /* ignore */ }
  const params = new URLSearchParams({
    client_id: config.microsoftClientId,
    response_type: "code",
    redirect_uri: msRedirect(),
    response_mode: "query",
    scope: MS_SCOPES[intent].join(" "),
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  if (intent === "signin") params.set("prompt", "select_account");
  else if (account.profile?.email) params.set("login_hint", account.profile.email);
  location.assign(`${MS_AUTHORITY}/authorize?${params}`);
}

// Turn Microsoft's error into something a student can act on.
function msErrorMessage(code, description = "") {
  if (/AADSTS65001|AADSTS90094|admin|consent/i.test(`${code} ${description}`)) {
    return "Your school needs to approve Study Saga before you can sign in with your school account. Ask your teacher to ask IT to approve it, or sign in with a personal account for now.";
  }
  if (code === "access_denied") return "Sign-in was cancelled.";
  return "Microsoft sign-in didn't work. Try again.";
}

// Runs when Microsoft sends the player back to the page with ?code=... or ?error=...
async function finishMicrosoftLogin() {
  const params = new URLSearchParams(location.search);
  if (!params.has("code") && !params.has("error")) return;
  let pending = null;
  try { pending = JSON.parse(sessionStorage.getItem("cram-ms") || "null"); sessionStorage.removeItem("cram-ms"); } catch { /* ignore */ }
  history.replaceState(null, "", location.pathname); // tidy the address bar
  if (!pending) return;
  const showError = (text) => {
    if (pending.intent === "calendar") {
      $("cal-pick").hidden = false;
      $("cal-pick").innerHTML = "";
      $("cal-pick").append(el("p", "status error", text));
    } else {
      account.error = text;
      openSheet("account");
    }
  };
  if (params.has("error")) return showError(msErrorMessage(params.get("error"), params.get("error_description") || ""));
  if (params.get("state") !== pending.state) return showError("Sign-in didn't match. Please try again.");
  let token;
  try {
    const config = await getConfig();
    const res = await fetch(`${MS_AUTHORITY}/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.microsoftClientId,
        grant_type: "authorization_code",
        code: params.get("code"),
        redirect_uri: msRedirect(),
        code_verifier: pending.verifier,
        scope: MS_SCOPES[pending.intent].join(" "),
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.access_token) return showError(msErrorMessage(data.error, data.error_description));
    token = data.access_token;
  } catch {
    return showError("Couldn't reach Microsoft. Check your connection and try again.");
  }
  if (pending.intent === "signin") {
    openSheet("account");
    await signIn({ action: "signin-microsoft", accessToken: token });
  } else {
    const box = $("cal-pick");
    box.hidden = false;
    box.innerHTML = '<p class="muted">Looking for tests in your Outlook calendar…</p>';
    box.scrollIntoView({ behavior: "smooth", block: "center" });
    try {
      showCalendarPicker(await readOutlook(token));
    } catch (err) {
      box.innerHTML = "";
      box.append(el("p", "status error", err.message));
    }
  }
}

async function readOutlook(token) {
  const from = new Date();
  const to = new Date(Date.now() + 45 * 86_400_000);
  const url = "https://graph.microsoft.com/v1.0/me/calendarView?" + new URLSearchParams({
    startDateTime: from.toISOString(), endDateTime: to.toISOString(), $top: "250",
    $select: "id,subject,start,bodyPreview,isCancelled", $orderby: "start/dateTime",
  });
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}`, prefer: `outlook.timezone="${zone}"` } });
  if (!res.ok) throw new Error("Couldn't read your Outlook calendar. Try again.");
  const { value = [] } = await res.json();
  return value
    .filter((ev) => !ev.isCancelled && TEST_WORDS.test(ev.subject || ""))
    .map((ev) => ({
      calendarId: `ms:${ev.id}`,
      name: String(ev.subject).slice(0, 80),
      date: String(ev.start?.dateTime || "").slice(0, 10),
      notes: String(ev.bodyPreview || "").slice(0, 600),
      source: "outlook",
    }))
    .filter((t) => /^\d{4}-\d{2}-\d{2}$/.test(t.date) && daysUntil(t.date) >= 0);
}

/* ---------- Upcoming tests (Google Calendar or added by hand) ---------- */
const TEST_WORDS = /\b(tests?|exams?|quiz(zes)?|midterms?|finals?|assessments?|evaluations?|summatives?|culminating|isu)\b/i;

function todayISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function daysUntil(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86_400_000);
}
function prettyDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
}
function upcomingTests() {
  player.tests ||= [];
  // Anything with a result has happened, even if it was today.
  return player.tests.filter((t) => !t.result && daysUntil(t.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));
}

let linkingTestId = null; // the test waiting for its new study set
function linkNewSet(title) {
  if (!linkingTestId) return;
  const test = (player.tests || []).find((t) => t.id === linkingTestId);
  if (test) { test.setTitle = title; savePlayer(); renderTests(); }
  linkingTestId = null;
}

// A calendar file (.ics) with the test's planned study sessions, for a phone's calendar app.
function studyPlanFile(test) {
  const pad = (n) => String(n).padStart(2, "0");
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const escape = (s) => String(s).replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Study Saga//Study plan//EN", "CALSCALE:GREGORIAN"];
  for (const session of sessionsFor(test.id)) {
    const start = sessionTime(session);
    const end = new Date(start.getTime() + 30 * 60000);
    const fmt = (t) => `${t.getFullYear()}${pad(t.getMonth() + 1)}${pad(t.getDate())}T${pad(t.getHours())}${pad(t.getMinutes())}00`;
    const left = daysUntil(test.date) - daysUntil(session.date);
    lines.push(
      "BEGIN:VEVENT",
      `UID:cram-${session.id}@cramarcade`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:${escape(`Study for ${test.name}`)}`,
      `DESCRIPTION:${escape(`${left === 1 ? "Last session: beat the boss!" : `${left} days to go.`} ${SITE}`)}`,
      "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escape(`Study for ${test.name}`)}`, "TRIGGER:-PT10M", "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `study-plan-${test.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.ics`;
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function renderTests() {
  const list = $("test-list");
  list.innerHTML = "";
  if (typeof renderResults === "function") renderResults();
  if (typeof renderDash === "function") renderDash();
  const tests = upcomingTests();
  if (!tests.length) {
    list.append(el("p", "tests-none", "Nothing added yet. Add a test and Study Saga counts down and reminds you to study."));
    return;
  }
  const sets = savedSets();
  for (const test of tests) {
    const days = daysUntil(test.date);
    const card = el("article", `test-card ${days <= 1 ? "urgent" : days <= 3 ? "soon" : ""}`);
    const count = el("div", days === 0 ? "test-count is-today" : "test-count");
    count.append(
      el("strong", "", days === 0 ? "Today" : days === 1 ? "1" : String(days)),
      el("span", "", days === 0 ? "good luck" : days === 1 ? "day left" : "days left"),
    );
    const info = el("div", "test-info");
    info.append(el("h3", "test-name", test.name));
    if (typeof assessmentTag === "function" && assessmentTag(test)) info.append(el("p", "test-kind", assessmentTag(test)));
    info.append(el("p", "muted small", `${prettyDate(test.date)}${test.source === "calendar" ? ", from Google Calendar" : test.source === "outlook" ? ", from Outlook" : ""}`));
    const linked = sets.find((s) => s.title === test.setTitle);
    const actions = el("div", "test-actions");
    if (linked) {
      const study = el("button", "btn btn-primary", "Study now");
      study.type = "button";
      study.addEventListener("click", () => {
        loadSet(linked, linked.kind);
        showView(days <= 1 ? "boss" : "cards");
        fx.play("click");
        goStudy();
      });
      actions.append(study);
      info.append(el("p", "small", `Study set: ${linked.title}`));
    } else {
      const make = el("button", "btn btn-primary", "New study set");
      make.type = "button";
      make.addEventListener("click", () => {
        linkingTestId = test.id;
        document.querySelector('.mode-switch [data-mode="ai"]').click();
        $("source").value = [test.name, test.notes].filter(Boolean).join("\n");
        $("source").dispatchEvent(new Event("input"));
        $("source").focus();
        goPage("create");
      });
      actions.append(make);
    }
    if (sets.length) {
      const pick = document.createElement("select");
      pick.className = "test-select";
      pick.setAttribute("aria-label", `Study set for ${test.name}`);
      pick.append(new Option(linked ? "Change study set" : "Use a saved set", ""));
      for (const s of sets) pick.append(new Option(s.title, s.title));
      pick.addEventListener("change", () => {
        if (!pick.value) return;
        test.setTitle = pick.value;
        savePlayer();
        renderTests();
      });
      actions.append(pick);
    }
    const planned = sessionsFor(test.id);
    if (!planned.length && days > 0) {
      const plan = el("button", "btn", "Plan study sessions");
      plan.type = "button";
      plan.addEventListener("click", () => {
        const added = planSessions(test);
        fx.play(added ? "good" : "bad");
        renderTests();
        renderReminders();
      });
      actions.append(plan);
    }
    info.append(actions);
    if (planned.length) {
      const next = planned.find((x) => !x.done && sessionTime(x) > Date.now() - 3 * 3600_000);
      const doneCount = planned.filter((x) => x.done).length;
      const line = el("p", "small plan-line");
      line.append(`${doneCount} of ${planned.length} study sessions done.${next ? ` Next: ${sessionLabel(next)}.` : ""} `);
      const ics = el("button", "link-btn", "Add them to Outlook or my phone's calendar");
      ics.type = "button";
      ics.addEventListener("click", () => studyPlanFile(test));
      if (!NATIVE) line.append(ics); // the Android app sends its own phone notifications instead
      info.append(line);
      if (typeof planDetails === "function") info.append(planDetails(test, planned));
    }
    const remove = el("button", "test-remove", "×");
    remove.type = "button";
    remove.setAttribute("aria-label", `Remove ${test.name}`);
    remove.addEventListener("click", () => {
      removeTest(test.id);
      savePlayer();
      renderTests();
      renderReminders();
    });
    card.append(count, info, remove);
    list.append(card);
  }
}

function addTest(test) {
  player.tests ||= [];
  if (test.calendarId && player.tests.some((t) => t.calendarId === test.calendarId)) return;
  const added = { id: newPlayerId(), updatedAt: Date.now(), ...test };
  player.tests.push(added);
  if (typeof trackEvent === "function") trackEvent(test.result ? "result_added" : "test_added", test.result && typeof markChange === "function" ? markChange(added) : {});
}
// Remembers that it was removed, so a copy on another device doesn't bring it back.
function removeTest(id) {
  player.tests = (player.tests || []).filter((t) => t.id !== id);
  player.testsGone = [...(player.testsGone || []), id].slice(-60);
  player.sessions = (player.sessions || []).filter((x) => x.testId !== id);
}

$("test-add-toggle").addEventListener("click", () => {
  const form = $("test-add");
  form.hidden = !form.hidden;
  $("test-add-toggle").setAttribute("aria-expanded", String(!form.hidden));
  if (!form.hidden) {
    $("test-date").min = todayISO();
    if (typeof fillCourseSelect === "function") fillCourseSelect($("test-course"));
    $("test-name").focus();
  }
});
$("test-add").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("test-name").value.trim();
  const date = $("test-date").value;
  const status = $("test-add-status");
  status.className = "status error";
  if (!name) { status.textContent = "Give the test a name."; return; }
  if (!date || daysUntil(date) < 0) { status.textContent = "Pick a date from today on."; return; }
  addTest({ name: name.slice(0, 80), date, source: "manual", type: $("test-type").value || "test", course: $("test-course").value || "" });
  savePlayer();
  renderTests();
  $("test-name").value = "";
  $("test-date").value = "";
  status.textContent = "";
  $("test-add").hidden = true;
  $("test-add-toggle").setAttribute("aria-expanded", "false");
  fx.play("good");
});

async function readCalendar(token) {
  const from = new Date();
  const to = new Date(Date.now() + 45 * 86_400_000);
  const url = "https://www.googleapis.com/calendar/v3/calendars/primary/events?" + new URLSearchParams({
    timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: "true", orderBy: "startTime", maxResults: "250",
  });
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error("Couldn't read your calendar. Try connecting again.");
  const { items = [] } = await res.json();
  return items
    .filter((ev) => ev.status !== "cancelled" && TEST_WORDS.test(ev.summary || ""))
    .map((ev) => ({
      calendarId: ev.id,
      name: String(ev.summary).slice(0, 80),
      date: ev.start?.date || (ev.start?.dateTime ? new Date(ev.start.dateTime).toLocaleDateString("en-CA") : ""),
      notes: String(ev.description || "").replace(/<[^>]+>/g, " ").slice(0, 600),
      source: "calendar",
    }))
    .filter((t) => t.date && daysUntil(t.date) >= 0);
}

function showCalendarPicker(found) {
  const box = $("cal-pick");
  box.hidden = false;
  box.innerHTML = "";
  const fresh = found.filter((t) => !(player.tests || []).some((x) => x.calendarId === t.calendarId));
  if (!fresh.length) {
    box.append(el("p", "", found.length
      ? "You're already tracking every test in your calendar."
      : "No tests found in the next 6 weeks. Events need a word like test, quiz, exam or midterm in the name."));
    const ok = el("button", "btn", "OK");
    ok.type = "button";
    ok.addEventListener("click", () => { box.hidden = true; });
    box.append(ok);
    return;
  }
  box.append(el("p", "label", `Found ${fresh.length} test${fresh.length === 1 ? "" : "s"} in your calendar. Which ones should Study Saga track?`));
  const list = el("div", "cal-list");
  fresh.forEach((t, i) => {
    const row = el("label", "cal-row");
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = true;
    check.dataset.i = i;
    row.append(check, el("span", "", t.name), el("span", "muted small", prettyDate(t.date)));
    list.append(row);
  });
  box.append(list);
  const row = el("div", "maker-row");
  const add = el("button", "btn btn-primary", "Track these tests");
  add.type = "button";
  add.addEventListener("click", () => {
    list.querySelectorAll("input:checked").forEach((c) => addTest(fresh[Number(c.dataset.i)]));
    savePlayer();
    renderTests();
    box.hidden = true;
    fx.play("win");
  });
  const cancel = el("button", "btn btn-quiet", "Cancel");
  cancel.type = "button";
  cancel.addEventListener("click", () => { box.hidden = true; });
  row.append(cancel, add);
  box.append(row);
}

$("cal-connect").addEventListener("click", async () => {
  const box = $("cal-pick");
  const config = await getConfig();
  try {
    const google = await loadGoogle();
    const client = google.accounts.oauth2.initTokenClient({
      client_id: config.googleClientId,
      scope: "https://www.googleapis.com/auth/calendar.readonly",
      login_hint: account.profile?.email || undefined,
      callback: async (resp) => {
        if (resp.error) return;
        box.hidden = false;
        box.innerHTML = '<p class="muted">Looking for tests in your calendar…</p>';
        try {
          showCalendarPicker(await readCalendar(resp.access_token));
        } catch (err) {
          box.innerHTML = "";
          box.append(el("p", "status error", err.message));
        }
      },
    });
    client.requestAccessToken();
  } catch (err) {
    box.hidden = false;
    box.innerHTML = "";
    box.append(el("p", "status error", err.message));
  }
});

/* ---------- Study sessions, in-app calendar and reminders ----------
   Sessions are short study blocks (default 7 PM) on the days before a test. They show
   on the calendar, the reminder banner, and a pop-up when it's time (while the app is
   open). Finishing one earns tickets. */
const SESSION_TICKETS = 15;

function sessionTime(s) {
  const [y, m, d] = s.date.split("-").map(Number);
  const [hh, mm] = (s.time || "19:00").split(":").map(Number);
  return new Date(y, m - 1, d, hh, mm);
}
function timeLabel(s) {
  return sessionTime(s).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
function sessionLabel(s) {
  const days = daysUntil(s.date);
  const day = days === 0 ? "today" : days === 1 ? "tomorrow" : prettyDate(s.date);
  return `${day} at ${timeLabel(s)}`;
}
function sessionsFor(testId) {
  return (player.sessions || []).filter((s) => s.testId === testId).sort((a, b) => sessionTime(a) - sessionTime(b));
}
function testFor(session) {
  return (player.tests || []).find((t) => t.id === session.testId);
}
function sessionTitle(s) {
  const test = testFor(s);
  const what = test && typeof planActivity === "function" ? PLAN_ACTIVITIES[planActivity(s)]?.short : "";
  return test ? `Study for ${test.name}${what ? `: ${what}` : ""}` : s.title || "Study session";
}
function isoOf(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

// An evening session on each of the (up to 5) days before the test, skipping times already past.
function planSessions(test) {
  player.sessions ||= [];
  const [y, m, d] = test.date.split("-").map(Number);
  let added = 0;
  for (let i = Math.min(5, daysUntil(test.date)); i >= 1; i--) {
    const date = isoOf(new Date(y, m - 1, d - i));
    const s = { id: newPlayerId(), testId: test.id, date, time: "19:00", done: false };
    if (sessionTime(s) < Date.now()) {
      // Today and it's already past 7: offer a session in 15 minutes instead.
      if (daysUntil(date) !== 0) continue;
      const soon = new Date(Date.now() + 15 * 60000);
      s.time = `${String(soon.getHours()).padStart(2, "0")}:${String(soon.getMinutes()).padStart(2, "0")}`;
      if (isoOf(soon) !== date) continue;
    }
    player.sessions.push(s);
    added++;
  }
  savePlayer();
  if (added) ticketToastText(`Planned ${added} study session${added === 1 ? "" : "s"}. Answer ${SESSION_GOAL} questions in each one for ${SESSION_TICKETS} tickets.`);
  return added;
}

if (safeGet("cram-deleted") === "yes") {
  safeSet("cram-deleted", "");
  setTimeout(() => ticketToastText("Your account and everything in it has been deleted."), 300);
}
if (safeGet("cram-signed-out") === "yes") {
  safeSet("cram-signed-out", "");
  setTimeout(() => ticketToastText("Signed out. Your progress is saved to your account."), 300);
}
function ticketToastText(text) {
  const toast = $("ticket-toast");
  toast.textContent = text;
  toast.classList.remove("show");
  void toast.offsetWidth;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function studyFor(session) {
  const test = session && testFor(session);
  const set = test && savedSets().find((x) => x.title === test.setTitle);
  if (set && typeof startPlanned === "function") {
    startPlanned(session, set);
  } else if (set) {
    loadSet(set, set.kind);
    showView(test && daysUntil(test.date) <= 1 ? "boss" : "cards");
    goStudy();
  } else if (test) {
    // No study set yet: start making one for this test.
    linkingTestId = test.id;
    document.querySelector('.mode-switch [data-mode="ai"]').click();
    $("source").value = [test.name, test.notes].filter(Boolean).join("\n");
    $("source").dispatchEvent(new Event("input"));
    goPage("create");
  } else {
    goStudy();
  }
}

/* A session only counts once you've actually studied that day: SESSION_GOAL answers
   across flashcards, quiz, match or boss battle. Taps less than 1.5 seconds apart don't
   count, so flipping through cards without reading doesn't finish a session. Each finished
   session uses up its own SESSION_GOAL answers, so two sessions on one day need double. */
const SESSION_GOAL = 15;
const STUDY_GAP_MS = 1500;
function studyToday() {
  const today = todayISO();
  if (player.studyDay?.date !== today) player.studyDay = { date: today, count: 0, used: 0, last: 0 };
  return player.studyDay;
}
function sessionProgress() {
  const day = studyToday();
  return Math.min(SESSION_GOAL, day.count - day.used);
}
function logStudy() {
  const day = studyToday();
  const now = Date.now();
  if (now - day.last < STUDY_GAP_MS) return;
  day.last = now;
  day.count++;
  const next = (player.sessions || []).filter((x) => x.date === day.date && !x.done).sort((a, b) => sessionTime(a) - sessionTime(b))[0];
  if (next && day.count - day.used >= SESSION_GOAL) {
    day.used += SESSION_GOAL;
    finishSession(next);
  } else {
    savePlayer();
    if (next) renderReminders();
  }
}

function finishSession(session) {
  if (session.done || daysUntil(session.date) !== 0) return;
  session.done = true;
  savePlayer();
  confetti(60);
  award(SESSION_TICKETS, "for finishing a study session", "session");
  renderReminders();
  renderTests();
  if ($("calendar").open) renderCalendar();
}

// "8 / 15 answers" bar shown wherever a session would have had a Done button.
function sessionMeter() {
  const got = sessionProgress();
  const wrap = el("div", "session-meter");
  wrap.setAttribute("role", "progressbar");
  wrap.setAttribute("aria-valuemin", "0");
  wrap.setAttribute("aria-valuemax", String(SESSION_GOAL));
  wrap.setAttribute("aria-valuenow", String(got));
  wrap.setAttribute("aria-label", "Study session progress");
  const bar = el("span", "session-bar");
  const fill = el("span", "session-fill");
  fill.style.width = `${(got / SESSION_GOAL) * 100}%`;
  bar.append(fill);
  wrap.append(bar, el("span", "session-count", `${got} / ${SESSION_GOAL} answers for +${SESSION_TICKETS} tickets`));
  return wrap;
}

/* ----- Reminder banner at the top of the page ----- */
function reminderItems() {
  const today = todayISO();
  const hidden = player.hiddenReminders?.day === today ? player.hiddenReminders.ids : [];
  const items = [];
  for (const s of (player.sessions || []).filter((x) => x.date === today && !x.done)) {
    items.push({ id: s.id, kind: "session", session: s, when: sessionTime(s) });
  }
  for (const t of upcomingTests().filter((x) => daysUntil(x.date) <= 1)) {
    items.push({ id: t.id, kind: "test", test: t, when: new Date(0) });
  }
  return items.filter((i) => !hidden.includes(i.id)).sort((a, b) => a.when - b.when).slice(0, 3);
}

function renderReminders() {
  const box = $("reminders");
  box.innerHTML = "";
  for (const item of reminderItems()) {
    const card = el("div", `reminder reminder-${item.kind}`);
    const text = el("p", "reminder-text");
    const actions = el("div", "reminder-actions");
    if (item.kind === "session") {
      const s = item.session;
      const started = sessionTime(s) <= Date.now();
      text.append(el("strong", "", started ? "Study time!" : `Study session at ${timeLabel(s)}:`), ` ${sessionTitle(s)}.`);
      const go = el("button", "btn btn-primary", "Study now");
      go.type = "button";
      go.addEventListener("click", () => studyFor(s));
      actions.append(go);
      text.append(" Answer cards or questions in any game to finish it.");
    } else {
      const t = item.test;
      const days = daysUntil(t.date);
      text.append(el("strong", "", days === 0 ? `${t.name} is today.` : `${t.name} is tomorrow.`),
        days === 0 ? " One last boss fight to warm up?" : " Beat the boss tonight and you're ready.");
      const go = el("button", "btn btn-primary", t.setTitle ? "Fight the boss" : "New study set");
      go.type = "button";
      go.addEventListener("click", () => {
        const set = savedSets().find((x) => x.title === t.setTitle);
        if (set) { loadSet(set, set.kind); showView("boss"); goStudy(); }
        else studyFor({ testId: t.id });
      });
      actions.append(go);
    }
    const hide = el("button", "reminder-hide", "×");
    hide.type = "button";
    hide.setAttribute("aria-label", "Hide this reminder for today");
    hide.addEventListener("click", () => {
      const today = todayISO();
      if (player.hiddenReminders?.day !== today) player.hiddenReminders = { day: today, ids: [] };
      player.hiddenReminders.ids.push(item.id);
      savePlayer();
      renderReminders();
    });
    card.append(text, actions, hide);
    if (item.kind === "session") actions.before(sessionMeter());
    box.append(card);
  }
}

/* ----- Pop-up when a session starts (while the app is open) ----- */
let popSession = null;
function showReminderPop(session) {
  popSession = session;
  $("reminder-pop-text").textContent = `Study time! ${sessionTitle(session)}. Answer ${SESSION_GOAL} questions or cards to earn ${SESSION_TICKETS} tickets.`;
  $("reminder-pop").hidden = false;
  fx.play("enrage");
  if (document.hidden && "Notification" in window && Notification.permission === "granted") {
    try { new Notification("Study Saga: study time!", { body: sessionTitle(session) }); } catch { /* ignore */ }
  }
}
function checkReminders() {
  const now = Date.now();
  for (const s of player.sessions || []) {
    const t = sessionTime(s).getTime();
    if (!s.done && !s.notified && t <= now && now - t < 2 * 3600_000) {
      s.notified = true;
      savePlayer();
      showReminderPop(s);
      break;
    }
  }
  renderReminders();
}
$("reminder-go").addEventListener("click", () => {
  $("reminder-pop").hidden = true;
  studyFor(popSession);
});
$("reminder-snooze").addEventListener("click", () => {
  $("reminder-pop").hidden = true;
  if (!popSession) return;
  const later = new Date(Date.now() + 10 * 60000);
  if (isoOf(later) === popSession.date) {
    popSession.time = `${String(later.getHours()).padStart(2, "0")}:${String(later.getMinutes()).padStart(2, "0")}`;
    popSession.notified = false;
    savePlayer();
  }
  renderReminders();
});

function renderNotifyBtn() {
  const btn = $("notify-btn");
  if (NATIVE) {
    // Shown until the phone allows notifications.
    PHONE.LocalNotifications?.checkPermissions()
      .then((p) => { btn.hidden = p.display === "granted"; })
      .catch(() => { btn.hidden = true; });
    return;
  }
  btn.hidden = !("Notification" in window) || Notification.permission !== "default";
}
$("notify-btn").addEventListener("click", async () => {
  if (NATIVE) {
    await askPhoneReminders();
  } else {
    try { await Notification.requestPermission(); } catch { /* ignore */ }
  }
  renderNotifyBtn();
});

/* ----- Phone notifications (Android app only) -----
   The website can only remind you while it's open. The Android app hands the schedule
   to the phone, so reminders arrive even when the app is closed:
   - each planned study session, at its time
   - 4 PM the day before a test, and 7 AM on the morning of it */
var phoneReminderTimer = null; // var: savePlayer() can run before this line does
var phoneRemindersReady = null;
const REMIND_EVE = [16, 0];
const REMIND_MORNING = [7, 0];

function reminderId(key) {
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h) % 2_000_000_000 + 1;
}

function phoneReminderList() {
  const now = Date.now();
  const soon = now + 60 * 86400_000;
  const list = [];
  for (const s of player.sessions || []) {
    const at = sessionTime(s);
    if (s.done || at <= now || at > soon) continue;
    list.push({
      id: reminderId(`session:${s.id}`),
      title: "Study time!",
      body: `${sessionTitle(s)}. Answer ${SESSION_GOAL} questions for ${SESSION_TICKETS} tickets.`,
      at, extra: { kind: "session", id: s.id },
    });
  }
  for (const t of upcomingTests()) {
    const [y, m, d] = t.date.split("-").map(Number);
    const eve = new Date(y, m - 1, d - 1, ...REMIND_EVE);
    const morning = new Date(y, m - 1, d, ...REMIND_MORNING);
    if (eve > now && eve <= soon) {
      list.push({
        id: reminderId(`eve:${t.id}`), title: `${t.name} is tomorrow`,
        body: t.setTitle ? "Beat the boss tonight and you're ready." : "Make a study set and beat the boss tonight.",
        at: eve, extra: { kind: "test", id: t.id },
      });
    }
    if (morning > now && morning <= soon) {
      list.push({
        id: reminderId(`morning:${t.id}`), title: `${t.name} is today`,
        body: "One last boss fight to warm up?",
        at: morning, extra: { kind: "test", id: t.id },
      });
    }
  }
  return list.sort((a, b) => a.at - b.at).slice(0, 50);
}

async function askPhoneReminders() {
  const LN = PHONE.LocalNotifications;
  if (!LN) return false;
  try {
    let p = await LN.checkPermissions();
    if (p.display !== "granted") p = await LN.requestPermissions();
    safeSet("cram-asked-notify", "yes");
    if (p.display === "granted") await syncPhoneReminders();
    return p.display === "granted";
  } catch {
    return false;
  }
}

async function syncPhoneReminders() {
  const LN = PHONE.LocalNotifications;
  if (!LN) return;
  phoneRemindersReady ||= LN.createChannel?.({
    id: "study", name: "Study reminders", description: "Study sessions and upcoming tests",
    importance: 4, vibration: true,
  }).catch(() => {});
  await phoneRemindersReady;
  const list = phoneReminderList();
  const perm = await LN.checkPermissions();
  if (perm.display !== "granted") {
    // Ask once, right after the first test is added, when it's clear why.
    if (list.length && perm.display === "prompt" && safeGet("cram-asked-notify") !== "yes") await askPhoneReminders();
    return;
  }
  const pending = await LN.getPending();
  if (pending.notifications?.length) await LN.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
  if (!list.length) return;
  await LN.schedule({
    notifications: list.map((r) => ({
      id: r.id, title: r.title, body: r.body, extra: r.extra, channelId: "study",
      schedule: { at: r.at, allowWhileIdle: true },
    })),
  });
}

function schedulePhoneReminders() {
  if (!NATIVE) return;
  clearTimeout(phoneReminderTimer);
  phoneReminderTimer = setTimeout(() => { syncPhoneReminders().catch(() => {}); }, 800);
}

function openTestReminder(test) {
  const set = savedSets().find((x) => x.title === test.setTitle);
  if (set) {
    loadSet(set, set.kind);
    showView("boss");
    goStudy();
  } else {
    studyFor({ testId: test.id });
  }
}

if (NATIVE) {
  // Tapping a notification opens the right game.
  PHONE.LocalNotifications?.addListener("localNotificationActionPerformed", ({ notification }) => {
    const extra = notification?.extra || {};
    if (extra.kind === "session") {
      const s = (player.sessions || []).find((x) => x.id === extra.id);
      if (s) studyFor(s);
    } else if (extra.kind === "test") {
      const t = (player.tests || []).find((x) => x.id === extra.id);
      if (t) openTestReminder(t);
    }
  });
  // Android's back button closes an open panel first, then leaves the app.
  PHONE.App?.addListener("backButton", () => {
    const open = document.querySelector("dialog[open]");
    if (open) { open.close(); return; }
    if (!$("reminder-pop").hidden) { $("reminder-pop").hidden = true; return; }
    PHONE.App.minimizeApp();
  });
  PHONE.App?.addListener("resume", () => { checkReminders(); schedulePhoneReminders(); });
  schedulePhoneReminders();
}

/* ----- Month calendar ----- */
const cal = { month: null, selected: null };
function renderCalendar() {
  const today = todayISO();
  cal.selected ||= today;
  if (!cal.month) { const n = new Date(); cal.month = new Date(n.getFullYear(), n.getMonth(), 1); }
  const year = cal.month.getFullYear();
  const month = cal.month.getMonth();
  $("cal-month").textContent = cal.month.toLocaleDateString([], { month: "long", year: "numeric" });
  const grid = $("cal-grid");
  grid.innerHTML = "";
  const start = new Date(year, month, 1 - new Date(year, month, 1).getDay()); // start on Sunday
  for (let i = 0; i < 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const head = el("span", "cal-dow", d.toLocaleDateString([], { weekday: "short" }).slice(0, 3));
    head.setAttribute("role", "columnheader");
    grid.append(head);
  }
  const tests = player.tests || [];
  const sessions = player.sessions || [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    if (i >= 35 && d.getMonth() !== month) break; // drop a 6th row that's all next month
    const iso = isoOf(d);
    const cell = el("button", "cal-cell");
    cell.type = "button";
    cell.setAttribute("role", "gridcell");
    if (d.getMonth() !== month) cell.classList.add("other");
    if (iso === today) cell.classList.add("today");
    if (iso === cal.selected) cell.classList.add("selected");
    if (iso < today) cell.classList.add("past");
    cell.append(el("span", "cal-num", String(d.getDate())));
    const dayTests = tests.filter((t) => t.date === iso);
    const daySessions = sessions.filter((s) => s.date === iso);
    const marks = el("span", "cal-marks");
    for (const t of dayTests) marks.append(el("span", "cal-chip chip-test", t.name));
    for (const s of daySessions) marks.append(el("span", `cal-chip chip-session${s.done ? " done" : ""}`, s.done ? "Studied" : `Study ${timeLabel(s)}`));
    cell.append(marks);
    const label = [prettyDate(iso), ...dayTests.map((t) => t.name), ...daySessions.map((s) => sessionTitle(s))].join(", ");
    cell.setAttribute("aria-label", label);
    cell.addEventListener("click", () => { cal.selected = iso; renderCalendar(); });
    grid.append(cell);
  }
  renderCalDay();
  renderNotifyBtn();
}

function renderCalDay() {
  const iso = cal.selected;
  const box = $("cal-day");
  box.innerHTML = "";
  const days = daysUntil(iso);
  box.append(el("h3", "cal-day-title", days === 0 ? `Today, ${prettyDate(iso)}` : prettyDate(iso)));
  const list = el("div", "cal-items");
  for (const t of (player.tests || []).filter((x) => x.date === iso)) {
    const row = el("div", "cal-item item-test");
    row.append(el("span", "cal-item-kind", "Test"), el("strong", "", t.name));
    const del = el("button", "test-remove", "×");
    del.type = "button";
    del.setAttribute("aria-label", `Remove ${t.name}`);
    del.addEventListener("click", () => {
      removeTest(t.id);
      savePlayer(); renderCalendar(); renderTests(); renderReminders();
    });
    row.append(del);
    list.append(row);
  }
  for (const s of (player.sessions || []).filter((x) => x.date === iso).sort((a, b) => sessionTime(a) - sessionTime(b))) {
    const row = el("div", `cal-item item-session${s.done ? " done" : ""}`);
    row.append(el("span", "cal-item-kind", timeLabel(s)), el("strong", "", sessionTitle(s)));
    if (s.done) row.append(el("span", "done-tag", "Done"));
    else if (days === 0) {
      row.append(el("span", "done-tag pending-tag", `${sessionProgress()} / ${SESSION_GOAL}`));
    }
    const del = el("button", "test-remove", "×");
    del.type = "button";
    del.setAttribute("aria-label", `Remove ${sessionTitle(s)}`);
    del.addEventListener("click", () => {
      player.sessions = player.sessions.filter((x) => x.id !== s.id);
      savePlayer(); renderCalendar(); renderTests(); renderReminders();
    });
    row.append(del);
    list.append(row);
  }
  if (!list.children.length) list.append(el("p", "muted small", days < 0 ? "Nothing happened this day." : "Nothing planned yet."));
  box.append(list);
  if (days < 0) return;

  const forms = el("div", "cal-forms");
  const testForm = el("form", "cal-form");
  testForm.innerHTML = `<label class="label" for="cal-test-name">Add a test this day</label>
    <div class="cal-form-row"><input id="cal-test-name" class="text-input" maxlength="80" placeholder="Bio unit 4 test" autocomplete="off"><button class="btn" type="submit">Add test</button></div>`;
  testForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = testForm.querySelector("input").value.trim();
    if (!name) return testForm.querySelector("input").focus();
    addTest({ name: name.slice(0, 80), date: iso, source: "manual" });
    savePlayer(); fx.play("good"); renderCalendar(); renderTests(); renderReminders();
  });
  const sessionForm = el("form", "cal-form");
  sessionForm.innerHTML = `<label class="label" for="cal-session-time">Add a study session</label>
    <div class="cal-form-row"><input id="cal-session-time" class="text-input" type="time" value="19:00" aria-label="Start time">
    <select id="cal-session-test" class="test-select" aria-label="Which test"></select><button class="btn" type="submit">Add session</button></div>`;
  const pick = sessionForm.querySelector("select");
  pick.append(new Option("General study", ""));
  for (const t of upcomingTests().filter((x) => x.date >= iso)) pick.append(new Option(`For ${t.name}`, t.id));
  sessionForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const time = sessionForm.querySelector("input").value || "19:00";
    player.sessions ||= [];
    player.sessions.push({ id: newPlayerId(), testId: pick.value || null, title: "Study session", date: iso, time, done: false });
    savePlayer(); fx.play("good"); renderCalendar(); renderTests(); renderReminders();
  });
  forms.append(testForm, sessionForm);
  box.append(forms);
}

$("cal-prev").addEventListener("click", () => { cal.month = new Date(cal.month.getFullYear(), cal.month.getMonth() - 1, 1); renderCalendar(); });
$("cal-next").addEventListener("click", () => { cal.month = new Date(cal.month.getFullYear(), cal.month.getMonth() + 1, 1); renderCalendar(); });
$("open-calendar").addEventListener("click", () => openSheet("calendar"));

$("open-account").addEventListener("click", () => openSheet("account"));
renderAccountChip();
renderTests();
checkReminders();
setInterval(checkReminders, 20_000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) checkReminders(); });
getConfig().then((config) => {
  $("cal-connect").hidden = !config.googleClientId || NATIVE;
  $("cal-outlook").hidden = !config.microsoftClientId || NATIVE;
  finishMicrosoftLogin();
  if (!config.googleClientId && !config.microsoftClientId && !config.emailSignIn) return;
  pullSync().then(() => { renderAccountChip(); if (typeof afterBoot === "function") afterBoot(); });
});
$("cal-outlook").addEventListener("click", () => microsoftLogin("calendar"));

/* ---------- Classroom: students join a class, teachers track progress ----------
   A teacher creates a class from their saved sets and shares a 6-character code.
   Students join with the code and a first name; the assigned sets appear in their
   saved sets, and quiz, boss and flashcard results on those sets go to the teacher. */
async function classApi(body) {
  const res = await fetch(API + "/api/classroom", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Couldn't reach the classroom. Check your connection.");
  return data;
}
async function classInfo(code) {
  const res = await fetch(`${API}/api/classroom?code=${encodeURIComponent(code)}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Couldn't reach the classroom.");
  return data;
}

// Put the class's sets into the student's saved sets, tagged with the class.
function storeClassSets(info) {
  for (const set of [...info.sets].reverse()) {
    saveSet(set, "class", { classCode: info.code, className: info.className });
  }
}

/* ----- Sending results to the teacher ----- */
async function reportToClass(result) {
  if (!state.classCode) return;
  player.classQueue ||= [];
  player.classQueue.push({ ...result, code: state.classCode, setTitle: state.set.title });
  player.classQueue = player.classQueue.slice(-50);
  savePlayer();
  flushClassQueue();
}
let classFlushing = false;
async function flushClassQueue() {
  if (classFlushing || !player.classQueue?.length) return;
  classFlushing = true;
  while (player.classQueue.length) {
    const item = player.classQueue[0];
    try {
      await classApi({ action: "report", playerId: player.id, ...item });
    } catch (err) {
      // Wrong class or set removed: drop it. Network trouble: try again later.
      if (!/connection|reach|database|Slow down/i.test(err.message)) player.classQueue.shift();
      else break;
      continue;
    }
    player.classQueue.shift();
  }
  savePlayer();
  classFlushing = false;
}
let cardsReportTimer = 0;
function reportCardsSoon() {
  if (!state.classCode) return;
  clearTimeout(cardsReportTimer);
  cardsReportTimer = setTimeout(() => reportToClass({ kind: "cards", known: state.known.size, total: state.order.length }), 4000);
}

/* ----- The Classroom sheet ----- */
const classUi = { role: safeGet("cram-class-role") || "student", dashboard: null, setTitle: null, tab: "overview", student: null };

function roleSwitch() {
  const sw = el("div", "switch");
  sw.setAttribute("role", "tablist");
  for (const [id, label] of [["student", "I'm a student"], ["teacher", "I'm a teacher"]]) {
    const b = el("button", "tab", label);
    b.type = "button";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", String(classUi.role === id));
    b.addEventListener("click", () => { classUi.role = id; classUi.dashboard = null; safeSet("cram-class-role", id); renderClassroom(); });
    sw.append(b);
  }
  return sw;
}

function playSet(title, view = "cards") {
  const set = savedSets().find((s) => s.title === title);
  if (!set) return;
  loadSet(set, set.kind);
  showView(view);
  $("classroom").close();
  goStudy();
}

async function renderStudent(body) {
  player.classes ||= [];
  for (const c of player.classes) {
    const card = el("div", "class-card");
    const head = el("div", "class-card-head");
    const title = el("div");
    title.append(el("h3", "class-name", c.name), el("p", "muted small", `${c.teacher}'s class, code ${c.code}`));
    const leave = el("button", "btn btn-quiet small-btn", "Leave class");
    leave.type = "button";
    leave.addEventListener("click", () => {
      // Leaving deletes your name and results from the teacher's dashboard too.
      classApi({ action: "leave", code: c.code, playerId: player.id }).catch(() => {});
      player.classes = player.classes.filter((x) => x.code !== c.code);
      savePlayer();
      renderClassroom();
    });
    head.append(title, leave);
    card.append(head);
    const list = el("div", "class-sets");
    for (const t of c.sets || []) {
      const row = el("div", "class-set");
      row.append(el("strong", "", t));
      const study = el("button", "btn small-btn", "Flashcards");
      study.type = "button";
      study.addEventListener("click", () => playSet(t, "cards"));
      const fight = el("button", "btn btn-primary small-btn", "Boss battle");
      fight.type = "button";
      fight.addEventListener("click", () => playSet(t, "boss"));
      row.append(study, fight);
      list.append(row);
    }
    card.append(list);
    const tasks = classTaskList(c);
    if (tasks) card.append(tasks);
    card.append(el("p", "muted small", "Your results on these sets (quiz, boss battle, flashcards, practice sessions and mock exams) are shared with your teacher. Your written answers are not."));
    body.append(card);
  }

  const form = el("form", "class-form");
  form.innerHTML = `
    <h3 class="sheet-sub">${player.classes.length ? "Join another class" : "Join your class"}</h3>
    <p class="muted small">Your teacher gives you a 6-character class code. Your teacher will see the first name you enter and your results on the sets they assign. <a href="privacy.html">Privacy Policy</a></p>
    <div class="cal-form-row">
      <input class="text-input code-input" id="class-code" maxlength="6" placeholder="Class code" aria-label="Class code" autocomplete="off">
      <input class="text-input" id="class-me" maxlength="30" placeholder="Your first name" aria-label="Your first name" autocomplete="given-name">
      <button class="btn btn-primary" type="submit">Join class</button>
    </div>
    <p class="status" id="class-status" role="status"></p>`;
  form.querySelector("#class-me").value = player.name || "";
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const status = form.querySelector("#class-status");
    status.className = "status";
    const code = form.querySelector("#class-code").value.trim();
    const name = form.querySelector("#class-me").value.trim();
    if (!code || !name) { status.classList.add("error"); status.textContent = "Type the class code and your name."; return; }
    status.textContent = "Joining…";
    try {
      const info = await classApi({ action: "join", code, playerId: player.id, name });
      player.name ||= name;
      player.classes = player.classes.filter((x) => x.code !== info.code);
      player.classes.push({ code: info.code, name: info.className, teacher: info.teacher, sets: info.sets.map((s) => s.title), tasks: info.tasks || [] });
      storeClassSets(info);
      savePlayer();
      fx.play("win");
      renderClassroom();
    } catch (err) {
      status.classList.add("error");
      status.textContent = err.message;
      fx.play("bad");
    }
  });
  body.append(form);
}

// Pick up sets the teacher added since the student joined.
async function refreshStudentClasses() {
  for (const c of player.classes || []) {
    try {
      const info = await classInfo(c.code);
      c.name = info.className;
      c.sets = info.sets.map((s) => s.title);
      c.tasks = info.tasks || [];
      storeClassSets(info);
    } catch { /* offline or class gone: keep what we have */ }
  }
  savePlayer();
}

function teacherCreateForm() {
  const sets = savedSets().filter((s) => s.kind !== "class");
  const form = el("form", "class-form");
  form.innerHTML = `
    <h3 class="sheet-sub">Create a class</h3>
    <div class="class-fields">
      <label class="label" for="new-class-name">Class name</label>
      <input class="text-input" id="new-class-name" maxlength="60" placeholder="Bio 11, period 2" autocomplete="off">
      <label class="label" for="new-class-teacher">Your name, as students know you</label>
      <input class="text-input" id="new-class-teacher" maxlength="40" placeholder="Ms. Lee" autocomplete="off">
    </div>
    <p class="label">Study sets to assign</p>
    <div class="class-pick"></div>
    <div class="maker-row"><p class="status" id="new-class-status" role="status"></p><button class="btn btn-primary" type="submit">Create class</button></div>`;
  const pick = form.querySelector(".class-pick");
  if (!sets.length) {
    pick.append(el("p", "muted small", "You don't have any study sets yet. Make one first (with AI, or Type my own), then come back here to assign it."));
    form.querySelector("button[type=submit]").disabled = true;
  }
  sets.forEach((s, i) => {
    const row = el("label", "cal-row");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.value = String(i);
    box.checked = i === 0;
    row.append(box, el("span", "", s.title), el("span", "muted small", `${s.cards.length} cards`));
    pick.append(row);
  });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const status = form.querySelector("#new-class-status");
    status.className = "status";
    const chosen = [...pick.querySelectorAll("input:checked")].map((b) => sets[Number(b.value)]);
    status.textContent = "Creating…";
    try {
      const info = await classApi({
        action: "create",
        className: form.querySelector("#new-class-name").value,
        teacherName: form.querySelector("#new-class-teacher").value,
        sets: chosen.map(({ title, cards, quiz: q }) => ({ title, cards, quiz: q })),
      });
      player.teaching ||= [];
      player.teaching.push({ code: info.code, key: info.teacherKey, name: info.className });
      savePlayer();
      fx.play("win");
      confetti(60);
      openDashboard(info.code);
    } catch (err) {
      status.classList.add("error");
      status.textContent = err.message;
      fx.play("bad");
    }
  });
  return form;
}

function renderTeacher(body) {
  player.teaching ||= [];
  // The key to each class lives with the teacher's progress. Signed in, it follows them to any
  // device; signed out, it exists only in this browser, and clearing the browser loses the class.
  if (player.teaching.length && !safeGet(SESSION_KEY)) {
    const warn = el("p", "class-keep");
    const b = el("button", "link-btn", "Sign in");
    b.type = "button";
    b.addEventListener("click", () => { $("classroom").close(); openSheet("account"); });
    warn.append(document.createTextNode("Your access to these classes is saved in this browser only. "), b, document.createTextNode(" to open them on any device and keep them if this browser is cleared."));
    body.append(warn);
  }
  if (player.teaching.length) {
    const list = el("div", "class-list");
    list.append(el("h3", "sheet-sub", "Your classes"));
    for (const c of player.teaching) {
      const row = el("button", "class-open");
      row.type = "button";
      row.append(el("strong", "", c.name), el("span", "class-code-tag", c.code));
      row.addEventListener("click", () => openDashboard(c.code));
      list.append(row);
    }
    body.append(list);
  } else {
    body.append(el("p", "", "Create a class, assign study sets, and share the code with your students. You'll see each student's quiz scores, boss battles and flashcard progress, plus the questions your class misses most."));
  }
  body.append(teacherCreateForm());
}

async function openDashboard(code) {
  const mine = (player.teaching || []).find((c) => c.code === code);
  if (!mine) return;
  if (classUi.dashboard?.code !== code) { classUi.student = null; classUi.tab = "overview"; }
  classUi.role = "teacher";
  const body = $("class-body");
  body.innerHTML = '<p class="muted">Loading your class…</p>';
  try {
    classUi.dashboard = await classApi({ action: "dashboard", code, teacherKey: mine.key });
    mine.name = classUi.dashboard.className;
    if (!classUi.dashboard.sets.some((s) => s.title === classUi.setTitle)) classUi.setTitle = classUi.dashboard.sets[0]?.title;
  } catch (err) {
    body.innerHTML = "";
    body.append(el("p", "status error", err.message));
    const back = el("button", "btn", "Back");
    back.type = "button";
    back.addEventListener("click", () => { classUi.dashboard = null; renderClassroom(); });
    const forget = el("button", "btn btn-quiet", "Remove this class from my list");
    forget.type = "button";
    forget.addEventListener("click", () => { player.teaching = player.teaching.filter((c) => c.code !== code); savePlayer(); classUi.dashboard = null; renderClassroom(); });
    body.append(el("div", "maker-row"));
    body.lastChild.append(back, forget);
    return;
  }
  renderDashboard();
}

function ago(ms) {
  if (!ms) return "Not yet";
  const mins = Math.round((Date.now() - ms) / 60000);
  if (mins < 2) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "Yesterday" : `${days} days ago`;
}

/* ----- Charts for the teacher dashboard (plain SVG, no libraries) ----- */
const SVG_NS = "http://www.w3.org/2000/svg";
function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}
function niceMax(v) {
  if (v <= 4) return Math.max(1, Math.ceil(v));
  const step = 10 ** Math.floor(Math.log10(v));
  return Math.ceil(v / step) * step;
}
function chartTip(wrap) {
  let tip = wrap.querySelector(".chart-tip");
  if (!tip) { tip = el("div", "chart-tip"); tip.hidden = true; wrap.append(tip); }
  return tip;
}
function showTip(wrap, x, y, valueText, labelText, color) {
  const tip = chartTip(wrap);
  tip.innerHTML = "";
  const v = el("strong", "", valueText);
  if (color) { const key = el("span", "tip-key"); key.style.background = color; tip.append(key); }
  tip.append(v, el("span", "", labelText));
  tip.hidden = false;
  const box = wrap.getBoundingClientRect();
  const left = Math.min(Math.max(x, 70), box.width - 70);
  tip.style.left = `${left}px`;
  tip.style.top = `${Math.max(0, y - 8)}px`;
}
function hideTip(wrap) { const tip = wrap.querySelector(".chart-tip"); if (tip) tip.hidden = true; }

// Vertical bars, one series. data = [{ label, short, value, tip }]
function barChart(data, { name }) {
  const W = 360, H = 170, L = 30, R = 6, T = 10, B = 24;
  const wrap = el("div", "chart");
  const max = niceMax(Math.max(...data.map((d) => d.value), 1));
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "group", "aria-label": name });
  const y = (v) => T + (H - T - B) * (1 - v / max);
  for (const g of [0, max / 2, max]) {
    if (g !== Math.round(g)) continue;
    svg.append(svgEl("line", { x1: L, x2: W - R, y1: y(g), y2: y(g), class: g === 0 ? "axis" : "grid" }));
    const t = svgEl("text", { x: L - 6, y: y(g) + 4, class: "tick", "text-anchor": "end" });
    t.textContent = String(g);
    svg.append(t);
  }
  const band = (W - L - R) / data.length;
  const bw = Math.min(34, band * 0.7);
  const every = data.length > 8 ? 2 : 1;
  data.forEach((d, i) => {
    const cx = L + band * i + band / 2;
    const g = svgEl("g", { class: "bar", tabindex: "0", role: "img", "aria-label": `${d.label}: ${d.value}` });
    const top = y(d.value);
    const base = y(0);
    if (d.value > 0) {
      const r = Math.min(4, (base - top) / 2, bw / 2);
      const x0 = cx - bw / 2;
      g.append(svgEl("path", {
        class: "bar-fill",
        d: `M${x0},${base} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + bw - r} Q${x0 + bw},${top} ${x0 + bw},${top + r} V${base} Z`,
      }));
    }
    g.append(svgEl("rect", { class: "hit", x: L + band * i, y: T, width: band, height: H - T - B }));
    if (i % every === (data.length - 1) % every) {
      const t = svgEl("text", { x: cx, y: H - 7, class: "tick", "text-anchor": "middle" });
      t.textContent = d.short ?? d.label;
      g.append(t);
    }
    const show = () => {
      const s = svg.getBoundingClientRect();
      showTip(wrap, (cx / W) * s.width, (top / H) * s.height, String(d.value), `${d.label}: ${d.tip}`);
    };
    g.addEventListener("pointerenter", show);
    g.addEventListener("focus", show);
    g.addEventListener("pointerleave", () => hideTip(wrap));
    g.addEventListener("blur", () => hideTip(wrap));
    svg.append(g);
  });
  wrap.append(svg);
  return wrap;
}

// Score over time for one student: quiz % and boss battle accuracy, one point per game.
function scoreChart(attempts) {
  const wrap = el("div", "chart");
  const games = [...attempts].sort((a, b) => a.t - b.t).slice(-40);
  if (games.length < 2) {
    wrap.append(el("p", "muted small chart-empty", "The chart appears after 2 or more quiz or boss games on this set."));
    return wrap;
  }
  const W = 660, H = 250, L = 40, R = 52, T = 12, B = 24;
  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", tabindex: "0",
    "aria-label": `Scores over ${games.length} games. Use the arrow keys to read each game.` });
  const x = (i) => L + ((W - L - R) * i) / (games.length - 1);
  const y = (v) => T + (H - T - B) * (1 - v / 100);
  for (const g of [0, 50, 100]) {
    svg.append(svgEl("line", { x1: L, x2: W - R, y1: y(g), y2: y(g), class: g === 0 ? "axis" : "grid" }));
    const t = svgEl("text", { x: L - 6, y: y(g) + 4, class: "tick", "text-anchor": "end" });
    t.textContent = `${g}%`;
    svg.append(t);
  }
  const first = svgEl("text", { x: L, y: H - 6, class: "tick", "text-anchor": "start" });
  first.textContent = "First game";
  const last = svgEl("text", { x: W - R, y: H - 6, class: "tick", "text-anchor": "end" });
  last.textContent = "Latest";
  svg.append(first, last);
  const cross = svgEl("line", { class: "crosshair", y1: T, y2: H - B, visibility: "hidden" });
  svg.append(cross);
  const series = [
    { kind: "quiz", name: "Quiz score", short: "Quiz", cls: "s-quiz" },
    { kind: "boss", name: "Boss accuracy", short: "Boss", cls: "s-boss" },
  ];
  for (const s of series) {
    const pts = games.map((g, i) => ({ g, i })).filter(({ g }) => g.kind === s.kind);
    if (!pts.length) continue;
    if (pts.length > 1) svg.append(svgEl("polyline", { class: `line ${s.cls}`, points: pts.map(({ g, i }) => `${x(i)},${y(g.pct)}`).join(" ") }));
    for (const { g, i } of pts) svg.append(svgEl("circle", { class: `dot ${s.cls}`, cx: x(i), cy: y(g.pct), r: 4 }));
    const end = pts[pts.length - 1];
    const label = svgEl("text", { x: x(end.i) + 8, y: y(end.g.pct) + 4, class: "direct-label" });
    label.textContent = s.short;
    svg.append(label);
  }
  const colorOf = (kind) => getComputedStyle(document.documentElement).getPropertyValue(kind === "quiz" ? "--chart-quiz" : "--chart-boss").trim();
  let focusIdx = games.length - 1;
  const point = (i) => {
    focusIdx = i;
    const g = games[i];
    cross.setAttribute("x1", x(i));
    cross.setAttribute("x2", x(i));
    cross.setAttribute("visibility", "visible");
    const s = svg.getBoundingClientRect();
    const when = new Date(g.t).toLocaleDateString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    const what = g.kind === "quiz" ? "Quiz score" : g.kind === "practice" ? "Practice session" : g.kind === "exam" ? "Mock exam" : `Boss accuracy${g.won ? ", won" : ", lost"}`;
    showTip(wrap, (x(i) / W) * s.width, (y(g.pct) / H) * s.height, `${g.pct}%`, `${what}, game ${i + 1}, ${when}`, colorOf(g.kind));
  };
  svg.addEventListener("pointermove", (e) => {
    const s = svg.getBoundingClientRect();
    const px = ((e.clientX - s.left) / s.width) * W;
    const i = Math.round(((px - L) / (W - L - R)) * (games.length - 1));
    point(Math.max(0, Math.min(games.length - 1, i)));
  });
  svg.addEventListener("pointerleave", () => { cross.setAttribute("visibility", "hidden"); hideTip(wrap); });
  svg.addEventListener("focus", () => point(focusIdx));
  svg.addEventListener("blur", () => { cross.setAttribute("visibility", "hidden"); hideTip(wrap); });
  svg.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      point(Math.max(0, Math.min(games.length - 1, focusIdx + (e.key === "ArrowRight" ? 1 : -1))));
    }
  });
  const legend = el("div", "chart-legend");
  for (const s of series) {
    if (!games.some((g) => g.kind === s.kind)) continue;
    const item = el("span", "legend-item");
    item.append(el("span", `legend-line ${s.cls}`), s.name);
    legend.append(item);
  }
  wrap.append(legend, svg);
  return wrap;
}

// Questions as horizontal bars of "% wrong".
function renderQuestionBars(body, questions, limit) {
  if (!questions.length) {
    body.append(el("p", "muted", "Nothing yet. These show up once students start playing."));
    return;
  }
  const list = el("ol", "qbars");
  for (const q of questions.slice(0, limit)) {
    const li = el("li");
    const top = el("div", "qbar-top");
    top.append(el("span", "qbar-q", q.prompt), el("strong", "qbar-pct", `${q.rate}% wrong`));
    const track = el("div", "qbar-track");
    const fill = el("span", "qbar-fill");
    fill.style.width = `${Math.max(2, q.rate)}%`;
    track.append(fill);
    li.append(top, track, el("span", "muted small", `Wrong ${q.count} of ${q.asked} time${q.asked === 1 ? "" : "s"} asked`));
    list.append(li);
  }
  body.append(list);
}

function renderStudentTable(body, rows, d, mine) {
  if (!rows.length) {
    body.append(el("p", "muted", "No students yet. Share the class code to get started."));
    return;
  }
  body.append(el("p", "muted small", "Click a name to see that student's scores over time and the questions they miss."));
  const wrap = el("div", "table-wrap");
  const table = el("table", "dash-table");
  table.innerHTML = "<thead><tr><th>Name</th><th>Games</th><th>Best quiz</th><th>Boss battle</th><th>Flashcards</th><th>Last active</th><th><span class=\"sr-only\">Remove</span></th></tr></thead>";
  const tbody = el("tbody");
  rows.sort((a, b) => (b.p?.last || 0) - (a.p?.last || 0) || a.name.localeCompare(b.name));
  for (const r of rows) {
    const tr = el("tr");
    const p = r.p;
    const nameTd = el("td", "name");
    const nameBtn = el("button", "link-btn", r.name);
    nameBtn.type = "button";
    nameBtn.addEventListener("click", () => { classUi.student = r.id; renderDashboard(); });
    nameTd.append(nameBtn);
    tr.append(nameTd);
    const quizCell = p?.quizBest != null ? `${p.quizBest}%` : "–";
    const bossCell = !p?.bossFights ? "–"
      : p.bossWins ? `Won${p.bossWins > 1 ? ` ×${p.bossWins}` : ""}, best ${Math.round(p.bestBossTime)}s`
      : `${p.bossFights} ${p.bossFights === 1 ? "try" : "tries"}, ${p.bestAccuracy}% right`;
    const cardsCell = p?.cardsTotal ? `${p.cardsKnown} / ${p.cardsTotal}` : "–";
    for (const [text, cls] of [[String(r.attempts.length), "num"], [quizCell, p?.quizBest >= 80 ? "good" : p?.quizBest != null && p.quizBest < 50 ? "low" : ""], [bossCell, p?.bossWins ? "good" : ""], [cardsCell, ""], [ago(p?.last), "muted"]]) {
      tr.append(el("td", cls, text));
    }
    const td = el("td");
    const del = el("button", "test-remove", "×");
    del.type = "button";
    del.setAttribute("aria-label", `Remove ${r.name} from the class`);
    del.addEventListener("click", async () => {
      try { await classApi({ action: "removeStudent", code: d.code, teacherKey: mine.key, playerId: r.id }); } catch { /* ignore */ }
      openDashboard(d.code);
    });
    td.append(del);
    tr.append(td);
    tbody.append(tr);
  }
  table.append(tbody);
  wrap.append(table);
  body.append(wrap);
}

function renderStudentDetail(body, r) {
  const back = el("button", "btn btn-quiet small-btn", "‹ All students");
  back.type = "button";
  back.addEventListener("click", () => { classUi.student = null; classUi.tab = "students"; renderDashboard(); });
  body.append(back);
  body.append(el("h3", "student-name", r.name));
  const p = r.p || {};
  const quizGames = r.attempts.filter((a) => a.kind === "quiz");
  const bossGames = r.attempts.filter((a) => a.kind === "boss");
  const avg = (list) => list.length ? `${Math.round(list.reduce((n, a) => n + a.pct, 0) / list.length)}%` : "–";
  const stats = el("div", "stats dash-stats");
  [
    [String(r.attempts.length), "Games played"],
    [p.quizBest != null ? `${p.quizBest}%` : "–", `Best quiz (average ${avg(quizGames)})`],
    [bossGames.length ? `${bossGames.filter((g) => g.won).length} / ${bossGames.length}` : "–", "Boss fights won"],
    [p.cardsTotal ? `${p.cardsKnown} / ${p.cardsTotal}` : "–", "Flashcards known"],
  ].forEach(([v, l]) => { const b = el("div"); b.append(el("strong", "", v), el("span", "", l)); stats.append(b); });
  body.append(stats);

  const chart = el("figure", "chart-card");
  chart.append(el("figcaption", "chart-title", "Scores over time"));
  chart.append(scoreChart(r.attempts));
  body.append(chart);

  body.append(el("h3", "sheet-sub", `Questions ${r.name} gets wrong`));
  if (!r.misses.length) body.append(el("p", "muted", r.attempts.length ? "None so far. Nice." : "Nothing yet."));
  else {
    const list = el("ol", "trouble");
    const max = r.misses[0].count;
    for (const m of r.misses.slice(0, 10)) {
      const li = el("li");
      const bar = el("span", "trouble-bar");
      bar.style.width = `${Math.max(8, (m.count / max) * 100)}%`;
      li.append(el("span", "trouble-q", m.prompt), el("span", "trouble-n", `wrong ${m.count}×`), bar);
      list.append(li);
    }
    body.append(list);
  }

  if (r.attempts.length) {
    body.append(el("h3", "sheet-sub", "Recent games"));
    const recent = el("ul", "recent");
    for (const a of [...r.attempts].sort((x, y) => y.t - x.t).slice(0, 8)) {
      const li = el("li");
      const when = new Date(a.t).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
      li.append(el("span", `recent-kind k-${a.kind}`, { quiz: "Quiz", boss: "Boss", practice: "Practice", exam: "Mock exam" }[a.kind] || a.kind),
        el("strong", "", a.kind === "boss" ? `${a.won ? "Won" : "Lost"}, ${a.pct}% right` : a.earned != null ? `${a.pct}% (${a.earned} of ${a.total} marks${a.level ? `, ${a.level}` : ""})` : `${a.pct}%`),
        el("span", "muted small", when));
      recent.append(li);
    }
    body.append(recent);
  }
}

function renderDashboard() {
  const d = classUi.dashboard;
  const mine = player.teaching.find((c) => c.code === d.code);
  const body = $("class-body");
  body.innerHTML = "";

  const top = el("div", "dash-head");
  const back = el("button", "btn btn-quiet small-btn", "‹ All classes");
  back.type = "button";
  back.addEventListener("click", () => { classUi.dashboard = null; classUi.student = null; classUi.tab = "overview"; renderClassroom(); });
  const refresh = el("button", "btn small-btn", "Refresh");
  refresh.type = "button";
  refresh.addEventListener("click", () => openDashboard(d.code));
  top.append(back, refresh);
  body.append(top);

  const hero = el("div", "dash-hero");
  const names = el("div");
  names.append(el("h3", "class-name", d.className), el("p", "muted small", `${d.teacher}'s class`));
  const codeBox = el("div", "dash-code");
  codeBox.append(el("span", "small", "Class code"), el("strong", "", d.code));
  const copy = el("button", "btn small-btn", "Copy code");
  copy.type = "button";
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(d.code); copy.textContent = "Copied"; } catch { copy.textContent = d.code; }
    setTimeout(() => { copy.textContent = "Copy code"; }, 1500);
  });
  codeBox.append(copy);
  hero.append(names, codeBox);
  body.append(hero);
  const joinLink = `${SITE}/?class=${d.code}`;
  const share = el("div", "share-row");
  const teams = el("a", "btn teams-btn");
  teams.href = "https://teams.microsoft.com/share?" + new URLSearchParams({
    href: joinLink,
    msgText: `Join our Study Saga class "${d.className}": open the link, or go to Classroom and type the code ${d.code}.`,
    preview: "true",
  });
  teams.target = "_blank";
  teams.rel = "noopener";
  teams.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="1" y="4" width="12" height="12" rx="2" fill="#5059c9"/><path d="M4 7.5h6M7 7.5V13" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle cx="15.5" cy="5.5" r="2.5" fill="#7b83eb"/><rect x="13" y="9" width="6" height="7" rx="2" fill="#7b83eb"/></svg><span>Share to Teams</span>`;
  const copyLink = el("button", "btn small-btn", "Copy join link");
  copyLink.type = "button";
  copyLink.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(joinLink); copyLink.textContent = "Link copied"; } catch { copyLink.textContent = joinLink; }
    setTimeout(() => { copyLink.textContent = "Copy join link"; }, 1800);
  });
  share.append(teams, copyLink);
  body.append(share);
  body.append(el("p", "muted small", "Students click the link (it fills in the code), or open Classroom, choose \"I'm a student\", and type the code."));

  if (d.sets.length > 1) {
    const pickRow = el("div", "dash-set-pick");
    const label = el("label", "label", "Showing results for");
    label.htmlFor = "dash-set";
    const pick = document.createElement("select");
    pick.id = "dash-set";
    pick.className = "test-select";
    for (const s of d.sets) pick.append(new Option(s.title, s.title, false, s.title === classUi.setTitle));
    pick.addEventListener("change", () => { classUi.setTitle = pick.value; renderDashboard(); });
    pickRow.append(label, pick);
    body.append(pickRow);
  }
  const setTitle = classUi.setTitle;
  const rows = d.students.map((s) => ({
    ...s,
    p: s.progress[setTitle] || null,
    attempts: (s.history || []).filter((h) => h.set === setTitle),
    misses: (s.missed || []).filter((m) => m.set === setTitle),
  }));
  const questions = d.trouble.filter((t) => t.set === setTitle);

  // A single student's page
  const student = classUi.student && rows.find((r) => r.id === classUi.student);
  if (student) {
    renderStudentDetail(body, student);
    return;
  }
  classUi.student = null;

  // Tabs
  const tabs = el("div", "switch dash-tabs");
  tabs.setAttribute("role", "tablist");
  for (const [id, label] of [["overview", "Overview"], ["students", `Students (${rows.length})`], ["questions", "Questions"], ["tasks", `Assignments (${(d.tasks || []).length})`]]) {
    const t = el("button", "tab", label);
    t.type = "button";
    t.setAttribute("role", "tab");
    t.setAttribute("aria-selected", String(classUi.tab === id));
    t.addEventListener("click", () => { classUi.tab = id; renderDashboard(); });
    tabs.append(t);
  }
  body.append(tabs);

  if (classUi.tab === "tasks") {
    renderTeacherTasks(body, d, mine);
  } else if (classUi.tab === "students") {
    renderStudentTable(body, rows, d, mine);
  } else if (classUi.tab === "questions") {
    body.append(el("p", "muted small", "Every question students have answered in the quiz and boss battle, hardest first. \"% wrong\" is out of all the times it was asked."));
    renderQuestionBars(body, questions, 100);
  } else {
    // Overview
    const played = rows.filter((r) => r.p);
    const quizScores = played.map((r) => r.p.quizBest).filter((v) => v != null);
    const stats = el("div", "stats dash-stats");
    [
      [String(d.students.length), "Students joined"],
      [String(played.length), `Played ${d.sets.length > 1 ? "this set" : "so far"}`],
      [quizScores.length ? `${Math.round(quizScores.reduce((a, b) => a + b, 0) / quizScores.length)}%` : "–", "Average best quiz"],
      [String(played.filter((r) => r.p.bossWins > 0).length), "Beat the boss"],
    ].forEach(([v, l]) => { const b = el("div"); b.append(el("strong", "", v), el("span", "", l)); stats.append(b); });
    body.append(stats);

    const charts = el("div", "dash-charts");
    // Activity: quiz and boss attempts per day, last 14 days
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const day = new Date();
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() - i);
      days.push(day);
    }
    const perDay = days.map((day) => {
      const next = day.getTime() + 86_400_000;
      const count = rows.reduce((n, r) => n + r.attempts.filter((h) => h.t >= day.getTime() && h.t < next).length, 0);
      const label = day.toLocaleDateString([], { month: "short", day: "numeric" });
      return { label, short: String(day.getDate()), value: count, tip: `${count} game${count === 1 ? "" : "s"} played` };
    });
    const activity = el("figure", "chart-card");
    activity.append(el("figcaption", "chart-title", "Games played, last 14 days"));
    activity.append(barChart(perDay, { name: "Games played per day" }));
    charts.append(activity);

    // Distribution of best quiz scores
    const buckets = [["Under 50%", 0, 49], ["50–69%", 50, 69], ["70–84%", 70, 84], ["85–100%", 85, 100]].map(([label, lo, hi]) => {
      const who = rows.filter((r) => r.p?.quizBest != null && r.p.quizBest >= lo && r.p.quizBest <= hi);
      return { label, short: label, value: who.length, tip: who.length ? who.map((r) => r.name).join(", ") : "No students" };
    });
    const dist = el("figure", "chart-card");
    dist.append(el("figcaption", "chart-title", "Students by best quiz score"));
    dist.append(barChart(buckets, { name: "Students by best quiz score", integer: true }));
    charts.append(dist);
    body.append(charts);

    const head = el("div", "section-head");
    head.append(el("h3", "sheet-sub", "Trouble spots"));
    if (questions.length > 5) {
      const all = el("button", "link-btn", "See all questions");
      all.type = "button";
      all.addEventListener("click", () => { classUi.tab = "questions"; renderDashboard(); });
      head.append(all);
    }
    body.append(head);
    renderQuestionBars(body, questions, 5);
  }

  if (classUi.tab !== "overview") {
    if (d.database === "test") body.append(el("p", "muted small test-note", "Test mode: this class only lives on this computer until the server restarts."));
    return;
  }

  // Assigned sets
  body.append(el("h3", "sheet-sub", "Assigned sets"));
  const setsBox = el("div", "class-sets");
  for (const s of d.sets) {
    const row = el("div", "class-set");
    row.append(el("strong", "", s.title), el("span", "muted small", `${s.cards.length} cards`));
    if (d.sets.length > 1) {
      const rm = el("button", "btn btn-quiet small-btn", "Unassign");
      rm.type = "button";
      rm.addEventListener("click", async () => {
        try { await classApi({ action: "removeSet", code: d.code, teacherKey: mine.key, setTitle: s.title }); } catch { /* ignore */ }
        openDashboard(d.code);
      });
      row.append(rm);
    }
    setsBox.append(row);
  }
  body.append(setsBox);
  const extra = savedSets().filter((s) => s.kind !== "class" && !d.sets.some((x) => x.title === s.title));
  if (extra.length) {
    const addRow = el("div", "cal-form-row");
    const pick = document.createElement("select");
    pick.className = "test-select";
    pick.setAttribute("aria-label", "Study set to assign");
    for (const s of extra) pick.append(new Option(s.title, s.title));
    const add = el("button", "btn small-btn", "Assign this set");
    add.type = "button";
    add.addEventListener("click", async () => {
      const set = extra.find((s) => s.title === pick.value);
      try {
        await classApi({ action: "addSet", code: d.code, teacherKey: mine.key, set: { title: set.title, cards: set.cards, quiz: set.quiz } });
        classUi.setTitle = set.title;
        fx.play("good");
      } catch (err) { alertLine(body, err.message); return; }
      openDashboard(d.code);
    });
    addRow.append(pick, add);
    body.append(addRow);
  }

  if (d.database === "test") {
    body.append(el("p", "muted small test-note", "Test mode: this class only lives on this computer until the server restarts. Connect the database when the site is online so students can join from their own devices."));
  }

  // Deleting a class removes it and all student names and results, for good.
  const danger = el("div", "danger-zone");
  const del = el("button", "btn btn-quiet small-btn", "Delete this class");
  del.type = "button";
  del.addEventListener("click", () => {
    danger.innerHTML = "";
    danger.append(el("p", "small", `Delete ${d.className}? Every student's name and results are deleted for good, and the code stops working.`));
    const row = el("div", "maker-row");
    const yes = el("button", "btn btn-danger small-btn", "Delete class");
    yes.type = "button";
    const no = el("button", "btn btn-quiet small-btn", "Keep it");
    no.type = "button";
    no.addEventListener("click", () => renderDashboard());
    yes.addEventListener("click", async () => {
      yes.disabled = true;
      try {
        const mine = (player.teaching || []).find((c) => c.code === d.code);
        await classApi({ action: "deleteClass", code: d.code, teacherKey: mine?.key });
        player.teaching = player.teaching.filter((c) => c.code !== d.code);
        savePlayer();
        classUi.dashboard = null;
        renderClassroom();
        ticketToastText(`Deleted ${d.className}.`);
      } catch (err) {
        yes.disabled = false;
        danger.append(el("p", "status error", err.message));
      }
    });
    row.append(yes, no);
    danger.append(row);
  });
  danger.append(del);
  body.append(danger);
}
function alertLine(body, text) {
  body.append(el("p", "status error", text));
}

async function renderClassroom() {
  const body = $("class-body");
  if (classUi.dashboard) { renderDashboard(); return; }
  body.innerHTML = "";
  body.append(roleSwitch());
  if (classUi.role === "teacher") renderTeacher(body);
  else await renderStudent(body);
}

// A join link like /?class=ABC123 opens Classroom with the code filled in.
function openJoinLink() {
  const params = new URLSearchParams(location.search);
  const code = (params.get("class") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  if (!code) return;
  history.replaceState(null, "", location.pathname);
  classUi.role = "student";
  classUi.dashboard = null;
  openSheet("classroom");
  setTimeout(() => {
    const input = $("class-code");
    if (!input) return;
    input.value = code;
    ($("class-me").value ? input.closest("form").querySelector("button[type=submit]") : $("class-me")).focus();
  }, 50);
}
openJoinLink();

$("open-class").addEventListener("click", async () => {
  openSheet("classroom");
  // A teacher coming back sees fresh numbers, not the ones from when they last looked.
  if (classUi.dashboard) { openDashboard(classUi.dashboard.code); return; }
  if ((player.classes || []).length) { await refreshStudentClasses(); if (!classUi.dashboard) renderClassroom(); }
});
flushClassQueue();

function openSheet(id) {
  const sheet = $(id);
  if (id === "shop") renderShop();
  if (id === "crew") renderCrew(true);
  if (id === "account") renderAccount();
  if (id === "settings") renderSettings();
  if (id === "plans" && typeof renderPlans === "function") renderPlans();
  if (id === "calendar") renderCalendar();
  if (id === "classroom") renderClassroom();
  if (sheet.showModal) sheet.showModal(); else sheet.setAttribute("open", "");
  markTab(id);
  fx.play("click");
}
$("open-shop").addEventListener("click", () => openSheet("shop"));
$("open-crew").addEventListener("click", () => openSheet("crew"));
$("open-settings").addEventListener("click", () => openSheet("settings"));
$("ticket-count").addEventListener("click", () => openSheet("shop"));


// The tab bar highlights the open panel if it's one of the tabs (Class), otherwise the
// screen you're on.
function markTab(sheetId) {
  const tabs = [...document.querySelectorAll(".tabbar .tab-btn")];
  if (sheetId && !tabs.some((b) => b.dataset.sheet === sheetId)) sheetId = null;
  tabs.forEach((b) => {
    // A set's games belong to Practice; making a set belongs to the Library.
    const page = { study: "games" }[currentPage] || currentPage;
    const on = sheetId ? b.dataset.sheet === sheetId : b.dataset.go === page;
    if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  });
  // Create has its own button in the header.
  if (currentPage === "create" && !sheetId) $("nav-create").setAttribute("aria-current", "page"); else $("nav-create").removeAttribute("aria-current");
}

document.querySelectorAll(".sheet").forEach((sheet) => {
  sheet.querySelector("[data-close]").addEventListener("click", () => sheet.close());
  sheet.addEventListener("click", (e) => { if (e.target === sheet) sheet.close(); }); // click outside to close
  sheet.addEventListener("close", () => { if (!document.querySelector("dialog[open]")) markTab(null); });
});
renderTickets();
flushScores();

/* ---------- Loading a set ---------- */
const KIND_LABELS = { example: "Example set", ai: "Study set", own: "Study set", lesson: "From your lesson" };
function loadSet(set, kind) {
  state.set = { ...set, quiz: set.quiz && set.quiz.length ? set.quiz : shuffle(cardQuestions(set.cards)).slice(0, 8) };
  state.order = set.cards.map((_, i) => i);
  state.index = 0;
  state.known.clear();
  state.learning.clear();
  state.deckAwarded = false;
  state.cardsFed = false;
  state.kind = kind; // first: whether the set can be edited or reported depends on it
  renderTerms();
  $("set-ready").hidden = true;
  $("view-cards").querySelector(".game-feedback")?.remove();
  state.classCode = set.classCode || null; // results from class sets go to the teacher
  $("set-title").textContent = set.title;
  // A plain line under the title says where the set came from and how big it is.
  const source = kind === "class" ? `From ${set.className || "your class"}` : KIND_LABELS[kind] || "Study set";
  const quizCount = (set.quiz || []).length;
  $("set-kind").textContent = `${source}, with ${set.cards.length} flashcards${quizCount ? ` and ${quizCount} quiz questions` : ""}`;
  $("set-edit").hidden = !canEditSet(kind, set);
  $("set-quick-status").textContent = "";
  if (typeof renderHome === "function" && currentPage === "home") renderHome();
  renderCard();
  startQuiz();
  newMatchRound();
  renderBossIntro();
}

/* ---------- Tabs ---------- */
document.querySelectorAll(".tab[data-view]").forEach((tab) => {
  tab.addEventListener("click", () => showView(tab.dataset.view));
});
// The big Play button: straight into a boss battle with the current set.
document.getElementById("hud-play")?.addEventListener("click", () => {
  goStudy("boss");
});

function showView(view) {
  if (!GAME_KINDS.includes(view)) view = "cards";
  safeSet("cram-last-game", view);
  document.querySelectorAll(".tab[data-view]").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.view === view)));
  GAME_KINDS.forEach((v) => { $("view-" + v).hidden = v !== view; });
  if (view !== "boss" && boss.active) renderBossIntro(); // leaving mid-fight ends the fight
  if (typeof arcadeShown === "function") arcadeShown(view); // The Tower (arcade.js)
}

/* ---------- Flashcards ---------- */
function renderCard(direction = 0) {
  const card = state.set.cards[state.order[state.index]];
  const fc = $("flashcard");
  fc.classList.remove("flipped");
  setText($("card-front"), card.front);
  setText($("card-back"), card.back);
  $("card-pos").textContent = `${state.index + 1} / ${state.order.length}`;
  $("known-count").textContent = state.known.size;
  $("learning-count").textContent = state.learning.size;
  if (direction) replay(fc, direction > 0 ? "enter-right" : "enter-left", 320);
  window.paintCardReport?.();
}
function moveCard(step) {
  state.index = (state.index + step + state.order.length) % state.order.length;
  renderCard(step);
}
function flipCard() {
  $("flashcard").classList.toggle("flipped");
  fx.play("flip");
}
function markCard(known) {
  logStudy();
  const id = state.order[state.index];
  (known ? state.learning : state.known).delete(id);
  (known ? state.known : state.learning).add(id);
  fx.play(known ? "good" : "click");
  replay($(known ? "known-btn" : "learning-btn"), "pulse", 400);
  replay($("tally"), "bump", 300);
  reportCardsSoon();
  if (known && state.known.size === state.order.length && !state.deckAwarded) {
    state.deckAwarded = true;
    confetti();
    fx.play("win");
    award(20, "for knowing every card", "cards");
  }
  // Every card sorted once: say what's left to learn and what to do next (practice.js).
  if (state.known.size + state.learning.size === state.order.length && !state.cardsFed && typeof gameFeedback === "function") {
    state.cardsFed = true;
    const questions = cardQuestions(state.set.cards);
    gameFeedback($("view-cards"), {
      game: "cards", right: state.known.size, total: state.order.length,
      extra: state.learning.size ? "These are the cards you marked as still learning." : "",
      missed: [...state.learning].map((i) => state.set.cards[i]).filter(Boolean).map((c) => {
        const q = questions.find((x) => x.question === c.front);
        return { prompt: c.front, answer: c.back, q: q ? fromQuiz(q) : null };
      }),
    });
  }
  moveCard(1);
}
$("flashcard").addEventListener("click", flipCard);
$("prev-card").addEventListener("click", () => moveCard(-1));
$("next-card").addEventListener("click", () => moveCard(1));
$("known-btn").addEventListener("click", () => markCard(true));
$("learning-btn").addEventListener("click", () => markCard(false));
$("shuffle-btn").addEventListener("click", () => {
  state.order = shuffle(state.order);
  state.index = 0;
  renderCard(1);
  fx.play("flip");
});
document.addEventListener("keydown", (e) => {
  if ($("view-cards").hidden || e.target.matches("textarea, input")) return;
  if (e.key === " ") { e.preventDefault(); flipCard(); }
  if (e.key === "ArrowRight") moveCard(1);
  if (e.key === "ArrowLeft") moveCard(-1);
});

/* ---------- Difficulty and questions for the games ----------
   Quiz, Boss battle and The Tower all ask from the same pool, built from the set:
   level 0  a flashcard with four answers to pick from
   level 1  the set's own quiz questions (answers shuffled, so position is no clue)
   level 2  type the term for a flashcard, or a reasoning question from practice
   level 3  the set's quiz questions with no options: type the one- or two-word answer
   Easy asks levels 0-1, Medium 1-2, Hard 2-3. "Adapts to you" starts where your recent
   games put you and moves a level up after two right in a row, down after a miss. */
const GAME_LEVELS = {
  auto: { name: "Adapts to you", min: 0, max: 3, desc: "Starts where your last games left off and gets harder as you get answers right." },
  easy: { name: "Easy", min: 0, max: 1, desc: "Multiple choice, with generous time." },
  medium: { name: "Medium", min: 1, max: 2, desc: "Some answers you have to type. Less time, and bosses hit back harder." },
  hard: { name: "Hard", min: 2, max: 3, desc: "Mostly typed answers and reasoning questions. Short timers, tougher bosses." },
};
const gameLevelPick = () => (GAME_LEVELS[safeGet("cram-game-level")] ? safeGet("cram-game-level") : "auto");
// How you've been doing on this set lately, 0 to 3 (a level). It only ever changes from real answers.
const skillKey = () => "cram-skill:" + state.set.title;
const gameSkill = () => { const n = Number(safeGet(skillKey())); return Number.isFinite(n) ? Math.max(0, Math.min(3, n)) : 1; };
function noteSkill(right, total, level) {
  if (!total) return;
  const pct = right / total;
  const was = gameSkill();
  const next = pct >= 0.85 ? Math.max(was, level) + 0.5 : pct < 0.55 ? Math.min(was, level) - 0.5 : was;
  safeSet(skillKey(), String(Math.max(0, Math.min(3, next))));
  scheduleSync();
}
// The level a game starts at, and the range it may move in.
function gameRange() {
  const pick = gameLevelPick(), r = GAME_LEVELS[pick];
  const start = pick === "auto" ? Math.round(gameSkill()) : r.min;
  return { pick, min: r.min, max: r.max, start: Math.max(r.min, Math.min(r.max, start)) };
}
// What a game changes with the level you're playing at (1 = easy ... 3 = hard).
function gameTuning(level = gameRange().start) {
  const pick = gameLevelPick();
  const tier = pick === "easy" ? 0 : pick === "medium" ? 1 : pick === "hard" ? 2 : level >= 3 ? 2 : level >= 2 ? 1 : 0;
  return [{ label: "Easy", time: 1.15, hp: 1, tickets: 1 }, { label: "Medium", time: 1, hp: 1.15, tickets: 1.25 }, { label: "Hard", time: 0.8, hp: 1.35, tickets: 1.6 }][tier];
}
// Short enough to type: one to three words, no punctuation to trip over.
const typeable = (text) => { const t = String(text || "").trim(); return t.length >= 2 && t.length <= 28 && t.split(/\s+/).length <= 3 && !/[,;:()"?]/.test(t); };
function gameQuestions() {
  const set = state.set;
  const out = [];
  const mix = (q) => { // shuffle the options so the right one isn't always in the same place
    const order = shuffle(q.options.map((_, n) => n));
    return { options: order.map((n) => q.options[n]), answer: order.indexOf(q.answer) };
  };
  // `src` is what a question was made from, so a mistake in it can be reported (report.js).
  for (const q of cardQuestions(set.cards)) out.push({ kind: "card", tier: 0, prompt: q.question, ...mix(q), explain: "", src: { kind: "card", c: set.cards.find((c) => c.front === q.question) || { front: q.question, back: q.options[q.answer] } } });
  for (const q of set.quiz.filter((x) => !x.fromCard)) {
    out.push({ kind: "quiz", tier: 1, prompt: q.question, ...mix(q), explain: q.explanation || "", src: { kind: "quiz", q } });
    const right = q.options[q.answer];
    // Only when the question stands on its own without the options ("Which of these..." doesn't).
    if (typeable(right) && !/which of|of these|of the following|below/i.test(q.question)) out.push({ kind: "type", tier: 3, typed: true, prompt: q.question, accept: [right], explain: q.explanation || "", src: { kind: "quiz", q } });
  }
  for (const c of set.cards) {
    // Not when the definition gives the term away by containing it.
    const gives = String(c.back).toLowerCase().includes(String(c.front).trim().toLowerCase());
    if (typeable(c.front) && String(c.back).length >= 8 && !gives) out.push({ kind: "type", tier: 2, typed: true, prompt: `Which term is this? “${c.back}”`, accept: [c.front], explain: `${c.front}: ${c.back}`, src: { kind: "card", c } });
    else if (typeable(c.back)) out.push({ kind: "type", tier: 2, typed: true, prompt: c.front, accept: [c.back], explain: `${c.front}: ${c.back}`, src: { kind: "card", c } });
  }
  for (const q of Array.isArray(set.bank) ? set.bank : []) {
    if (q.format === "mc" && ["thinking", "application"].includes(q.cat) && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.answer)) out.push({ kind: "hard", tier: 2, prompt: q.prompt, ...mix(q), explain: q.explanation || "", src: { kind: "practice", q } });
    if ((q.format === "short" || q.format === "blank") && Array.isArray(q.accept) && q.accept.length && typeable(q.accept[0])) out.push({ kind: "type", tier: 3, typed: true, prompt: q.prompt, accept: q.accept, explain: q.explanation || "", src: { kind: "practice", q } });
  }
  return shuffle(out);
}
// The right answer in words, and whether a response (an option number or typed text) is right.
const answerText = (q) => (q.typed ? q.accept[0] : q.options[q.answer]);
// What to answer to get a question right, and a response that's certainly wrong (used by the tests).
const rightResponse = (q) => (q.typed ? q.accept[0] : q.answer);
const wrongResponse = (q) => (q.typed ? "zzzz" : (q.answer + 1) % q.options.length);
function answerRight(q, response) {
  if (!q.typed) return response === q.answer;
  if (typeof response !== "string" || !response.trim() || typeof normal !== "function") return false;
  const mine = normal(response);
  const tight = (t) => t.replace(/\s+/g, "");
  return q.accept.some((a) => {
    const want = normal(a);
    if (want === mine || tight(want) === tight(mine) || tight(String(a).toLowerCase()) === tight(response.toLowerCase()) || nearMiss(want, mine)) return true;
    // A number with its unit ("2 A", "10 m/s") is also right as the number alone.
    const num = String(a).trim().match(/^(-?\d+(?:\.\d+)?)\s*[^\d\s].*$/);
    return Boolean(num) && tight(String(response)) === num[1];
  });
}
// The box for a typed answer. `submit(text)` is called once, on Enter or the button.
function typedBox(submit, id = "typed-answer") {
  const form = el("form", "typed");
  form.noValidate = true;
  const input = el("input", "text-input typed-input");
  input.id = id;
  input.type = "text";
  input.maxLength = 60;
  input.autocomplete = "off";
  input.autocapitalize = "none";
  input.spellcheck = false;
  input.enterKeyHint = "send";
  input.placeholder = "Type your answer";
  input.setAttribute("aria-label", "Your answer");
  const go = el("button", "btn btn-primary typed-go", "Answer");
  go.type = "submit";
  form.append(input, go);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (input.disabled || !input.value.trim()) { input.focus(); return; }
    input.disabled = true;
    go.disabled = true;
    submit(input.value);
  });
  return form;
}
// Every answer in a game is timed, so the result can say how fast you were (see matchReport in arcade.js).
function newTally() { return { times: [], streak: 0, best: 0, typed: 0, typedRight: 0, levels: [] }; }
function tallyAnswer(tally, q, right, ms) {
  tally.times.push({ ms: Math.max(0, Math.round(ms)), right });
  tally.streak = right ? tally.streak + 1 : 0;
  tally.best = Math.max(tally.best, tally.streak);
  if (q.typed) { tally.typed++; if (right) tally.typedRight++; }
  tally.levels.push(q.tier);
  if (typeof questEvent === "function") {
    if (right) questEvent("right");
    if (right && q.typed) questEvent("typed");
    if (tally.streak >= 2) questEvent("streak", tally.streak);
  }
}

/* ---------- Quiz ----------
   Ten questions (fewer if the set is small) at the level you chose. */
const quiz = { i: 0, score: 0, list: [] };
const QUIZ_LENGTH = 10;
function startQuiz() {
  const range = gameRange();
  const pool = gameQuestions().filter((q) => q.tier >= range.min && q.tier <= range.max);
  const all = pool.length >= 4 ? pool : gameQuestions().filter((q) => q.tier <= 1);
  Object.assign(quiz, { i: 0, score: 0, missed: [], picks: [], start: 0, range, level: range.start, pool: all, list: [], tally: newTally(), streak: 0, shownAt: 0, asked: new Set() });
  renderQuestion();
}
// The next question: the nearest level to where you are that hasn't been asked yet.
function nextQuizQuestion() {
  const fresh = quiz.pool.filter((q) => !quiz.asked.has(q.prompt + (q.typed ? "|t" : "")) && !quiz.list.some((x) => x.prompt === q.prompt));
  if (!fresh.length) return null;
  const nearest = Math.min(...fresh.map((q) => Math.abs(q.tier - quiz.level)));
  return fresh.find((q) => Math.abs(q.tier - quiz.level) === nearest);
}
const quizLength = () => Math.min(QUIZ_LENGTH, new Set(quiz.pool.map((q) => q.prompt)).size);

function renderQuestion() {
  const body = $("quiz-body");
  body.innerHTML = "";
  if (!quiz.pool.length) {
    body.innerHTML = '<p class="muted">This set has no quiz questions.</p>';
    return;
  }
  const total = quizLength();
  if (quiz.i >= total) return renderQuizResult();
  const q = quiz.list[quiz.i] || nextQuizQuestion();
  if (!q) return renderQuizResult();
  quiz.list[quiz.i] = q;
  quiz.asked.add(q.prompt + (q.typed ? "|t" : ""));
  const card = document.createElement("div");
  card.className = "quiz-card";
  card.innerHTML = `
    <div class="progress"><span style="width:${(quiz.i / total) * 100}%"></span></div>
    <div class="quiz-meta mono"><span>Question ${quiz.i + 1} of ${total}</span><span class="quiz-level"></span><span>Score ${quiz.score}</span></div>
    <p class="eyebrow quiz-kind"></p>
    <p class="quiz-q"></p>
    <div class="options"></div>
    <p class="feedback" aria-live="polite"></p>`;
  card.querySelector(".quiz-level").textContent = gameTuning(quiz.level).label;
  card.querySelector(".quiz-kind").textContent = q.typed ? "Type the answer" : q.kind === "hard" ? "Think it through" : q.kind === "card" ? "Which answer matches this?" : "";
  setText(card.querySelector(".quiz-q"), q.prompt);
  const opts = card.querySelector(".options");
  if (q.typed) {
    opts.classList.add("is-typed");
    opts.append(typedBox((text) => answer(text, card)));
  } else {
    q.options.forEach((text, n) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "option";
      b.id = `opt-${n}`;
      b.innerHTML = `<span class="letter">${"ABCD"[n]}</span><span></span>`;
      setText(b.lastChild, text);
      b.addEventListener("click", () => answer(n, card));
      opts.append(b);
    });
  }
  body.append(card);
  quiz.shownAt = performance.now();
  if (q.typed && quiz.i > 0) card.querySelector(".typed-input").focus({ preventScroll: true });
}

function answer(choice, card) {
  logStudy();
  const q = quiz.list[quiz.i];
  const right = answerRight(q, choice);
  tallyAnswer(quiz.tally, q, right, performance.now() - quiz.shownAt);
  card.querySelectorAll(".option").forEach((b, n) => {
    b.disabled = true;
    if (n === q.answer) b.classList.add("correct");
    else if (n === choice) b.classList.add("wrong");
  });
  card.querySelector(".typed-input")?.classList.add(right ? "is-right" : "is-wrong");
  if (!quiz.start) quiz.start = Date.now();
  if (right) quiz.score++;
  else { quiz.missed.push(q.prompt); quiz.picks.push({ q, choice }); }
  // Two right in a row moves up a level; a miss moves down one (inside the range you chose).
  quiz.streak = right ? quiz.streak + 1 : 0;
  if (right && quiz.streak >= 2) { quiz.level = Math.min(quiz.range.max, quiz.level + 1); quiz.streak = 0; }
  if (!right) quiz.level = Math.max(quiz.range.min, quiz.level - 1);
  fx.play(right ? "good" : "bad");
  if (!right) replay(card, "shake", 400);
  const fb = card.querySelector(".feedback");
  fb.innerHTML = `<strong class="${right ? "ok" : "no"}">${right ? "Correct." : "Not quite."}</strong> <span></span>`;
  setText(fb.lastChild, [q.typed && !right ? `The answer is ${answerText(q)}.` : "", q.explain].filter(Boolean).join(" "));
  card.querySelector(".quiz-meta span:last-child").textContent = `Score ${quiz.score}`;

  const next = document.createElement("button");
  next.type = "button";
  next.className = "btn btn-primary";
  next.textContent = quiz.i + 1 < quizLength() ? "Next question" : "See my score";
  next.addEventListener("click", () => { quiz.i++; renderQuestion(); });
  card.append(next);
  const report = window.reportGameQuestion?.(q);
  if (report) card.append(report);
  next.focus();
}

function renderQuizResult() {
  const total = quiz.list.length;
  const pct = total ? Math.round((quiz.score / total) * 100) : 0;
  const msg = pct === 100 ? "Perfect score." : pct >= 70 ? "Solid. Review the ones you missed." : "Go back to the flashcards, then try again.";
  const card = document.createElement("div");
  card.className = "quiz-card quiz-result";
  card.innerHTML = `<p class="eyebrow">Quiz complete</p><p class="score-big"><span>0</span> / ${total}</p><div class="result-bar"><span style="width:${pct}%"></span></div><p></p>`;
  card.lastChild.textContent = msg;
  countUp(card.querySelector(".score-big span"), quiz.score);
  if (pct === 100) { confetti(); fx.play("win"); }
  else fx.play(pct >= 70 ? "pair" : "lose");
  const tune = gameTuning(Math.round(quiz.tally.levels.reduce((a, b) => a + b, 0) / Math.max(1, quiz.tally.levels.length)));
  noteSkill(quiz.score, total, quiz.level);
  award(Math.round((quiz.score * 5 + (pct === 100 ? 20 : 0)) * tune.tickets), pct === 100 ? "for a perfect quiz" : "for your quiz answers", "quiz");
  reportToClass({ kind: "quiz", score: quiz.score, total, missed: quiz.missed, asked: quiz.list.map((q) => q.prompt) });
  const again = document.createElement("button");
  again.type = "button";
  again.className = "btn btn-primary";
  again.textContent = "Retake quiz";
  again.addEventListener("click", startQuiz);
  const row = el("div", "card-controls");
  row.append(again);
  if (pct < 100) {
    const study = el("button", "btn", "Study the flashcards");
    study.type = "button";
    study.addEventListener("click", () => showView("cards"));
    row.append(study);
  }
  card.append(row);
  const secs = quiz.start ? (Date.now() - quiz.start) / 1000 : 0;
  if (typeof matchReport === "function") matchReport(card, { game: "quiz", tally: quiz.tally, right: quiz.score, total, secs, level: tune.label });
  // What went wrong, why, and what to do next (practice.js).
  if (typeof gameFeedback === "function") {
    gameFeedback(card, {
      game: "quiz", right: quiz.score, total, secs,
      missed: quiz.picks.map(({ q, choice }) => ({ prompt: q.prompt, yours: q.typed ? String(choice) : q.options[choice], answer: answerText(q), why: q.explain, q: gameToPractice(q) })),
    });
  }
  $("quiz-body").append(card);
}
// A game question as a practice question, so what you missed can come back in Review mistakes.
function gameToPractice(q) {
  if (q.typed) return { cat: "knowledge", level: "medium", topic: null, format: "short", prompt: q.prompt, accept: q.accept, explanation: q.explain || "" };
  return typeof fromQuiz === "function" ? fromQuiz({ question: q.prompt, options: q.options, answer: q.answer, explanation: q.explain }) : null;
}

/* ---------- Match game ---------- */
const match = { timer: null, start: 0, penalty: 0, selected: null, left: 0, running: false };

function bestKey() { return "cram-best:" + state.set.title; }
function showBest() {
  const best = safeGet(bestKey());
  $("match-best").textContent = best ? `${Number(best).toFixed(1)}s` : "none yet";
}
function elapsed() { return (Date.now() - match.start) / 1000 + match.penalty; }

function newMatchRound() {
  clearInterval(match.timer);
  Object.assign(match, { timer: null, penalty: 0, selected: null, running: false, mixed: new Set() });
  $("view-match").querySelector(".game-feedback")?.remove();
  $("match-time").textContent = "0.0s";
  $("match-done").hidden = true;
  showBest();

  const pairs = shuffle(state.set.cards).slice(0, 6);
  match.pairs = pairs;
  match.left = pairs.length;
  const tiles = shuffle(pairs.flatMap((c, i) => [
    { pair: i, text: c.front, kind: "term" },
    { pair: i, text: c.back, kind: "def" },
  ]));
  const grid = $("match-grid");
  grid.innerHTML = "";
  tiles.forEach((t, n) => {
    const b = document.createElement("button");
    b.type = "button";
    b.id = `tile-${n}`;
    b.className = `tile ${t.kind}`;
    b.textContent = t.text;
    b.dataset.pair = t.pair;
    b.addEventListener("click", () => pickTile(b));
    grid.append(b);
  });
}

function pickTile(tile) {
  if (!match.running) {
    match.running = true;
    match.start = Date.now();
    match.timer = setInterval(() => { $("match-time").textContent = `${elapsed().toFixed(1)}s`; }, 100);
  }
  if (match.selected === tile) { tile.classList.remove("selected"); match.selected = null; return; }
  if (!match.selected) { tile.classList.add("selected"); match.selected = tile; fx.play("click"); return; }

  const first = match.selected;
  match.selected = null;
  first.classList.remove("selected");
  const isPair = first.dataset.pair === tile.dataset.pair && first.className !== tile.className;
  if (isPair) {
    first.classList.add("gone");
    tile.classList.add("gone");
    fx.play("pair");
    logStudy();
    if (--match.left === 0) finishMatch();
  } else {
    match.penalty += 2;
    match.mixed.add(Number(first.dataset.pair)).add(Number(tile.dataset.pair));
    fx.play("bad");
    [first, tile].forEach((t) => {
      t.classList.add("miss");
      setTimeout(() => t.classList.remove("miss"), 450);
    });
  }
}

function finishMatch() {
  clearInterval(match.timer);
  match.running = false;
  const time = elapsed();
  $("match-time").textContent = `${time.toFixed(1)}s`;
  const best = Number(safeGet(bestKey()));
  const isRecord = !best || time < best;
  if (isRecord) safeSet(bestKey(), String(time));
  showBest();
  const done = $("match-done");
  done.textContent = isRecord ? `New best: ${time.toFixed(1)} seconds!` : `Done in ${time.toFixed(1)} seconds.`;
  done.hidden = false;
  replay(done, "pop", 500);
  if (isRecord) { confetti(); fx.play("win"); } else fx.play("good");
  award(15 + (isRecord ? 25 : 0), isRecord ? "for a new match record" : "for finishing the match", "match");
  // Which pairs got mixed up, and what to do about them (practice.js).
  if (typeof gameFeedback === "function") {
    const questions = cardQuestions(state.set.cards);
    const wrongPicks = Math.round(match.penalty / 2);
    gameFeedback($("view-match"), {
      game: "match", right: match.pairs.length, total: match.pairs.length + wrongPicks, secs: time,
      extra: wrongPicks ? `${wrongPicks} wrong ${wrongPicks === 1 ? "pick" : "picks"} added ${wrongPicks * 2} seconds.` : "No wrong picks.",
      missed: [...match.mixed].map((i) => match.pairs[i]).filter(Boolean).map((c) => {
        const q = questions.find((x) => x.question === c.front);
        return { prompt: c.front, answer: c.back, why: "You paired this one with the wrong tile at least once.", q: q ? fromQuiz(q) : null };
      }),
    });
  }
}
$("match-restart").addEventListener("click", newMatchRound);

/* ---------- Boss battle ----------
   The study set becomes a boss. Four bosses are defined here and eight more in bosses.js;
   a fight picks one at random, or you choose from the roster.
   Each is beaten a different way:
   - The Final Exam: right answers hit, fast ones crit; it gets enraged at half health.
   - The Deadline: one clock for the whole fight. Right answers charge energy and you
     choose the attack: cheap jabs now, or save up for a Brain Blast.
   - The Ironclad Proctor: a 3-layer shield. Three right in a row breaks it, then it takes
     double damage for 3 hits. One wrong answer and the shield is back.
   - The Homework Hydra: each right answer chops a head off, each wrong one grows a new one.
   Missed questions come back a few turns later, so every fight is also practice. */
// Every boss is drawn with the same parts, so the fight can animate them the same way:
// .b-aura (glow behind), .b-arm (swings on attack), .brows, .eye/.pupil (blink, glow in the
// last phase), and three mouths (.m-idle, .m-roar when attacking or enraged, .m-hurt when hit).
const BOSS_ART = {
  exam: `
<svg viewBox="0 0 200 220" aria-hidden="true">
  <circle class="b-aura" cx="100" cy="112" r="96"/>
  <g class="b-arm b-arm-l"><path class="limb" d="M42 112 C18 108 10 128 20 146"/><g transform="rotate(-20 18 166)"><rect class="pen" x="11" y="140" width="14" height="44" rx="4"/><path class="pen-tip" d="M11 184 h14 l-7 14 z"/><rect class="pen-cap" x="11" y="140" width="14" height="10" rx="3"/></g></g>
  <g class="b-arm b-arm-r"><path class="limb" d="M158 112 C182 108 190 128 180 146"/><rect class="stamp-h" x="172" y="140" width="14" height="22" rx="4"/><rect class="stamp-b" x="162" y="160" width="34" height="14" rx="3"/></g>
  <g class="b-body">
    <path class="paper" d="M40 20 H138 L164 46 V188 L150 200 L136 188 L122 200 L108 188 L94 200 L80 188 L66 200 L52 188 L40 200 Z"/>
    <path class="fold" d="M138 20 V46 H164 Z"/>
    <g transform="rotate(-14 68 54)"><circle class="grade-ring" cx="68" cy="54" r="18"/><text class="grade" x="68" y="63" text-anchor="middle">F</text></g>
    <path class="rule" d="M98 44 H128 M98 56 H120"/>
    <g class="brows"><path class="brow brow-l" d="M56 86 L90 98"/><path class="brow brow-r" d="M144 86 L110 98"/></g>
    <ellipse class="eye" cx="76" cy="112" rx="11" ry="12"/><ellipse class="eye" cx="124" cy="112" rx="11" ry="12"/>
    <circle class="pupil" cx="79" cy="114" r="4.5"/><circle class="pupil" cx="121" cy="114" r="4.5"/>
    <g class="mouth m-idle"><path class="maw" d="M66 144 H134 L124 166 H76 Z"/><path class="teeth" d="M74 144 l5 9 l5 -9 z M95 144 l5 9 l5 -9 z M116 144 l5 9 l5 -9 z"/></g>
    <g class="mouth m-roar"><path class="maw" d="M60 138 H140 L130 180 H70 Z"/><path class="teeth" d="M68 138 l6 12 l6 -12 z M94 138 l6 12 l6 -12 z M120 138 l6 12 l6 -12 z M82 180 l6 -10 l6 10 z M106 180 l6 -10 l6 10 z"/></g>
    <g class="mouth m-hurt"><ellipse class="maw" cx="100" cy="156" rx="15" ry="11"/></g>
  </g>
</svg>`,
  clock: `
<svg viewBox="0 0 200 220" aria-hidden="true">
  <circle class="b-aura" cx="100" cy="122" r="98"/>
  <path class="limb" d="M62 190 L46 212 M138 190 L154 212"/>
  <g class="b-arm b-arm-l"><circle class="bell" cx="52" cy="42" r="24"/><path class="bell-shine" d="M38 34 a16 16 0 0 1 12 -10"/></g>
  <g class="b-arm b-arm-r"><circle class="bell" cx="148" cy="42" r="24"/><path class="bell-shine" d="M134 34 a16 16 0 0 1 12 -10"/></g>
  <g class="hammer"><path class="limb" d="M100 46 V20"/><circle class="bell" cx="100" cy="16" r="8"/></g>
  <g class="b-body">
    <circle class="rim" cx="100" cy="122" r="82"/>
    <circle class="paper" cx="100" cy="122" r="70"/>
    <path class="rule" d="M100 58 V68 M100 176 V186 M36 122 H46 M154 122 H164 M55 77 l7 7 M145 77 l-7 7 M55 167 l7 -7 M145 167 l-7 -7"/>
    <g class="hands"><path class="hand hand-min" d="M100 122 V72"/><path class="hand hand-hr" d="M100 122 L128 138"/><circle class="hand-pin" cx="100" cy="122" r="5"/></g>
    <g class="brows"><path class="brow brow-l" d="M58 90 L88 100"/><path class="brow brow-r" d="M142 90 L112 100"/></g>
    <ellipse class="eye" cx="76" cy="112" rx="10" ry="11"/><ellipse class="eye" cx="124" cy="112" rx="10" ry="11"/>
    <circle class="pupil" cx="78" cy="114" r="4.5"/><circle class="pupil" cx="122" cy="114" r="4.5"/>
    <g class="mouth m-idle"><path class="maw" d="M74 158 Q100 144 126 158 L120 166 Q100 156 80 166 Z"/></g>
    <g class="mouth m-roar"><path class="maw" d="M70 150 Q100 140 130 150 L122 176 Q100 184 78 176 Z"/><path class="teeth" d="M78 151 l6 10 l6 -10 z M95 148 l5 10 l5 -10 z M110 151 l6 10 l6 -10 z"/></g>
    <g class="mouth m-hurt"><ellipse class="maw" cx="100" cy="160" rx="13" ry="10"/></g>
  </g>
</svg>`,
  shield: `
<svg viewBox="0 0 200 220" aria-hidden="true">
  <circle class="b-aura" cx="100" cy="118" r="96"/>
  <path class="plume" d="M100 6 C132 10 150 30 144 56 C130 40 114 34 100 38 Z"/>
  <g class="b-arm b-arm-r"><path class="limb" d="M150 132 C176 128 184 110 180 92"/><rect class="ruler" x="172" y="24" width="14" height="78" rx="2"/><path class="ruler-marks" d="M172 36 h6 M172 48 h9 M172 60 h6 M172 72 h9 M172 84 h6"/><rect class="hilt" x="164" y="100" width="30" height="8" rx="3"/></g>
  <g class="b-body">
    <path class="metal" d="M34 150 C34 128 60 122 100 122 C140 122 166 128 166 150 V206 H34 Z"/>
    <path class="metal-dark" d="M70 150 H130 L122 206 H78 Z"/>
    <path class="metal" d="M46 84 C46 34 154 34 154 84 V122 C154 140 46 140 46 122 Z"/>
    <path class="rule" d="M100 44 V72"/>
    <rect class="visor" x="60" y="78" width="80" height="24" rx="10"/>
    <g class="brows"><path class="brow brow-l" d="M62 74 L90 80"/><path class="brow brow-r" d="M138 74 L110 80"/></g>
    <circle class="eye" cx="82" cy="90" r="6"/><circle class="eye" cx="118" cy="90" r="6"/>
    <circle class="pupil" cx="82" cy="90" r="2.4"/><circle class="pupil" cx="118" cy="90" r="2.4"/>
    <g class="mouth m-idle"><path class="grille" d="M78 112 V128 M89 112 V130 M100 112 V131 M111 112 V130 M122 112 V128"/></g>
    <g class="mouth m-roar"><path class="maw" d="M72 110 H128 L122 134 H78 Z"/><path class="teeth" d="M78 110 l5 9 l5 -9 z M95 110 l5 9 l5 -9 z M112 110 l5 9 l5 -9 z"/></g>
    <g class="mouth m-hurt"><path class="grille" d="M78 114 l5 12 M89 112 l-3 16 M100 112 l4 16 M111 112 l-4 16 M122 114 l-5 12"/></g>
  </g>
  <g class="b-arm b-arm-l"><path class="shield-art" d="M14 110 H90 V158 C90 190 54 208 52 210 C50 208 14 190 14 158 Z"/><path class="shield-trim" d="M24 120 H80 V158 C80 182 54 196 52 198 C50 196 24 182 24 158 Z"/><text class="grade" x="52" y="166" text-anchor="middle">A+</text></g>
</svg>`,
};

// The Homework Hydra is drawn from its head count, so heads really come off and grow back.
// Nine fixed places, filled from the middle outwards: a chopped head leaves its own place.
const HYDRA_SLOTS = [[0, 96], [-24, 90], [24, 90], [-46, 82], [46, 82], [-66, 70], [66, 70], [-82, 56], [82, 56]];
function hydraHead(slot) {
  const [deg, len] = HYDRA_SLOTS[slot];
  const a = (deg * Math.PI) / 180;
  const bx = 100 + deg * 0.22, by = 168;
  const hx = bx + Math.sin(a) * len, hy = by - Math.cos(a) * len;
  const cx = (bx + hx) / 2 - Math.cos(a) * 16 * (slot % 2 ? -1 : 1), cy = (by + hy) / 2 - Math.sin(a) * 10;
  const r = (n) => n.toFixed(1);
  return `<g class="hy-head" data-slot="${slot}" style="--hx:${r(hx)}px;--hy:${r(hy)}px">
    <path class="neck-out" d="M${r(bx)} ${by} Q${r(cx)} ${r(cy)} ${r(hx)} ${r(hy)}"/><path class="neck" d="M${r(bx)} ${by} Q${r(cx)} ${r(cy)} ${r(hx)} ${r(hy)}"/>
    <g transform="translate(${r(hx)} ${r(hy)}) rotate(${r(deg * 0.55)}) scale(1.22)">
      <ellipse class="scales" cx="0" cy="-4" rx="17" ry="13"/>
      <path class="brow" d="M-12 -12 L-3 -8 M12 -12 L3 -8"/>
      <circle class="eye" cx="-6" cy="-5" r="3.6"/><circle class="eye" cx="6" cy="-5" r="3.6"/>
      <path class="teeth" d="M-9 5 l3 5 l3 -5 l3 5 l3 -5 l3 5 l3 -5 z"/>
    </g></g>`;
}
function hydraArt(heads) {
  return `<svg viewBox="0 0 200 220" aria-hidden="true">
  <circle class="b-aura" cx="100" cy="130" r="98"/>
  <g class="hy-heads">${Array.from({ length: heads }, (_, i) => hydraHead(i)).join("")}</g>
  <g class="b-body"><path class="scales" d="M44 214 C36 176 56 152 100 152 C144 152 164 176 156 214 Z"/><path class="belly" d="M74 214 C72 190 82 176 100 176 C118 176 128 190 126 214 Z"/><path class="rule" d="M82 190 H118 M80 202 H120"/></g>
</svg>`;
}
const bossArt = (type, heads = 3) => (type === "hydra" ? hydraArt(heads) : BOSS_ART[type] || BOSS_ART.exam);

// The player's fighter: a student with a pencil for a sword.
const HERO_ART = `
<svg viewBox="0 0 120 150" aria-hidden="true">
  <g class="h-sword"><rect class="pencil" x="78" y="20" width="11" height="62" rx="2"/><path class="pencil-tip" d="M78 20 h11 l-5.5 -15 z"/><path class="pencil-lead" d="M81.6 10 h3.8 l-1.9 -5 z"/><rect class="pencil-end" x="78" y="76" width="11" height="9" rx="2"/></g>
  <rect class="h-pack" x="22" y="70" width="22" height="36" rx="8"/>
  <path class="h-leg" d="M48 114 V138 M68 114 V138"/><path class="h-shoe" d="M40 138 h14 v8 h-18 z M62 138 h14 l4 8 h-18 z"/>
  <path class="h-body" d="M36 76 C36 66 46 62 58 62 C70 62 80 66 80 76 V112 C80 118 36 118 36 112 Z"/>
  <path class="h-arm" d="M74 82 C84 84 88 86 86 92"/>
  <circle class="h-head" cx="58" cy="40" r="24"/>
  <path class="h-hair" d="M34 38 C32 16 56 10 70 16 C82 20 86 32 82 40 C74 30 60 26 46 30 C40 32 36 36 34 38 Z"/>
  <path class="h-band" d="M35 34 C48 26 68 26 81 34 L80 40 C68 33 48 33 36 40 Z"/>
  <circle class="h-eye" cx="62" cy="44" r="3.4"/><circle class="h-eye" cx="74" cy="44" r="3.4"/>
  <path class="h-mouth" d="M62 54 Q68 58 74 54"/>
</svg>`;

// Where each fight happens. Layers from far to near: sky, backdrop, things that move, floor.
const BOSS_SCENES = {
  exam: `
<svg class="scene-art" viewBox="0 0 800 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <rect class="s-wall" width="800" height="360"/>
  <g class="s-windows"><path d="M90 250 V110 a50 50 0 0 1 100 0 V250 Z M350 250 V96 a50 50 0 0 1 100 0 V250 Z M610 250 V110 a50 50 0 0 1 100 0 V250 Z"/></g>
  <g class="s-beams"><path d="M90 250 L190 250 L330 360 L130 360 Z M350 250 L450 250 L500 360 L300 360 Z M610 250 L710 250 L670 360 L470 360 Z"/></g>
  <g class="s-bars"><path d="M140 60 V250 M90 160 H190 M400 46 V250 M350 150 H450 M660 60 V250 M610 160 H710"/></g>
  <g class="s-desks"><path d="M30 300 h90 v8 h-8 v40 h-8 v-40 h-58 v40 h-8 v-40 h-8 z M250 296 h90 v8 h-8 v44 h-8 v-44 h-58 v44 h-8 v-44 h-8 z M470 296 h90 v8 h-8 v44 h-8 v-44 h-58 v44 h-8 v-44 h-8 z M690 300 h90 v8 h-8 v40 h-8 v-40 h-58 v40 h-8 v-40 h-8 z"/></g>
</svg>`,
  clock: `
<svg class="scene-art" viewBox="0 0 800 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <rect class="s-wall" width="800" height="360"/>
  <circle class="s-dial" cx="560" cy="150" r="170"/><circle class="s-dial-in" cx="560" cy="150" r="130"/>
  <g class="s-gear g1"><circle cx="150" cy="120" r="78"/><circle class="s-hub" cx="150" cy="120" r="26"/></g>
  <g class="s-gear g2"><circle cx="286" cy="214" r="50"/><circle class="s-hub" cx="286" cy="214" r="16"/></g>
  <g class="s-gear g3"><circle cx="706" cy="300" r="64"/><circle class="s-hub" cx="706" cy="300" r="20"/></g>
  <g class="s-pendulum"><path d="M400 -10 V210"/><circle cx="400" cy="226" r="24"/></g>
</svg>`,
  shield: `
<svg class="scene-art" viewBox="0 0 800 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs><pattern id="bricks" width="64" height="32" patternUnits="userSpaceOnUse"><path class="s-mortar" d="M0 0 H64 M0 16 H64 M0 0 V16 M32 16 V32"/></pattern></defs>
  <rect class="s-wall" width="800" height="360"/><rect fill="url(#bricks)" width="800" height="360"/>
  <g class="s-pillars"><rect x="40" y="0" width="56" height="360"/><rect x="704" y="0" width="56" height="360"/><rect x="30" y="0" width="76" height="22"/><rect x="694" y="0" width="76" height="22"/></g>
  <g class="s-banner"><path d="M190 0 V190 L225 160 L260 190 V0 Z M540 0 V190 L575 160 L610 190 V0 Z"/></g>
  <g class="s-banner-mark"><text x="225" y="104" text-anchor="middle">A+</text><text x="575" y="104" text-anchor="middle">A+</text></g>
  <g class="s-torch"><rect x="62" y="150" width="12" height="46" rx="3"/><rect x="726" y="150" width="12" height="46" rx="3"/></g>
  <g class="s-flame"><path d="M68 150 c-14 -18 4 -26 0 -44 c16 14 16 30 0 44 z M732 150 c-14 -18 4 -26 0 -44 c16 14 16 30 0 44 z"/></g>
</svg>`,
  hydra: `
<svg class="scene-art" viewBox="0 0 800 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <rect class="s-wall" width="800" height="360"/>
  <circle class="s-moon" cx="610" cy="80" r="46"/>
  <g class="s-trees"><path d="M60 360 C70 240 50 150 80 0 H130 C112 140 124 250 120 360 Z M690 360 C700 250 676 150 706 0 H760 C740 140 752 250 748 360 Z M300 360 C306 300 296 240 312 170 H334 C326 240 332 300 330 360 Z"/></g>
  <g class="s-vines"><path d="M0 0 C60 70 120 80 190 30 M190 0 C260 90 330 96 420 20 M420 0 C500 80 570 80 640 26 M640 0 C700 60 760 66 800 30"/></g>
  <g class="s-books"><path d="M20 316 h120 v16 h-120 z M32 300 h100 v16 h-100 z M44 284 h80 v16 h-80 z M650 320 h120 v16 h-120 z M664 304 h96 v16 h-96 z"/></g>
</svg>`,
};
// A few drifting things per scene (papers, dust, embers, fireflies). Placed by index so they
// look scattered without any randomness to re-run.
function sceneMotes(type, count = 10) {
  let html = "";
  for (let i = 0; i < count; i++) {
    const x = (i * 37 + 11) % 100, delay = -((i * 1.7) % 9).toFixed(1), dur = 7 + (i % 5) * 1.6, size = 0.7 + ((i * 3) % 5) * 0.15;
    html += `<i class="mote" style="--x:${x}%;--d:${delay}s;--t:${dur}s;--s:${size}"></i>`;
  }
  return `<div class="motes motes-${type}" aria-hidden="true">${html}</div>`;
}
function sceneMarkup(type) {
  return `<div class="scene" aria-hidden="true">${BOSS_SCENES[type]}${sceneMotes(type)}<div class="scene-floor"></div><div class="scene-vignette"></div></div>`;
}

const BOSS = { baseDamage: 100, hpPerQuestion: 140, maxQuestionsForHp: 12, hearts: 3,
               calmMs: 10000, enragedMs: 7000, critAbove: 0.65 };
// The Deadline's attacks: saving energy for bigger attacks does more damage per point.
const ATTACKS = [
  { id: "jab", name: "Jab", cost: 1, dmg: 60, key: "Q" },
  { id: "slam", name: "Slam", cost: 3, dmg: 220, key: "W" },
  { id: "blast", name: "Brain Blast", cost: 5, dmg: 450, key: "E" },
];
const CLOCK = { ms: 90_000, wrongPenaltyMs: 5000, quickMs: 4000, maxEnergy: 8, hpPerQuestion: 80 };
const SHIELD = { layers: 3, staggerHits: 3, damage: 2.2 };

const BOSS_TYPES = {
  exam: {
    fam: "exam",
    name: () => `The ${state.set.title} Final Exam`,
    tagline: "Hit hard and fast before it gets angry.",
    rules: [
      "Every right answer hits the boss. Answer fast for a <strong>critical hit</strong>.",
      "Get answers right in a row to build a <strong>combo</strong> for extra damage.",
      `A wrong answer or running out of time costs a heart. You have ${BOSS.hearts}.`,
      "At half health the boss gets <strong>enraged</strong> and the timer speeds up.",
    ],
  },
  clock: {
    fam: "clock",
    name: () => "The Deadline",
    tagline: "Beat it before the clock runs out.",
    rules: [
      `You have <strong>${CLOCK.ms / 1000} seconds</strong> for the whole fight. No hearts: time is your life.`,
      `Right answers charge <strong>energy</strong> (2 if you answer in under ${CLOCK.quickMs / 1000} seconds).`,
      "Spend energy on an attack: <strong>Jab</strong> (1), <strong>Slam</strong> (3) or <strong>Brain Blast</strong> (5). Saving up hits harder.",
      `A wrong answer takes ${CLOCK.wrongPenaltyMs / 1000} seconds off the clock.`,
    ],
  },
  shield: {
    fam: "shield",
    name: () => "The Ironclad Proctor",
    tagline: "Break the shield, then strike.",
    rules: [
      `It hides behind a <strong>${SHIELD.layers}-layer shield</strong>. Each right answer cracks one layer.`,
      `When the shield breaks, your next ${SHIELD.staggerHits} right answers do <strong>double damage</strong>.`,
      "A wrong answer puts the whole shield back up <strong>and</strong> costs a heart.",
      `You have ${BOSS.hearts} hearts. Streaks are everything.`,
    ],
  },
  hydra: {
    fam: "hydra",
    name: () => "The Homework Hydra",
    tagline: "Chop off every head. Don't let it grow more.",
    rules: [
      "Each right answer <strong>chops off a head</strong>. Every 3rd answer in a row chops two.",
      "Each wrong answer (or running out of time) <strong>grows a new head</strong> and costs a heart.",
      `Chop off every head to win. You have ${BOSS.hearts} hearts.`,
    ],
  },
};
const boss = { active: false, raf: 0, wait: 0, type: null, next: null };
// A boss's id picks its art, arena and lines. Its family picks the rules it fights by, and
// its own entry in BOSS_TYPES can add a twist on top (see bosses.js for the full roster).
const bossFam = (type) => BOSS_TYPES[type]?.fam || type;
const bossDef = (type = boss.type) => BOSS_TYPES[type] || BOSS_TYPES.exam;

function pickBoss(avoid) {
  // Only bosses your level has opened (bosses.js); the first four are always open.
  const types = Object.keys(BOSS_TYPES).filter((t) => t !== avoid && (typeof bossOpen !== "function" || bossOpen(t)));
  return types[Math.floor(Math.random() * types.length)] || "exam";
}
function bossKey(type = boss.type || "exam") {
  return type === "exam" ? "cram-boss:" + state.set.title : `cram-boss:${state.set.title}:${type}`;
}
function bossName(type = boss.type || "exam") { return BOSS_TYPES[type].name(); }

// Three levels of question. 0: match a flashcard to its answer. 1: the set's own quiz
// questions. 2: reasoning and applying questions, if practice has built some for this set.
function bossQuestions(type = boss.next) {
  const range = gameRange();
  const all = gameQuestions();
  // A boss that only takes typed answers asks those; any other asks from the level you chose.
  const typed = all.filter((q) => q.typed);
  if (bossDef(type).typedOnly && new Set(typed.map((q) => q.prompt)).size >= 4) return typed;
  const fit = all.filter((q) => q.tier >= range.min && q.tier <= range.max);
  return new Set(fit.map((q) => q.prompt)).size >= 4 ? fit : all.filter((q) => q.tier <= 1);
}
// The fight follows how you're doing. A question you missed comes back a few questions
// later, until you get it. Otherwise the next one is from the level you're at: two right in
// a row moves up a level, a miss moves down one.
function pickBossQuestion() {
  const due = boss.retry.findIndex((r) => r.at <= boss.round + 1);
  if (due >= 0) { const q = boss.retry.splice(due, 1)[0].q; q.back = true; return q; }
  let fresh = boss.pool.filter((q) => !boss.seen.has(q) && !boss.retry.some((r) => r.q === q));
  if (!fresh.length) {
    boss.seen.clear(); // every question has been asked: go round again
    fresh = boss.pool.filter((q) => q !== boss.q && !boss.retry.some((r) => r.q === q));
    if (!fresh.length) fresh = boss.pool;
  }
  const nearest = Math.min(...fresh.map((q) => Math.abs(q.tier - boss.level)));
  const q = fresh.find((x) => Math.abs(x.tier - boss.level) === nearest);
  boss.seen.add(q);
  q.back = false;
  return q;
}
// After a miss the fight stops until you've read the answer. Nothing counts down meanwhile.
function bossReview(q, last, then) {
  document.querySelector(".boss-review")?.remove();
  boss.paused = true;
  const box = el("div", "boss-review");
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "The answer to the question you missed");
  box.append(el("p", "br-label", "The answer"), el("p", "br-answer", answerText(q)));
  if (q.explain) box.append(el("p", "br-why", q.explain));
  box.append(el("p", "br-note", last ? "That was your last heart." : "This one comes back in a few questions, so you can get it right."));
  const go = el("button", "btn btn-primary", last ? "See how it went" : "Got it");
  go.type = "button";
  go.id = "boss-continue";
  go.addEventListener("click", () => {
    box.remove();
    boss.paused = false;
    boss.clockLast = performance.now();
    then();
  });
  box.append(go);
  document.querySelector("#arena .console-foot").before(box);
  bringIntoView(box);
  go.focus({ preventScroll: true });
}

// Question and answer text often carries plain-typed maths: h_i, d_{o}, x^2, v^{-1}. Those are shown as real
// subscripts and superscripts. Only a lone letter (or a bracket) takes a subscript, and only 1-2 characters
// or a braced group, so names like john_doe, course codes and file names are left exactly as they are.
const MATH_MARK = /(^|[^A-Za-z0-9_])([A-Za-z\u0391-\u03C9])_(\{[^{}]{1,16}\}|[A-Za-z0-9]{1,2})(?![A-Za-z0-9_])|([A-Za-z0-9)\]\u0391-\u03C9])\^(\{[^{}]{1,16}\}|[+\-−]?[0-9]{1,3}(?![0-9])|[A-Za-z](?![A-Za-z]))/g;
function setText(node, text) {
  const str = String(text ?? "");
  if (!/[_^]/.test(str)) { node.textContent = str; return node; }
  node.textContent = "";
  let last = 0;
  for (const m of str.matchAll(MATH_MARK)) {
    const sub = m[2] !== undefined;
    const lead = sub ? m[1] + m[2] : m[4];
    const raw = sub ? m[3] : m[5];
    node.append(str.slice(last, m.index) + lead);
    const mark = document.createElement(sub ? "sub" : "sup");
    mark.textContent = raw.replace(/^\{|\}$/g, "");
    node.append(mark);
    last = m.index + m[0].length;
  }
  node.append(str.slice(last));
  return node;
}
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) setText(node, text);
  return node;
}
// "Back to Bosses". Mid-fight it asks first, with the question's timer held while it does;
// leaving only ends this fight, and never touches wins or best times.
document.addEventListener("click", (e) => {
  if (!e.target.closest?.("#boss-back")) return;
  fx.play("flip");
  if (!boss.active || boss.answered === 0) return renderBossRoster();
  const held = performance.now(), wasLocked = boss.locked;
  boss.locked = true;
  boss.paused = true;
  const resume = () => {
    if (!boss.active) return;
    const gap = performance.now() - held;
    boss.qStart += gap; boss.clockLast = performance.now();
    boss.locked = wasLocked; boss.paused = false;
  };
  const d = $("session-ask");
  d.addEventListener("close", function once() { d.removeEventListener("close", once); if (boss.active) resume(); });
  askSession({ title: "Leave this fight?", text: "This fight will end and its progress is lost. Bosses you've already beaten and your best times stay as they are.", yes: "Leave the fight", no: "Keep fighting", onYes: () => renderBossRoster() });
});
function stopBoss() {
  cancelAnimationFrame(boss.raf);
  cancelAnimationFrame(boss.clockRaf);
  clearTimeout(boss.wait);
  boss.active = false;
}

// ----- The fight's presentation: who stands where, and what each boss says -----
const BOSS_FLAVOR = {
  exam: { place: "The Exam Hall", intro: "Pencils down? No. Pencils up.", taunts: ["Minus one.", "See me after class.", "Red ink for you."], phase2: "Now I'm marking hard.", phase3: "This WILL be on the test!", hurt: ["Hey!", "That was a trick question!"] },
  clock: { place: "The Clock Tower", intro: "Tick. Tock.", taunts: ["Late!", "Time's wasting.", "Tick tock."], phase2: "You're cutting it close.", phase3: "No. Not on time!", hurt: ["My gears!", "Ow, my springs!"] },
  shield: { place: "The Iron Keep", intro: "No talking. Eyes on your own paper.", taunts: ["Denied.", "Shield up.", "Not on my watch."], phase2: "Impossible. Recheck that.", phase3: "My armour!", hurt: ["A dent?!", "Unacceptable."] },
  hydra: { place: "The Overdue Swamp", intro: "So... much... homework.", taunts: ["Extra assignment!", "Two more pages.", "Due tomorrow."], phase2: "Stop chopping!", phase3: "Not the last one!", hurt: ["Hss!", "My head!"] },
};
const HEART_SVG = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21 C4 14.5 1 11 1 6.8 A5.8 5.8 0 0 1 12 4.2 A5.8 5.8 0 0 1 23 6.8 C23 11 20 14.5 12 21 Z"/></svg>';
const ATTACK_ICONS = {
  jab: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 20 L20 9 L26 15 L11 26 Z"/><path d="M20 9 L25 4 L30 10 L26 15"/><path d="M2 12 h7 M2 7 h10 M4 17 h4" class="ic-line"/></svg>',
  slam: '<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="9" y="3" width="14" height="13" rx="3"/><path d="M14 16 h4 v8 h-4 z"/><path d="M3 28 h26 M7 24 l-3 -3 M25 24 l3 -3 M16 24 v0" class="ic-line"/></svg>',
  blast: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 6 C10 4 6 8 7 13 C4 15 5 21 9 22 C11 26 15 26 16 24 C17 26 21 26 23 22 C27 21 28 15 25 13 C26 8 22 4 16 6 Z"/><path d="M16 6 V24 M11 12 h5 M16 17 h5" class="ic-line"/><path d="M16 1 v3 M3 5 l2 2 M29 5 l-2 2" class="ic-line"/></svg>',
};

/* ----- Boss battles are earned -----
   A set's bosses open once the student has finished one practice session on that set
   (quick or custom, five questions or more). Until then Boss battle is on show but locked.
   It is per set: practising Cell Biology does not open the bosses for Kinematics. */
const PRACTISED_KEY = "cram-practised", BOSS_NEEDS = 5;
const practisedSets = () => { try { const v = JSON.parse(safeGet(PRACTISED_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
function notePractised(titles) {
  const all = practisedSets();
  for (const t of titles || []) if (t && !all[t]) all[t] = Date.now();
  safeSet(PRACTISED_KEY, JSON.stringify(all));
  paintBossLock();
}
function bossUnlocked(set = state.set) {
  const title = set?.title;
  if (!title) return false;
  if (practisedSets()[title]) return true;
  // A session finished before this rule existed counts too.
  try { return JSON.parse(safeGet(STUDY_KEYS.results) || "[]").some((r) => r.mode === "practice" && (r.sets || [r.title]).includes(title) && (r.right || 0) + (r.partly || 0) + (r.wrong || 0) + (r.blank || 0) + (r.unmarked || 0) >= BOSS_NEEDS); } catch { return false; }
}
const LOCK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
// Every Boss battle button says whether it is open for the set in hand.
function paintBossLock() {
  const locked = !bossUnlocked(), title = state.set?.title || "this set";
  document.querySelectorAll('button[data-game="boss"], #tab-boss').forEach((b) => {
    b.classList.toggle("is-locked", locked);
    let badge = b.querySelector(".lock-badge");
    if (locked && !badge) { badge = el("span", "lock-badge"); badge.innerHTML = LOCK_SVG; badge.append(el("span", "", "Locked")); b.append(badge); }
    if (!locked && badge) badge.remove();
    const desc = b.querySelector(".game-card-text span"), play = b.querySelector(".game-play");
    if (desc) { desc.dataset.open ||= desc.textContent; desc.textContent = locked ? `Finish a practice session on ${title} to unlock its bosses.` : desc.dataset.open; }
    if (play) play.textContent = locked ? "How to unlock" : "Play";
    if (locked) b.setAttribute("aria-label", `Boss battle, locked. Finish a practice session on ${title} to unlock it.`); else b.removeAttribute("aria-label");
  });
}
function renderBossLocked() {
  stopBoss();
  const title = state.set?.title || "this set";
  const box = el("div", "boss-locked"), icon = el("span", "boss-locked-icon"), name = el("strong", "", title), text = el("p", "boss-locked-text");
  icon.innerHTML = LOCK_SVG;
  text.append("Bosses test what you've practised. Finish one practice session on ", name, ` first (${BOSS_NEEDS} questions or more). Quick practice and custom practice both count.`);
  const go = el("button", "btn btn-primary", "Start quick practice"), status = el("p", "status");
  go.type = "button"; go.id = "boss-unlock-go"; status.id = "boss-unlock-status"; status.setAttribute("role", "status");
  go.addEventListener("click", () => { fx.play("click"); quickPractice(state.set, { statusEl: status, button: go }); });
  const more = el("button", "link-btn", "Or build a custom practice");
  more.type = "button"; more.addEventListener("click", () => { goPage("practice"); $("custom-practice").scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" }); });
  box.append(icon, el("h3", "boss-locked-title", "Boss battle is locked"), text, go, status, more);
  $("boss-body").replaceChildren(box);
  paintBossLock();
}
function renderBossIntro(type) {
  if (!bossUnlocked()) return renderBossLocked();
  paintBossLock();
  stopBoss();
  boss.next = type || boss.next || pickBoss(safeGet("cram-last-boss"));
  // A boss above your level can't be opened: show the roster, which says what it needs.
  if (typeof bossOpen === "function" && !bossOpen(boss.next)) { boss.next = type ? null : pickBoss(); if (type) return renderBossRoster(); }
  const t = BOSS_TYPES[boss.next], flavor = BOSS_FLAVOR[boss.next];
  const body = $("boss-body");
  const best = Number(safeGet(bossKey(boss.next)));
  // A versus card set in the boss's own arena, then how to beat it.
  body.innerHTML = `
    <div class="boss-intro boss-${boss.next} fam-${bossFam(boss.next)}" data-phase="1">
      <div class="boss-nav"><button class="back-bosses" type="button" id="boss-back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Back to Bosses</button></div>
      <div class="battle intro-battle">
        ${sceneMarkup(boss.next)}
        <p class="place-tag"></p>
        <div class="fighters">
          <div class="fighter idle" id="hero">${HERO_ART}<span class="ground-shadow"></span></div>
          <p class="versus" aria-hidden="true">VS</p>
          <div class="boss-stage"><div class="boss-sprite idle entering" id="boss-sprite">${bossArt(boss.next)}</div><span class="ground-shadow"></span><p class="boss-say" id="boss-say" aria-hidden="true"></p></div>
        </div>
      </div>
      <div class="console intro-console">
        <div class="boss-who">
          <p class="boss-kicker">Boss battle</p>
          <h3 class="boss-title"></h3>
          <p class="boss-tagline"></p>
          <p class="boss-record">${best ? `Your best: <strong>${best.toFixed(1)} s</strong>` : "Not beaten yet on this set"}</p>
          <p class="boss-level">${typeof bossNeeds === "function" ? `Level ${bossNeeds(boss.next)} boss · ` : ""}Difficulty: <strong>${gameTuning().label}</strong>${gameLevelPick() === "auto" ? " (adapts to you)" : ""}</p>
          ${t.typedOnly && new Set(gameQuestions().filter((q) => q.typed).map((q) => q.prompt)).size < 4 ? '<p class="boss-level">This set doesn\'t have enough short answers to type, so this fight uses its usual questions.</p>' : ""}
          <p class="muted small boss-source">Questions from ${state.set.title.length > 40 ? "this set" : "<span class='set-ref'></span>"}</p>
        </div>
        <div class="boss-rules">
          <p class="label">How to beat it</p>
          <ul class="rules">${t.rules.map((r) => `<li>${r}</li>`).join("")}</ul>
          <p class="muted small">On a keyboard, press 1–4 to answer${bossFam(boss.next) === "clock" ? " and Q, W, E to attack" : ""}. Typed answers: press Enter.</p>
        </div>
      </div>
    </div>`;
  const ref = body.querySelector(".set-ref");
  if (ref) ref.textContent = state.set.title;
  body.querySelector(".boss-title").textContent = bossName(boss.next);
  body.querySelector(".boss-tagline").textContent = t.tagline;
  body.querySelector(".place-tag").textContent = flavor.place;
  setTimeout(() => bossSay(flavor.intro, 2600), 650);
  const row = el("div", "card-controls");
  const start = el("button", "btn btn-primary btn-fight", "Start the fight");
  start.type = "button";
  start.id = "boss-start";
  start.addEventListener("click", () => startBoss(boss.next));
  const other = el("button", "btn btn-quiet", "A different boss");
  other.type = "button";
  other.addEventListener("click", () => { fx.play("flip"); renderBossIntro(pickBoss(boss.next)); });
  const all = el("button", "btn btn-quiet", `All ${Object.keys(BOSS_TYPES).length} bosses`);
  all.type = "button";
  all.id = "boss-roster";
  all.addEventListener("click", () => { fx.play("flip"); renderBossRoster(); });
  row.append(start, other, all);
  body.querySelector(".intro-console").append(row);
}

function startBoss(type = boss.next || "exam") {
  if (!bossUnlocked()) return renderBossLocked();
  if (typeof bossOpen === "function" && !bossOpen(type)) return renderBossRoster();
  const pool = bossQuestions(type);
  const body = $("boss-body");
  const def = bossDef(type), fam = bossFam(type);
  const range = gameRange(), tune = gameTuning(range.start);
  const clockRules = { ...CLOCK, ...(def.clock || {}) };
  if (pool.length < 4) {
    body.innerHTML = '<p class="muted">This set is too small for a boss battle.</p>';
    return;
  }
  stopBoss();
  boss.next = type;
  safeSet("cram-last-boss", type);
  const n = Math.min(new Set(pool.map((q) => q.prompt)).size, BOSS.maxQuestionsForHp);
  const hearts = fam === "clock" ? 0 : def.hearts || BOSS.hearts;
  const tough = tune.hp * (def.hpScale || 1);
  const max = fam === "clock" ? Math.round((n * clockRules.hpPerQuestion * tough) / 10) * 10
    : fam === "hydra" ? Math.min(7, Math.max(3, Math.ceil(n / 3)) + (tune.label === "Hard" ? 1 : 0))
    : Math.round((n * BOSS.hpPerQuestion * tough) / 10) * 10;
  Object.assign(boss, {
    type, fam, def, range, tune, clock: clockRules, tally: newTally(), turn: null, crits: 0, biggest: 0, heartsLost: 0, stake: 1, twist: {},
    active: true, pool, qi: 0, max, hp: max, hearts, maxHearts: hearts, combo: 0, maxCombo: 0,
    right: 0, answered: 0, missed: new Map(), asked: new Set(), start: Date.now(), locked: false, enraged: false,
    // Following how it's going: the level of question, misses waiting to come back, and what was learned.
    level: range.start, retry: [], seen: new Set(), ease: 0, paused: false, first: new Set(), fixed: new Set(),
    heartUsed: false, frozen: false, fiftyUsed: false,
    // The Deadline
    energy: 0, clockLeft: clockRules.ms, clockLast: performance.now(), clockFrozenUntil: 0, attacks: 0,
    // The Ironclad Proctor
    shield: SHIELD.layers, stagger: 0,
    // The Homework Hydra
    headsMax: max + 3,
    // For the show only (never changes the rules): damage so far, the phase, and what's drawn.
    dealt: 0, chops: 0, max0: max, phase: 1, phaseSeen: 1, round: 0, shownHeads: fam === "hydra" ? max : 0, shownShield: SHIELD.layers,
  });
  const clock = fam === "clock";
  const timer = `<div class="timer${clock ? " clock-timer" : ""}${def.noTimer ? " no-timer" : ""}" id="timer"><span id="timer-fill"></span>${clock ? '<b id="clock-text"></b>' : ""}</div>`;
  body.innerHTML = `
    <div class="arena boss-${type} fam-${fam}" id="arena" data-phase="1" data-level="${tune.label.toLowerCase()}">
      <div class="boss-nav"><button class="back-bosses" type="button" id="boss-back"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>Back to Bosses</button></div>
      <div class="battle" id="battle">
        ${sceneMarkup(type)}
        <div class="bhud">
          <div class="hud-side hud-you">
            <span class="portrait" aria-hidden="true">${HERO_ART}</span>
            <div class="hud-info">
              <span class="hud-name" id="hud-you-name"></span><span class="hud-level" id="hud-level"></span>
              ${clock ? '<span class="hud-sub">Time is your life</span>' : '<span class="hearts" id="hearts"></span>'}
            </div>
          </div>
          <div class="hud-mid">
            ${clock ? timer : ""}
            <span class="round" id="boss-round"></span>
            <span class="combo mono" id="combo"></span>
          </div>
          <div class="hud-side hud-boss">
            <div class="hp-label"><strong class="boss-name"></strong><span class="phase-pips" id="boss-phase" aria-hidden="true"><i></i><i></i><i></i></span></div>
            <div class="hp-bar" role="progressbar" aria-label="${fam === "hydra" ? "Heads left" : "Boss health"}" aria-valuemin="0" aria-valuemax="${max}"><span class="hp-chip" id="boss-chip"></span><span class="hp-fill" id="boss-hp"></span></div>
            <div class="hp-under"><span class="boss-status" id="boss-status"></span><span class="mono" id="boss-hp-text"></span></div>
          </div>
        </div>
        ${clock ? '<span id="hearts" hidden></span>' : ""}
        <div class="fighters">
          <div class="fighter idle" id="hero">${HERO_ART}<span class="ground-shadow"></span></div>
          <div class="boss-stage">
            <div class="boss-sprite idle entering" id="boss-sprite">${bossArt(type, max)}</div>
            ${fam === "shield" ? '<div class="barrier" id="barrier" aria-hidden="true"><i></i><i></i><i></i></div>' : ""}
            <span class="ground-shadow"></span>
            <p class="boss-say" id="boss-say" aria-hidden="true"></p>
            <div class="dmg-layer" id="dmg-layer"></div>
          </div>
        </div>
        <div class="fx-layer" id="fx-layer" aria-hidden="true"></div>
        <p class="phase-banner" id="phase-banner" hidden></p>
        <p class="fight-call" id="fight-call" aria-hidden="true">Fight!</p>
      </div>
      <div class="console">
        ${clock ? "" : timer}
        <div class="mech" id="boss-mech"></div>
        <div class="q-panel">
          <p class="eyebrow" id="boss-kind"></p>
          <p class="quiz-q" id="boss-q"></p>
        </div>
        <div class="options" id="boss-options"></div>
        <div class="console-foot">
          <p class="feedback" id="boss-log" aria-live="polite"></p>
          <div class="powers" id="boss-powers"></div>
        </div>
      </div>
    </div>`;
  body.querySelector(".boss-name").textContent = bossName(type);
  $("hud-you-name").textContent = player.name || "You";
  $("hud-level").textContent = tune.label;
  def.start?.(boss);
  // The Start button sits below the arena, so bring the fight itself into view.
  bringIntoView($("arena"));
  setTimeout(() => $("boss-sprite")?.classList.remove("entering"), 700);
  setTimeout(() => $("fight-call")?.remove(), 1100);
  setTimeout(() => bossSay(BOSS_FLAVOR[type].intro), 500);
  fx.play("enrage");
  updateBossHud();
  if (fam === "clock") runClock();
  nextBossQuestion();
}

// Scrolls so the top of the fight sits just under the site's header, once the new screen has
// been laid out (measured in page coordinates, so nothing mid-animation throws it off).
function bringIntoView(node) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!node.isConnected) return;
    const header = document.querySelector(".topbar, header")?.getBoundingClientRect().height || 60;
    const top = node.getBoundingClientRect().top + scrollY - header - 10;
    if (Math.abs(top - scrollY) > 8) scrollTo({ top: Math.max(0, top) });
  }));
}

function banner(text) {
  const b = $("phase-banner");
  if (!b) return;
  b.textContent = text;
  b.hidden = false;
  replay(b, "pop", 500);
  clearTimeout(boss.bannerTimer);
  boss.bannerTimer = setTimeout(() => { if ($("phase-banner") === b) b.hidden = true; }, 1700);
}
// A short line from the boss, in a speech bubble (decoration: the log below carries the facts).
function bossSay(text, ms = 1700) {
  const b = $("boss-say");
  if (!b || !text) return;
  b.textContent = text;
  b.classList.add("show");
  clearTimeout(boss.sayTimer);
  boss.sayTimer = setTimeout(() => { if ($("boss-say") === b) b.classList.remove("show"); }, ms);
}
const pickLine = (lines) => lines[Math.floor(Math.random() * lines.length)];
// The boss's face follows the fight: hurt for a moment when hit, roaring while it attacks.
function bossMood(mood, ms = 520) {
  const sprite = $("boss-sprite");
  if (!sprite) return;
  sprite.dataset.mood = mood;
  clearTimeout(boss.moodTimer);
  boss.moodTimer = setTimeout(() => { if ($("boss-sprite") === sprite) delete sprite.dataset.mood; }, ms);
}
// Phases are for show: how hurt the boss is changes its look, the lighting and what it says.
// (The Final Exam's own rule, the faster timer at half health, is its phase 2.)
function bossPhaseNow() {
  const f = boss.hp / boss.max0;
  if (boss.fam === "exam" && !boss.def.noEnrage) return boss.enraged ? (f <= 0.2 ? 3 : 2) : 1;
  if (boss.fam === "hydra") return boss.hp <= 1 ? 3 : boss.hp <= Math.ceil(boss.max0 / 2) ? 2 : 1;
  return f <= 0.25 ? 3 : f <= 0.6 ? 2 : 1;
}
function updatePhase() {
  const arena = $("arena");
  if (!arena || boss.hp <= 0) return;
  const phase = bossPhaseNow();
  boss.phase = phase;
  arena.dataset.phase = String(phase);
  [...$("boss-phase").children].forEach((pip, i) => pip.classList.toggle("on", i < phase));
  if (phase > boss.phaseSeen) {
    boss.phaseSeen = phase;
    const flavor = BOSS_FLAVOR[boss.type];
    setTimeout(() => {
      if (!boss.active) return;
      banner(boss.fam === "exam" && !boss.def.noEnrage && phase === 2 ? "Enraged! The timer is faster" : phase === 3 ? "Final phase" : "Phase 2");
      bossSay(phase === 3 ? flavor.phase3 : flavor.phase2, 2200);
      replay($("battle"), "cam-heavy", 500);
      if (boss.fam !== "exam" || phase === 3) fx.play("phase");
    }, 380);
  }
}

function updateBossHud() {
  const pct = `${(boss.hp / boss.max) * 100}%`;
  $("boss-hp").style.width = pct;
  $("boss-chip").style.width = pct; // the pale "chip" bar lags behind, like in fighting games
  $("boss-hp-text").textContent = boss.fam === "hydra" ? `${boss.hp} ${boss.hp === 1 ? "head" : "heads"}` : `${boss.hp} / ${boss.max}`;
  $("boss-hp").parentElement.setAttribute("aria-valuenow", boss.hp);
  const hearts = $("hearts");
  while (hearts.children.length < boss.maxHearts) { const h = el("span", "heart"); h.innerHTML = HEART_SVG; hearts.append(h); }
  [...hearts.children].forEach((h, i) => {
    const alive = i < boss.hearts;
    if (alive && h.classList.contains("lost")) { h.classList.remove("lost"); replay(h, "pop", 500); }
    if (!alive && !h.classList.contains("lost")) h.classList.add("lost");
  });
  hearts.setAttribute("aria-label", `${boss.hearts} hearts left`);
  const combo = $("combo");
  const text = boss.combo >= 2 ? `Combo x${boss.combo}` : "";
  if (text && text !== combo.textContent) replay(combo, "bump", 300);
  combo.textContent = text;
  $("boss-round").textContent = boss.round ? `Question ${boss.round}` : "";
  // What state the boss is in, in words.
  const status = $("boss-status");
  const def0 = bossDef();
  const word = boss.fam === "exam" ? (boss.enraged ? "Enraged: faster timer" : "")
    : boss.fam === "shield" ? (boss.shield > 0 ? `Shield: ${boss.shield} of ${SHIELD.layers}` : `Exposed: double damage, ${boss.stagger} ${boss.stagger === 1 ? "hit" : "hits"} left`)
    : boss.fam === "clock" ? (boss.dealt ? `${boss.dealt} damage dealt` : "")
    : "";
  status.textContent = def0.status?.(boss) || word;
  status.classList.toggle("hot", (boss.fam === "exam" && boss.enraged) || (boss.fam === "shield" && boss.shield === 0));
  updatePhase();
  renderMech();
}

// The part of the screen that's different for each boss.
function renderMech() {
  const box = $("boss-mech");
  if (!box) return;
  bossDef().mech?.(box, boss);
  if (boss.fam === "clock") {
    if (!box.firstChild) {
      const meter = el("div", "energy");
      meter.setAttribute("role", "meter");
      meter.setAttribute("aria-label", "Energy");
      meter.setAttribute("aria-valuemin", "0");
      meter.setAttribute("aria-valuemax", String(boss.clock.maxEnergy));
      meter.append(el("span", "energy-label", "Energy"));
      const cells = el("span", "energy-cells");
      for (let i = 0; i < boss.clock.maxEnergy; i++) cells.append(el("i"));
      meter.append(cells, el("span", "energy-num mono"));
      const atk = el("div", "attacks");
      for (const a of ATTACKS) {
        const b = el("button", `attack attack-${a.id}`);
        b.type = "button";
        b.dataset.attack = a.id;
        const icon = el("span", "attack-icon");
        icon.innerHTML = ATTACK_ICONS[a.id];
        const cost = el("span", "attack-cost");
        cost.setAttribute("aria-hidden", "true");
        for (let i = 0; i < a.cost; i++) cost.append(el("i"));
        const words = el("span", "attack-words");
        words.append(el("strong", "", a.name), el("span", "attack-stat", `${a.cost} energy · ${a.dmg} dmg`));
        b.append(icon, words, cost, el("kbd", "", a.key));
        b.addEventListener("click", () => useAttack(a.id));
        atk.append(b);
      }
      box.append(meter, atk);
    }
    const meter = box.querySelector(".energy");
    meter.setAttribute("aria-valuenow", String(boss.energy));
    meter.classList.toggle("full", boss.energy >= boss.clock.maxEnergy);
    box.querySelector(".energy-num").textContent = `${boss.energy} / ${boss.clock.maxEnergy}`;
    [...box.querySelectorAll(".energy-cells i")].forEach((c, i) => {
      const on = i < boss.energy;
      if (on && !c.classList.contains("on")) replay(c, "charge", 450);
      c.classList.toggle("on", on);
    });
    box.querySelectorAll(".attack").forEach((b) => {
      const a = ATTACKS.find((x) => x.id === b.dataset.attack);
      const was = b.disabled;
      b.disabled = !boss.active || boss.energy < a.cost;
      if (was && !b.disabled) replay(b, "pop", 400); // just became affordable
    });
  } else if (boss.fam === "shield") {
    // The barrier in front of the Proctor: one ring per layer, cracking off as they break.
    const rings = $("barrier") ? [...$("barrier").children] : [];
    rings.forEach((ring, i) => {
      const up = i < boss.shield;
      if (!up && !ring.classList.contains("down")) replay(ring, "crack", 500);
      if (up && ring.classList.contains("down")) replay(ring, "raise", 500);
      ring.classList.toggle("down", !up);
    });
    $("boss-sprite").classList.toggle("exposed", boss.shield === 0 && boss.hp > 0);
    boss.shownShield = boss.shield;
  } else if (boss.fam === "hydra") {
    // Heads really come off and grow back: the drawing follows the count.
    const group = $("boss-sprite").querySelector(".hy-heads");
    if (group && boss.hp !== boss.shownHeads) {
      const have = boss.shownHeads;
      for (let slot = have - 1; slot >= boss.hp; slot--) {
        const head = group.querySelector(`[data-slot="${slot}"]:not(.chopped)`);
        if (!head) continue;
        head.classList.add("chopped");
        setTimeout(() => head.remove(), 650);
      }
      for (let slot = have; slot < Math.min(boss.hp, HYDRA_SLOTS.length); slot++) {
        group.querySelector(`[data-slot="${slot}"]`)?.remove(); // one still flying off this place
        group.insertAdjacentHTML("beforeend", hydraHead(slot));
        group.lastElementChild.classList.add("grown");
      }
      boss.shownHeads = boss.hp;
    }
  }
}

/* The Deadline's clock runs for the whole fight. */
function runClock() {
  const fill = $("timer-fill");
  const timer = $("timer");
  const label = $("clock-text");
  const tick = (now) => {
    if (!boss.active || boss.fam !== "clock") return;
    const dt = now - boss.clockLast;
    boss.clockLast = now;
    const frozen = now < boss.clockFrozenUntil;
    if (!frozen && !boss.paused) boss.clockLeft = Math.max(0, boss.clockLeft - dt);
    timer.classList.toggle("frozen", frozen);
    const frac = boss.clockLeft / boss.clock.ms;
    fill.style.width = `${Math.min(1, frac) * 100}%`;
    timer.classList.toggle("low", frac < 0.25);
    const secs = Math.ceil(boss.clockLeft / 1000);
    label.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
    if (boss.clockLeft <= 0) {
      boss.locked = true;
      $("boss-options")?.querySelectorAll(".option").forEach((b) => { b.disabled = true; });
      $("boss-log").textContent = "Time's up!";
      fx.play("hurt");
      bossStrike();
      boss.active = false;
      boss.wait = setTimeout(() => endBoss(false), 1200);
      return;
    }
    boss.clockRaf = requestAnimationFrame(tick);
  };
  cancelAnimationFrame(boss.clockRaf);
  boss.clockRaf = requestAnimationFrame(tick);
}

// ----- What a hit looks like -----
// The player's move: the fighter lunges (or leaps, or casts), an effect lands on the boss,
// the boss flinches and the camera kicks. `kind` picks the look; none of it changes damage.
const STRIKES = {
  slash: { hero: "strike", fx: "fx-slash", cam: "cam-hit", ms: 420 },
  crit: { hero: "leap", fx: "fx-crit", cam: "cam-heavy", ms: 620 },
  chop: { hero: "strike", fx: "fx-chop", cam: "cam-hit", ms: 420 },
  guard: { hero: "strike", fx: "fx-guard", cam: "cam-hit", ms: 420 },
  jab: { hero: "strike quick", fx: "fx-jab", cam: "cam-hit", ms: 300 },
  slam: { hero: "leap", fx: "fx-slam", cam: "cam-heavy", ms: 620 },
  blast: { hero: "cast", fx: "fx-blast", cam: "cam-blast", ms: 800 },
};
// Where something is inside the battle scene (its centre, in pixels).
function spot(node) {
  const b = $("battle").getBoundingClientRect(), r = node.getBoundingClientRect();
  return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2, w: r.width, h: r.height };
}
function heroStrike(kind) {
  const s = STRIKES[kind], hero = $("hero"), layer = $("fx-layer");
  if (!s || !hero || !layer) return;
  const at = spot($("boss-sprite").parentElement), from = spot(hero);
  hero.classList.remove("strike", "quick", "leap", "cast", "hurt");
  void hero.offsetWidth;
  hero.classList.add(...s.hero.split(" "));
  setTimeout(() => hero.classList.remove(...s.hero.split(" ")), s.ms + 80);
  const mark = el("span", `fx ${s.fx}`);
  mark.style.setProperty("--sz", `${Math.round(at.w)}px`);
  if (kind === "blast") {
    // A beam from the fighter to the boss.
    mark.style.left = `${from.x + from.w * 0.3}px`;
    mark.style.top = `${from.y - from.h * 0.1}px`;
    mark.style.width = `${Math.max(40, at.x - from.x - from.w * 0.3)}px`;
  } else {
    mark.style.left = `${at.x}px`;
    mark.style.top = `${kind === "slam" ? at.y + at.h * 0.42 : at.y}px`;
  }
  layer.append(mark);
  setTimeout(() => mark.remove(), 900);
  replay($("battle"), s.cam, 520);
  if (kind === "crit" || kind === "blast") { const b = $("battle"); b.classList.add("hitstop"); setTimeout(() => b.classList.remove("hitstop"), 90); }
  bossMood("hurt");
}
// The boss's move, when the player gets one wrong or runs out of time.
function bossStrike() {
  const hero = $("hero"), layer = $("fx-layer"), sprite = $("boss-sprite");
  if (!hero || !layer || !sprite) return;
  bossMood("roar", 700);
  replay(sprite, "lunging", 420);
  const at = spot(sprite.parentElement), to = spot(hero);
  const shot = el("span", `fx fx-shot shot-${boss.type}`);
  shot.style.left = `${at.x - at.w * 0.3}px`;
  shot.style.top = `${at.y}px`;
  shot.style.setProperty("--dx", `${Math.round(to.x - (at.x - at.w * 0.3))}px`);
  shot.style.setProperty("--dy", `${Math.round(to.y - at.y)}px`);
  layer.append(shot);
  setTimeout(() => shot.remove(), 700);
  setTimeout(() => { if ($("hero") === hero) replay(hero, "hurt", 520); }, 260);
  replay($("battle"), "hurt-flash", 620);
}

function useAttack(id) {
  if (!boss.active || boss.fam !== "clock") return;
  const a = ATTACKS.find((x) => x.id === id);
  if (!a || boss.energy < a.cost) return;
  boss.energy -= a.cost;
  boss.attacks++;
  boss.hp = Math.max(0, boss.hp - a.dmg);
  boss.dealt += a.dmg;
  const sprite = $("boss-sprite");
  const button = $("boss-mech").querySelector(`[data-attack="${id}"]`);
  if (button) replay(button, "fired", 350);
  heroStrike(id);
  // The number and the flinch land when the effect does (a beat later for the big ones).
  const land = id === "blast" ? 330 : id === "slam" ? 300 : 110;
  setTimeout(() => {
    if (!$("dmg-layer")) return;
    showDamage(a.dmg, a.cost >= 5);
    replay(sprite, "hit", 320);
    sparks($("dmg-layer"), 6 + a.cost * 3, a.cost >= 5 ? cssVar("--bad") : cssVar("--accent"));
  }, land);
  fx.play(id);
  if (boss.hp > 0 && a.cost >= 3) setTimeout(() => { if (boss.active) bossSay(pickLine(BOSS_FLAVOR.clock.hurt)); }, land + 150);
  updateBossHud();
  if (boss.hp === 0) {
    boss.active = false;
    cancelAnimationFrame(boss.raf);
    $("boss-options")?.querySelectorAll(".option").forEach((b) => { b.disabled = true; });
    $("boss-mech").querySelectorAll(".attack").forEach((b) => { b.disabled = true; });
    setTimeout(() => bossDefeated(sprite), land);
    boss.wait = setTimeout(() => endBoss(true), 1000 + land);
  }
}
// The boss goes down: a last flinch, then it breaks apart.
function bossDefeated(sprite) {
  if (!sprite) return;
  sprite.dataset.mood = "hurt";
  clearTimeout(boss.moodTimer);
  sprite.classList.add("defeated");
  pixelBreak(sprite);
  $("hero")?.classList.add("cheer");
  $("arena")?.classList.add("won");
  replay($("battle"), "cam-heavy", 500);
}

function nextBossQuestion() {
  if (!boss.active) return;
  const q = pickBossQuestion();
  boss.asked.add(q.prompt);
  boss.q = q;
  boss.locked = false;
  boss.frozen = false;
  boss.fiftyUsed = false;
  boss.round++;
  if (boss.fam !== "clock") $("timer").classList.remove("frozen");
  const eased = boss.ease > 0;
  // A boss's twist for this one question (an ambush, a breath of fire...), announced before it's asked.
  boss.turn = boss.def.turn?.(boss, q) || null;
  $("arena").dataset.turn = boss.turn?.cls || "";
  if (boss.turn?.label) banner(boss.turn.label);
  $("boss-kind").textContent = (boss.turn?.kind ? `${boss.turn.kind}. ` : "") + (q.back ? "Back again: you missed this one" : q.typed ? "Type the answer" : q.kind === "hard" ? "A harder one" : q.kind === "card" ? "Which answer matches this?" : "Question")
    + (eased && boss.fam !== "clock" ? ". Extra time on this one." : "");
  setText($("boss-q"), q.prompt);
  $("boss-round").textContent = `Question ${boss.round}`;
  $("boss-log").textContent = boss.fam === "clock" && boss.energy === 0 && boss.right === 0 ? "Answer to charge energy, then pick an attack." : "";
  const opts = $("boss-options");
  opts.innerHTML = "";
  opts.classList.toggle("is-typed", Boolean(q.typed));
  if (q.typed) {
    opts.append(typedBox((text) => bossAnswer(text), "boss-typed"));
    if (boss.round > 1 || matchMedia("(pointer: fine)").matches) opts.querySelector("input").focus({ preventScroll: true });
  } else q.options.forEach((text, n) => {
    const b = el("button", "option");
    b.type = "button";
    b.innerHTML = `<span class="letter">${n + 1}</span><span></span>`;
    setText(b.lastChild, text);
    b.style.setProperty("--i", n);
    b.addEventListener("click", () => bossAnswer(n));
    opts.append(b);
  });
  replay(opts.parentElement.querySelector(".q-panel"), "q-in", 320);
  boss.qStart = performance.now();
  renderPowers();
  if (boss.fam === "clock") return; // The Deadline uses one clock for the whole fight
  // Longer questions get a bit more reading time.
  const chars = q.prompt.length + (q.typed ? 130 : q.options.join("").length); // typing takes a few seconds longer
  // A miss buys more time on the next two questions; a run of three right tightens it a little.
  const pace = eased ? 1.3 : boss.combo >= 3 ? 0.85 : 1;
  if (eased) boss.ease--;
  boss.limit = ((boss.enraged ? BOSS.enragedMs : BOSS.calmMs) + Math.min(6000, chars * 30)) * pace * boss.tune.time * (boss.def.timeScale || 1) * (boss.turn?.time || 1);
  if (boss.def.noTimer) { $("timer-fill").style.width = "100%"; return; } // no clock on this one: think it through
  const fill = $("timer-fill");
  const timer = $("timer");
  const tick = (now) => {
    if (boss.paused) { boss.raf = requestAnimationFrame(tick); return; } // held while "Leave this fight?" is open
    const left = 1 - (now - boss.qStart) / boss.limit;
    fill.style.width = `${Math.max(0, left) * 100}%`;
    timer.classList.toggle("low", left < 0.3);
    if (left <= 0) return bossAnswer(-1);
    boss.raf = requestAnimationFrame(tick);
  };
  cancelAnimationFrame(boss.raf);
  boss.raf = requestAnimationFrame(tick);
}

/* Power-ups bought at the prize counter (the Deadline uses them on its clock). */
function timeLeft() {
  if (boss.fam === "clock") return Math.max(0, 1 - (performance.now() - boss.qStart) / boss.clock.quickMs);
  if (boss.def.noTimer) return 0;
  return boss.frozen ? boss.frozenLeft : Math.max(0, 1 - (performance.now() - boss.qStart) / boss.limit);
}
function renderPowers() {
  const box = $("boss-powers");
  if (!box) return;
  box.innerHTML = "";
  const inv = player.inventory;
  if (!inv.heart && !inv.freeze && !inv.fifty) return; // nothing to show until you buy some
  const clock = boss.fam === "clock";
  const ready = { heart: !boss.heartUsed, freeze: clock ? performance.now() >= boss.clockFrozenUntil : !boss.frozen && !boss.def.noTimer, fifty: !boss.fiftyUsed && !boss.q?.typed };
  const label = { heart: clock ? "+10 seconds" : null, freeze: clock ? "Freeze the clock" : null };
  for (const item of POWERUPS) {
    const b = el("button", `power power-${item.id}`);
    b.type = "button";
    b.append(el("span", "", label[item.id] || item.name), el("span", "power-count", String(inv[item.id] || 0)));
    b.disabled = !inv[item.id] || !ready[item.id] || boss.locked || !boss.active;
    b.addEventListener("click", () => usePower(item.id));
    box.append(b);
  }
}
function usePower(id) {
  if (!boss.active || boss.locked || !player.inventory[id]) return;
  const clock = boss.fam === "clock";
  if (id === "heart") {
    if (boss.heartUsed) return;
    boss.heartUsed = true;
    if (clock) {
      boss.clockLeft += 10_000;
      banner("+10 seconds");
    } else {
      boss.hearts++;
      boss.maxHearts = Math.max(boss.maxHearts, boss.hearts);
    }
    fx.play("good");
  } else if (id === "freeze") {
    if (clock) {
      if (performance.now() < boss.clockFrozenUntil) return;
      boss.clockFrozenUntil = performance.now() + 8000;
      banner("Clock frozen for 8 seconds");
      setTimeout(renderPowers, 8100);
    } else {
      if (boss.frozen) return;
      boss.frozenLeft = timeLeft();
      boss.frozen = true;
      cancelAnimationFrame(boss.raf);
      $("timer").classList.add("frozen");
    }
    fx.play("flip");
  } else if (id === "fifty") {
    if (boss.fiftyUsed || boss.q.typed) return;
    boss.fiftyUsed = true;
    const wrong = shuffle([0, 1, 2, 3].filter((n) => n !== boss.q.answer)).slice(0, 2);
    const buttons = $("boss-options").children;
    wrong.forEach((n) => { buttons[n].disabled = true; buttons[n].classList.add("removed"); });
    fx.play("click");
  }
  player.inventory[id]--;
  savePlayer();
  updateBossHud();
  renderPowers();
}

function showDamage(amount, crit, text) {
  // Critical hits get a comic-book "POW" burst: a halftone starburst behind the number.
  const pop = el("span", crit ? "dmg crit" : "dmg", text || (crit ? `CRIT ${amount}` : `-${amount}`));
  pop.style.left = `${35 + Math.random() * 30}%`;
  $("dmg-layer").append(pop);
  setTimeout(() => pop.remove(), 1000);
}

function bossAnswer(choice) {
  if (!boss.active || boss.locked) return;
  const timedOut = choice === -1;
  if (typeof choice === "number" && choice >= 0 && (boss.q.typed || $("boss-options").children[choice]?.disabled)) return; // removed by 50/50, or a number key on a typed question
  boss.locked = true;
  if (!timedOut) logStudy(); // a timeout isn't studying
  cancelAnimationFrame(boss.raf);
  renderPowers();
  const q = boss.q;
  const left = timeLeft();
  const correct = !timedOut && answerRight(q, choice);
  const turn = boss.turn || {};
  tallyAnswer(boss.tally, q, correct, performance.now() - boss.qStart);
  const typedInput = $("boss-typed");
  if (typedInput) { typedInput.disabled = true; typedInput.classList.add(correct ? "is-right" : "is-wrong"); typedInput.form.querySelector("button").disabled = true; }
  $("boss-options").querySelectorAll(".option").forEach((b, n) => {
    b.disabled = true;
    if (n === q.answer) b.classList.add("correct");
    else if (n === choice) b.classList.add("wrong");
  });
  boss.answered++;
  const log = $("boss-log");
  const sprite = $("boss-sprite");
  const say = (ok, head, rest = "") => {
    log.innerHTML = `<strong class="${ok ? "ok" : "no"}"></strong> <span></span>`;
    log.firstChild.textContent = head;
    log.lastChild.textContent = rest;
  };
  const win = () => {
    bossDefeated(sprite);
    boss.active = false;
    boss.wait = setTimeout(() => endBoss(true), 1000);
  };
  if (typeof choice === "number" && choice >= 0) $("boss-options").children[choice]?.classList.add("picked");

  if (correct) {
    boss.right++;
    boss.combo++;
    boss.maxCombo = Math.max(boss.maxCombo, boss.combo);
    if (boss.missed.has(q.prompt)) boss.fixed.add(q.prompt); else boss.first.add(q.prompt);
    if (boss.combo >= 2) boss.level = Math.min(boss.range.max, boss.level + 1);
    const twistSaid = boss.def.onRight?.(boss, { left, q, turn }) || "";
    // A streak is called out as it grows (3, 5, 8, then every 5), and the counter grows with it.
    const milestone = { 3: "3 in a row!", 5: "5 in a row! On fire", 8: "8 in a row! Unstoppable" }[boss.combo] || (boss.combo >= 10 && boss.combo % 5 === 0 ? `${boss.combo} in a row!` : "");
    if (milestone) setTimeout(() => { if (boss.active) { banner(milestone); fx.play("pair"); } }, 420);
    $("combo").dataset.heat = boss.combo >= 8 ? "3" : boss.combo >= 5 ? "2" : boss.combo >= 3 ? "1" : "0";
    const comboText = boss.combo >= 2 ? `Combo x${boss.combo}.` : "";

    if (boss.fam === "clock") {
      const quick = left > 0;
      const gain = Math.min(quick ? 2 : 1, boss.clock.maxEnergy - boss.energy);
      if (boss.clock.bonusMs) boss.clockLeft = Math.min(boss.clock.ms, boss.clockLeft + boss.clock.bonusMs);
      boss.energy += gain;
      fx.play(gain ? "charge" : "good");
      if (gain) replay($("hero"), "power-up", 450);
      say(true, gain ? `+${gain} energy${quick ? " (quick!)" : ""}` : "Energy full! Use an attack.", [boss.clock.bonusMs ? `+${boss.clock.bonusMs / 1000} seconds.` : "", twistSaid].filter(Boolean).join(" "));
      updateBossHud();
      boss.wait = setTimeout(nextBossQuestion, 450);
      return;
    }

    if (boss.fam === "hydra") {
      const chops = boss.combo % 3 === 0 ? 2 : 1;
      boss.hp = Math.max(0, boss.hp - chops);
      boss.chops += chops;
      heroStrike(chops > 1 ? "crit" : "chop");
      showDamage(chops, chops > 1, chops > 1 ? "DOUBLE CHOP" : "CHOP");
      replay(sprite, "hit", 320);
      sparks($("dmg-layer"), chops > 1 ? 16 : 9, cssVar("--accent"));
      fx.play(chops > 1 ? "crit" : "chop");
      say(true, chops > 1 ? "Two heads off!" : "Head chopped off!", comboText);
      updateBossHud();
      if (boss.hp === 0) return win();
      boss.wait = setTimeout(nextBossQuestion, 850);
      return;
    }

    if (boss.fam === "shield" && boss.shield > 0) {
      boss.shield--;
      heroStrike("guard");
      replay(sprite, "hit", 320);
      fx.play("guard");
      if (boss.shield === 0) {
        boss.stagger = SHIELD.staggerHits;
        banner("Shield broken! Double damage now");
        sparks($("dmg-layer"), 14, cssVar("--yellow"));
        fx.play("crit");
        say(true, "Shield broken!", `Your next ${SHIELD.staggerHits} right answers do double damage.`);
      } else {
        say(true, "Shield cracked!", `${boss.shield} ${boss.shield === 1 ? "layer" : "layers"} left.`);
      }
      updateBossHud();
      boss.wait = setTimeout(nextBossQuestion, 750);
      return;
    }

    // The Final Exam, or the Proctor with its shield down: a damage hit.
    const crit = left > BOSS.critAbove || Boolean(turn.crit);
    const comboBonus = 1 + Math.min(boss.combo - 1, 5) * 0.1;   // up to +50%
    const speedBonus = 1 + 0.5 * left;                           // up to +50%
    const mult = boss.fam === "shield" ? SHIELD.damage : (crit ? 1.5 : 1);
    const plain = Math.round(BOSS.baseDamage * speedBonus * comboBonus * mult * (turn.dmg || 1) * (q.typed ? 1.25 : 1));
    const dmg = Math.max(1, Math.round(boss.def.damage ? boss.def.damage(plain, boss, { left, q, turn, crit }) : plain));
    if (crit) boss.crits++;
    boss.biggest = Math.max(boss.biggest, dmg);
    boss.hp = Math.max(0, boss.hp - dmg);
    boss.dealt += dmg;
    heroStrike(crit || boss.fam === "shield" ? "crit" : "slash");
    showDamage(dmg, crit || boss.fam === "shield");
    replay(sprite, "hit", 320);
    sparks($("dmg-layer"), crit ? 16 : 9, crit ? cssVar("--bad") : cssVar("--accent"));
    fx.play(crit ? "crit" : "hit");
    say(true, turn.hit || (boss.fam === "shield" ? "Direct hit!" : crit ? "Critical hit!" : "Hit!"), `${dmg} damage. ${comboText} ${twistSaid}`.replace(/\s+/g, " ").trim());
    if (boss.fam === "shield") {
      boss.stagger--;
      if (boss.stagger === 0 && boss.hp > 0) {
        boss.shield = SHIELD.layers;
        banner("The shield is back up");
      }
    }
    updateBossHud();
    if (boss.hp === 0) return win();
    if (boss.fam === "exam" && !boss.enraged && !boss.def.noEnrage && boss.hp <= boss.max / 2) {
      boss.enraged = true;
      sprite.classList.add("enraged");
      setTimeout(() => fx.play("enrage"), 250);
      updateBossHud();
    }
    boss.wait = setTimeout(nextBossQuestion, 850);
    return;
  }

  // Wrong answer, or out of time.
  boss.combo = 0;
  $("combo").dataset.heat = "0";
  boss.missed.set(q.prompt, q);
  boss.fixed.delete(q.prompt);
  boss.retry.push({ q, at: boss.round + 3 }); // it comes back soon
  boss.level = Math.max(boss.range.min, boss.level - 1);
  boss.ease = 2;
  bossStrike();
  if (Math.random() < 0.6) bossSay(pickLine(BOSS_FLAVOR[boss.type].taunts));
  fx.play("hurt");
  if (boss.fam === "clock") {
    boss.clockLeft = Math.max(0, boss.clockLeft - boss.clock.wrongPenaltyMs);
    say(false, `-${boss.clock.wrongPenaltyMs / 1000} seconds!`, "");
    updateBossHud();
    boss.def.onWrong?.(boss, { q, turn });
    if (boss.clockLeft > 0) bossReview(q, false, nextBossQuestion); // at zero the clock ends the fight itself
    return;
  }
  const cost = Math.max(1, turn.hearts || 1) * (boss.stake > 1 ? 2 : 1);
  boss.hearts -= cost;
  boss.heartsLost += cost;
  let head = timedOut ? "Too slow!" : "Ouch!";
  if (cost > 1) head += ` That cost ${cost} hearts.`;
  const wrongSaid = boss.def.onWrong?.(boss, { q, turn }) || "";
  if (wrongSaid) head += ` ${wrongSaid}`;
  if (boss.fam === "shield") {
    const was = boss.shield;
    boss.shield = SHIELD.layers;
    boss.stagger = 0;
    if (was < SHIELD.layers) { head += " The shield is back up."; banner("Shield restored"); }
  } else if (boss.fam === "hydra") {
    if (boss.hp < boss.headsMax) {
      boss.hp++;
      boss.max = Math.max(boss.max, boss.hp);
      head += " It grew a new head.";
      banner("It grew another head!");
    }
  }
  say(false, head, "");
  updateBossHud();
  const last = boss.hearts <= 0;
  if (last) boss.active = false;
  bossReview(q, last, () => (last ? endBoss(false) : nextBossQuestion()));
}

function endBoss(won) {
  stopBoss();
  const type = boss.type, fam = boss.fam;
  const secs = (Date.now() - boss.start) / 1000;
  const accuracy = boss.answered ? Math.round((boss.right / boss.answered) * 100) : 0;
  let record = false;
  if (won) {
    const best = Number(safeGet(bossKey(type)));
    if (!best || secs < best) { safeSet(bossKey(type), String(secs)); record = true; }
  }
  const timeLeftFrac = boss.clockLeft / boss.clock.ms;
  const rank = fam === "clock"
    ? (timeLeftFrac >= 0.35 && accuracy >= 85 ? "S" : timeLeftFrac >= 0.15 ? "A" : "B")
    : (boss.hearts >= boss.maxHearts && accuracy >= 90 ? "S" : boss.hearts >= 2 ? "A" : "B");
  const base = won
    ? 50 + { S: 60, A: 30, B: 10 }[rank] + Math.min(boss.maxCombo * 5, 40) + (boss.missed.size === 0 ? 25 : 0)
    : Math.min(boss.right * 2, 20);
  noteSkill(boss.right, boss.answered, boss.level);
  if (won) noteBossWin(type, rank);
  const got = award(Math.round(base * boss.tune.tickets), won ? `for beating ${bossName(type)}` : "for the hits you landed", "boss", { win: won });
  reportToClass({ kind: "boss", won, accuracy, secs, missed: [...boss.missed.keys()], asked: [...boss.asked] });

  if (won) { confetti(120); fx.play("win"); } else fx.play("lose");
  // The result, back in the arena: the winner stands, the loser doesn't.
  const wrap = el("div", `boss-end boss-${type} ${won ? "won" : "lost"}`);
  wrap.dataset.phase = won ? "1" : "3";
  const scene = el("div", "battle end-battle");
  const heads = fam === "hydra" ? Math.min(boss.hp, HYDRA_SLOTS.length) : 3;
  scene.innerHTML = `${sceneMarkup(type)}
    <div class="fighters">
      <div class="fighter ${won ? "cheer" : "down"}">${HERO_ART}<span class="ground-shadow"></span></div>
      <div class="boss-stage"><div class="boss-sprite ${won ? "ko" : "idle gloat"}" data-mood="${won ? "hurt" : "roar"}">${bossArt(type, heads)}</div><span class="ground-shadow"></span></div>
    </div>
    <p class="end-word" aria-hidden="true">${won ? "Victory" : "Defeated"}</p>`;
  wrap.append(scene);
  const card = el("div", "console end-console");
  wrap.append(card);
  card.append(el("p", "eyebrow", won ? `${bossName(type)} defeated` : `${bossName(type)} won this time`));
  if (won) {
    // Kinetic type: "Rank" drops in letter by letter, then the rank letter slams down.
    const big = el("p", `score-big rank-${rank} kinetic`);
    big.setAttribute("aria-label", `Rank ${rank}`);
    [..."Rank "].forEach((ch, i) => { const s = el("span", "k-letter", ch); s.style.animationDelay = `${i * 60}ms`; s.setAttribute("aria-hidden", "true"); big.append(s); });
    const letter = el("span", "k-rank", rank);
    letter.setAttribute("aria-hidden", "true");
    big.append(letter);
    card.append(big);
  } else {
    // How far the fight got, in real numbers, so the rematch has a target.
    const left = fam === "hydra" ? `${boss.hp} ${boss.hp === 1 ? "head" : "heads"} left on it` : boss.hp >= boss.max ? "It's still at full health" : `You took it down to ${Math.ceil((boss.hp / boss.max) * 100)}% health`;
    card.append(el("p", "score-big end-lost", "Try again"), el("p", "end-progress", `${left}. ${boss.right} right ${boss.right === 1 ? "answer" : "answers"} so far.`));
  }
  const stats = el("div", "stats");
  stats.hidden = typeof matchReport === "function"; // the match report below carries these and more
  const last = fam === "clock"
    ? [`${Math.ceil(boss.clockLeft / 1000)}s`, "Time left"]
    : [String(Math.max(0, boss.hearts)), "Hearts left"];
  const dealt = fam === "hydra" ? [String(boss.chops), "Heads chopped"] : [String(boss.dealt), "Damage dealt"];
  [[`${secs.toFixed(1)}s`, "Time"], [`${accuracy}%`, "Accuracy"], [`${boss.right} of ${boss.answered}`, "Right answers"], dealt, [`x${boss.maxCombo}`, "Best combo"], last]
    .forEach(([value, label]) => {
      const box = el("div");
      box.append(el("strong", "", value), el("span", "", label));
      stats.append(box);
    });
  card.append(stats);
  if (!won && fam === "clock" && boss.energy >= 1) card.append(el("p", "muted small", `You still had ${boss.energy} energy saved. Spend it before the clock runs out!`));
  if (got > 0) {
    const prize = el("p", "prize-line");
    prize.append(el("strong", "", `+${got} tickets`));
    if (got < Math.round(base * boss.tune.tickets)) prize.append(el("span", "muted small", " Replays of the same boss today earn fewer tickets."));
    else if (player.crew) prize.append(el("span", "muted small", ` Added to ${player.crew.name}'s leaderboard.`));
    else prize.append(el("span", "muted small", " Spend them at the prize counter, or start a crew to compete with friends."));
    card.append(prize);
  }
  if (record) card.append(el("p", "record", "New best time against this boss!"));
  if (!boss.missed.size && won) card.append(el("p", "", "Flawless: you didn't miss a single question."));
  // What the fight taught, in questions: right first time, missed then fixed, still to learn.
  const still = [...boss.missed.keys()].filter((k) => !boss.fixed.has(k)).length;
  if (boss.answered) {
    const learned = el("dl", "boss-learned");
    for (const [n, label] of [[boss.first.size, "right first time"], [boss.fixed.size, "missed, then fixed"], [still, "still to learn"]]) {
      const d = el("div", n && label === "still to learn" ? "is-open" : "");
      d.append(el("dd", "", String(n)), el("dt", "", label));
      learned.append(d);
    }
    card.append(learned);
  }
  const row = el("div", "card-controls");
  const again = el("button", "btn btn-primary", won ? "Fight it again" : "Rematch");
  again.type = "button";
  again.addEventListener("click", () => startBoss(type));
  const next = el("button", "btn", "Fight a new boss");
  next.type = "button";
  next.addEventListener("click", () => { boss.next = pickBoss(type); renderBossIntro(boss.next); });
  const roster = el("button", "btn btn-quiet", "All bosses");
  roster.type = "button";
  roster.addEventListener("click", () => renderBossRoster());
  const study = el("button", "btn btn-quiet", "Study the flashcards");
  study.type = "button";
  study.addEventListener("click", () => showView("cards"));
  row.append(again, next, roster, study);
  card.append(row);
  if (typeof matchReport === "function") {
    matchReport(card, { game: "boss", tally: boss.tally, right: boss.right, total: boss.answered, secs, level: boss.tune.label, won,
      extra: [dealt, [`x${boss.maxCombo}`, "Best combo"], fam === "clock" || fam === "hydra" ? null : [String(boss.crits), "Critical hits"], fam === "clock" || fam === "hydra" ? null : [String(boss.biggest), "Biggest hit"], last, won ? [rank, "Rank"] : null].filter(Boolean) });
  }
  // What you missed, why, and what to do next (practice.js). It comes after the buttons,
  // so the rematch is never a scroll away.
  if (typeof gameFeedback === "function") {
    gameFeedback(card, {
      game: "boss", right: boss.right, total: boss.answered, secs,
      missed: [...boss.missed.values()].map((q) => ({ prompt: q.prompt, answer: answerText(q), why: q.explain || "", q: gameToPractice(q) })),
    });
  }
  const body = $("boss-body");
  body.innerHTML = "";
  body.append(wrap);
  bringIntoView(wrap);
  again.focus({ preventScroll: true });
}

document.addEventListener("keydown", (e) => {
  if ($("view-boss").hidden || !boss.active || e.target.matches("textarea, input") || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = "1234".indexOf(e.key);
  if (e.key.length === 1 && n >= 0 && !boss.q?.typed) { bossAnswer(n); return; }
  if (boss.fam === "clock") {
    const a = ATTACKS.find((x) => x.key.toLowerCase() === e.key.toLowerCase());
    if (a) useAttack(a.id);
  }
});

/* ---------- Making a set with AI ----------
   Notes, a topic, files (PDF, Word, photos) or voice. Each person gets a few AI sets a
   day; the counter above the box always shows how many are left. */
const source = $("source");
source.addEventListener("input", () => { $("char-count").textContent = `${source.value.length} / 8000`; });

const ai = { limit: 3, left: 3, files: [], signedIn: false, perAccount: 5 };
function aiHeaders(json) {
  const h = json ? { "content-type": "application/json" } : {};
  const session = safeGet(SESSION_KEY);
  if (session) h.authorization = `Bearer ${session}`;
  return h;
}
// The AI limit follows this device, not the account, so signing in and out doesn't reset it.
const DEVICE_ID = safeGet("cram-device") || (() => { const id = newPlayerId(); safeSet("cram-device", id); return id; })();
function renderAiLimit() {
  $("ai-left").textContent = `${ai.left} of ${ai.limit}`;
  const dots = $("ai-limit-dots");
  dots.innerHTML = "";
  for (let i = 0; i < ai.limit; i++) dots.append(el("span", i < ai.left ? "on" : ""));
  const out = ai.left <= 0;
  $("ai-limit").classList.toggle("empty", out);
  const guest = !ai.signedIn && ai.perAccount > ai.limit && !NATIVE;
  $("ai-limit-note").textContent = out
    ? `You've used today's ${ai.limit}. More at midnight.${guest ? ` Sign in to get ${ai.perAccount} a day.` : ""} You can still type your own set (no limit).`
    : `${ai.signedIn ? `You get ${ai.limit} a day` : `Guests get ${ai.limit} a day${guest ? ` (sign in for ${ai.perAccount})` : ""}`}, and they refill at midnight. Files over about 4 pages use 2 or 3. "Type my own" has no limit.`;
  // The same count, wherever it's shown (Home's create box and the side rail).
  const short = out
    ? `More at midnight.${guest ? ` Sign in for ${ai.perAccount} a day.` : ""} Typing your own cards has no limit.`
    : guest ? `Sign in for ${ai.perAccount} a day.` : "They refill at midnight.";
  document.querySelectorAll(".ai-meter").forEach((m) => {
    m.classList.toggle("empty", out);
    m.querySelector(".ai-meter-num").textContent = `${ai.left} of ${ai.limit}`;
    m.querySelector(".ai-meter-note").textContent = short;
    const d = m.querySelector(".ai-limit-dots");
    d.replaceChildren(...Array.from({ length: ai.limit }, (_, i) => el("span", i < ai.left ? "on" : "")));
  });
  $("make-btn").disabled = out;
  $("make-btn").textContent = out ? "No AI sets left today" : "Make study set";
}
function setAiLimit(data) {
  if (!data || !Number.isFinite(data.left)) return;
  ai.limit = data.limit || ai.limit;
  ai.left = data.left;
  if (typeof data.signedIn === "boolean") ai.signedIn = data.signedIn;
  if (data.sessionValid === false && safeGet(SESSION_KEY)) signOut(true); // expired: say so instead of silently counting as a guest
  if (data.perAccount) ai.perAccount = data.perAccount;
  renderAiLimit();
}
async function loadAiLimit() {
  try {
    const res = await fetch(`${API}/api/generate?device=${encodeURIComponent(DEVICE_ID)}`, { headers: aiHeaders(false) });
    if (res.ok) setAiLimit(await res.json());
  } catch { /* offline: keep the last count */ }
}
renderAiLimit();
loadAiLimit();
document.addEventListener("visibilitychange", () => { if (!document.hidden) loadAiLimit(); });

/* ----- Attached files ----- */
const MAX_UPLOAD = 3_000_000;
function fileSize(n) { return n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`; }
function toBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// Photos are shrunk on the phone first (smaller upload, same readability for the AI).
async function shrinkImage(file) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1568 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  return blob.arrayBuffer();
}

// A .docx file is a zip; the words are in word/document.xml. Read it right here.
async function docxText(file) {
  const buf = await file.arrayBuffer();
  const view = new DataView(buf);
  let end = buf.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("bad zip");
  let at = view.getUint32(end + 16, true);
  const entries = view.getUint16(end + 10, true);
  const decoder = new TextDecoder();
  for (let i = 0; i < entries; i++) {
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLen = view.getUint16(at + 28, true);
    const skip = view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = decoder.decode(new Uint8Array(buf, at + 46, nameLen));
    if (name === "word/document.xml") {
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      let data = new Uint8Array(buf, start, size);
      if (method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
      const xml = new DOMParser().parseFromString(decoder.decode(data), "application/xml");
      const paras = [...xml.getElementsByTagNameNS("*", "p")].map((p) =>
        [...p.getElementsByTagNameNS("*", "*")].map((n) => (n.localName === "t" ? n.textContent : n.localName === "tab" ? " " : n.localName === "br" ? "\n" : "")).join(""));
      return paras.filter((t) => t.trim()).join("\n");
    }
    at += 46 + nameLen + skip;
  }
  throw new Error("no document.xml");
}

function renderFiles() {
  const list = $("file-list");
  list.innerHTML = "";
  for (const f of ai.files) {
    const li = el("li", "file-chip");
    li.append(el("span", "file-kind", f.kind), el("span", "file-name", f.name), el("span", "muted small", fileSize(f.size)));
    // Word files are text, so we can tell roughly how many AI sets they'll use.
    if (f.type === "text/plain") {
      const sets = f.data.length / 4 > 30_000 ? 3 : f.data.length / 4 > 10_000 ? 2 : 1;
      if (sets > 1) li.append(el("span", "file-cost", `big file: uses ${sets} AI sets`));
    }
    const x = el("button", "file-remove", "×");
    x.type = "button";
    x.setAttribute("aria-label", `Remove ${f.name}`);
    x.addEventListener("click", () => { ai.files = ai.files.filter((g) => g !== f); renderFiles(); });
    li.append(x);
    list.append(li);
  }
}

$("file-input").addEventListener("change", async (e) => {
  const status = $("status");
  status.className = "status";
  for (const file of [...e.target.files]) {
    const name = file.name || "file";
    try {
      if (ai.files.length >= 4) throw new Error("toomany");
      let kind, type, buf, data;
      if (/\.docx$/i.test(name) || file.type.includes("wordprocessingml")) {
        // Read the Word file here and send its full text along as a document (no box limit).
        data = (await docxText(file)).trim();
        if (!data) throw new Error("empty");
        kind = "Word"; type = "text/plain";
        buf = new TextEncoder().encode(data);
      }
      if (/\.doc$/i.test(name)) throw new Error("olddoc");
      if (type) {
        // Word document: already read above
      } else if (file.type === "application/pdf" || /\.pdf$/i.test(name)) {
        kind = "PDF"; type = "application/pdf"; buf = await file.arrayBuffer();
      } else if (file.type.startsWith("image/")) {
        kind = "Photo"; type = "image/jpeg"; buf = await shrinkImage(file);
      } else {
        throw new Error("type");
      }
      const used = ai.files.reduce((n, f) => n + f.size, 0);
      if (used + buf.byteLength > MAX_UPLOAD) throw new Error("big");
      ai.files.push({ name, kind, type, size: buf.byteLength, data: data ?? toBase64(buf) });
      status.textContent = "";
    } catch (err) {
      status.classList.add("error");
      status.textContent = {
        big: "That's too big. Files can be 3 MB together. Try one chapter, or fewer pages.",
        toomany: "You can attach up to 4 files at a time.",
        olddoc: `${name} is an old Word file (.doc). Open it in Word or Google Docs and save it as .docx or PDF.`,
        type: `${name} isn't a PDF, Word document or photo.`,
        empty: `${name} doesn't have any text in it.`,
      }[err.message] || `Couldn't read ${name}. Try saving it as a PDF.`;
    }
  }
  e.target.value = "";
  renderFiles();
});

/* ----- Voice: speak your notes into the box ----- */
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
const voice = { rec: null, base: "" };
function setVoiceUi(on) {
  $("voice-btn").setAttribute("aria-pressed", String(on));
  $("voice-label").textContent = on ? "Stop" : "Speak";
}
if (NATIVE && PHONE.SpeechRecognition) {
  $("voice-btn").hidden = false;
  $("home-voice").hidden = false;
  $("voice-btn").addEventListener("click", async () => {
    const SR = PHONE.SpeechRecognition;
    const status = $("status");
    try {
      const { available } = await SR.available();
      if (!available) throw new Error("This phone doesn't have speech recognition turned on.");
      const perm = await SR.requestPermissions();
      if (perm.speechRecognition && perm.speechRecognition !== "granted") throw new Error("Allow the microphone to use voice.");
      const { matches } = await SR.start({ language: navigator.language || "en-US", maxResults: 1, prompt: "Say your notes", partialResults: false, popup: true });
      const said = (matches && matches[0]) || "";
      if (said) {
        source.value = (source.value ? source.value.trimEnd() + " " : "") + said;
        source.dispatchEvent(new Event("input"));
      }
    } catch (err) {
      status.className = "status error";
      status.textContent = err.message || "Voice didn't work. Try again.";
    }
  });
} else if (SpeechRec) {
  $("voice-btn").hidden = false;
  $("home-voice").hidden = false;
  $("voice-btn").addEventListener("click", () => {
    if (voice.rec) { voice.rec.stop(); return; }
    const rec = new SpeechRec();
    rec.lang = navigator.language || "en-US";
    rec.continuous = true;
    rec.interimResults = true;
    voice.base = source.value ? source.value.trimEnd() + " " : "";
    rec.onresult = (ev) => {
      let finalText = "", interim = "";
      for (const r of ev.results) (r.isFinal ? (finalText += r[0].transcript) : (interim += r[0].transcript));
      source.value = (voice.base + finalText + interim).slice(0, 8000);
      source.dispatchEvent(new Event("input"));
    };
    rec.onerror = (ev) => {
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
        $("status").className = "status error";
        $("status").textContent = "Allow the microphone in your browser to use voice.";
      }
    };
    rec.onend = () => { voice.rec = null; setVoiceUi(false); };
    voice.rec = rec;
    rec.start();
    setVoiceUi(true);
    $("status").className = "status";
    $("status").textContent = "Listening… say your notes, then press Stop.";
  });
}

// How big a set to make. The choice is remembered.
const SIZE_INFO = {
  quick: "The essentials for a short review: about 6 to 15 cards.",
  standard: "The key ideas, definitions and how they connect: 10 to 40 cards, depending on how much you give it.",
  comprehensive: "Everything worth knowing for a unit test, including the smaller details: up to 60 cards. It stops when your material runs out.",
};
function setSizePick() { const v = safeGet("cram-set-size"); return SIZE_INFO[v] ? v : "standard"; }
function paintSize() {
  const v = setSizePick();
  document.querySelectorAll("#size-seg .seg-btn").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.size === v)));
  $("size-desc").textContent = SIZE_INFO[v];
}
document.querySelectorAll("#size-seg .seg-btn").forEach((b) => b.addEventListener("click", () => { safeSet("cram-set-size", b.dataset.size); paintSize(); }));
$("size-seg").addEventListener("keydown", (e) => {
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
  const all = [...document.querySelectorAll("#size-seg .seg-btn")], at = all.indexOf(document.activeElement);
  if (at < 0) return;
  e.preventDefault();
  const to = all[(at + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1) + all.length) % all.length];
  to.focus(); to.click();
});
paintSize();

$("make-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (voice.rec) voice.rec.stop();
  const text = source.value.trim();
  const status = $("status");
  status.className = "status";
  if (!text && !ai.files.length) {
    status.classList.add("error");
    status.textContent = "Type a topic, paste some notes or attach a file first.";
    return;
  }
  if (ai.left <= 0) return;
  const btn = $("make-btn");
  btn.disabled = true;
  btn.textContent = "Making your set…";
  status.textContent = ai.files.length
    ? "Claude is reading your file and writing your flashcards and quiz. Longer files get more cards, so this can take up to a minute."
    : setSizePick() === "comprehensive"
      ? "Claude is writing a comprehensive set. This can take up to a minute."
      : "Claude is writing your flashcards and quiz. This takes about 10 seconds.";
  try {
    const res = await fetch(API + "/api/generate", {
      method: "POST",
      headers: aiHeaders(true),
      body: JSON.stringify({ text, device: DEVICE_ID, size: setSizePick(), grade: player.profile?.grade || "", subject: pickedSubjectFor("make-subject"), subjects: subjectChoices(), files: ai.files.map((f) => ({ type: f.type, data: f.data, name: f.name })) }),
    });
    const data = await res.json().catch(() => ({}));
    setAiLimit(data);
    if (!res.ok) throw new Error(data.error || (res.status === 413 ? "Those files are too big. Try fewer pages." : "Something went wrong. Try again."));
    data.subject = pickedSubjectFor("make-subject") || tidySubject(data.subject);
    if (data.subject) addSubject(data.subject);
    $("make-subject").refill("");
    saveSet(data, "ai");
    linkNewSet(data.title);
    loadSet(data, "ai");
    showView("cards");
    ai.files = [];
    renderFiles();
    status.textContent = `Ready: ${data.cards.length} flashcards and ${data.quiz.length} quiz questions.${data.setsUsed > 1 ? ` This was a big file, so it used ${data.setsUsed} of your AI sets.` : ""}`;
    source.value = "";
    source.dispatchEvent(new Event("input", { bubbles: true }));
    goStudy();
    showSetReady([
      data.size === "comprehensive" && data.cards.length < data.asked ? "That's everything your material covers, so the set stops there instead of padding." : "",
      data.gaps ? `Left out: ${data.gaps}` : "",
      data.setsUsed > 1 ? `This was a big file, so it used ${data.setsUsed} of your AI sets.` : "",
    ].filter(Boolean).join(" "));
  } catch (err) {
    status.classList.add("error");
    status.textContent = err.message === "Failed to fetch" ? "Couldn't reach the server. Check your connection." : err.message;
  } finally {
    renderAiLimit();
  }
});


/* ---------- Installable app ----------
   The service worker (sw.js) lets the app open offline. On Android/Chrome, the browser
   offers an install prompt, which we show as an "Install app" button. */
if (!NATIVE && "serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => { navigator.serviceWorker.register("/sw.js").catch(() => {}); });
}
// When a new version of the site goes live, pages that are already open pick it up:
// right away if you're not looking at the tab, otherwise with a "Refresh" bar (so it never
// reloads in the middle of a boss fight or while you're typing).
if (!NATIVE && location.protocol === "https:") {
  let liveTag = null;
  const versionTag = async () => {
    try {
      const res = await fetch("/app.js", { method: "HEAD", cache: "no-store" });
      return res.headers.get("etag") || res.headers.get("last-modified");
    } catch { return null; }
  };
  const showUpdateBar = () => {
    if ($("update-bar")) return;
    const bar = el("div", "update-bar");
    bar.id = "update-bar";
    bar.setAttribute("role", "status");
    bar.append(el("span", "", "Study Saga was updated."));
    const go = el("button", "btn btn-primary btn-small", "Refresh");
    go.type = "button";
    go.addEventListener("click", () => location.reload());
    bar.append(go);
    document.body.append(bar);
  };
  const checkForUpdate = async () => {
    const tag = await versionTag();
    if (!tag) return;
    if (!liveTag) { liveTag = tag; return; }
    if (tag === liveTag) return;
    const busy = boss.active || document.querySelector("dialog[open]") || (document.activeElement && document.activeElement.matches("textarea, input"));
    if (document.hidden && !busy) location.reload();
    else showUpdateBar();
  };
  checkForUpdate();
  setInterval(checkForUpdate, 5 * 60_000);
  document.addEventListener("visibilitychange", checkForUpdate);
}

// Android phones get the real app (downloaded from this site). Computers can still
// install the web version when the browser offers it.
let installPrompt = null;
let apkReady = false;
const ON_ANDROID = /Android/i.test(navigator.userAgent);
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  if (!apkReady) { $("install-btn").textContent = "Install app"; $("install-btn").hidden = false; }
});
$("install-btn").addEventListener("click", async () => {
  if (apkReady && ON_ANDROID) { openSheet("getapp"); return; }
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice.catch(() => null);
  installPrompt = null;
  $("install-btn").hidden = true;
});
window.addEventListener("appinstalled", () => { $("install-btn").hidden = true; });

async function apkInfo(base = "") {
  try {
    const res = await fetch(`${base}/downloads/version.json`, { cache: "no-store" });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

if (!NATIVE) {
  apkInfo().then((info) => {
    if (!info?.build) return;
    apkReady = true;
    $("getapp-version").textContent = `Version ${info.version}`;
    $("footer-app").hidden = false;
    if (!ON_ANDROID || safeGet("cram-hide-promo") === "yes") return;
    // On Android phones, a card at the top of Home (the top bar has no room for it).
    const card = el("div", "reminder reminder-update app-promo");
    const text = el("p", "reminder-text");
    text.append(el("strong", "", "Get the Study Saga app."), " Reminders before your tests, even when the app is closed.");
    const go = el("button", "btn btn-primary", "Get the app");
    go.type = "button";
    go.addEventListener("click", () => openSheet("getapp"));
    const actions = el("div", "reminder-actions");
    actions.append(go);
    const hide = el("button", "reminder-hide", "×");
    hide.type = "button";
    hide.setAttribute("aria-label", "Hide this");
    hide.addEventListener("click", () => { safeSet("cram-hide-promo", "yes"); card.remove(); });
    card.append(text, actions, hide);
    $("reminders").before(card);
  });
  $("footer-app").addEventListener("click", (e) => { e.preventDefault(); openSheet("getapp"); });
} else {
  // Downloaded apps don't update themselves, so say when a newer one is on the website.
  Promise.all([fetch("version.json").then((r) => r.json()).catch(() => null), apkInfo(API)]).then(([mine, latest]) => {
    if (!mine?.build || !latest?.build || latest.build <= mine.build) return;
    const card = el("div", "reminder reminder-update");
    const text = el("p", "reminder-text");
    text.append(el("strong", "", "A new version of Study Saga is ready."), " Your tickets and sets stay put.");
    const go = el("button", "btn btn-primary", "Update");
    go.type = "button";
    go.addEventListener("click", () => { location.href = `${API}/downloads/cram-arcade.apk`; });
    const actions = el("div", "reminder-actions");
    actions.append(go);
    card.append(text, actions);
    $("reminders").before(card);
  });
}

// The subject pickers on the creation forms (the editor mounts its own in sets.js).
subjectField($("make-subject"), { auto: true });
subjectField($("own-subject"));

loadSet(EXAMPLE_SET, "example");
renderSaved();

/* ---------- First-visit tour ----------
   The first time someone opens Study Saga, a welcome card offers a tour of the main
   features: everything
   goes dark except the one being explained, with a card beside it. It can be skipped at any
   point and replayed from the account panel. */
const TOUR_STEPS = [
  { target: "#create-hero", title: "Start by creating a study set", text: "Type a topic, or add notes, a PDF, a photo or your voice. AI turns it into flashcards and a quiz in a few seconds. You can also type your own cards." },
  // The three study cards leave Home once someone has a few sets, so these point at the menu instead.
  { target: ["#mode-learn", "#nav-learn"], title: "1. Learn", text: "The AI teacher explains a topic on a whiteboard, checks you're following, and answers your questions." },
  { target: ["#mode-practice", "#nav-practice"], title: "2. Practice", text: "Practice sessions at your level with different kinds of questions, plus flashcards, a quiz, a match game and boss battles. You get feedback on every answer." },
  { target: ["#mode-assess", "#nav-assess"], title: "3. Assess", text: "Sit a mock exam, timed or not. You get marks, a breakdown by topic and question type, and what to work on next." },
  { target: "#nav-progress", title: "Tests and progress", text: "Add your tests and Study Saga counts down and plans study sessions. Afterwards, type in your mark and watch each subject over time." },
  { target: "#ticket-count", title: "Tickets, levels and prizes", text: "Studying earns tickets and levels. Tap here for the prize counter. Your crew and your class are in the menu under your name (or at the side on a wide screen)." },
  { target: ".tabbar", title: "Getting around", text: "Home, Learn, Practice, Games, Assess, Progress and your Library of saved sets." },
  { target: "#nav-create", title: "Create is always here", text: "Wherever you are, this starts a new study set." },
  { target: "#open-account", title: "Sign in to keep your progress", text: "Sign in to save your tickets and sets on every device. Sound and this tour are under the cog beside it." },
];
const tour = { i: -1, layer: null, spot: null, card: null };
// The first of a step's targets that is on screen, or null if none is.
function tourTarget(step) {
  for (const sel of [].concat(step.target)) { const t = document.querySelector(sel); if (t && t.getClientRects().length) return t; }
  return null;
}

function startTour({ welcome = true } = {}) {
  if (tour.layer) return;
  goPage("home");
  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  const layer = el("div", "tour-layer");
  layer.setAttribute("aria-hidden", "false");
  const spot = el("div", "tour-spot");
  const card = el("div", "tour-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-modal", "true");
  card.setAttribute("aria-labelledby", "tour-title");
  card.tabIndex = -1;
  layer.append(spot, card);
  document.body.append(layer);
  document.body.classList.add("touring");
  Object.assign(tour, { layer, spot, card });
  addEventListener("resize", placeTour);
  addEventListener("keydown", tourKeys, true);
  if (welcome) showWelcome(); else showTourStep(0);
}

function endTour() {
  if (!tour.layer) return;
  tour.layer.remove();
  document.body.classList.remove("touring");
  removeEventListener("resize", placeTour);
  removeEventListener("keydown", tourKeys, true);
  Object.assign(tour, { i: -1, layer: null, spot: null, card: null });
  safeSet("cram-tour-done", "yes");
  $("main").focus({ preventScroll: true });
}

function tourKeys(e) {
  if (!tour.layer) return;
  if (e.key === "Escape") { e.preventDefault(); endTour(); }
  if (tour.i < 0) return; // the welcome card has its own buttons
  if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); tour.card.querySelector(".btn-primary")?.click(); }
  if (e.key === "ArrowLeft") { e.preventDefault(); showTourStep(tour.i - 1); }
}

function showWelcome() {
  tour.i = -1;
  tour.spot.classList.add("none");
  tour.card.className = "tour-card center";
  tour.card.replaceChildren();
  const h = el("h2", "tour-title", "Welcome to Study Saga!");
  h.id = "tour-title";
  const p = el("p", "", "Turn your notes into games, lessons and quizzes. Want a quick look around?");
  const row = el("div", "tour-age");
  const go = el("button", "btn btn-primary", "Show me around");
  const skip = el("button", "btn", "Skip");
  go.type = skip.type = "button";
  go.addEventListener("click", () => { fx.play("click"); showTourStep(0); });
  skip.addEventListener("click", endTour);
  row.append(go, skip);
  tour.card.append(h, p, row);
  tour.card.focus();
  go.focus({ preventScroll: true });
}

function showTourStep(i) {
  // Only steps with something on screen to point at are shown, and they are numbered among themselves,
  // so the count never jumps and Back never lands on a step that would skip forward again.
  const shown = TOUR_STEPS.map((_, k) => k).filter((k) => tourTarget(TOUR_STEPS[k]));
  if (!shown.length) { endTour(); return; }
  const back = i < tour.i;
  const pick = back ? [...shown].reverse().find((k) => k <= i) ?? shown[0] : shown.find((k) => k >= Math.max(i, 0));
  if (pick === undefined) { endTour(); return; }
  i = pick;
  tour.i = i;
  const step = TOUR_STEPS[i], at = shown.indexOf(i), last = at === shown.length - 1;
  const target = tourTarget(step);
  target.scrollIntoView({ block: "center", behavior: "instant" });
  tour.spot.classList.remove("none");
  tour.card.className = "tour-card";
  tour.card.replaceChildren();
  const count = el("p", "tour-count", `${at + 1} of ${shown.length}`);
  const h = el("h2", "tour-title", step.title);
  h.id = "tour-title";
  const p = el("p", "", step.text);
  const row = el("div", "tour-buttons");
  const skip = el("button", "link-btn tour-skip", "Skip tour");
  const prev = el("button", "btn btn-small", "Back");
  const next = el("button", "btn btn-small btn-primary", last ? "Let's go!" : "Next");
  skip.type = prev.type = next.type = "button";
  prev.disabled = at === 0;
  skip.addEventListener("click", endTour);
  prev.addEventListener("click", () => showTourStep(i - 1));
  next.addEventListener("click", () => { fx.play("click"); if (last) endTour(); else showTourStep(i + 1); });
  row.append(skip, prev, next);
  tour.card.append(count, h, p, row);
  placeTour();
  next.focus({ preventScroll: true });
}

// Account panel extras: replaying the tour.
/* ---------- Settings ---------- */
// One place for the choices that used to be scattered: sound, the teacher's voice, text size,
// motion, study defaults, the tour, and what's stored on this device.
function setSwitch(id, on) {
  const b = $(id);
  b.setAttribute("aria-pressed", String(on));
  b.querySelector(".switch-state").textContent = on ? "On" : "Off";
}
function renderSettings() {
  renderSoundBtn();
  if (typeof renderSeasonSetting === "function") renderSeasonSetting();
  const size = TEXT_SIZES[safeGet("cram-text-size")] !== undefined ? safeGet("cram-text-size") : "normal";
  document.querySelectorAll("#set-size-text .seg-btn").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.value === size)));
  // If the device itself asks for less motion, that always applies, so the switch shows it and is locked.
  const system = matchMedia("(prefers-reduced-motion: reduce)").matches;
  setSwitch("set-motion", system || safeGet("cram-motion") === "reduce");
  $("set-motion").disabled = system;
  $("set-motion-hint").textContent = system ? "On, because your device is set to reduce motion." : "Turns off most animation and screen shake.";
  $("set-default-size").value = setSizePick();
  $("set-default-size-hint").textContent = SIZE_INFO[setSizePick()];
  $("set-exam-timed").value = picks.timed === "timed" ? "timed" : "untimed";
  const signedIn = Boolean(safeGet(SESSION_KEY));
  $("set-data-note").textContent = signedIn
    ? "You're signed in, so your study sets, results and mistakes are saved to your account as well as in this browser."
    : "You're not signed in, so what you make is saved in this browser only. The exceptions are what you give the AI to work from, and your name and results in any class or crew you join.";
  $("set-account-name").textContent = signedIn ? "Account: sign out or delete it" : "Sign in to save your progress";
  $("set-erase-hint").textContent = signedIn
    ? "Removes every study set, result and setting saved in this browser and signs you out. What's saved in your account stays there."
    : "Removes every study set, result and setting saved in this browser. This can't be undone.";
  eraseArmed(false);
  if (window.caches) caches.keys().then((keys) => { $("set-version").textContent = keys.length ? `Version ${keys.at(-1).replace("cram-v", "")}` : ""; }).catch(() => {});
}
document.querySelectorAll("#set-size-text .seg-btn").forEach((b) => b.addEventListener("click", () => {
  safeSet("cram-text-size", b.dataset.value);
  applyDisplay();
  renderSettings();
  setBarHeight();
  fx.play("click");
}));
$("set-size-text").addEventListener("keydown", (e) => {
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
  const all = [...document.querySelectorAll("#set-size-text .seg-btn")], at = all.indexOf(document.activeElement);
  if (at < 0) return;
  e.preventDefault();
  const to = all[(at + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1) + all.length) % all.length];
  to.focus(); to.click();
});
$("set-motion").addEventListener("click", () => {
  safeSet("cram-motion", safeGet("cram-motion") === "reduce" ? "full" : "reduce");
  applyDisplay();
  renderSettings();
});
$("set-default-size").addEventListener("change", (e) => { safeSet("cram-set-size", e.target.value); paintSize(); renderSettings(); });
$("set-exam-timed").addEventListener("change", (e) => {
  picks.timed = e.target.value;
  safeSet("cram-practice-picks", JSON.stringify(picks));
  document.querySelectorAll("#eb-timed .seg-btn").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.value === picks.timed)));
  paintExam();
});
$("set-tour").addEventListener("click", () => { $("settings").close(); goPage("home"); startTour({ welcome: false }); });
$("set-account").addEventListener("click", () => { $("settings").close(); openSheet("account"); });
// Erasing asks twice: the first press arms it and explains, the second does it.
function eraseArmed(on) {
  $("set-erase").dataset.armed = on ? "yes" : "";
  $("set-erase").textContent = on ? "Yes, erase it all" : "Erase this device";
  $("set-erase-no").hidden = !on;
  $("set-erase-status").textContent = on ? "This removes everything saved in this browser. Press again to confirm." : "";
}
$("set-erase-no").addEventListener("click", () => eraseArmed(false));
$("set-erase").addEventListener("click", () => {
  if (!$("set-erase").dataset.armed) { eraseArmed(true); return; }
  try {
    // The device id stays: it only counts today's AI use, and removing it would reset the daily limit.
    for (const key of Object.keys(localStorage)) if (key.startsWith("cram-") && key !== "cram-device") localStorage.removeItem(key);
  } catch { /* storage blocked: nothing was saved anyway */ }
  location.href = location.pathname;
});

// Puts the spotlight around the feature and the card next to it (below, or above if there's
// no room), kept on screen.
function placeTour() {
  if (!tour.layer || tour.i < 0) return;
  const target = tourTarget(TOUR_STEPS[tour.i]);
  if (!target) return;
  const r = target.getBoundingClientRect();
  const pad = 8;
  Object.assign(tour.spot.style, { left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` });
  const card = tour.card;
  const cw = Math.min(360, innerWidth - 24);
  card.style.width = `${cw}px`;
  const ch = card.offsetHeight;
  const below = r.bottom + pad + 14;
  const above = r.top - pad - 14 - ch;
  let top = below + ch < innerHeight - 8 ? below : above > 8 ? above : Math.max(8, innerHeight - ch - 8);
  let left = Math.min(Math.max(12, r.left + r.width / 2 - cw / 2), innerWidth - cw - 12);
  card.style.top = `${top}px`;
  card.style.left = `${left}px`;
  card.dataset.side = top === below ? "below" : "above";
}

// First visit: wait a moment so the page is settled, and never interrupt a link that opens
// something (a class code, a lesson).
if (!safeGet("cram-tour-done") && !/[?&](class|join|crew)=/.test(location.search)) {
  setTimeout(() => { if (!document.querySelector("dialog[open]")) startTour(); }, 700);
}

// Open the screen named in the address bar (#learn, #library …), or Home.
goPage(PAGES.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home", { fromHash: true });
// The developers' tutor test (tutor-test.js) drives this page from an address only checks.html makes.
// The server gives its lessons to a developer's account and nobody else.
if (/^\?tutor-test=T-[2-9A-HJ-NP-Z]{8}$/.test(location.search)) window.addEventListener("load", () => { const s = document.createElement("script"); s.src = "tutor-test.js"; document.body.append(s); });
