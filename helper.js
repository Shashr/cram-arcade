/* Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.

   Quick help: the chat in the corner.
   A student types a quick question and gets a short answer from Claude (POST /api/practice, action "ask").
   When the answer says a proper lesson would help, the chat offers one; saying yes opens Learn
   with that lesson already set up for the AI teacher (tutor.teach).
   It keeps out of the way where it would spoil the point: it is hidden on Learn (the teacher is
   already there) and while a game is open, and a practice session or mock exam covers it. */
(() => {
"use strict";
const box = $("helper"), fab = $("helper-open"), panel = $("helper-panel"), log = $("helper-log"), form = $("helper-form"), input = $("helper-input");
const STARTERS = ["What is the difference between mitosis and meiosis?", "How do I factor x² + 5x + 6?", "Where do I make a mock exam?"];
const turns = []; // { role: "student" | "helper", text } for this visit only; nothing is saved
let busy = false;

const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const toEnd = () => { log.scrollTop = log.scrollHeight; };
function bubble(role, text) {
  const b = make("div", `helper-msg is-${role}`, text);
  log.append(b);
  toEnd();
  return b;
}
function intro() {
  if (log.childElementCount) return;
  const hi = make("div", "helper-intro");
  hi.append(make("strong", "", "Got a quick question?"), make("p", "", "Ask about anything you're studying, or how to do something in Study Saga. If it needs a proper lesson, I'll offer to set one up."));
  const chips = make("div", "helper-chips");
  for (const s of STARTERS) { const c = make("button", "helper-chip", s); c.type = "button"; c.addEventListener("click", () => ask(s)); chips.append(c); }
  hi.append(chips);
  log.append(hi);
}
function open(yes) {
  panel.hidden = !yes;
  fab.setAttribute("aria-expanded", String(yes));
  box.classList.toggle("is-open", yes);
  if (yes) { intro(); toEnd(); input.focus({ preventScroll: true }); } else fab.focus({ preventScroll: true });
}
// What the student is working on, so "why is this wrong" style questions have something to go on.
function studying() {
  const c = window.tutor?.state?.course;
  if (currentPage === "learn" && c) return `${c.name}${c.section ? `, section ${c.section} ${c.sectionTitle || ""}` : ""}`.trim();
  return typeof state !== "undefined" && state.set?.title ? `the study set "${state.set.title}"` : "";
}
// The offer to turn a quick answer into a lesson. Yes opens Learn with the request typed in and the context attached.
function offerLesson(lesson, question, answer) {
  const card = make("div", "helper-offer");
  card.append(make("strong", "", `Want a full lesson on ${lesson.topic}?`), make("p", "", lesson.reason || "Your AI teacher can go through it step by step on the whiteboard."));
  const row = make("div", "helper-offer-row"), yes = make("button", "btn btn-primary btn-small", "Take me to the lesson"), no = make("button", "btn btn-small", "No thanks");
  yes.type = no.type = "button";
  yes.addEventListener("click", () => {
    if (typeof needAccount === "function" && !needAccount("learn with the AI tutor")) return;
    open(false);
    window.tutor.teach(`Teach me ${lesson.topic}.`, { title: lesson.topic, label: "Lesson from quick help:", material: `The student asked in quick help: "${question}"\nThe short answer they were given: "${answer}"\nThey chose a full lesson on: ${lesson.topic}.\nStart from what they asked, find out what they already know, then teach ${lesson.topic} step by step with a diagram or a worked example, and check their understanding as you go.` });
  });
  no.addEventListener("click", () => { card.remove(); input.focus({ preventScroll: true }); });
  row.append(yes, no);
  card.append(row);
  log.append(card);
  toEnd();
}
async function ask(text) {
  const question = String(text || "").trim().slice(0, 500);
  if (!question || busy) return;
  if (typeof needAccount === "function" && !needAccount("ask the AI helper")) return;
  log.querySelector(".helper-intro")?.remove();
  log.querySelectorAll(".helper-offer, .report-btn:not(:disabled)").forEach((n) => n.remove()); // an offer not taken goes when the next question is asked
  busy = true; form.classList.add("is-busy"); input.value = "";
  bubble("student", question);
  const wait = bubble("helper", "Thinking…"); wait.classList.add("is-waiting");
  try {
    const res = await fetch(`${API}/api/practice`, { method: "POST", headers: aiHeaders(true), body: JSON.stringify({ action: "ask", device: DEVICE_ID, question, history: turns.slice(-6), page: currentPage, studying: studying(), grade: typeof gradeLabel === "function" ? gradeLabel(player.profile?.grade) || "" : "" }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.answer) {
      wait.classList.remove("is-waiting"); wait.classList.add("is-error");
      wait.textContent = res.status === 401 ? "Sign in to ask the helper." : data.error || "Couldn't answer that. Try again.";
      if (res.status === 401 && typeof needAccount === "function") needAccount("ask the AI helper");
      input.value = question; // nothing was lost: the question is back in the box
      return;
    }
    wait.classList.remove("is-waiting");
    wait.textContent = data.answer;
    if (window.reportButton) { const r = window.reportButton({ kind: "help", question, answer: data.answer, trace: data.trace || "" }); r.classList.add("in-help"); wait.after(r); }
    turns.push({ role: "student", text: question }, { role: "helper", text: data.answer });
    if (turns.length > 12) turns.splice(0, turns.length - 12);
    if (data.lesson?.topic) offerLesson(data.lesson, question, data.answer);
    $("helper-left").textContent = Number.isFinite(data.left) && data.left <= 5 ? `${data.left} quick question${data.left === 1 ? "" : "s"} left today. ` : "";
    toEnd();
  } catch {
    wait.classList.remove("is-waiting"); wait.classList.add("is-error");
    wait.textContent = "Couldn't reach the helper. Check your connection and try again.";
    input.value = question;
  } finally {
    busy = false; form.classList.remove("is-busy");
    if (!panel.hidden) input.focus({ preventScroll: true });
  }
}
fab.addEventListener("click", () => { if (typeof fx !== "undefined") fx.play?.("click"); open(panel.hidden); });
$("helper-close").addEventListener("click", () => open(false));
form.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value); });
input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(input.value); } });
box.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { e.stopPropagation(); open(false); } });
// Called by goPage. The helper steps aside on Learn and during games.
window.helperPage = (name) => {
  const hide = name === "learn" || name === "study";
  box.hidden = hide;
  if (hide && !panel.hidden) { panel.hidden = true; fab.setAttribute("aria-expanded", "false"); box.classList.remove("is-open"); }
};
window.helperPage(typeof currentPage === "string" ? currentPage : "home");
window.helper = { ask, open, turns };
})();
