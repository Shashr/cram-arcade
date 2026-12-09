// Moving accounts from Redis to Supabase, tested against a real local PostgreSQL with
// db/schema.sql loaded: accounts made before the switch are copied exactly, the app keeps
// working after it, deleting an account removes its rows, and the daily ping works.
//   node tests/supabase.mjs        (skips, saying so, where there is no local PostgreSQL)
import { startStack } from "./stack.mjs";
import { available, query } from "./fake-supabase.mjs";

if (!available()) { console.log("SKIPPED: no local PostgreSQL that `psql` can reach, so the Supabase checks did not run."); process.exit(0); }

let failed = 0, n = 0;
const check = (name, ok, extra = "") => { n++; if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || !extra ? "" : `  -> ${String(extra).slice(0, 400)}`}`); };
const stack = await startStack({ port: 3420, quiet: true, requireSignIn: true, supabase: "ready" });
const origin = stack.url, DB = stack.supabase.database;
async function api(path, body, session) {
  const headers = { "content-type": "application/json", origin };
  if (session) headers.authorization = `Bearer ${session}`;
  const res = await fetch(origin + path, body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const account = (body, session) => api("/api/account", body, session);
const sql = (q) => query(DB, q);
const email = `mover${Date.now()}@example.test`, pass = "plum-harbor-41";
const SETS = { sets: [{ id: "s1", title: "Cells été 🧬", cards: [{ q: "What is 1.50 × 2?", a: "3.0" }], weird: "tab\tquote\" backslash\\ nul\u0000end" }], tickets: 120, nested: { deep: [1, 2.5, null, true] } };

try {
  // ---- before the switch: everything is in the old store ----
  const made = await account({ action: "signup", email, password: pass, name: "Mover" });
  const sam = made.data.session;
  await account({ action: "save", data: SETS }, sam);
  await api("/api/admin", { action: "event", name: "practice" }, sam);
  const g = (await account({ action: "signin", credential: "good-priya" })).data;
  await account({ action: "save", data: { sets: [], tickets: 5 } }, g.session);
  await api("/api/admin", { action: "event", name: "learn" }, g.session);
  await api("/api/board", { action: "hide", hidden: true }, g.session);
  const dev = (await account({ action: "signin", credential: "good-dev" })).data;
  await api("/api/admin", { action: "plan", email, plan: "premium" }, dev.session);
  const gone = await account({ action: "signup", email: `gone${Date.now()}@example.test`, password: pass, name: "Gone" });
  await account({ action: "delete" }, gone.data.session);

  // a class with two students and results, and a crew with scores
  const cards = [1, 2, 3, 4].map((i) => ({ front: `term ${i}`, back: `meaning ${i}` }));
  const cls = (await api("/api/classroom", { action: "create", className: "Physics 12", teacherName: "Ms. Lee", sets: [{ title: "Waves", cards, quiz: [] }] })).data;
  const P1 = "player-aaaa1111", P2 = "player-bbbb2222", P3 = "player-cccc3333";
  await api("/api/classroom", { action: "join", code: cls.code, playerId: P1, name: "Ana" });
  await api("/api/classroom", { action: "join", code: cls.code, playerId: P2, name: "Ben" });
  await api("/api/classroom", { action: "report", code: cls.code, playerId: P1, setTitle: "Waves", kind: "quiz", score: 3, total: 4, missed: ["term 1"], asked: ["term 1", "term 2"] });
  const dashBefore = (await api("/api/classroom", { action: "dashboard", code: cls.code, teacherKey: cls.teacherKey })).data;
  const crew = (await api("/api/crew", { action: "create", playerId: P1, name: "Ana", crewName: "Night Owls" })).data;
  await api("/api/crew", { action: "join", code: crew.code, playerId: P2, name: "Ben" });
  await api("/api/crew", { action: "score", code: crew.code, playerId: P1, tickets: 40, win: true });
  await api("/api/crew", { action: "score", code: crew.code, playerId: P2, tickets: 15 });
  const crewBefore = (await api("/api/crew", { action: "board", code: crew.code, playerId: P1 })).data;

  const before = (await api("/api/admin?view=store", null, dev.session)).data;
  check("before: one class and one crew are in the old store, none in Postgres", before.schemaOk && before.groups === "redis" && before.redis.classes === 1 && before.redis.crews === 1 && before.supabase.classes === 0 && before.supabase.crews === 0 && sql("select count(*) from group_meta") === "0" && dashBefore.students?.length === 2 && crewBefore.players?.length === 2, JSON.stringify([before, dashBefore, crewBefore]).slice(0, 500));
  check("before: Supabase is connected, reachable and empty; accounts are in the old store", before.configured && before.reachable && before.mode === "redis" && before.supabase.profile === 0 && before.redis.profile === 3 && before.redis.data === 2 && before.redis.emailacct === 1 && before.redis.plan === 1 && before.redis.streak === 2 && before.redis.hide === 1, JSON.stringify(before));
  check("nothing was written to Postgres before the switch", sql("select count(*) from accounts") === "0");
  check("a student can't see or run the switch", (await api("/api/admin?view=store", null, sam)).status === 403 && (await api("/api/admin", { action: "store-switch" }, sam)).status === 403 && sql("select count(*) from accounts") === "0");
  const boardBefore = (await api("/api/board", null, sam)).data;

  // ---- the switch ----
  const sw = await api("/api/admin", { action: "store-switch" }, dev.session);
  check("classes and crews came across with it", sw.data.groups === "supabase" && sw.data.copied.classes === 1 && sw.data.copied.crews === 1 && sw.data.supabase.classes === 1 && sw.data.supabase.crews === 1, JSON.stringify(sw.data));
  const dashAfter = (await api("/api/classroom", { action: "dashboard", code: cls.code, teacherKey: cls.teacherKey })).data;
  const crewAfter = (await api("/api/crew", { action: "board", code: crew.code, playerId: P1 })).data;
  check("the teacher's dashboard and the crew board read exactly the same from Postgres", JSON.stringify(dashAfter) === JSON.stringify(dashBefore) && JSON.stringify(crewAfter) === JSON.stringify(crewBefore), JSON.stringify([dashAfter, crewAfter]).slice(0, 400));
  check("students and crew members are ordinary rows in the views", sql("select string_agg(name, ',' order by name) from class_students") === "Ana,Ben" && sql("select string_agg(name || ':' || tickets || ':' || wins, ',' order by name) from crew_members") === "Ana:40:1,Ben:15:0", sql("select * from crew_members"));
  check("a wrong teacher key is still refused", (await api("/api/classroom", { action: "dashboard", code: cls.code, teacherKey: "nope" })).status !== 200);
  await api("/api/classroom", { action: "join", code: cls.code, playerId: P3, name: "Cy" });
  await api("/api/classroom", { action: "report", code: cls.code, playerId: P3, setTitle: "Waves", kind: "quiz", score: 1, total: 4, missed: ["term 1"], asked: ["term 1"] });
  await api("/api/crew", { action: "score", code: crew.code, playerId: P2, tickets: 10, win: true });
  const dash2 = (await api("/api/classroom", { action: "dashboard", code: cls.code, teacherKey: cls.teacherKey })).data;
  check("new joins, results and scores land in Postgres and count up from the copied values", dash2.students.length === 3 && sql(`select value from group_fields where kind = 'class' and part = 'missed'`) === "2" && sql("select tickets || ':' || wins from crew_members where name = 'Ben'") === "25:1", JSON.stringify(dash2).slice(0, 300));
  await api("/api/classroom", { action: "removeStudent", code: cls.code, teacherKey: cls.teacherKey, playerId: P3 });
  check("removing a student removes every record of them", sql(`select count(*) from group_fields where field = '${P3}' or field like '${P3}%'`) === "0" && sql("select count(*) from class_students") === "2");
  const cls2 = (await api("/api/classroom", { action: "create", className: "Calc", teacherName: "Mr. Roy", sets: [{ title: "Limits", cards, quiz: [] }] })).data;
  check("a class made after the switch exists only in Postgres, with a date to be cleared after", (await api(`/api/classroom?code=${cls2.code}`)).status === 200 && sql(`select (expires_at > now() + interval '300 days')::text from group_meta where code = '${cls2.code}'`) === "true" && (await api("/api/classroom?code=ZZZZZ9")).status === 404);
  const caught = await api("/api/admin", { action: "store-catchup" }, dev.session);
  check("the catch-up sweep is safe to run: nothing is duplicated or overwritten", caught.status === 200 && caught.data.supabase.classes === 2 && caught.data.supabase.crews === 1 && sql("select tickets from crew_members where name = 'Ben'") === "25" && (await api("/api/admin", { action: "store-catchup" }, sam)).status === 403, JSON.stringify(caught.data).slice(0, 300));
  check("the switch copies everything and reports it", sw.status === 200 && sw.data.mode === "supabase" && sw.data.copied.profile === 3 && sw.data.copied.data === 2 && sw.data.copied.emailacct === 1 && sw.data.copied.plan === 1 && sw.data.copied.streak === 2 && sw.data.copied.hide === 1, JSON.stringify(sw.data));
  check("Postgres holds the accounts in real columns", sql("select name || '|' || email || '|' || provider || '|' || (plan->>'plan') || '|' || streak_cur from accounts where email = '" + email + "'") === `Mover|${email}|email|premium|1`, sql("select sub, name, email, provider, plan, streak_cur from accounts"));
  check("the deleted account was not brought back", sql("select count(*) from accounts where name = 'Gone'") === "0" && sql("select count(*) from email_logins") === "1");
  check("the hidden flag and streak came across", sql("select board_hidden::text || '|' || streak_cur from accounts where name = 'Priya'") === "true|1", sql("select name, board_hidden, streak_cur from accounts"));

  // ---- after the switch: the same answers, now from Postgres ----
  const me = await account(null, sam);
  const expected = JSON.parse(JSON.stringify(SETS).replace(/\\u0000/g, ""));
  const { savedAt, ...gotData } = me.data.data || {};
  check("the old session still opens the account, on Premium", me.status === 200 && me.data.profile?.email === email && me.data.plan === "premium", JSON.stringify(me.data).slice(0, 200));
  check("the study data is identical, key order included (accents, emoji, decimals, quotes, backslashes)", JSON.stringify(gotData) === JSON.stringify(expected) && savedAt > 0, JSON.stringify(gotData));
  const login = await account({ action: "login", email, password: pass });
  check("email sign-in works from the copied record, and a wrong password still fails", login.status === 200 && (await account({ action: "login", email, password: "wrong-password-1" })).status === 401);
  const boardAfter = (await api("/api/board", null, sam)).data;
  check("the leaderboard reads the same from the accounts table", JSON.stringify(boardAfter) === JSON.stringify(boardBefore) && boardAfter.top.length === 1 && boardAfter.top[0].name === "Mover", JSON.stringify([boardBefore, boardAfter]));
  await api("/api/board", { action: "hide", hidden: false }, g.session);
  check("coming back onto the board works", (await api("/api/board", null, sam)).data.top.length === 2);
  const list = await api("/api/admin?view=accounts", null, dev.session);
  check("the developer's account list comes from Postgres", list.status === 200 && list.data.accounts.length === 3 && list.data.accounts.some((a) => a.email === email && a.plan === "premium"), JSON.stringify(list.data).slice(0, 300));

  // ---- new writes go to Postgres ----
  await account({ action: "save", data: { sets: [{ id: "new" }], tickets: 999 } }, sam);
  check("a save lands in account_data", sql(`select data::jsonb->>'tickets' from account_data d join accounts a using (sub) where a.email = '${email}'`) === "999");
  const fresh = await account({ action: "signup", email: `fresh${Date.now()}@example.test`, password: pass, name: "Fresh" });
  check("a new sign-up is a new row, with its email sign-in record", fresh.status === 200 && sql("select count(*) from accounts where name = 'Fresh'") === "1" && sql("select count(*) from email_logins") === "2");
  await api("/api/admin", { action: "plan", email, plan: "free" }, dev.session);
  check("setting a plan back to Free clears the column", sql(`select coalesce(plan::text, 'none') from accounts where email = '${email}'`) === "none" && (await account(null, sam)).data.plan === "free");
  const reset = await account({ action: "reset", email, recoveryCode: made.data.recoveryCode, password: "violet-engine-77" });
  check("a password reset updates the stored record", reset.status === 200 && (await account({ action: "login", email, password: "violet-engine-77" })).status === 200 && (await account({ action: "login", email, password: pass })).status === 401);

  // ---- deleting an account removes its rows ----
  const subFresh = sql("select sub from accounts where name = 'Fresh'");
  await account({ action: "save", data: { sets: [1] } }, fresh.data.session);
  const del = await account({ action: "delete" }, fresh.data.session);
  check("deleting an account removes every row that names it", del.status === 200 && sql(`select (select count(*) from accounts where sub = '${subFresh}') + (select count(*) from account_data where sub = '${subFresh}') + (select count(*) from email_logins where sub = '${subFresh}') + (select count(*) from email_index where sub = '${subFresh}')`) === "0");
  check("and it can't sign in or come back", (await account(null, fresh.data.session)).status === 401 && sql("select count(*) from accounts where name = 'Fresh'") === "0");

  // ---- safety ----
  const again = await api("/api/admin", { action: "store-switch" }, dev.session);
  check("pressing the switch again changes nothing", again.status === 200 && again.data.already === true && sql(`select data::jsonb->>'tickets' from account_data d join accounts a using (sub) where a.email = '${email}'`) === "999");
  const ping = await fetch(origin + "/api/ping").then((r) => r.json());
  const st = (await api("/api/admin?view=store", null, dev.session)).data;
  sql(`update group_meta set expires_at = now() - interval '1 day' where code = '${cls2.code}'`);
  check("a class past its date is gone", (await api(`/api/classroom?code=${cls2.code}`)).status === 404);
  check("the daily ping works, says nothing about anyone, and its time is recorded", ping.ok === true && Object.keys(ping).join() === "ok" && st.lastPing > Date.now() - 60_000, JSON.stringify([ping, st.lastPing]));
  const sam2 = reset.data.session; // the reset ended every earlier sign-in
  check("the reset signed the old session out", (await account(null, sam)).status === 401 && (await account(null, sam2)).status === 200);
  stack.supabase.state.down = true;
  const down = await account(null, sam2);
  check("if Supabase is unreachable, the account fails loudly instead of quietly using old data", down.status === 502 && (await fetch(origin + "/api/ping")).status === 502, JSON.stringify(down));
  stack.supabase.state.down = false;
  check("and it recovers when Supabase is back", (await account(null, sam2)).status === 200);
  check("no row level security gap: every table has it on", sql("select count(*) from pg_tables t join pg_class c on c.relname = t.tablename where t.schemaname = 'public' and not c.relrowsecurity") === "0");
} catch (err) {
  failed++; console.log("FAIL the run stopped:", err.stack);
} finally { stack.stop(); }

// ---- a wrong key is reported, and nothing switches ----
const bad = await startStack({ port: 3440, quiet: true, requireSignIn: true, supabase: "ready", supabaseKey: "not-the-key" });
try {
  const post = async (path, body, session) => { const r = await fetch(bad.url + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", origin: bad.url, ...(session ? { authorization: `Bearer ${session}` } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, data: await r.json().catch(() => ({})) }; };
  const dev = (await post("/api/account", { action: "signin", credential: "good-dev" })).data;
  const st = (await post("/api/admin?view=store", null, dev.session)).data;
  const sw = await post("/api/admin", { action: "store-switch" }, dev.session);
  check("a wrong key: reported as unreachable, the switch refuses, and accounts keep working", st.configured && !st.reachable && /401|403|Invalid|signature/.test(st.error) && sw.status === 409 && (await post("/api/account", null, dev.session)).status === 200 && (await post("/api/admin?view=store", null, dev.session)).data.mode === "redis", JSON.stringify([st, sw]));
} finally { bad.stop(); }

const through = stack.supabase.kind === "aws" ? "AWS" : "Supabase";
console.log(failed ? `\n${failed} of ${n} ${through} checks failed.` : `\nAll ${n} ${through} checks passed.`);
process.exit(failed ? 1 : 0);
