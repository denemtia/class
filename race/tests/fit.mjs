import {chromium} from "playwright";
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"]});
const sizes = [[1024, 600], [360, 640], [1280, 720]];
const chk = async (p, tag) => { const r = await p.evaluate(() => { const s = [...document.querySelectorAll(".scr")].find(e => !e.hidden); if (!s) return "none"; const over = s.scrollHeight - s.clientHeight; const bad = [...s.querySelectorAll("button,input")].filter(e => e.offsetParent && e.getBoundingClientRect().bottom > innerHeight + 1).map(e => e.id || e.textContent.slice(0, 8)); return s.id + (over > 2 ? ` OVER ${over}px` : " ok") + (bad.length ? " offscreen:" + bad.join(",") : ""); }); console.log(tag, r); };
for (const [w, h] of sizes) {
  const p = await (await b.newContext({viewport: {width: w, height: h}, hasTouch: true})).newPage();
  await p.goto("http://localhost:8765/race/?g=memory#test"); await p.waitForTimeout(500); await chk(p, `${w}x${h} join`);
  if (w === 1024) await p.screenshot({path: "/tmp/fit-join.jpg", type: "jpeg", quality: 50});
  await p.fill("#j-no", "1"); await p.fill("#j-name", "가"); await p.click("#join-form .big"); await p.waitForTimeout(300); await chk(p, `${w}x${h} lobby`);
  await p.click("#lb-solo"); await p.waitForTimeout(3500); await chk(p, `${w}x${h} card`);
  await p.waitForTimeout(4000); await chk(p, `${w}x${h} game`); if (w === 768) await p.screenshot({path: "/tmp/fit-game.jpg", type: "jpeg", quality: 50});
  await p.waitForTimeout(16000); await chk(p, `${w}x${h} res`);
  await p.close();
}
await b.close();
