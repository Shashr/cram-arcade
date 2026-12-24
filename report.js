/* Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.

   "Report a problem": on every answer the AI wrote.
   A student who spots a wrong answer says what is wrong with it; the question, the answer and the
   set's id go to the developers (POST /api/quality, action "report"), never who sent it. The id is
   what lets them look up which AI model and which instructions wrote it (api/_trace.js).
   Also here: the line under a set's terms that says where the set came from. */
(() => {
"use strict";
const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const dialog = $("report"), form = $("report-form"), status = $("report-status"), note = $("report-note"), send = $("report-send");
const sent = new Set(); // what this visit has already reported, so a button can't be pressed twice
const keyOf = (src) => `${src.kind}|${src.trace || ""}|${src.question}|${src.answer}`;
let current = null; // { src, button }

// "claude-haiku-5-5-20260901" -> "Claude Haiku 5.5"
const modelName = (id) => String(id || "").replace(/-\d{8}$/, "").replace(/-(\d+)-(\d+)$/, " $1.$2").replace(/-/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase());
const FROM = { topic: "a topic you typed", notes: "your notes", file: "your file", set: "your study set" };

function paint(button, src) {
  const done = sent.has(keyOf(src));
  button.disabled = done;
  button.textContent = done ? "Reported. Thanks, we'll check it." : "Report a problem";
}
// A quiet button for one AI-written answer. src: { kind, question, answer, options?, explanation?, trace?, edited? }
window.reportButton = (src) => {
  const b = make("button", "report-btn");
  b.type = "button";
  paint(b, src);
  b.addEventListener("click", () => openReport(src, b));
  return b;
};
function openReport(src, button) {
  if (typeof needAccount === "function" && !needAccount("report a problem")) return;
  current = { src, button };
  form.reset();
  status.textContent = ""; status.className = "status";
  send.disabled = false;
  $("report-q").textContent = src.question;
  $("report-a").textContent = src.answer;
  $("report-a-label").textContent = src.kind === "help" ? "What it said" : "The answer it gives";
  $("report-several").hidden = !src.options?.length;
  dialog.showModal();
}
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const reason = new FormData(form).get("report-reason");
  if (!reason) { status.className = "status error"; status.textContent = "Pick what's wrong first."; form.querySelector('input[name="report-reason"]').focus(); return; }
  const { src, button } = current;
  send.disabled = true;
  status.className = "status"; status.textContent = "Sending…";
  try {
    const res = await fetch(`${API}/api/quality`, { method: "POST", headers: aiHeaders(true), body: JSON.stringify({ action: "report", ...src, reason, note: note.value.trim() }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Couldn't send that. Try again.");
    sent.add(keyOf(src));
    paint(button, src);
    dialog.close();
  } catch (err) {
    status.className = "status error";
    status.textContent = err.message === "Failed to fetch" ? "Couldn't reach the server. Check your connection." : err.message;
    send.disabled = false;
  }
});
$("report-cancel").addEventListener("click", () => dialog.close());
$("report-x").addEventListener("click", () => dialog.close());

/* ---------- Which answers can be reported ---------- */
// A set the AI wrote: it carries a trace, or it was made before sets had one.
const aiSet = (set = state.set, kind = state.kind) => Boolean(set?.trace?.id) || kind === "ai" || kind === "lesson";
const fromSet = (set) => ({ trace: set?.trace?.id || "", ...(set?.edited ? { edited: true } : {}) });
// A quiz-game question knows what it was made from (its `src`, set in gameQuestions).
window.reportGameQuestion = (q) => {
  const s = q?.src;
  if (!s) return null;
  if (s.kind === "practice") return window.reportButton({ kind: "practice", question: s.q.prompt, options: s.q.options, answer: s.q.options ? s.q.options[s.q.answer] : s.q.accept?.[0] || "", explanation: s.q.explanation, trace: s.q.trace || "" });
  if (!aiSet()) return null;
  return window.reportButton(s.kind === "card"
    ? { kind: "card", question: s.c.front, answer: s.c.back, ...fromSet(state.set) }
    : { kind: "quiz", question: s.q.question, options: s.q.options, answer: s.q.options[s.q.answer], explanation: s.q.explanation, ...fromSet(state.set) });
};
// A practice or exam question. The AI's own have a topic; ones made from the set carry the set's id.
window.reportPracticeQuestion = (q, right) => {
  if (!q || !(q.trace || q.topic)) return null;
  return window.reportButton({ kind: "practice", question: q.prompt, options: q.options, answer: right || (q.criteria || []).join("; "), explanation: q.explanation, trace: q.trace || "" });
};
// The flashcard on show.
window.paintCardReport = () => {
  const box = $("card-report"), card = state.set?.cards[state.order[state.index]];
  box.replaceChildren();
  if (card && aiSet()) box.append(window.reportButton({ kind: "card", question: card.front, answer: card.back, ...fromSet(state.set) }));
};

/* ---------- Where a set came from ---------- */
window.paintOrigin = () => {
  const line = $("terms-origin"), t = state.set?.trace;
  line.hidden = !t?.id;
  if (!t?.id) return;
  const day = t.at ? new Date(t.at).toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" }) : "";
  line.replaceChildren(
    document.createTextNode(`Written by ${modelName(t.model) || "AI"}${FROM[t.from] ? ` from ${FROM[t.from]}` : ""}${day ? ` on ${day}` : ""}${state.set.edited ? ", then edited by you" : ""}. Set `),
    make("span", "trace-id", t.id),
  );
};
// Once there is a published result, a new set says how the AI did in the last test.
window.accuracyNote = async (host) => {
  host.hidden = true;
  const a = (await getConfig()).accuracy;
  if (!a?.n) return;
  const link = make("a", "", "How we test it");
  link.href = "accuracy.html";
  host.replaceChildren(document.createTextNode(`In our last test, ${Math.floor(a.share * 100)}% of ${a.n} quiz and practice answers were right. `), link);
  host.hidden = false;
};
if (state.set) { window.paintCardReport(); window.paintOrigin(); }
})();
