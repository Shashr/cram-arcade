// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Tells the page which optional features this server has set up.
// Client IDs are public by design (they're visible in every sign-in page).
import { db } from "./_db.js";
import { cors } from "./_cors.js";
import { signInRequired } from "./_gate.js";
import { publicPlans } from "./_plans.js";
import { SECRET } from "./_session.js";

export default function handler(req, res) {
  if (cors(req, res)) return;
  res.status(200).json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || null,
    microsoftClientId: process.env.MICROSOFT_CLIENT_ID || null,
    tutor: Boolean(process.env.GEMINI_API_KEY), // the live AI tutor on Learn is set up
    database: db.mode, // "online" or "test"
    ...publicPlans(), // what Free and Premium include, so the Plans screen never shows numbers the server doesn't use
    emailSignIn: Boolean(SECRET), // email and password accounts need nothing but the session secret
    signInRequired: signInRequired(),
  });
}
