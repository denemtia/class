import {chromium} from "playwright";
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]});
const p = await (await b.newContext({viewport: {width: 1280, height: 800}})).newPage(); const errs = [];
p.on("pageerror", e => errs.push(e.message)); p.on("console", m => m.type() === "error" && !/Failed to load|net::/.test(m.text()) && errs.push(m.text()));
await p.goto("http://localhost:8765/race/host.html#test"); await p.waitForTimeout(1500);
await p.click("#b-try"); await p.screenshot({path: "/tmp/try-list.jpg", type: "jpeg", quality: 55});
const ids = await p.$$eval("[data-try]", bs => bs.map(b => b.dataset.try)); console.log(ids.length, "games");
for (const id of ids) {
  await p.click(`[data-try="${id}"]`); await p.waitForTimeout(6500);
  const f = p.frameLocator("#try-frame"); const vis = await f.locator("#game").isVisible().catch(() => false);
  for (let i = 0; i < 5; i++) { await p.mouse.click(300 + i * 150, 450); await p.waitForTimeout(250); }
  await p.waitForTimeout(800); await p.screenshot({path: `/tmp/try-${id}.jpg`, type: "jpeg", quality: 50});
  console.log(id, vis ? "game ok" : "NO GAME");
  await p.click("#try-back");
}
console.log(errs.length ? "ERRORS\n" + [...new Set(errs)].join("\n") : "no errors"); await b.close();
