// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// A sign-in from a deleted account must not keep using the AI (study sets, practice, tutor).
// Run with: node tests/ended-session.mjs
import { startStack } from "./stack.mjs";

const stack = await startStack({ port: 3341, quiet: true, requireSignIn: true });
const origin = stack.url;
let failed = 0;
const check = (name, ok) => { console.log(`${ok ? "ok  " : "FAIL"} ${name}`); if (!ok) failed++; };
async function post(path, body, session) {
  const headers = { "content-type": "application/json", origin };
  if (session) headers.authorization = `Bearer ${session}`;
  const res = await fetch(origin + path, { method: "POST", headers, body: JSON.stringify(body) });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

try {
  const made = await post("/api/account", { action: "signup", email: `ended${Date.now()}@example.test`, password: "maple-rocket-58", name: "Sam" });
  const session = made.body.session;
  check("signed up", made.status === 200 && Boolean(session));

  const set = { text: "Photosynthesis: plants turn light, water and carbon dioxide into glucose and oxygen.", device: "dev-ended-1" };
  check("a live sign-in can make an AI set", (await post("/api/generate", set, session)).status !== 401);

  check("the account can be deleted", (await post("/api/account", { action: "delete" }, session)).status === 200);

  check("after deleting, AI study sets are refused", (await post("/api/generate", set, session)).status === 401);
  check("after deleting, AI practice is refused", (await post("/api/practice", { action: "build", material: set.text.repeat(3), counts: { mc: 3 } }, session)).status === 401);
  check("after deleting, the tutor is refused", (await post("/api/tutor", { action: "session", topic: "photosynthesis" }, session)).status === 401);
} catch (e) {
  failed++;
  console.log("FAIL", e.message);
} finally {
  await stack.stop();
}
console.log(failed ? `\n${failed} ended-session check(s) failed.` : "\nAll ended-session checks passed.");
process.exit(failed ? 1 : 0);
