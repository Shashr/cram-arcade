// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Copies the app's page files into www/, which is what goes inside the Android app.
// (The api/ folder stays on Vercel; the app calls it over the internet.)
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "www");
const files = ["index.html", "app.js", "practice.js", "sets.js", "school.js", "progress.js", "bosses.js", "tower.js", "arcade.js", "seasons.js", "diagrams.js", "tutor-art.js", "sims.js", "tutor.js", "curriculum.js", "helper.js", "report.js", "tutor-mic.js", "style.css", "manifest.webmanifest", "privacy.html", "terms.html", "accuracy.html", "accuracy.js"];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
// A script the page loads but the app doesn't carry would just be missing there, with no error to see.
const wanted = [...(await readFile(path.join(root, "index.html"), "utf8")).matchAll(/<script[^>]*\ssrc="([\w-]+\.js)"/g)].map((m) => m[1]);
const missing = wanted.filter((f) => !files.includes(f));
if (missing.length) throw new Error(`index.html loads ${missing.join(", ")}, but build-www.mjs doesn't copy ${missing.length === 1 ? "it" : "them"}.`);
for (const f of files) await cp(path.join(root, f), path.join(out, f));
await cp(path.join(root, "icons"), path.join(out, "icons"), { recursive: true });
await cp(path.join(root, "fonts"), path.join(out, "fonts"), { recursive: true });
await cp(path.join(root, "vendor"), path.join(out, "vendor"), { recursive: true }); // MathJax, for maths on the whiteboard
// Which build this is, so the app can tell when a newer one is on the website.
const build = Number(process.env.BUILD_NUMBER || 0);
await writeFile(path.join(out, "version.json"), JSON.stringify({ build }) + "\n");
console.log(`Copied ${files.length} files plus icons/, fonts/ and vendor/ into www/`);
