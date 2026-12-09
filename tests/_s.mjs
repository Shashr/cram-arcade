import { chromium } from "playwright";
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1150, height: 900 } });
await p.goto("file:///tmp/bio.html");
const divs = await p.locator("body > div").all();
for (let i = 0; i < divs.length; i++) await divs[i].screenshot({ path: `/tmp/bio-${i}.png` });
await b.close();
