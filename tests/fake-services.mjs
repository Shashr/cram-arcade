// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Stand-ins for the outside services, so the app can run and be tested on your own
// computer for free: no Anthropic key, no Google project, no money spent.
//
// - Fake Claude API: always returns a small "Cell Biology" study set.
// - Fake Google sign-in check: a credential "good-<name>" signs in as <name>@gmail.com.
// - Fake Gemini: tutor tokens, a live voice tutor that writes on the board, and practice questions.
import http from "node:http";
import crypto from "node:crypto";

const rescueReply = (prompt) => /give a practice question/.test(prompt)
          ? { topic: "Refraction", question: "Light goes from air (n = 1.00) into glass (n = 1.50) at 40.0° to the normal. Find the angle of refraction.", given: ["n₁ = 1.00", "n₂ = 1.50", "i = 40.0°"], find: "the angle of refraction", formula: "n₁ sin i = n₂ sin R", steps: [{ title: "Substitute", work: "1.00 × sin 40.0° = 1.50 × sin R" }, { title: "Solve for R", work: "sin R = 0.4285, so R = 25.4°" }], answer: "R = 25.4°", answer_values: [25.4], hints: ["Use Snell's law.", "Put in both indices and the angle of incidence."], check: "It bends towards the normal.", diagram_json: JSON.stringify({ kind: "ray", optic: "refraction", incident_deg: 40, n1: 1, n2: 1.5 }) }
          : { title: "Refraction into water", diagram_json: JSON.stringify({ kind: "ray", optic: "refraction", incident_deg: 30, n1: 1, n2: 1.33 }) };
