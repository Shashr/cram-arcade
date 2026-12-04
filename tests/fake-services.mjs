// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Stand-ins for the outside services, so the app can run and be tested on your own
// computer for free: no Anthropic key, no Google project, no money spent.
//
// - Fake Claude API: always returns a small "Cell Biology" study set.
// - Fake Google sign-in check: a credential "good-<name>" signs in as <name>@gmail.com.
import http from "node:http";

// A short lesson that uses every kind of whiteboard item.
const FAKE_LESSON = {
  title: "Photosynthesis",
  steps: [
    { say: "Today we'll learn how plants make their own food.", section: "What plants need", clear: true, board: [{ kind: "title", text: "Photosynthesis" }, { kind: "text", text: "How plants make food from light" }] },
    { say: "Plants need three ingredients.", board: [{ kind: "bullets", items: ["Sunlight", "Water", "Carbon dioxide"] }] },
    { say: "Here is the whole recipe as an equation.", check: { question: "In your own words, what does a plant need to make food?", expect: "Sunlight, water and carbon dioxide." }, board: [{ kind: "formula", text: "6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂" }] },
    { say: "Let's follow the energy.", section: "Following the energy", clear: true, board: [{ kind: "diagram", layout: "flow", nodes: [{ id: "a", label: "Sunlight" }, { id: "b", label: "Chloroplast" }, { id: "c", label: "Glucose" }], edges: [{ from: "a", to: "b", label: "absorbed" }, { from: "b", to: "c" }] }] },
    { say: "Here is a leaf in sunlight.", clear: true, board: [{ kind: "sketch", text: "Light hits the leaf", shapes: [{ type: "circle", x: 15, y: 12, r: 6, color: "orange", text: "Sun" }, { type: "arrow", x: 22, y: 18, x2: 45, y2: 32, color: "orange" }, { type: "curve", points: [{ x: 45, y: 40 }, { x: 60, y: 25 }, { x: 80, y: 38 }, { x: 60, y: 50 }, { x: 45, y: 40 }], color: "green" }, { type: "compass", x: 88, y: 10, angle: 45 }, { type: "spaceship", x: 1, y: 1 }, { type: "label", x: 62, y: 56, text: "leaf", color: "green" }] }] },
    { say: "Now we add the veins to the same leaf.", board: [{ kind: "sketch", extend: true, shapes: [{ type: "blob", fill: true, color: "green", points: [{ x: 50, y: 30 }, { x: 60, y: 28 }, { x: 70, y: 36 }, { x: 60, y: 44 }, { x: 50, y: 40 }] }, { type: "pointer", x: 90, y: 30, x2: 66, y2: 36, text: "vein" }, { type: "dots", points: [{ x: 55, y: 35 }, { x: 60, y: 38 }], color: "green" }, { type: "pointer", x: 5, y: 5 }] }, { kind: "analogy", text: "A leaf is like a solar panel for the plant." }] },
    { say: "Here is air flowing past a stem.", section: "Air and leaves", clear: true, board: [{ kind: "flow", scenario: "cylinder", re: 100, view: "swirl", text: "A vortex street behind a stem" }] },
    { say: "Turn the leaf around in 3D.", clear: true, board: [{ kind: "scene3d", text: "A leaf in 3D", parts: [{ type: "plane", x: 0, y: 0, z: 0, w: 10, axis: "y", color: "green" }, { type: "arrow", x: -6, y: 8, z: 2, x2: 0, y2: 0, z2: 0, color: "orange", text: "light" }, { type: "ring", x: 0, y: 0, z: 0, r: 3, axis: "y", arrow: true, color: "blue" }, { type: "box", x: 0, y: -3, z: 0, w: 6, h: 2, d: 2, magnet: true, axis: "x" }, { type: "teapot" }] }] },
    { say: "Plants and animals swap gases in a cycle.", board: [{ kind: "diagram", layout: "cycle", nodes: [{ id: "p", label: "Plants" }, { id: "o", label: "Oxygen" }, { id: "an", label: "Animals" }, { id: "c", label: "CO₂" }], edges: [{ from: "p", to: "o" }, { from: "o", to: "an" }, { from: "an", to: "c" }, { from: "c", to: "p" }] }] },
    { say: "Photosynthesis and respiration are opposites.", section: "Putting it together", check: { question: "Why are leaves green?", expect: "Chlorophyll reflects green light." }, clear: true, board: [{ kind: "compare", left: { title: "Photosynthesis", items: ["Uses CO₂", "Makes glucose"] }, right: { title: "Respiration", items: ["Makes CO₂", "Uses glucose"] } }] },
    { say: "Remember this trick.", board: [{ kind: "note", text: "Chlorophyll is green because it reflects green light." }] },
  ],
  takeaways: ["Plants turn light, water and CO₂ into glucose.", "It happens in chloroplasts.", "Photosynthesis and respiration are opposites."],
  cards: [{ front: "Photosynthesis", back: "Plants making glucose from light, water and CO₂" }, { front: "Chlorophyll", back: "Green pigment that absorbs light" }, { front: "Chloroplast", back: "Where photosynthesis happens" }, { front: "Glucose", back: "The sugar plants make" }],
  quiz: [
    { question: "What gas do plants take in?", options: ["Oxygen", "Carbon dioxide", "Nitrogen", "Helium"], answer: 1, explanation: "Plants use CO₂." },
    { question: "Where does photosynthesis happen?", options: ["Nucleus", "Mitochondria", "Chloroplast", "Ribosome"], answer: 2, explanation: "In chloroplasts." },
  ],
};
const FAKE_ANSWER = { steps: [
  { say: "Good question! Let's look at why leaves are green.", clear: true, board: [{ kind: "title", text: "Why are leaves green?" }] },
  { say: "Chlorophyll reflects green light instead of absorbing it.", board: [{ kind: "note", text: "Reflected light is the colour we see." }] },
] };

