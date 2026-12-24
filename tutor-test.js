/* Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.

   The developers' tutor test. Not loaded for students: app.js loads it only for an address with
   ?tutor-test=<run id>, and the server gives lessons only to a developer's account.

   It teaches a pretend student in the real Learn page: the same tutor, the same board, the same
   checks. It types what the lesson says, waits for the tutor to finish, and records everything that
   was said, asked for and drawn. Nothing is played, saved on this device or counted as use. The
   recording goes to the server, where it is checked against an answer key (api/_tutoreval.js). */
(async () => {
"use strict";
const runId = new URLSearchParams(location.search).get("tutor-test");
const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const QUIET = Number(window.TUTOR_TEST_QUIET) || 5000; // this long with nothing happening means the tutor has finished
const SPOKEN = QUIET * 2.4; // the tutor has answered, and then nothing at all for this long: it has finished, even if it never said so
const LONGEST = 120_000; // the longest one answer may take

const panel = make("aside", "tt-panel"), line = make("p", "tt-line", "Getting the lessons…"), bar = make("div", "tt-bar"), fill = make("i"), stopBtn = make("button", "btn btn-small", "Stop after this lesson");
panel.setAttribute("role", "status");
bar.append(fill); stopBtn.type = "button";
panel.append(make("strong", "", "Tutor test"), line, bar, stopBtn);
document.body.append(panel);
let stop = "", stopped = false;
stopBtn.addEventListener("click", () => { stop = "Stopped. What was recorded is saved, and Continue on the checks page picks up the rest."; stopBtn.disabled = true; });
const finish = (text) => { stopped = true; line.textContent = text; stopBtn.remove(); if (!panel.querySelector("a")) { const a = make("a", "btn btn-small btn-primary", "See the results"); a.href = "checks.html#tutor"; panel.append(a); } document.body.dataset.tutorTest = "done"; };
window.addEventListener("beforeunload", (e) => { if (!stopped) e.preventDefault(); });

async function api(body, query = "") {
  const res = await fetch(`/api/quality${query}`, { method: body ? "POST" : "GET", headers: aiHeaders(true), body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

let events = [], began = 0, lastAt = 0, waitingFor = false;
function log(type, data) {
  const now = Date.now();
  lastAt = now;
  if (type === "sent") {
    waitingFor = true;
    // What the app itself tells the tutor. The student's own words are recorded where they are typed.
    if (/^\s*\[app:/.test(data.text) && !/^\s*\[app: The session has started/.test(data.text)) events.push({ at: now - began, type: "nudge", text: data.text });
    return;
  }
  // The app took back words before they were heard: they aren't part of the lesson.
  if (type === "unsaid") {
    let left = data.chars;
    for (let i = events.length - 1; i >= 0 && left > 0 && events[i].type !== "student"; i--) if (events[i].type === "said") { const n = Math.min(left, events[i].text.length); events[i].text = events[i].text.slice(0, events[i].text.length - n); left -= n; if (!events[i].text) events.splice(i, 1); }
    return;
  }
  if (type === "turn-end") { waitingFor = false; events.push({ at: now - began, type }); return; }
  const prev = events.at(-1);
  if (type === "said" && prev?.type === "said") { prev.text += data.text; return; }
  // A copy, because the page goes on changing the objects it hands over.
  let copy; try { copy = JSON.parse(JSON.stringify(data)); } catch { copy = {}; }
  events.push({ at: now - began, type, ...copy });
}
const heard = () => { const i = events.findLastIndex((e) => e.type === "student"); return events.slice(i + 1).some((e) => e.type === "said" && e.text.trim()); };
// Waits until the tutor has said its piece and nothing is still arriving or being drawn.
async function settled() {
  const from = Date.now();
  while (Date.now() - from < LONGEST) {
    await sleep(200);
    if (!tutor.state.connected && !tutor.state.connecting && !tutor.state.reconnecting) return "ended";
    const quiet = Date.now() - lastAt;
    if (!waitingFor && quiet > QUIET && !tutor.test.busy()) return "";
    if (quiet > SPOKEN && heard()) return ""; // the live model doesn't always send the end of its turn after a tool call
    if (quiet > 45_000) return "silent";
  }
  return "too long";
}
function type(text) {
  events.push({ at: Date.now() - began, type: "student", text });
  lastAt = Date.now(); waitingFor = true;
  const box = document.getElementById("tutor-input");
  box.value = text;
  box.dispatchEvent(new Event("input", { bubbles: true }));
  document.getElementById("tutor-composer").requestSubmit(); // exactly as if a student had typed it and pressed Send
}
async function teach(lesson) {
  // Whatever the last lesson left half drawn is finished first, so it can't turn up in this one.
  tutor.board.skip();
  for (let i = 0; i < 50 && tutor.test.busy(); i++) await sleep(200);
  tutor.test.fresh();
  events = []; began = Date.now();
  let ended = "";
  for (const text of lesson.say) {
    type(text);
    await sleep(300);
    ended = await settled();
    if (ended === "ended" || ended === "silent") { events.push({ at: Date.now() - began, type: "stopped", text: ended === "ended" ? "the connection to the tutor closed" : "the tutor went silent" }); break; }
  }
  tutor.end(true);
  await sleep(1200);
  return { events, ended };
}

if (!(await getConfig()) || !safeGet("cram-session")) return finish("Sign in with a developer's Google account first, then open this again.");
const { status, data } = await api(null, `?view=tutor-todo&id=${encodeURIComponent(runId)}`);
if (status !== 200) return finish(data.error || "Couldn't get the lessons.");
if (!data.current && data.lessons.length) return finish("The tutor has changed since this run began, so it can't be finished. Start a new one.");
for (const d of document.querySelectorAll("dialog[open]")) d.close();
goPage("learn");
tutor.test.on({ log, learner: data.student.learner, grade: data.student.grade, name: data.student.name });
tutor.board.speed = 40; // the drawing itself is instant; only what is drawn matters here

const saving = [], failed = [];
let done = data.total - data.lessons.length;
const show = (text) => { line.textContent = text; fill.style.width = `${(done / data.total) * 100}%`; };
async function save(lesson, recording) {
  const out = await api({ action: "tutor-lesson", id: runId, lesson: lesson.id, ...(recording ? { recording } : {}) }).catch(() => ({ status: 0, data: { error: "Couldn't reach the server." } }));
  if (out.status === 200) { done++; return; }
  failed.push(`${lesson.title}: ${out.data.error || "it wasn't saved."}`);
  if (out.data.budget || out.status === 401 || out.status === 403) stop = out.data.error;
}
let refused = 0;
for (let i = 0; i < data.lessons.length && !stop; i++) {
  const lesson = data.lessons[i];
  if (lesson.recording) { saving.push(save(lesson)); continue; } // already taught; only its check failed
  show(`Lesson ${data.total - data.lessons.length + i + 1} of ${data.total}: ${lesson.title}`);
  const rec = await teach(lesson);
  const spoke = rec.events.some((e) => e.type === "said" || e.type === "tool");
  if (!spoke) {
    // The tutor never started: the connection or Google's free limit, not the teaching. Wait and try again.
    const why = rec.events.filter((e) => e.type === "note").at(-1)?.text || "The tutor didn't start.";
    if (++refused > 3) { stop = `Stopped: ${why}`; break; }
    show(`${why} Trying again in a minute.`);
    await sleep(window.TUTOR_TEST_QUIET ? 200 : 60_000);
    i--;
    continue;
  }
  refused = 0;
  saving.push(save(lesson, rec));
}
show("Checking the last lessons…");
await Promise.all(saving);
show("");
finish(stop || (failed.length ? `Finished, but ${failed.length} lesson${failed.length === 1 ? "" : "s"} couldn't be checked. ${failed[0]}` : "Finished. Every lesson has been taught and checked."));
})();