export function startFakeClaude(port) {
  const calls = [];
  const ctl = { checkerDown: false }; // true: the accuracy test's checking model answers with an error
  const server = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const request = JSON.parse(body || "{}");
    // `grade` is the school level the prompt mentions, if any, so tests can check it was passed on.
    calls.push({ url: req.url, maxTokens: request.max_tokens, grade: /The student is in ([^.]+)\./.exec(JSON.stringify(request.messages || ""))?.[1] || "" });
    res.setHeader("content-type", "application/json");
    if (req.url === "/v1/messages/count_tokens") return res.end(JSON.stringify({ input_tokens: 800 }));
    if (request.tool_choice?.name === "put_it_up") {
      // The live tutor's backup: the one diagram or question it promised and did not make.
      return res.end(JSON.stringify({ content: [{ type: "tool_use", id: "t1", name: "put_it_up", input: rescueReply(request.messages[0].content) }], stop_reason: "tool_use", usage: { input_tokens: 9000, output_tokens: 600 } }));
    }
    if (request.tool_choice?.name === "work_it_out") {
      // Solving a practice question to check its key. Only the ones a test is about have an answer here.
      const q = request.messages[0].content, known = /cost of 3 pens/.test(q) ? { steps: [{ title: "Multiply", work: "3 × 4 = 12" }], answer: "$12", answer_values: [12] } : { steps: [], answer: "", answer_values: [] };
      return res.end(JSON.stringify({ content: [{ type: "tool_use", id: "t1", name: "work_it_out", input: known }], stop_reason: "tool_use", usage: { input_tokens: 400, output_tokens: 200 } }));
    }
    if (request.tool_choice?.name === "mark") {
      const prompt = request.messages[0].content, answer = (prompt.split("<student_answer>")[1] || "").split("</student_answer>")[0], key = (prompt.split("<answer_key>")[1] || "").split("</answer_key>")[0];
      const right = /because/i.test(answer) || (key && answer.toLowerCase().includes(key.toLowerCase().replace(/ g$/, "")));
      return res.end(JSON.stringify({ content: [{ type: "tool_use", id: "t1", name: "mark", input: { correct: Boolean(right), feedback: right ? "Yes, that's it. Nicely reasoned." : "Not yet: check how many hours there are, then multiply." } }], stop_reason: "tool_use", usage: { input_tokens: 500, output_tokens: 60 } }));
    }
    if (request.tool_choice?.name === "quick_answer") {
      // Quick help: a short answer; it proposes a lesson when the student says they don't understand.
      const message = request.messages[0].content, q = (message.split("<question>")[1] || "").split("</question>")[0];
      Object.assign(calls.at(-1), { ask: message, system: request.system || "", model: request.model });
      const input = /don't (get|understand)|confus/i.test(q)
        ? { answer: "Factoring means writing an expression as a product. For x² + 5x + 6, find two numbers that multiply to 6 and add to 5.", suggest_lesson: true, lesson_topic: "Factoring quadratics", lesson_reason: "This takes a few steps, and a lesson will walk you through them." }
        : { answer: /photosynthesis/i.test(q) ? "Photosynthesis is how plants use light to turn carbon dioxide and water into glucose and oxygen." : "Here is a short answer.", suggest_lesson: false };
      return res.end(JSON.stringify({ content: [{ type: "tool_use", id: "t1", name: "quick_answer", input }], stop_reason: "tool_use", usage: { input_tokens: 700, output_tokens: 90 } }));
    }
    // The tutor test's reader: it objects to one thing the fake tutor writes on the board, and to nothing else.
    if (request.tools?.[0]?.name === "save_review") {
      const prompt = request.messages[0].content, musts = (prompt.split("<requirements>")[1] || "").split("</requirements>")[0].trim().split("\n");
      Object.assign(calls.at(-1), { tutorReview: prompt, model: request.model, choice: request.tool_choice?.type });
      if (ctl.checkerDown) { res.statusCode = 400; return res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "model not available" } })); }
      const input = {
        must: musts.map((_, i) => ({ n: i + 1, met: i === 0 && /ramp/.test(prompt) ? "no" : "yes", why: "It only talked about plants." })),
        mistakes: /Plants get food from the soil/.test(prompt) ? [{ where: "board", quote: "Plants get food from the soil", correct: "Plants make their own food from light, water and carbon dioxide." }] : [],
        did_what_was_asked: "yes", asked_why: "", gave_answer_away: "", teaching: ["Talked about plants whatever was asked."], summary: "It taught photosynthesis.",
      };
      return res.end(JSON.stringify({ model: "fake-checker", content: [{ type: "tool_use", id: "t1", name: "save_review", input }], stop_reason: "tool_use", usage: { input_tokens: 5000, output_tokens: 900 } }));
    }
    // The accuracy test's checker: a different model that can't be forced to use a tool. It answers B to
    // everything (which is what the fake sets mark as right), except where a test tells it to differ.
    if (/^save_(answers|verdicts)$/.test(request.tools?.[0]?.name || "")) {
      const prompt = request.messages[0].content, cards = request.tools[0].name === "save_verdicts";
      Object.assign(calls.at(-1), { check: prompt, model: request.model, choice: request.tool_choice?.type });
      if (request.tool_choice?.type !== "auto") { res.statusCode = 400; return res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "tool_choice: only auto and none are supported" } })); }
      if (ctl.checkerDown) { res.statusCode = 400; return res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "model not available" } })); }
      const parts = [...prompt.matchAll(cards ? /<card n="(\d+)">([\s\S]*?)<\/card>/g : /<question n="(\d+)" type="([^"]*)">([\s\S]*?)<\/question>/g)];
      const rows = parts.map((m) => {
        const n = Number(m[1]);
        if (cards) return { n, verdict: /Term 3\b/.test(m[2]) ? "wrong" : "right", reason: "Checked against the topic." };
        const type = m[2], q = m[3];
        if (/Question 2\?/.test(q)) return { n, problem: "none", answer: "C", reason: "C is the better choice." };
        if (/Question 5\?/.test(q)) return { n, problem: "several_right", answer: "B", reason: "B and D both work." };
        const answer = type === "multiple choice" ? "B" : type === "true or false" ? "true" : /^calculation/.test(type) ? "12 g" : /release/.test(q) ? "oxygen gas" : "carbon";
        return { n, problem: "none", answer, reason: "Worked out from scratch." };
      });
      return res.end(JSON.stringify({ model: "fake-checker", content: [{ type: "thinking", thinking: "" }, { type: "tool_use", id: "t1", name: request.tools[0].name, input: { [cards ? "verdicts" : "answers"]: rows } }], stop_reason: "tool_use", usage: { input_tokens: 1200, output_tokens: 1500 } }));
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
      // When the prompt asks for exactly one category (a KTAC-focused paper), every question is of that category.
      const asked = [...((prompt.match(/Write exactly these questions: (.*)\./) || [])[1] || "").matchAll(/(\d+) (knowledge|thinking|application|communication)/g)];
      const want = asked.reduce((n, m) => n + Number(m[1]), 0) || base.length;
      const only = asked.length === 1 ? base.filter((q) => q.category === asked[0][2]) : base;
      const questions = Array.from({ length: want }, (_, i) => ({ ...only[i % only.length], level, ...(i >= only.length ? { prompt: `${only[i % only.length].prompt} (${Math.floor(i / only.length) + 1})` } : {}) }));
      calls.at(-1).ossd = /Ontario's secondary school program \(OSSD\)/.test(prompt);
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
  return new Promise((resolve) => server.listen(port, () => resolve({ server, calls, ctl })));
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

