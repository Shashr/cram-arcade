// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Starts the whole app locally with the fake services from fake-services.mjs.
//   npm run dev   -> open http://localhost:3000 and play, with free fake AI sets
//   npm test      -> runs tests/smoke.mjs against it (see that file)
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startFakeClaude, startFakeGoogle, startFakeGemini } from "./fake-services.mjs";
import { startFakeSupabase, freshDatabase, available as postgresAvailable } from "./fake-supabase.mjs";
import { startFakeAws, FAKE_AWS } from "./fake-aws.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// supabase: "off" (accounts in memory, as always), "ready" (Supabase connected but not yet
// switched to) or "on" (accounts in a local Postgres through the Supabase stand-in).
// CRAM_TEST_SUPABASE=on runs any test file that doesn't choose with accounts in Postgres.
// postgres: which Postgres stands behind it, "supabase" (Supabase's REST layer) or "aws" (the
// RDS Data API). CRAM_TEST_PG=aws runs the same tests through AWS. supabaseKey is the secret
// that is sent (a wrong one tests a bad key); emptyDatabase leaves the tables to be made.
export async function startStack({ port = 3000, quiet = false, requireSignIn = false, supabase = process.env.CRAM_TEST_SUPABASE || "off", supabaseKey = "", postgres = process.env.CRAM_TEST_PG || "supabase", emptyDatabase = false } = {}) {
  // Make sure nothing else (an old copy of the server) is already answering on this port,
  // or the tests would quietly run against it.
  const taken = await fetch(`http://localhost:${port}/api/config`).then(() => true, () => false);
  if (taken) throw new Error(`Something is already running on port ${port}. Stop it (or close the other terminal) and try again.`);
  const ai = await startFakeClaude(port + 99);
  const google = await startFakeGoogle(port + 98, "test-client");
  const gemini = await startFakeGemini(port + 96);
  let sbase = null;
  if (supabase !== "off") {
    if (!postgresAvailable()) throw new Error("These tests need a local PostgreSQL that `psql` can reach.");
    const database = `cramtest_${port}`;
    freshDatabase(database, { empty: emptyDatabase });
    sbase = postgres === "aws"
      ? { ...(await startFakeAws(port + 95, { database })), kind: "aws" }
      : { ...(await startFakeSupabase(port + 95, { database, key: "test-service-key" })), database, kind: "supabase" };
  }
  const aws = sbase?.kind === "aws";
  const env = {
    ...process.env,
    PORT: String(port),
    ANTHROPIC_API_KEY: "fake-key",
    ANTHROPIC_API_URL: `http://localhost:${port + 99}`,
    GOOGLE_CLIENT_ID: "test-client",
    GOOGLE_TOKENINFO_URL: `http://localhost:${port + 98}/tokeninfo`,
    YOUTUBE_API_KEY: "fake-youtube-key",
    GEMINI_API_KEY: "fake-gemini-key",
    GEMINI_API_URL: `http://localhost:${port + 96}`,
    YOUTUBE_API_URL: `http://localhost:${port + 96}`,
    GEMINI_WS_URL: `ws://localhost:${port + 96}`,
    DEV_CONNECT_SRC: `ws://localhost:${port + 96}`,
    SESSION_SECRET: "local-test-secret",
    // Most tests run as a guest, so the sign-in wall is off unless a test asks for it.
    REQUIRE_SIGN_IN: requireSignIn ? "1" : "0",
    // The fake Google account "dev" is the only developer. "devunverified" has a listed
    // address Google hasn't verified, to check that isn't enough.
    ADMIN_EMAILS: "dev@gmail.com, devunverified@gmail.com, owner@example.test",
    // No database settings, so accounts, crews and classes use memory ("test mode").
    KV_REST_API_URL: "", KV_REST_API_TOKEN: "", UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "",
    SUPABASE_URL: sbase && !aws ? sbase.url : "", SUPABASE_SERVICE_ROLE_KEY: sbase && !aws ? supabaseKey || "test-service-key" : "", SUPABASE_SECRET_KEY: "",
    CRAM_AWS_DATA_API_URL: aws ? sbase.url : "", CRAM_AWS_REGION: FAKE_AWS.region, CRAM_AWS_DB_CLUSTER_ARN: aws ? FAKE_AWS.cluster : "", CRAM_AWS_DB_SECRET_ARN: aws ? FAKE_AWS.secretArn : "",
    CRAM_AWS_ACCESS_KEY_ID: aws ? FAKE_AWS.keyId : "", CRAM_AWS_SECRET_ACCESS_KEY: aws ? supabaseKey || FAKE_AWS.secret : "", CRAM_AWS_DB_NAME: "",
    CRAM_STORE_FORCE: supabase === "on" ? "supabase" : "",
  };
  const app = spawn(process.execPath, ["server.js"], { cwd: root, env, stdio: quiet ? "ignore" : "inherit" });
  // Wait until the server answers.
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`http://localhost:${port}/api/config`)).ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  const stop = () => { app.kill(); ai.server.close(); google.server.close(); gemini.server.close(); sbase?.server.close(); };
  return { url: `http://localhost:${port}`, aiCalls: ai.calls, gemini, supabase: sbase, stop };
}

// `node tests/stack.mjs` (npm run dev): keep it running until you press Ctrl+C.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // "npm run dev" behaves like the real site (sign-in needed to create) unless REQUIRE_SIGN_IN=0.
  const stack = await startStack({ port: Number(process.env.PORT) || 3000, requireSignIn: process.env.REQUIRE_SIGN_IN !== "0" });
  console.log(`\nCram Arcade (fake AI, test mode) is running at ${stack.url}`);
  console.log("AI study sets here are free stand-ins (always a small Cell Biology set), and the tutor on Learn is a scripted stand-in.");
  console.log("Google sign-in doesn't work in this mode; everything else does. Press Ctrl+C to stop.\n");
  process.on("SIGINT", () => { stack.stop(); process.exit(0); });
}
