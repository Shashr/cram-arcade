// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Traceability: where a set, a batch of practice questions or a quick answer came from.
//
// Every AI reply that a student studies from gets a short id (like S-7KQ2M9XA). The server
// keeps one small record under it: which model wrote it, which version of our instructions it
// was given, when, and what kind of material it was made from. The id travels with the set and
// its questions, so when one turns out to be wrong we can say exactly what produced it, and
// find out whether the same model or instructions produced other mistakes.
//
// The record never says who asked, and never holds the notes, files or topic they gave.
import crypto from "node:crypto";
import { db } from "./_db.js";

const KEEP_DAYS = { S: 400, P: 400, Q: 30 }; // sets, practice questions, quick answers
const LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O or 1/I, so an id can be read out loud
export const TRACE_ID = /^[SPQ]-[2-9A-HJ-NP-Z]{8}$/;

export function newTraceId(kind) {
  return `${kind}-${[...crypto.randomBytes(8)].map((b) => LETTERS[b % LETTERS.length]).join("")}`;
}
// A version for our instructions, worked out from the instructions themselves: change a word
// of a prompt and the version changes, so nobody has to remember to bump a number.
export const promptVersion = (...parts) => crypto.createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 8);

// Saves the record and returns the part that goes to the browser with the set. A database
// hiccup must never cost a student their set, so a failed save is only logged.
export async function trace(kind, { model, prompt, from, ...more }) {
  const id = newTraceId(kind), at = Date.now();
  const record = { id, model: String(model || "").slice(0, 80), prompt, from, at, ...more };
  try {
    await db.set(`trace:${id}`, JSON.stringify(record));
    await db.expire(`trace:${id}`, KEEP_DAYS[kind] * 86400);
  } catch (err) { console.error("trace not saved", id, err.message); }
  return { id, model: record.model, prompt, from, at };
}
export async function readTrace(id) {
  if (!TRACE_ID.test(String(id || ""))) return null;
  try { return JSON.parse((await db.get(`trace:${id}`)) || "null"); } catch { return null; }
}