// ---------- Fake Gemini ----------
// - POST /v1alpha/auth_tokens: hands out "auth_tokens/fake-N" and remembers the locked setup.
// - The live tutor (a WebSocket, like Google's): greets, then for any request writes a page on
//   the board (heading, equation, graph, sketch), asks a quick check and talks a little.
//   "practice" in a message makes it call create_practice_set.
// - POST .../models/X:generateContent: practice questions, lesson plans and marking.
//   An answer containing "because" or the answer key is marked right.
const SILENCE = Buffer.alloc(4800).toString("base64"); // 0.1 s of 24 kHz audio
function wsFrame(text) {
  const data = Buffer.from(text);
  const head = data.length < 126 ? Buffer.from([0x81, data.length])
    : data.length < 65536 ? Buffer.from([0x81, 126, data.length >> 8, data.length & 255])
      : Buffer.concat([Buffer.from([0x81, 127]), Buffer.from(new BigUint64Array([BigInt(data.length)]).buffer).reverse()]);
  return Buffer.concat([head, data]);
}
// Reads the browser's (masked) frames. Returns the text messages and any leftover bytes.
function wsRead(buf) {
  const out = [];
  let closed = false;
  while (buf.length >= 2) {
    const op = buf[0] & 15;
    let len = buf[1] & 127, at = 2;
    if (len === 126) { if (buf.length < 4) break; len = buf.readUInt16BE(2); at = 4; } else if (len === 127) { if (buf.length < 10) break; len = Number(buf.readBigUInt64BE(2)); at = 10; }
    const masked = buf[1] & 128;
    if (buf.length < at + (masked ? 4 : 0) + len) break;
    const mask = masked ? buf.subarray(at, at + 4) : null;
    at += masked ? 4 : 0;
    const payload = Buffer.from(buf.subarray(at, at + len));
    if (mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
    if (op === 1 || op === 2) out.push(payload.toString());
    if (op === 8) closed = true;
    buf = buf.subarray(at + len);
  }
  return { messages: out, rest: buf, closed };
}
const fakeQuestion = (topic, i, level = "core") => i % 3 === 0
  ? { topic, level, prompt: `Which one is true about ${topic}? (${i + 1})`, choices: ["The wrong idea", "The right idea", "Another wrong idea", "Not this"], correct_index: 1, steps: ["Think about what it means.", "Only B fits."], answer: "The right idea" }
  : { topic, level, prompt: `A leaf makes 3 g of glucose an hour. How much in ${i + 2} hours? (${topic})`, steps: ["Multiply the rate by the time.", `3 × ${i + 2} = ${3 * (i + 2)} g`], answer: `${3 * (i + 2)} g` };

export function startFakeGemini(port) {
  const tokens = [], live = [], text = [];
  const ctl = { quota: false }; // true: act like a free project whose limit is used up
  // Fake YouTube: every channel exists under its exact name; each search finds a Short, a lesson and a long lecture.
  const youtube = [], ytVideos = new Map();
  const slug = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, "");
  const youtubeReply = (u) => {
    const q = u.searchParams;
    youtube.push(Object.fromEntries(q));
    if (q.get("key") !== "fake-youtube-key") return [403, { error: { message: "bad key" } }];
    if (u.pathname === "/youtube/v3/search" && q.get("type") === "channel") {
      const name = q.get("q");
      return [200, { items: [{ id: { channelId: `UC${slug(name)}x` }, snippet: { channelTitle: `${name} Fans`, title: `${name} Fans` } }, { id: { channelId: `UC${slug(name)}` }, snippet: { channelTitle: name, title: name } }] }];
    }
    if (u.pathname === "/youtube/v3/channels") return [200, { items: [{ id: `UC${slug(q.get("forHandle"))}` }] }];
    // A search across all of YouTube: always an off-topic entertainment video; for the double slit, also the lesson
    // that lives on Khan Academy's sister channel (khanacademymedicine), not on the main Khan Academy channel.
    if (u.pathname === "/youtube/v3/search" && !q.get("channelId")) {
      const topic = q.get("q") || "", items = [];
      const add = (id, title, channelTitle, duration, categoryId) => { ytVideos.set(id, { duration, title, channelId: `UC${slug(channelTitle)}`, channelTitle, categoryId }); items.push({ id: { videoId: id } }); };
      add("vlog-1", `${topic} prank gone wrong`, "Random Vlogs", "PT12M", "24");
      if (/slit/.test(topic)) {
        // A lookalike of a trusted channel, outside the Education category: it must never be treated as trusted.
        add("fake-cc-slit", "Young's double slit experiment explained", "Crash Course Hacks", "PT7M", "24");
        add("kam-slit-1", "Young's double slit introduction | Light waves | Physics | Khan Academy", "khanacademymedicine", "PT9M33S", "27");
        add("kam-slit-2", "Young's double slit equation | Light waves | Physics | Khan Academy", "khanacademymedicine", "PT6M41S", "27");
      }
      return [200, { items }];
    }
    if (u.pathname === "/youtube/v3/search") {
      const ch = q.get("channelId"), topic = q.get("q");
      const items = [["short", "PT40S"], ["lesson", "PT8M12S"], ["lecture", "PT1H30M"]].map(([kind, duration]) => {
        const id = `${ch}-${kind}`;
        ytVideos.set(id, { duration, title: `${topic} (${kind})`, channelId: ch, channelTitle: ch.slice(2) === "khanacademy" ? "Khan Academy" : ch.slice(2) });
        return { id: { videoId: id } };
      });
      return [200, { items }];
    }
    if (u.pathname === "/youtube/v3/videos") {
      const items = q.get("id").split(",").map((id) => ytVideos.get(id) && { id, contentDetails: { duration: ytVideos.get(id).duration }, snippet: { title: ytVideos.get(id).title, channelId: ytVideos.get(id).channelId, channelTitle: ytVideos.get(id).channelTitle, categoryId: ytVideos.get(id).categoryId || "27", thumbnails: { medium: { url: `https://i.ytimg.com/vi/${id}/mqdefault.jpg` } } } }).filter(Boolean);
      return [200, { items }];
    }
    return [404, {}];
  };
  const server = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const request = JSON.parse(body || "{}");
    res.setHeader("content-type", "application/json");
    if (req.url.startsWith("/youtube/")) { const [code, out] = youtubeReply(new URL(req.url, "http://x")); res.statusCode = code; return res.end(JSON.stringify(out)); }
    if (req.headers["x-goog-api-key"] !== "fake-gemini-key") { res.statusCode = 401; return res.end(JSON.stringify({ error: { message: "bad key" } })); }
    if (ctl.quota) { res.statusCode = 429; return res.end(JSON.stringify({ error: { code: 429, status: "RESOURCE_EXHAUSTED", message: "You exceeded your current quota." } })); }
    if (req.url === "/v1alpha/auth_tokens") {
      tokens.push(request);
      return res.end(JSON.stringify({ name: `auth_tokens/fake-${tokens.length}` }));
    }
    if (/:generateContent$/.test(req.url)) {
      const prompt = request.contents[0].parts.map((p) => p.text || "").join("\n");
      const schema = request.generationConfig?.responseJsonSchema?.properties || {};
      text.push({ prompt, kinds: Object.keys(schema), files: request.contents[0].parts.filter((p) => p.inlineData).length });
      let out;
      if (schema.units) {
        out = {
          title: "Rates of photosynthesis", topics: ["Rates", "Light"],
          units: [{ title: "How light changes the rate", objectives: ["Say why more light speeds it up"], topics: ["Light"], question_numbers: [1] }, { title: "Working out rates", objectives: ["Multiply a rate by a time"], topics: ["Rates"], question_numbers: [2, 3] }],
          questions: [1, 2, 3].map((n) => ({ ...fakeQuestion(n === 1 ? "Light" : "Rates", n), source_number: n, answer_source: n === 1 ? "provided" : "worked_out" })),
        };
      } else if (schema.action) {
        // The board assistant: draws a market when the tutor talks through supply and demand without drawing it.
        out = /tutor_is_saying>[^<]*supply[^<]*demand|tutor_is_saying>[^<]*demand[^<]*supply/i.test(prompt)
          ? { action: "diagram", title: "The market for coffee", diagram_json: JSON.stringify({ kind: "market", demand: { a: 100, b: 10 }, supply: { c: -20, d: 10 }, good: "coffee" }) }
          : { action: "none" };
      } else if (schema.diagram_json) {
        // The rescue: the one diagram or question the live tutor promised and did not make.
        out = rescueReply(prompt);
      } else if (schema.correct) {
        const answer = (prompt.split("<student_answer>")[1] || "").split("</student_answer>")[0];
        const key = (prompt.split("<answer_key>")[1] || "").split("</answer_key>")[0];
        const right = /because/i.test(answer) || (key && answer.toLowerCase().includes(key.toLowerCase().replace(/ g$/, "")));
        out = { correct: right, feedback: right ? "Yes, that's it. Nicely reasoned." : "Not yet: check how many hours there are, then multiply." };
      } else if (/Write exactly 1 new question/.test(prompt)) {
        out = { questions: [{ ...fakeQuestion("Rates", 7), prompt: "A different leaf makes 5 g an hour. How much in 3 hours?", steps: ["Rate × time", "5 × 3 = 15 g"], answer: "15 g" }] };
      } else {
        const topics = ((prompt.match(/Every topic that must be covered: (.*)/) || [])[1] || "General").split("; ");
        const want = Number((prompt.match(/Write (\d+) "core"/) || [])[1]) || 4;
        out = { questions: [...Array.from({ length: want }, (_, i) => fakeQuestion(topics[i % topics.length], i)), fakeQuestion(topics[0], want, "challenge")] };
      }
      return res.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(out) }] } }], usageMetadata: { promptTokenCount: 1200, candidatesTokenCount: 900 } }));
    }
    res.statusCode = 404;
    res.end("{}");
  });

  // The live tutor.
  server.on("upgrade", (req, socket) => {
    const token = new URL(req.url, "http://x").searchParams.get("access_token") || "";
    const n = Number(token.replace("auth_tokens/fake-", ""));
    if (!/BidiGenerateContentConstrained/.test(req.url) || !(n >= 1 && n <= tokens.length)) { socket.end("HTTP/1.1 401 Unauthorized\r\n\r\n"); return; }
    const accept = crypto.createHash("sha1").update(req.headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    const conn = { token: n, setup: tokens[n - 1].bidiGenerateContentSetup, sent: [], audioChunks: 0 };
    live.push(conn);
    const send = (m) => { if (!socket.destroyed) socket.write(wsFrame(JSON.stringify(m))); };
    const say = (words) => {
      for (const w of words.match(/\S+\s*/g) || []) send({ serverContent: { outputTranscription: { text: w } } });
      send({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: SILENCE } }] } } });
    };
    const done = () => send({ serverContent: { turnComplete: true } });
    let calls = 0;
    const tool = (functionCalls) => send({ toolCall: { functionCalls: functionCalls.map((f) => ({ id: `call${++calls}`, ...f })) } });
    let buf = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      const r = wsRead(Buffer.concat([buf, chunk]));
      buf = r.rest;
      for (const raw of r.messages) {
        const m = JSON.parse(raw);
        conn.sent.push(m);
        if (m.setup) { send({ setupComplete: {} }); send({ sessionResumptionUpdate: { resumable: true, newHandle: `handle-${n}` } }); continue; }
        if (m.realtimeInput?.audio) { conn.audioChunks++; continue; }
        if (m.toolResponse) {
          if (!m.toolResponse.functionResponses.some((f) => /ask_which_topics|recommend_videos/.test(f.name))) say("Have a go at that question in the chat.");
          done();
          continue;
        }
        const t = m.realtimeInput?.text || "";
        if (!t) continue;
        // "[app: ...] request" is the app passing on what the student asked for.
        const asked = t.replace(/^\[app:[^\]]*\]\s*/, "");
        if (!asked && t.startsWith("[app: The session has started")) { say("Hi there! What would you like to work on today?"); done(); continue; }
        if (/^\[app: The student answered your quick check/.test(t)) { say(/That is correct/.test(t) ? "Exactly right. Let's keep going." : "Not quite. Let's look at it another way."); done(); continue; }
        if (/don't understand/i.test(asked)) {
          say("No problem. Which parts feel shaky?");
          tool([{ name: "ask_which_topics", args: { question: "Which parts feel shaky?", topics: ["Light reactions", "The Calvin cycle", "Why leaves are green"] } }]);
          continue;
        }
        if (/^\[app: The student picked the topics/.test(t)) {
          say("Let's take the light reactions first. I'll find you a video too.");
          tool([{ name: "recommend_videos", args: { videos: [{ search: "photosynthesis light reactions and calvin cycle", covers: ["Light reactions", "The Calvin cycle"], channels: ["Some Other Channel", "Khan Academy"] }] } }]);
          continue;
        }
        if (/^\[app: Shown in the chat/.test(t)) { say("I've put a Khan Academy video in the chat for later."); done(); continue; }
        if (!asked && !/Teach unit|walk_through/.test(t)) { say("Okay."); done(); continue; }
        if (/practice/i.test(asked)) {
          say("Good idea. I'll write you some practice questions.");
          tool([{ name: "create_practice_set", args: { title: "Photosynthesis", topics: ["Inputs", "Rates"] } }]);
          continue;
        }
        say("Let's look at how plants make food. I'll write it on the board.");
        tool([
          { name: "new_page", args: { title: "Photosynthesis" } },
          { name: "write", args: { text: "Plants make glucose from light", style: "heading" } },
          { name: "write", args: { text: "Light is the energy source", style: "key" } },
          { name: "write_math", args: { latex: "6CO_2 + 6H_2O \\rightarrow C_6H_{12}O_6 + 6O_2", caption: "the whole recipe" } },
          { name: "write", args: { text: "Plants get food from the soil", style: "warning" } },
          { name: "draw_graph", args: { title: "More light, faster", x_label: "light", y_label: "rate", series: [{ label: "rate", points: [{ x: 0, y: 0 }, { x: 2, y: 4 }, { x: 4, y: 6 }, { x: 8, y: 7 }] }] } },
          { name: "draw_sketch", args: { title: "A leaf", elements: [{ shape: "ellipse", x: 50, y: 50, w: 60, h: 40, color: "green", text: "leaf" }, { shape: "arrow", x: 10, y: 10, x2: 30, y2: 35, color: "orange", text: "light" }] } },
          { name: "highlight", args: {} },
          { name: "update_learner_profile", args: { observations: ["Likes a picture first"], prefers_visuals: true } },
          { name: "check_understanding", args: { question: "Where does a plant's food come from?", choices: ["The soil", "Light, water and CO₂"], correct_index: 1, skill: "inputs of photosynthesis" } },
        ]);
      }
      if (r.closed) socket.end();
    });
    socket.on("error", () => {});
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, tokens, live, text, ctl, youtube })));
}
