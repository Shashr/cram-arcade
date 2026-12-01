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
    calls.push({ url: req.url, maxTokens: request.max_tokens });
    res.setHeader("content-type", "application/json");
    if (req.url === "/v1/messages/count_tokens") return res.end(JSON.stringify({ input_tokens: 800 }));
    if (request.tool_choice?.name === "lesson") {
      return res.end(JSON.stringify({ content: [{ type: "tool_use", id: "t1", name: "lesson", input: FAKE_LESSON }], stop_reason: "tool_use", usage: { input_tokens: 1500, output_tokens: 2500 } }));
    }
    if (request.tool_choice?.name === "grade") {
      // Grades by a keyword, so tests can get both outcomes.
      const prompt = JSON.stringify(request.messages);
      const good = /chlorophyll|sunlight/i.test(prompt.split("The student answered")[1] || "");
      const input = good
        ? { verdict: "got_it", feedback: "Yes, you've got it.", review: "", steps: [] }
        : { verdict: "not_yet", feedback: "Not quite. Let's look at it another way.", review: "Why leaves are green", steps: FAKE_ANSWER.steps };
      return res.end(JSON.stringify({ content: [{ type: "tool_use", id: "t1", name: "grade", input }], stop_reason: "tool_use", usage: { input_tokens: 900, output_tokens: 300 } }));
    }
    if (request.tool_choice?.name === "answer") {
      return res.end(JSON.stringify({ content: [{ type: "tool_use", id: "t1", name: "answer", input: FAKE_ANSWER }], stop_reason: "tool_use", usage: { input_tokens: 1200, output_tokens: 600 } }));
    }
    const set = {
      title: "Cell Biology",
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
    }));
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server })));
}
