// Cram Arcade (c) 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Creating sets, the AI tutor, practice building and marking, and the teacher's voice all need
// an account. Visitors can still play the built-in example set, which uses no server features.
// REQUIRE_SIGN_IN=0 turns this off (local development and most of the automated tests).
import { readSession } from "./_session.js";

export const signInRequired = () => process.env.REQUIRE_SIGN_IN !== "0";
// Sends the 401 itself and returns true when the request has to stop.
// Pass the session the caller already checked (from liveSession) so an ended sign-in is refused.
export function needsAccount(req, res, session = readSession(req)) {
  if (!signInRequired() || session) return false;
  res.status(401).json({ error: "Sign in to use this.", signIn: true });
  return true;
}
