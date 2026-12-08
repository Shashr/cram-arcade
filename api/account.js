// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Sign in with Microsoft or Google, and keep a player's progress in the cloud so it
// follows them between devices.
//
// Requests:
//   POST { action: "signin-microsoft", accessToken }   from Microsoft's sign-in page (User.Read)
//   POST { action: "signin", credential }   credential = the ID token from Google's sign-in button
//        -> { session, profile, data }       session = our own signed token for later requests
//   GET  (header Authorization: Bearer <session>)        -> { profile, data }
//   POST { action: "save", data } (same header)          -> { ok, savedAt }
//   POST { action: "delete" } (same header)              -> { ok }  deletes the account for good
//
// Email and password (no outside service needed):
//   POST { action: "signup", email, password, name }     -> { session, profile, data, recoveryCode }
//   POST { action: "login", email, password }            -> { session, profile, data }
//   POST { action: "reset", email, recoveryCode, password } -> { session, profile, data, recoveryCode }
//   POST { action: "password", current, password } (signed in) -> { ok }
//   POST { action: "recovery", current } (signed in)           -> { recoveryCode }
// Passwords are never stored: only a salted scrypt hash. There is no email service, so a
// forgotten password is reset with the recovery code shown once at sign-up, not by email.
//
// Setup (see README): MICROSOFT_CLIENT_ID and/or GOOGLE_CLIENT_ID, and SESSION_SECRET =
// any long random text. We only use the player's name and email.

import { db } from "./_db.js";
import { cors } from "./_cors.js";
import { SECRET, makeSession, readSession } from "./_session.js";
import { tooMany, SLOW_DOWN } from "./_ratelimit.js";
import crypto from "node:crypto";
import { count, seen, bumpTotal, countSignupSource, forget } from "./_analytics.js";
import { planOf, publicPlans } from "./_plans.js";
import { isAdmin, mailKey } from "./admin.js";
import { forgetStreak } from "./_streak.js";

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const MS_CLIENT_ID = process.env.MICROSOFT_CLIENT_ID;
// Microsoft Graph "who am I" endpoint. If Microsoft accepts the token, we know who signed in.
const GRAPH_ME_URL = process.env.GRAPH_ME_URL || "https://graph.microsoft.com/v1.0/me";
// Google's official endpoint for checking a sign-in token. Can be swapped out for tests.
const TOKENINFO_URL = process.env.GOOGLE_TOKENINFO_URL || "https://oauth2.googleapis.com/tokeninfo";
const MAX_DATA_BYTES = 900_000; // big AI sets (up to 40 cards) add up across 30 saved sets

async function checkGoogleToken(credential) {
  const res = await fetch(`${TOKENINFO_URL}?id_token=${encodeURIComponent(credential)}`);
  if (!res.ok) throw new Error("Google didn't accept that sign-in. Try again.");
  const info = await res.json();
  const issuers = ["accounts.google.com", "https://accounts.google.com"];
  if (info.aud !== CLIENT_ID || !issuers.includes(info.iss) || Number(info.exp) * 1000 < Date.now() || !info.sub) {
    throw new Error("That sign-in wasn't for this site. Try again.");
  }
  return {
    name: String(info.given_name || info.name || "").slice(0, 40),
    email: String(info.email || "").slice(0, 120),
    picture: String(info.picture || "").slice(0, 500),
    // Google says whether it has checked that this person owns the address.
    verified: info.email_verified === true || info.email_verified === "true",
    sub: String(info.sub),
  };
}