export function startFakeClaude(port) {
  const calls = [];
  const server = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const request = JSON.parse(body || "{}");
    // `grade` is the school level the prompt mentions, if any, so tests can check it was passed on.
    calls.push({ url: req.url, maxTokens: request.max_tokens, grade: /The student is in ([^.]+)\./.exec(JSON.stringify(request.messages || ""))?.[1] || "" });
    res.setHeader("content-type", "application/json");
    if (req.url === "/v1/messages/count_tokens") return res.end(JSON.stringify({ input_tokens: 800 }));
    if (request.tool_choice?.name === "lesson") {
      const offered = request.tools?.[0]?.input_schema?.properties?.subject?.enum || [];
      return res.end(JSON.stringify({ content: [{ type: "tool_use", id: "t1", name: "lesson", input: { ...FAKE_LESSON, subject: offered.find((n) => /bio|science/i.test(n)) || offered[0] } }], stop_reason: "tool_use", usage: { input_tokens: 1500, output_tokens: 2500 } }));
    }
    if (request.tool_choice?.name === "question_bank") {
      // One of every format, at whatever level was asked for, so tests can try each kind.
      const prompt = request.messages[0].content;
      const level = /\nHARD:/.test(prompt) ? "hard" : /\nEASY:/.test(prompt) ? "easy" : "medium";
      const base = [
        { category: "knowledge", topic: "Chloroplasts", format: "mc", prompt: "Where does photosynthesis happen?", options: ["Nucleus", "Chloroplast", "Ribosome", "Cell wall"], correct: 1, explanation: "Chloroplasts hold the chlorophyll." },
        { category: "knowledge", topic: "Chloroplasts", format: "tf", prompt: "Chlorophyll is found in the chloroplasts.", truth: true, explanation: "That is where the pigment sits." },
        { category: "knowledge", topic: "Inputs", format: "blank", prompt: "Plants take in ____ dioxide.", accept: ["carbon"], explanation: "Carbon dioxide comes in through the stomata." },
        { category: "knowledge", topic: "Inputs", format: "short", prompt: "What gas do plants release?", accept: ["oxygen", "O2"], explanation: "Oxygen is released." },
        { category: "thinking", topic: "Energy flow", format: "order", prompt: "Put the steps in order.", items: [{ step: 2, text: "Water is split" }, { step: 1, text: "Light hits the leaf" }, { step: 3, text: "Glucose is made" }], explanation: "Light first, sugar last." },
        { category: "thinking", topic: "Energy flow", format: "written", prompt: "Why are leaves green?", criteria: ["Chlorophyll reflects green light", "It absorbs red and blue light"], model: "Chlorophyll reflects green and absorbs red and blue.", explanation: "Green is the light that bounces back." },
        { category: "application", topic: "Rates", format: "number", prompt: "A leaf makes 3 g of glucose an hour. How much in 4 hours?", value: 12, tolerance: 0, unit: "g", explanation: "3 x 4 = 12 g." },
        { category: "application", topic: "Rates", format: "mc", prompt: "A plant is moved to a dark cupboard. What happens first?", options: ["It makes more sugar", "Photosynthesis stops", "It grows faster", "Nothing"], correct: 1, explanation: "No light, no light reactions." },
        { category: "communication", topic: "Energy flow", format: "written", prompt: "Explain photosynthesis to a younger student.", criteria: ["Says plants use light", "Says they make food (glucose)", "Mentions water or carbon dioxide"], model: "Plants use sunlight, water and carbon dioxide to make their own food.", explanation: "A clear answer names the inputs and the product." },
      ];
      const want = Number((prompt.match(/Write exactly these questions: (.*)\./) || [])[1]?.match(/\d+/g)?.reduce((a, b) => a + Number(b), 0)) || base.length;
      const questions = Array.from({ length: want }, (_, i) => ({ ...base[i % base.length], level, ...(i >= base.length ? { prompt: `${base[i % base.length].prompt} (${Math.floor(i / base.length) + 1})` } : {}) }));
      return res.end(JSON.stringify({ content: [{ type: "tool_use", id: "t1", name: "question_bank", input: { questions } }], stop_reason: "tool_use", usage: { input_tokens: 1500, output_tokens: 2500 } }));
    }
    if (request.tool_choice?.name === "marks") {
      // Marks by keyword: "because" earns every point, "maybe" earns half and is unsure.
      const parts = String(request.messages[0].content).split(/--- Answer \d+ ---/).slice(1);
      const results = parts.map((part) => {
        const points = (part.match(/^\d+\. /gm) || []).length;
        const answer = (part.split('"""')[1] || "").toLowerCase();
        const mark = answer.includes("because") ? "yes" : answer.includes("maybe") ? "partly" : "no";
        return { met: Array.from({ length: points }, () => mark), feedback: mark === "yes" ? "You covered every point." : "Add the reason it happens.", sure: !answer.includes("maybe") };
      });
      return res.end(JSON.stringify({ content: [{ type: "tool_use", id: "t1", name: "marks", input: { results } }], stop_reason: "tool_use", usage: { input_tokens: 900, output_tokens: 300 } }));
    }
    if (request.tool_choice?.name === "grade") {
      // Grades by a keyword, so tests can get both outcomes.
      const prompt = JSON.stringify(request.messages);
      const good = /chlorophyll|sunlight/i.test((prompt.split("The student answered")[1] || "").split("Grade it fairly")[0]);
      const input = good
        ? { verdict: "got_it", feedback: "Yes, you've got it.", review: "", steps: [] }
        : {
          verdict: "not_yet", feedback: "Not quite. Let's look at it another way.", review: "Why leaves are green", steps: FAKE_ANSWER.steps,
          followup: { question: "So what colour of light does a leaf bounce back?", expect: "Green light is reflected." },
          // When the lesson says what was planned next, rewrite it: slower, with a graph and a labelled list.
          ...(prompt.includes("had planned to teach next") ? { next: [
            { say: "Let's slow down and build this up first.", clear: true, board: [{ kind: "graph", curves: [{ expr: "10*x/(x+2)", label: "rate" }, { expr: "nonsense(x)", label: "bad" }], points: [{ x: 2, y: 5, label: "half speed" }], xMin: 0, xMax: 10, xLabel: "light", yLabel: "rate of photosynthesis", text: "More light, more sugar, up to a limit" }] },
            { say: "These are the parts of a chloroplast.", board: [{ kind: "parts", text: "Inside a chloroplast", rows: [{ name: "Thylakoid", does: "Catches the light" }, { name: "Stroma", does: "Where sugar is built" }] }], section: "Should be dropped", check: { question: "dropped?", expect: "dropped" } },
            { say: "And a drawing with labels on top of each other.", board: [{ kind: "sketch", shapes: [{ type: "circle", x: 50, y: 30, r: 12 }, { type: "pointer", x: 50, y: 30, x2: 55, y2: 32, text: "Stroma" }, { type: "pointer", x: 51, y: 31, x2: 45, y2: 28, text: "Thylakoid" }] }] },
          ] } : {}),
        };
      return res.end(JSON.stringify({ content: [{ type: "tool_use", id: "t1", name: "grade", input }], stop_reason: "tool_use", usage: { input_tokens: 900, output_tokens: 300 } }));
    }
    if (request.tool_choice?.name === "answer") {
      return res.end(JSON.stringify({ content: [{ type: "tool_use", id: "t1", name: "answer", input: FAKE_ANSWER }], stop_reason: "tool_use", usage: { input_tokens: 1200, output_tokens: 600 } }));
    }
    // Like the real model, it files the set under one of the subjects it was offered.
    const offered = request.tools?.[0]?.input_schema?.properties?.subject?.enum || [];
    calls.at(-1).subjects = offered;
    const set = {
      title: "Cell Biology",
      subject: offered.find((n) => /bio/i.test(n)) || offered.find((n) => /science/i.test(n)) || offered[0],
      cards: Array.from({ length: 10 }, (_, i) => ({ front: `Term ${i + 1}`, back: `Answer ${i + 1}` })),
      quiz: Array.from({ length: 6 }, (_, i) => ({ question: `Question ${i + 1}?`, options: ["A", "B", "C", "D"], answer: 1, explanation: "Because B is right." })),
    };
    res.end(JSON.stringify({
      content: [{ type: "tool_use", id: "t1", name: "study_set", input: set }],
      stop_reason: "tool_use",
      usage: { input_tokens: 900, output_tokens: 1400 },
    }));
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, calls })));
}

// Fake Azure Speech: checks the key and SSML, and answers with a few hundred bytes of "MP3".
export function startFakeVoice(port) {
  const calls = [];
  const server = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    calls.push({ url: req.url, key: req.headers["ocp-apim-subscription-key"], body });
    if (!body.startsWith("<speak") || req.headers["content-type"] !== "application/ssml+xml") { res.statusCode = 400; return res.end("bad request"); }
    res.setHeader("content-type", "audio/mpeg");
    res.end(Buffer.alloc(600, 1));
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, calls })));
}

export function startFakeGoogle(port, clientId) {
  const server = http.createServer((req, res) => {
    const token = new URL(req.url, "http://x").searchParams.get("id_token") || "";
    if (!token.startsWith("good-")) { res.statusCode = 400; return res.end(JSON.stringify({ error: "invalid_token" })); }
    const name = token.slice(5);
    res.end(JSON.stringify({
      aud: clientId, iss: "https://accounts.google.com", exp: String(Math.floor(Date.now() / 1000) + 3600),
      sub: name, email: `${name}@gmail.com`, given_name: name[0].toUpperCase() + name.slice(1),
      email_verified: name.includes("unverified") ? "false" : "true",
    }));
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server })));
}
