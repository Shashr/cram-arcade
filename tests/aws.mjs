// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// What only AWS needs, against the Data API stand-in in fake-aws.mjs (a real local PostgreSQL):
// the developer page makes the tables in an empty database, study data close to the 900 KB cap
// survives the Data API's 64 KB-per-row and 1 MiB-per-answer limits unchanged, a paused
// database is waited for, and the signature matches AWS's own published examples.
//   node tests/aws.mjs        (skips, saying so, where there is no local PostgreSQL)
//   CRAM_TEST_PG=aws node tests/supabase.mjs   runs the whole move through AWS as well
import { startStack } from "./stack.mjs";
import { available, query } from "./fake-supabase.mjs";
import { signRequest, splitSql } from "../api/_aws.js";
import { readFileSync } from "node:fs";

let failed = 0, n = 0;
const check = (name, ok, extra = "") => { n++; if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || !extra ? "" : `  -> ${String(extra).slice(0, 400)}`}`); };

// ---- signing: AWS's Signature Version 4 test suite (get-vanilla, post-vanilla, query order) ----
const base = { region: "us-east-1", service: "service", keyId: "AKIDEXAMPLE", secret: "wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY", now: new Date("2015-08-30T12:36:00Z") };
const sig = (req) => /Signature=(\w+)/.exec(signRequest({ ...base, ...req }).authorization)[1];
check("signatures match AWS's published examples",
  sig({ method: "GET", url: "https://example.amazonaws.com/" }) === "5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31"
  && sig({ method: "POST", url: "https://example.amazonaws.com/" }) === "5da7c1a2acd57cee7505fc6676e4e544621c30862966e37dddb68e92efbe5d6b"
  && sig({ method: "GET", url: "https://example.amazonaws.com/?Param2=value2&Param1=value1" }) === "b97d918cfa904a5beff61c982a1b6f458b799221646efd99d3219ec94cdf2500");

// ---- cutting the schema into statements ----
const parts = splitSql(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
check("the schema cuts into whole statements: $$ blocks, quotes and comments kept together", parts.length > 20 && parts.every((s) => !/^\s*$/.test(s)) && parts.some((s) => /^create or replace function cram_group/.test(s) && /raise exception 'unknown group operation %', o;/.test(s)) && !parts.some((s) => /notify pgrst/.test(s)), parts.length);
check("a semicolon inside a string or a $$ block doesn't cut", splitSql("select 'a;b'; do $x$ begin perform 1; end $x$; -- c;d\nselect 2").length === 3);

if (!available()) { console.log("SKIPPED: no local PostgreSQL that `psql` can reach, so the rest did not run."); process.exit(failed ? 1 : 0); }

const stack = await startStack({ port: 3460, quiet: true, requireSignIn: true, supabase: "ready", postgres: "aws", emptyDatabase: true });
const origin = stack.url, DB = stack.supabase.database, fake = stack.supabase.state;
async function api(path, body, session) {
  const headers = { "content-type": "application/json", origin };
  if (session) headers.authorization = `Bearer ${session}`;
  const res = await fetch(origin + path, body ? { method: "POST", headers, body: JSON.stringify(body) } : { headers });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const sql = (q) => query(DB, q);

try {
  const dev = (await api("/api/account", { action: "signin", credential: "good-dev" })).data;
  const st0 = (await api("/api/admin?view=store", null, dev.session)).data;
  check("an empty AWS database is seen as AWS with its tables missing", st0.provider === "AWS" && st0.configured && !st0.reachable && st0.schemaMissing === true, JSON.stringify(st0));
  const student = (await api("/api/account", { action: "signin", credential: "good-priya" })).data;
  check("only a developer can make the tables", (await api("/api/admin", { action: "store-setup" }, student.session)).status === 403);
  const made = await api("/api/admin", { action: "store-setup" }, dev.session);
  check("the button makes every table and function", made.status === 200 && made.data.reachable && made.data.schemaOk && made.data.statements > 20 && sql("select count(*) from pg_proc where proname like 'cram\\_%'") === "8" && sql("select count(*) from pg_views where viewname in ('class_students', 'crew_members')") === "2", JSON.stringify(made.data));
  const again = await api("/api/admin", { action: "store-setup" }, dev.session);
  check("pressing it again is safe", again.status === 200 && again.data.schemaOk);
  const sw = await api("/api/admin", { action: "store-switch" }, dev.session);
  check("the switch to AWS works from there", sw.status === 200 && sw.data.mode === "supabase" && sw.data.groups === "supabase" && sw.data.provider === "AWS", JSON.stringify(sw.data).slice(0, 300));

  // ---- big study data, in many alphabets ----
  const email = `big${Date.now()}@example.test`;
  const me = (await api("/api/account", { action: "signup", email, password: "plum-harbor-41", name: "Big" })).data;
  const card = (i) => ({ q: `Q${i}: Что такое митохондрия? 細胞 🧬 été — "quotes" \\ back\tslash`, a: `Answer ${i} ✓ ${"x".repeat(40)}` });
  const sets = [];
  for (let s = 0; JSON.stringify({ sets }).length < 820_000; s++) sets.push({ id: `s${s}`, title: `Set ${s} 🎯`, cards: Array.from({ length: 40 }, (_, i) => card(i)) });
  const data = { sets, tickets: 4321 };
  const size = JSON.stringify(data).length;
  const saved = await api("/api/account", { action: "save", data }, me.session);
  check(`study data of ${Math.round(size / 1000)} KB with emoji and Cyrillic saves`, saved.status === 200, JSON.stringify(saved.data));
  const tx = fake.transactions;
  const back = await api("/api/account", null, me.session);
  const { savedAt, ...got } = back.data.data || {};
  check("and comes back exactly the same, through several pieces in one transaction", back.status === 200 && JSON.stringify(got) === JSON.stringify(data) && fake.transactions > tx, `${back.status} ${JSON.stringify(got).length} vs ${size}`);
  check("no answer went over the Data API's 1 MiB", fake.biggestAnswer <= 1048576 && fake.biggestAnswer > 100_000, fake.biggestAnswer);
  const plain = { sets: [{ id: "p", title: "Plain", notes: "a".repeat(850_000) }] };
  await api("/api/account", { action: "save", data: plain }, me.session);
  const before = fake.calls;
  const back2 = await api("/api/account", null, me.session);
  check("plain text is fetched in bigger pieces", JSON.stringify((({ savedAt, ...r }) => r)(back2.data.data || {})) === JSON.stringify(plain) && fake.calls - before < 12, fake.calls - before);

  // ---- a paused database ----
  fake.resuming = 3;
  const t0 = Date.now();
  const woke = await api("/api/account", null, me.session);
  check("a paused database is waited for while it wakes, and the request still works", woke.status === 200 && woke.data.profile?.email === email && fake.resuming === 0 && Date.now() - t0 > 2500, `${woke.status} ${Date.now() - t0}ms`);
  fake.down = true;
  const t1 = Date.now();
  const down = await api("/api/account", null, me.session);
  check("an outage fails within seconds, loudly", down.status === 502 && Date.now() - t1 < 12_000, `${down.status} ${Date.now() - t1}ms`);
  fake.down = false;
  check("no row level security gap after the button: every table has it on", sql("select count(*) from pg_tables t join pg_class c on c.relname = t.tablename where t.schemaname = 'public' and not c.relrowsecurity") === "0");
} catch (err) {
  failed++; console.log("FAIL the run stopped:", err.stack);
} finally { stack.stop(); }

console.log(failed ? `\n${failed} of ${n} AWS checks failed.` : `\nAll ${n} AWS checks passed.`);
process.exit(failed ? 1 : 0);
