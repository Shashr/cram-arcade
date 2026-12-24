// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Tells the page which optional features this server has set up.
// Client IDs are public by design (they're visible in every sign-in page).
import { db } from "./_db.js";
import { cors } from "./_cors.js";
import { signInRequired } from "./_gate.js";
import { publicPlans } from "./_plans.js";
import { SECRET } from "./_session.js";

// The headline of the published accuracy test (see quality.js), read at most every five minutes.
let accuracy = { v: null, at: 0 };
async function headline() {
  if (Date.now() - accuracy.at < 300_000) return accuracy.v;
  try {
    const p = JSON.parse((await db.get("eval:published")) || "null");
    accuracy = { v: p ? { share: p.share, n: p.n, at: p.at } : null, at: Date.now() };
  } catch { accuracy = { v: accuracy.v, at: Date.now() }; }
  return accuracy.v;
}

export default async function handler(req, res) {
  if (cors(req, res)) return;
  res.status(200).json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || null,
    microsoftClientId: process.env.MICROSOFT_CLIENT_ID || null,
    tutor: Boolean(process.env.GEMINI_API_KEY), // the live AI tutor on Learn is set up
    database: db.mode, // "online" or "test"
    ...publicPlans(), // what Free and Premium include, so the Plans screen never shows numbers the server doesn't use
    emailSignIn: Boolean(SECRET), // email and password accounts need nothing but the session secret
    signInRequired: signInRequired(),
    accuracy: await headline(), // null until a result has been published
  });
}