async function checkMicrosoftToken(accessToken) {
  const res = await fetch(`${GRAPH_ME_URL}?$select=id,displayName,givenName,mail,userPrincipalName`, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error("Microsoft didn't accept that sign-in. Try again.");
  const me = await res.json();
  if (!me.id) throw new Error("Microsoft didn't say who signed in. Try again.");
  // Microsoft Graph accepts tokens made for ANY app, so check this one was made for Cram
  // Arcade. Otherwise another website a student signs in to could use their token to sign
  // in here as them. (Graph has already checked the token is real, so its contents can be read.)
  let madeFor = "";
  try { const claims = JSON.parse(Buffer.from(accessToken.split(".")[1] || "", "base64url").toString()); madeFor = String(claims.appid || claims.azp || ""); } catch { /* not a readable token */ }
  if (madeFor !== MS_CLIENT_ID) throw new Error("That sign-in wasn't for this site. Try again.");
  return {
    name: String(me.givenName || me.displayName || "").slice(0, 40),
    email: String(me.mail || me.userPrincipalName || "").slice(0, 120),
    picture: "",
    sub: `ms:${me.id}`,
  };
}

const userKey = (sub) => `user:${sub}`;

/* ---------- Email and password ---------- */
// The email itself is only kept in the profile. The lookup key is a hash of it, so the list of
// keys in the database isn't a list of students' email addresses.
const cleanEmail = (v) => String(v ?? "").trim().toLowerCase().slice(0, 120);
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const emailKey = (email) => `emailacct:${crypto.createHash("sha256").update(email).digest("hex")}`;
const WRONG = "That email and password don't match an account.";
function hashSecret(secret, salt = crypto.randomBytes(16).toString("hex")) {
  return { salt, hash: crypto.scryptSync(String(secret), salt, 64).toString("hex") };
}
function matches(secret, stored) {
  if (!stored?.salt || !stored?.hash) return false;
  const a = Buffer.from(hashSecret(secret, stored.salt).hash, "hex"), b = Buffer.from(stored.hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function passwordProblem(password, email) {
  const p = String(password ?? "");
  if (p.length < 8) return "Use a password of at least 8 characters.";
  if (p.length > 200) return "That password is too long.";
  if (p.toLowerCase() === email || p.toLowerCase() === email.split("@")[0]) return "Don't use your email as your password.";
  if (/^(.)\1+$/.test(p) || ["password", "12345678", "123456789", "qwertyuiop", "password1"].includes(p.toLowerCase())) return "That password is too easy to guess.";
  return "";
}
// Shown once. Letters and digits that can't be confused with each other, in four groups.
function newRecoveryCode() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 4 }, () => Array.from(crypto.randomBytes(4), (b) => alphabet[b % alphabet.length]).join("")).join("-");
}
const normalCode = (v) => String(v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
// Checked against when there's no such account, so a wrong email takes as long as a wrong password.
const NOBODY = hashSecret(crypto.randomBytes(16).toString("hex"));
// A sign-in made before the account was deleted no longer works.
async function liveSession(req) {
  const session = readSession(req);
  if (!session) return null;
  const endedAt = Number(await db.get(`${userKey(session.sub)}:ended`)) || 0;
  return endedAt && !(session.iat > endedAt) ? null : session;
}
// What the page needs to know about the account beyond its data: the plan, and whether to
// show the developers' link. Both are read on the server; the page can't set either.
async function extras(session) {
  return { plan: await planOf(session), ...publicPlans(), admin: await isAdmin(session) };
}

async function loadUser(sub) {
  const [profile, data] = await Promise.all([db.get(`${userKey(sub)}:profile`), db.get(`${userKey(sub)}:data`)]);
  return {
    profile: profile ? JSON.parse(profile) : null,
    data: data ? JSON.parse(data) : null,
  };
}

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (!SECRET) return res.status(500).json({ error: "The server is missing SESSION_SECRET." });
  try {
    if (req.method === "GET") {
      if (await tooMany(req, "acct-read", 1200, 600)) return res.status(429).json(SLOW_DOWN);
      const session = await liveSession(req);
      if (!session) return res.status(401).json({ error: "Please sign in again." });
      seen(session.sub);
      return res.status(200).json({ ...(await loadUser(session.sub)), ...(await extras(session)) });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "Use GET or POST." });

    const body = req.body || {};
    if (body.action === "signin" || body.action === "signin-microsoft") {
      const microsoft = body.action === "signin-microsoft";
      if (microsoft ? !MS_CLIENT_ID : !CLIENT_ID) return res.status(503).json({ error: "That sign-in isn't set up on this site." });
      if (await tooMany(req, "signin", 60, 600)) return res.status(429).json(SLOW_DOWN);
      let who;
      try {
        who = microsoft
          ? await checkMicrosoftToken(String(body.accessToken || ""))
          : await checkGoogleToken(String(body.credential || ""));
      } catch (err) {
        return res.status(401).json({ error: err.message });
      }
      const { sub, ...rest } = who;
      const profile = { ...rest, provider: microsoft ? "microsoft" : "google" };
      const isNew = !(await db.get(`${userKey(sub)}:profile`));
      await db.set(`${userKey(sub)}:profile`, JSON.stringify(profile));
      if (profile.email) await db.set(mailKey(profile.email), sub);
      count(isNew ? "signup" : "signin"); seen(sub, "", isNew ? "signup" : "signin");
      if (isNew) { bumpTotal("accounts"); countSignupSource(sub, body.src, req.headers?.["user-agent"], profile.provider); }
      const { data } = await loadUser(sub);
      return res.status(200).json({ session: makeSession(sub), profile, data, ...(await extras({ sub, iat: Date.now() })) });
    }

    if (body.action === "signup") {
      // A whole class can sign up from one school network, so this is roomy.
      if (await tooMany(req, "signup", 80, 3600)) return res.status(429).json(SLOW_DOWN);
      const email = cleanEmail(body.email);
      const name = String(body.name ?? "").replace(/[<>]/g, "").trim().slice(0, 60);
      if (!validEmail(email)) return res.status(400).json({ error: "That doesn't look like an email address." });
      if (!name) return res.status(400).json({ error: "Add your first name." });
      const problem = passwordProblem(body.password, email);
      if (problem) return res.status(400).json({ error: problem });
      if (await db.get(emailKey(email))) return res.status(409).json({ error: "There's already an account with that email. Sign in instead." });
      const sub = `em:${crypto.randomBytes(12).toString("hex")}`;
      const recoveryCode = newRecoveryCode();
      await db.set(emailKey(email), JSON.stringify({ sub, pw: hashSecret(body.password), rec: hashSecret(normalCode(recoveryCode)), made: Date.now() }));
      const profile = { name, email, picture: "", provider: "email" };
      await db.set(`${userKey(sub)}:profile`, JSON.stringify(profile));
      await db.set(mailKey(email), sub);
      count("signup"); seen(sub, "", "signup"); bumpTotal("accounts");
      countSignupSource(sub, body.src, req.headers?.["user-agent"], "email");
      return res.status(200).json({ session: makeSession(sub), profile, data: null, recoveryCode, ...(await extras({ sub, iat: Date.now() })) });
    }

    if (body.action === "login" || body.action === "reset") {
      const email = cleanEmail(body.email);
      // Guessing is slowed two ways: per network, and per account whatever network it comes from.
      if (await tooMany(req, "login", 150, 600)) return res.status(429).json(SLOW_DOWN);
      if (await tooMany(req, "login-acct", 8, 900, `em:${emailKey(email)}`)) return res.status(429).json({ error: "Too many tries for that account. Wait 15 minutes and try again." });
      const raw = validEmail(email) ? await db.get(emailKey(email)) : null;
      let acct = null;
      try { acct = raw ? JSON.parse(raw) : null; } catch { /* treated as no account */ }
      if (body.action === "login") {
        // The same work and the same message whether or not the account exists.
        const ok = matches(body.password, acct?.pw || NOBODY);
        if (!acct || !ok) return res.status(401).json({ error: WRONG });
      } else {
        const codeOk = matches(normalCode(body.recoveryCode), acct?.rec || NOBODY);
        if (!acct || !codeOk) return res.status(401).json({ error: "That email and recovery code don't match an account." });
        const problem = passwordProblem(body.password, email);
        if (problem) return res.status(400).json({ error: problem });
        // A used code is replaced, and every earlier sign-in on every device stops working.
        const recoveryCode = newRecoveryCode();
        acct = { ...acct, pw: hashSecret(body.password), rec: hashSecret(normalCode(recoveryCode)) };
        await db.set(emailKey(email), JSON.stringify(acct));
        await db.set(`${userKey(acct.sub)}:ended`, String(Date.now()));
        await db.expire(`${userKey(acct.sub)}:ended`, 61 * 86400);
        await new Promise((r) => setTimeout(r, 3)); // so the new sign-in below is later than the cut-off
        const user = await loadUser(acct.sub);
        return res.status(200).json({ session: makeSession(acct.sub), ...user, recoveryCode, ...(await extras({ sub: acct.sub, iat: Date.now() })) });
      }
      const user = await loadUser(acct.sub);
      if (!user.profile) return res.status(401).json({ error: WRONG });
      await db.set(mailKey(email), acct.sub);
      count("signin"); seen(acct.sub, "", "signin");
      return res.status(200).json({ session: makeSession(acct.sub), ...user, ...(await extras({ sub: acct.sub, iat: Date.now() })) });
    }

    // Change the password, or swap the recovery code for a new one. Both need the current password.
    if (body.action === "password" || body.action === "recovery") {
      const session = await liveSession(req);
      if (!session) return res.status(401).json({ error: "Please sign in again." });
      if (await tooMany(req, "pw-change", 10, 900, `acct:${session.sub}`)) return res.status(429).json(SLOW_DOWN);
      const { profile } = await loadUser(session.sub);
      if (profile?.provider !== "email") return res.status(400).json({ error: "This account signs in with Google or Microsoft, so it has no password here." });
      const raw = await db.get(emailKey(profile.email));
      const acct = raw ? JSON.parse(raw) : null;
      // 403, not 401: the sign-in is fine, the password typed just now isn't.
      if (!acct || acct.sub !== session.sub || !matches(body.current, acct.pw)) return res.status(403).json({ error: "Your current password isn't right." });
      if (body.action === "recovery") {
        const recoveryCode = newRecoveryCode();
        await db.set(emailKey(profile.email), JSON.stringify({ ...acct, rec: hashSecret(normalCode(recoveryCode)) }));
        return res.status(200).json({ recoveryCode });
      }
      const problem = passwordProblem(body.password, profile.email);
      if (problem) return res.status(400).json({ error: problem });
      await db.set(emailKey(profile.email), JSON.stringify({ ...acct, pw: hashSecret(body.password) }));
      return res.status(200).json({ ok: true });
    }

    if (body.action === "save") {
      const session = await liveSession(req);
      if (!session) return res.status(401).json({ error: "Please sign in again." });
      if (await tooMany(req, "acct-save", 240, 600, `acct:${session.sub}`)) return res.status(429).json(SLOW_DOWN);
      if (!body.data || typeof body.data !== "object") return res.status(400).json({ error: "Nothing to save." });
      const json = JSON.stringify({ ...body.data, savedAt: Date.now() });
      if (json.length > MAX_DATA_BYTES) return res.status(413).json({ error: "Too much data to save. Delete some old study sets." });
      await db.set(`${userKey(session.sub)}:data`, json);
      return res.status(200).json({ ok: true, savedAt: Date.now() });
    }

    if (body.action === "delete") {
      const session = await liveSession(req);
      if (!session) return res.status(401).json({ error: "Please sign in again." });
      // Every sign-in made up to now stops working, on every device.
      await db.set(`${userKey(session.sub)}:ended`, String(Date.now()));
      await db.expire(`${userKey(session.sub)}:ended`, 61 * 86400); // sessions last 60 days
      // Removes the profile (name, email, picture) and everything synced to the account.
      // The AI usage counter for today stays until it expires on its own (within 3 days),
      // so deleting and signing up again can't be used to reset the daily AI limit.
      const { profile: gone } = await loadUser(session.sub);
      if (gone?.provider === "email" && gone.email) await db.del(emailKey(cleanEmail(gone.email)));
      // The email lookup goes only if it still points at this account (the same address can
      // also belong to a Google account, which is a different account).
      if (gone?.email && (await db.get(mailKey(gone.email))) === session.sub) await db.del(mailKey(gone.email));
      await db.del(`${userKey(session.sub)}:profile`, `${userKey(session.sub)}:data`, `${userKey(session.sub)}:plan`);
      await forget(session.sub); // the developers' activity record for this account
      await forgetStreak(session.sub); // and its streak, and its row on the leaderboard
      count("account_deleted"); bumpTotal("accounts", -1);
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: "Unknown action." });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: "Couldn't reach your account. Try again in a moment." });
  }
}
