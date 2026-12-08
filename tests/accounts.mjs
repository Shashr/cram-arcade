// Email and password accounts, and the sign-in wall on the AI endpoints, tested straight
// against the server (no browser). Run with: node tests/accounts.mjs
import { startStack } from "./stack.mjs";

const stack = await startStack({ port: 3310, quiet: true, requireSignIn: true });
const origin = stack.url;
let failed = 0, n = 0;
const check = (name, ok, extra = "") => { n++; if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || !extra ? "" : `  -> ${extra}`}`); };
async function api(path, body, session) {
  const headers = { "content-type": "application/json", origin };
  if (session) headers.authorization = `Bearer ${session}`;
  const res = await fetch(origin + path, body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const account = (body, session) => api("/api/account", body, session);
// Made up for this run. Nothing here is a real person's address or password.
const email = `student${Date.now()}@example.test`;
const pass1 = "plum-harbor-41", pass2 = "violet-engine-77", pass3 = "amber-lantern-12";

try {
  const config = (await api("/api/config")).data;
  check("config says sign-in is required and email accounts are on", config.signInRequired === true && config.emailSignIn === true, JSON.stringify(config));

  check("sign-up refuses a bad email", (await account({ action: "signup", email: "not-an-email", password: pass1, name: "Sam" })).status === 400);
  check("sign-up refuses a short password", (await account({ action: "signup", email, password: "short", name: "Sam" })).status === 400);
  check("sign-up refuses the email as the password", (await account({ action: "signup", email, password: email, name: "Sam" })).status === 400);
  check("sign-up needs a name", (await account({ action: "signup", email, password: pass1, name: "  " })).status === 400);

  const made = await account({ action: "signup", email: `  ${email.toUpperCase()} `, password: pass1, name: "Sam <b>" });
  check("sign-up works and gives a session", made.status === 200 && made.data.session && made.data.profile?.provider === "email", JSON.stringify(made.data).slice(0, 200));
  check("the name is cleaned and the email is lower-cased", made.data.profile?.name === "Sam b" && made.data.profile?.email === email, JSON.stringify(made.data.profile));
  check("a recovery code comes back once, in four groups", /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/.test(made.data.recoveryCode || ""), made.data.recoveryCode);
  check("the reply never includes the password or a hash", !JSON.stringify(made.data).includes(pass1) && !/hash|salt/.test(JSON.stringify(made.data)));
  let session = made.data.session;
  const code1 = made.data.recoveryCode;

  check("the same email can't sign up twice", (await account({ action: "signup", email, password: pass2, name: "Other" })).status === 409);

  const me = await account(null, session);
  check("the session opens the account", me.status === 200 && me.data.profile?.email === email);

  const saved = await account({ action: "save", data: { player: { name: "Sam", profile: { grade: "10" } }, sets: [] } }, session);
  check("progress saves to the account", saved.status === 200, JSON.stringify(saved.data));

  const wrong = await account({ action: "login", email, password: "not-the-password" });
  const nobody = await account({ action: "login", email: "nobody@example.test", password: pass1 });
  check("a wrong password and an unknown email get the same answer", wrong.status === 401 && nobody.status === 401 && wrong.data.error === nobody.data.error, `${wrong.data.error} / ${nobody.data.error}`);

  const back = await account({ action: "login", email, password: pass1 });
  check("signing in with the right password brings the saved progress back", back.status === 200 && back.data.data?.player?.profile?.grade === "10" && !back.data.recoveryCode, JSON.stringify(back.data).slice(0, 200));

  check("changing the password needs the current one", (await account({ action: "password", current: "wrong-one-here", password: pass2 }, session)).status === 403);
  check("a new recovery code needs the current password", (await account({ action: "recovery", current: "wrong-one-here" }, session)).status === 403);
  check("changing the password needs to be signed in", (await account({ action: "password", current: pass1, password: pass2 })).status === 401);
  check("changing the password works", (await account({ action: "password", current: pass1, password: pass2 }, session)).status === 200);
  check("the old password stops working", (await account({ action: "login", email, password: pass1 })).status === 401);
  check("the new password works", (await account({ action: "login", email, password: pass2 })).status === 200);

  const swapped = await account({ action: "recovery", current: pass2 }, session);
  check("a new recovery code replaces the old one", swapped.status === 200 && /^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/.test(swapped.data.recoveryCode || "") && swapped.data.recoveryCode !== code1);
  check("the replaced recovery code no longer works", (await account({ action: "reset", email, recoveryCode: code1, password: pass3 })).status === 401);
  const code2 = swapped.data.recoveryCode;
  check("a reset with the wrong recovery code is refused", (await account({ action: "reset", email, recoveryCode: "AAAA-BBBB-CCCC-DDDD", password: pass3 })).status === 401);
  const reset = await account({ action: "reset", email, recoveryCode: code2.toLowerCase().replace(/-/g, " "), password: pass3 });
  check("a reset with the right code works however it's typed, and gives a new code", reset.status === 200 && reset.data.session && reset.data.recoveryCode && reset.data.recoveryCode !== code2, JSON.stringify(reset.data).slice(0, 160));
  check("the reset signs out every earlier session", (await account(null, session)).status === 401);
  check("the new session works and still has the progress", (await account(null, reset.data.session)).data.data?.player?.profile?.grade === "10");
  check("a used recovery code can't be used again", (await account({ action: "reset", email, recoveryCode: code2, password: pass1 })).status === 401);
  session = reset.data.session;

  // The sign-in wall on the AI endpoints.
  const guestSet = await api("/api/generate", { text: "cells", device: "d-guest" });
  check("a visitor can't make an AI set", guestSet.status === 401 && guestSet.data.signIn === true, JSON.stringify(guestSet.data));
  const guestTutor = await api("/api/tutor", { action: "session", device: "d-guest" });
  check("a visitor can't start the live AI tutor", guestTutor.status === 401 && guestTutor.data.signIn === true);
  const guestPractice = await api("/api/practice", { action: "build", device: "d-guest" });
  check("a visitor can't build AI practice", guestPractice.status === 401 && guestPractice.data.signIn === true);
  check("a made-up session doesn't get through", (await api("/api/generate", { text: "cells", device: "d-guest" }, "abc.def")).status === 401);
  const calls = stack.aiCalls.length;
  const mine = await api("/api/generate", { text: "cells", device: "d-mine" }, session);
  check("a signed-in student can make an AI set", mine.status === 200 && mine.data.cards?.length > 0, JSON.stringify(mine.data).slice(0, 160));
  check("none of the refused requests reached the AI", stack.aiCalls.length === calls + 1, `${calls} -> ${stack.aiCalls.length}`);

  // Plans: decided on the server. Everyone is Free; a developer can give an account Premium.
  const usage = async (path, who) => (await api(`${path}?device=d-mine`, null, who)).data;
  check("a new account is on the Free plan", (await account(null, session)).data.plan === "free" && (await usage("/api/generate", session)).limit === 5);
  check("the account reply says nothing is on sale", (await account(null, session)).data.pricing?.onSale === false && (await account(null, session)).data.pricing?.monthlyUsd === 15);

  // The developers' page: only a Google account with a verified, listed address gets in.
  const dev = (await account({ action: "signin", credential: "good-dev" })).data;
  const unverified = (await account({ action: "signin", credential: "good-devunverified" })).data;
  const listed = (await account({ action: "signup", email: "owner@example.test", password: pass1, name: "Owner" })).data;
  check("no sign-in, no developer page", (await api("/api/admin")).status === 401);
  check("a student can't open the developer page", (await api("/api/admin", null, session)).status === 403 && (await account(null, session)).data.admin === false);
  check("a listed address Google hasn't verified isn't enough", (await api("/api/admin", null, unverified.session)).status === 403 && unverified.admin === false);
  check("an email-and-password account with a listed address isn't enough", (await api("/api/admin", null, listed.session)).status === 403 && listed.admin === false);
  check("a made-up session can't open it", (await api("/api/admin", null, "abc.def")).status === 401);
  check("a student can't give anyone a plan", (await api("/api/admin", { action: "plan", email, plan: "premium" }, session)).status === 403);
  const first = await api("/api/admin", null, dev.session);
  check("the developer account gets the report", first.status === 200 && dev.admin === true && Array.isArray(first.data.days) && first.data.days.length === 30, JSON.stringify(first.data).slice(0, 200));

  // Usage counts.
  check("an unknown event is refused", (await api("/api/admin", { action: "event", name: "anything" }, session)).status === 400);
  check("events need a sign-in", (await api("/api/admin", { action: "event", name: "practice" })).status === 401);
  await api("/api/admin", { action: "event", name: "practice" }, session);
  await api("/api/admin", { action: "event", name: "game_boss" }, session);
  await api("/api/admin", { action: "event", name: "game_boss" }, session);
  await api("/api/admin", { action: "event", name: "setup_done", grade: "10", subjects: ["Biology", "Math", "Mr Patel's period 3 class"] }, session);
  await api("/api/admin", { action: "event", name: "setup_done", grade: "<script>", subjects: "nope" }, session);
  const rep = (await api("/api/admin", null, dev.session)).data;
  const today = rep.days.at(-1);
  check("the report counts what happened today", today.events.practice === 1 && today.events.game_boss === 2 && today.events.setup_done === 2 && today.events.ai_set === 1 && today.events.signup >= 3, JSON.stringify(today.events));
  check("it counts different active accounts, not visits", rep.active.today >= 3 && rep.active.today <= 4 && rep.active.week === rep.active.today, JSON.stringify(rep.active));
  check("grades and subjects are totals, and a typed-in subject becomes Other", rep.grades["10"] === 1 && Object.keys(rep.grades).length === 1 && rep.subjects.Biology === 1 && rep.subjects.Other === 1 && !JSON.stringify(rep.subjects).includes("Patel"), JSON.stringify([rep.grades, rep.subjects]));
  check("the totals hold no names, emails or account ids", !/@|Sam|Owner|em:|example\.test/.test(JSON.stringify(rep)), JSON.stringify(rep).slice(0, 300));
  const who = (await api("/api/admin?view=accounts", null, dev.session)).data.accounts;
  check("the developers' students list has emails but never internal account ids, and no made-up grade", who.length >= 3 && who.every((u) => u.email.includes("@")) && !/"em:/.test(JSON.stringify(who)) && !JSON.stringify(who).includes("<script>"), JSON.stringify(who).slice(0, 300));
  check("students can't read the students list", (await api("/api/admin", null, session)).status === 403);
  check("it shows AI spending against the budget", rep.ai.todayUsd > 0 && rep.ai.dailyBudgetUsd > 0, JSON.stringify(rep.ai));

  // Streaks and the global leaderboard: a finished session today starts a streak; rows carry a first name only.
  check("the leaderboard needs a sign-in", (await api("/api/board")).status === 401);
  const lb = (await api("/api/board", null, session)).data;
  const myRow = lb.top?.find((r) => r.me);
  check("a finished session today starts a streak and puts you on the board", lb.me?.streak === 1 && lb.me.today === true && lb.me.rank >= 1 && myRow?.streak === 1, JSON.stringify(lb).slice(0, 300));
  check("a leaderboard row is a first name and a streak, nothing else", myRow && myRow.name === "Sam" && Object.keys(myRow).sort().join() === "me,name,rank,streak" && !/@|em:|example\.test/.test(JSON.stringify(lb)), JSON.stringify(myRow));
  const hid = (await api("/api/board", { action: "hide", hidden: true }, session)).data;
  check("opting out takes you off the board at once, and keeps your streak", hid.me.hidden === true && !hid.top.some((r) => r.me) && hid.me.rank === null && hid.me.streak === 1, JSON.stringify(hid.me));
  const devView = (await api("/api/board", null, dev.session)).data;
  check("others don't see someone who opted out", !devView.top.some((r) => r.name === "Sam"), JSON.stringify(devView.top));
  await api("/api/admin", { action: "event", name: "exam" }, session);
  check("finishing more doesn't put someone who opted out back on", !(await api("/api/board", null, dev.session)).data.top.some((r) => r.name === "Sam"));
  const shownAgain = (await api("/api/board", { action: "hide", hidden: false }, session)).data;
  check("opting back in puts you back", shownAgain.me.hidden === false && shownAgain.top.some((r) => r.me), JSON.stringify(shownAgain.me));

  // The numbers buyers ask for.
  await api("/api/admin", { action: "event", name: "result_added", change: 12.5 }, session);
  await api("/api/admin", { action: "event", name: "result_added", change: -4 }, session);
  await api("/api/admin", { action: "event", name: "result_added", change: 9999 }, session); // impossible, ignored
  await api("/api/admin", { action: "event", name: "result_added" }, session); // a first mark: nothing to compare
  const k = (await api("/api/admin", null, dev.session)).data.kpis;
  check("mark changes are totalled: count, up, down and the average", k.marks.pairs === 2 && k.marks.up === 1 && k.marks.down === 1 && Math.abs(k.marks.avgChange - 4.25) < 1e-9, JSON.stringify(k.marks));
  check("retention says it has no old enough accounts yet instead of inventing a rate", k.retention.d7.cohort === 0 && k.retention.d7.rate === null && k.everStarted >= 3, JSON.stringify(k.retention));
  check("growth and stickiness are counted", k.growth.thisWeek >= 3 && k.stickiness.mau >= 3, JSON.stringify([k.growth, k.stickiness]));
  check("study against games is counted", k.studyShare.study >= 1 && k.studyShare.games >= 2, JSON.stringify(k.studyShare));
  const csv = await fetch(origin + "/api/admin?format=csv", { headers: { authorization: `Bearer ${dev.session}` } });
  const csvText = await csv.text();
  check("the daily totals download as a spreadsheet", csv.status === 200 && /text\/csv/.test(csv.headers.get("content-type")) && csvText.split("\n")[0].startsWith("date,active_accounts,ai_set") && csvText.trim().split("\n").length === 31, csvText.slice(0, 120));
  check("the spreadsheet holds no names or emails", !/@|Sam|Owner/.test(csvText));
  check("a student can't download it", (await fetch(origin + "/api/admin?format=csv", { headers: { authorization: `Bearer ${session}` } })).status === 403);

  check("a developer can give an account Premium", (await api("/api/admin", { action: "plan", email: email.toUpperCase(), plan: "premium" }, dev.session)).data.plan === "premium");
  const up = await usage("/api/generate", session);
  check("Premium raises the daily limits on the server", up.limit === 25 && up.plan === "premium" && (await usage("/api/practice", session)).limit === 60 && (await account(null, session)).data.plan === "premium", JSON.stringify(up));
  check("an address nobody has signed in with is reported, not invented", (await api("/api/admin", { action: "plan", email: "ghost@example.test", plan: "premium" }, dev.session)).status === 404);
  check("a made-up plan is refused", (await api("/api/admin", { action: "plan", email, plan: "gold" }, dev.session)).status === 400);
  await api("/api/admin", { action: "plan", email, plan: "free" }, dev.session);
  check("and back to Free", (await usage("/api/generate", session)).limit === 5);

  // Guessing is slowed per account, whatever network it comes from.
  let locked = 0;
  for (let i = 0; i < 12; i++) if ((await account({ action: "login", email, password: `guess-number-${i}` })).status === 429) locked++;
  check("repeated wrong guesses lock that account for a while", locked >= 3, `locked ${locked} of 12`);
  check("even the right password waits out the lock", (await account({ action: "login", email, password: pass3 })).status === 429);

  const gone = await account({ action: "delete" }, session);
  check("deleting the account works", gone.status === 200, JSON.stringify(gone.data));
  check("deleting the account takes it off the leaderboard", !(await api("/api/board", null, dev.session)).data.top.some((r) => r.name === "Sam"));
  const other = `fresh${Date.now()}@example.test`;
  const again = await account({ action: "signup", email, password: pass1, name: "Sam" });
  check("after deleting, the email is free to use again", again.status === 200, JSON.stringify(again.data).slice(0, 120));
  check("and it starts empty", again.data.data === null);
  void other;
} catch (err) {
  failed++;
  console.log("FAIL crashed:", err.stack || err.message);
}
stack.stop();
console.log(`\n${n - failed} of ${n} account checks passed.`);
process.exit(failed ? 1 : 0);
