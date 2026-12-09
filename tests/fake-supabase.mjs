// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// A stand-in for Supabase's REST API, backed by a real local PostgreSQL with db/schema.sql
// loaded. It answers POST /rest/v1/rpc/<function> the way Supabase does for a function that
// takes one jsonb argument named p, so the SQL that runs in tests is the SQL that runs online.
// Needs `psql` and a local server the current user can reach; available() says whether it can run.
import http from "node:http";
import path from "node:path";
import { spawnSync, spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const psqlSync = (db, sql) => spawnSync("psql", ["-X", "-At", "-q", "-v", "ON_ERROR_STOP=1", "-d", db, "-f", "-"], { input: sql, encoding: "utf8" });

export function available() {
  try { return psqlSync("postgres", "select 1;").stdout?.trim() === "1"; } catch { return false; }
}
// A fresh, empty database with the schema loaded (twice, to prove it can be re-run).
export function freshDatabase(name, { empty = false } = {}) {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error("bad database name");
  let r = psqlSync("postgres", `drop database if exists ${name}; create database ${name};`);
  if (r.status !== 0) throw new Error(`couldn't create the test database: ${r.stderr}`);
  for (let i = 0; i < (empty ? 0 : 2); i++) {
    r = spawnSync("psql", ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", name, "-f", path.join(root, "db", "schema.sql")], { encoding: "utf8" });
    if (r.status !== 0) throw new Error(`the schema didn't load: ${r.stderr}`);
  }
}
export const query = (db, sql) => { const r = psqlSync(db, sql); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };

export function startFakeSupabase(port, { database, key }) {
  const state = { calls: 0, down: false };
  const server = http.createServer((req, res) => {
    const send = (status, body) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    const m = /^\/rest\/v1\/rpc\/(cram_[a-z_]+)$/.exec(req.url || "");
    if (state.down) return send(503, { message: "the project is paused" });
    if (req.headers.apikey !== key || req.headers.authorization !== `Bearer ${key}`) return send(401, { message: "Invalid API key" });
    if (req.method !== "POST" || !m) return send(404, { message: "Could not find the function in the schema cache" });
    const chunks = [];
    req.on("data", (c) => { chunks.push(c); });
    req.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8");
      let p;
      try { p = JSON.parse(body).p; } catch { return send(400, { message: "invalid JSON" }); }
      state.calls++;
      const tag = `$q${Math.random().toString(36).slice(2)}$`;
      const child = spawn("psql", ["-X", "-At", "-q", "-v", "ON_ERROR_STOP=1", "-d", database, "-f", "-"]);
      const outs = [], errs = [];
      child.stdout.on("data", (c) => { outs.push(c); });
      child.stderr.on("data", (c) => { errs.push(c); });
      child.on("close", (code) => {
        const out = Buffer.concat(outs).toString("utf8"), err = Buffer.concat(errs).toString("utf8");
        if (code !== 0) return send(400, { message: err.trim().split("\n")[0] || "query failed" });
        res.writeHead(200, { "content-type": "application/json" });
        res.end(out.trim() || "null");
      });
      child.stdin.end(`select ${m[1]}(${tag}${JSON.stringify(p ?? {})}${tag}::jsonb);`);
    });
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, state, url: `http://localhost:${port}` })));
}
