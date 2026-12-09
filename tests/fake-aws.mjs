// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// A stand-in for the AWS RDS Data API, backed by a real local PostgreSQL (see fake-supabase.mjs).
// It checks each request's AWS signature, runs the SQL, and keeps the real service's limits:
// at most 64 KB in any one row, at most 1 MiB in an answer, and a paused database that refuses
// the first calls with DatabaseResumingException while it wakes.
import http from "node:http";
import { spawn } from "node:child_process";
import { signRequest } from "../api/_aws.js";

export const FAKE_AWS = { keyId: "AKIATESTKEY", secret: "test-aws-secret", region: "ca-central-1", cluster: "arn:aws:rds:ca-central-1:000000000000:cluster:cram-test", secretArn: "arn:aws:secretsmanager:ca-central-1:000000000000:secret:cram-test" };

function psql(database, sql) {
  return new Promise((resolve) => {
    const child = spawn("psql", ["-X", "-At", "-q", "-v", "ON_ERROR_STOP=1", "-d", database, "-f", "-"]);
    const out = [], err = [];
    child.stdout.on("data", (c) => { out.push(c); });
    child.stderr.on("data", (c) => { err.push(c); });
    child.on("close", (code) => resolve({ code, out: Buffer.concat(out).toString("utf8"), err: Buffer.concat(err).toString("utf8") }));
    child.stdin.end(sql);
  });
}

export function startFakeAws(port, { database }) {
  const state = { calls: 0, down: false, resuming: 0, transactions: 0, biggestAnswer: 0 };
  const server = http.createServer((req, res) => {
    const fail = (status, type, message) => { res.writeHead(status, { "content-type": "application/json", "x-amzn-errortype": `${type}:http://internal.amazon.com/coral/com.amazon.rdsdataservice/` }); res.end(JSON.stringify({ message })); };
    const chunks = [];
    req.on("data", (c) => { chunks.push(c); });
    req.on("end", async () => {
      const body = Buffer.concat(chunks).toString("utf8"); // whole, so a character split between chunks stays whole
      if (state.down) return fail(503, "ServiceUnavailableError", "The service is unavailable");
      // Check the signature exactly as AWS would, with the date the request carries.
      const amz = String(req.headers["x-amz-date"] || "");
      const now = new Date(`${amz.slice(0, 4)}-${amz.slice(4, 6)}-${amz.slice(6, 8)}T${amz.slice(9, 11)}:${amz.slice(11, 13)}:${amz.slice(13, 15)}Z`);
      const want = signRequest({ method: req.method, url: `http://${req.headers.host}${req.url}`, headers: { "content-type": req.headers["content-type"] }, body, region: FAKE_AWS.region, service: "rds-data", keyId: FAKE_AWS.keyId, secret: FAKE_AWS.secret, now });
      if (Number.isNaN(now.getTime()) || req.headers.authorization !== want.authorization) return fail(403, "InvalidSignatureException", "The request signature we calculated does not match the signature you provided.");
      let p;
      try { p = JSON.parse(body); } catch { return fail(400, "BadRequestException", "invalid JSON"); }
      if (p.resourceArn !== FAKE_AWS.cluster || p.secretArn !== FAKE_AWS.secretArn) return fail(400, "BadRequestException", "wrong cluster or secret");
      if (state.resuming > 0) { state.resuming--; return fail(400, "DatabaseResumingException", "The Aurora DB instance is resuming after being auto-paused."); }
      state.calls++;
      const send = (obj) => { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };
      if (req.url === "/BeginTransaction") { state.transactions++; return send({ transactionId: `tx${state.transactions}` }); }
      if (req.url === "/CommitTransaction") return send({ transactionStatus: "Transaction Committed" });
      if (req.url === "/RollbackTransaction") return send({ transactionStatus: "Rollback Complete" });
      if (req.url !== "/Execute") return fail(404, "UnknownOperationException", "no such operation");
      if (p.sql.length > 65536) return fail(400, "BadRequestException", "sql is too long");
      // Parameters become dollar-quoted literals, so the SQL that runs is the SQL AWS would run.
      let sql = p.sql;
      for (const prm of p.parameters || []) {
        const tag = `$q${Math.random().toString(36).slice(2)}$`;
        sql = sql.split(`:${prm.name}`).join(`${tag}${prm.value.stringValue}${tag}`);
      }
      if (/^\s*select/i.test(sql)) {
        const r = await psql(database, `select coalesce(json_agg(t), '[]') from (${sql}) t;`);
        if (r.code !== 0) return fail(400, "DatabaseErrorException", r.err.trim().split("\n")[0]);
        const rows = JSON.parse(r.out.trim() || "[]");
        let total = 0;
        for (const row of rows) {
          const bytes = Buffer.byteLength(JSON.stringify(Object.values(row)));
          if (bytes > 65536) return fail(400, "DatabaseErrorException", "Query packet too large");
          total += bytes;
        }
        if (total > 1048576) return fail(400, "DatabaseErrorException", "Database response exceeded size limit");
        state.biggestAnswer = Math.max(state.biggestAnswer, total);
        const field = (v) => (v == null ? { isNull: true } : typeof v === "number" ? { longValue: v } : { stringValue: String(v) });
        return send({ records: rows.map((row) => Object.values(row).map(field)), numberOfRecordsUpdated: 0 });
      }
      const r = await psql(database, `${sql};`);
      if (r.code !== 0) return fail(400, "DatabaseErrorException", r.err.trim().split("\n")[0]);
      return send({ records: [], numberOfRecordsUpdated: 0 });
    });
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, state, url: `http://localhost:${port}`, database })));
}
