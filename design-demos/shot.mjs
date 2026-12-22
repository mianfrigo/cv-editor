import { chromium } from '../apps/api/node_modules/playwright/index.mjs';
import { pathToFileURL } from 'node:url';
const [,, file, ...views] = process.argv;
const b = await chromium.launch({executablePath: process.env.CHROME});
const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
const msgs=[]; p.on('pageerror',e=>msgs.push(String(e)));
for (const v of views) {
  await p.goto(pathToFileURL(file).href + '#' + v);
  await p.waitForTimeout(900);
  const out = `shots/${file.replace(/\.html$/,'')}-${v}.png`;
  await p.screenshot({ path: out });
  console.log(out);
}
console.log('errors', msgs);
await b.close();
