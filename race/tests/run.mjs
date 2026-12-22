// 테크 배틀로얄 자동 확인: 선생님 화면 1 + 학생 4명. 라운드 3개(시험용 짧은 시간) → 결승 → 최후의 1인
// 사용: 저장소 맨 위에서 python3 -m http.server 8765 → cd race/tests && node run.mjs [BASE]
import {chromium} from "playwright";
const BASE = process.argv[2] || "http://localhost:8765/race/";
const b = await chromium.launch({executablePath: process.env.CHROME || undefined, args: ["--no-sandbox"]});
const errs = [], watch = (p, who) => { p.on("pageerror", e => errs.push(who + ": " + e.stack)); p.on("console", m => m.type() === "error" && !/Failed to load resource|net::/.test(m.text()) && errs.push(who + ": " + m.text())); };
const hc = await b.newContext({viewport: {width: 1366, height: 768}}), host = await hc.newPage(); watch(host, "host");
await host.goto(BASE + "host.html#test"); await host.waitForFunction(() => /^[a-z0-9]{6}$/.test(document.getElementById("code").textContent));
const code = await host.textContent("#code"); console.log("code", code);
const kids = [];
for (let i = 1; i <= 4; i++) { const c = await b.newContext({viewport: {width: 820, height: 1180}, hasTouch: true}), p = await c.newPage(); watch(p, "kid" + i);
  await p.goto(BASE + "?room=" + code); await p.fill("#j-no", String(i)); await p.fill("#j-name", "학생" + i); await p.click(`#colors [data-c="${i}"]`); await p.click("#join-form .big"); kids.push(p); }
await host.waitForFunction(() => +document.getElementById("cnt").textContent >= 4, null, {timeout: 20000}); console.log("lobby ok"); if (process.env.SHOTS) await host.screenshot({path: "/tmp/h-lobby.jpg", type: "jpeg", quality: 60});
for (let r = 0; r < 3; r++) {
  await host.click("#b-next");
  await kids[0].waitForSelector("#game:not([hidden])", {timeout: 20000});
  // 학생1은 열심히(탭·정답), 나머지는 가만히
  const k = kids[0], end = Date.now() + 20000; if (process.env.SHOTS) setTimeout(() => host.screenshot({path: `/tmp/h-play${r}.jpg`, type: "jpeg", quality: 60}).catch(() => {}), 14000);
  while (Date.now() < end && await k.isVisible("#game")) {
    if (r === 0) { const d = k.locator("[data-door]"); if (await d.count()) { for (let j = 0; j < 3; j++) { const bb = d.nth(j); if (await bb.isVisible() && !(await bb.isDisabled())) { await bb.click(); break; } } } else await k.mouse.click(400, 900); }
    if (r === 2) await k.click('[data-k="1"]').catch(() => {});
    await k.waitForTimeout(150);
  }
  await host.waitForSelector("#result:not([hidden])", {timeout: 40000}); console.log("round", r + 1, await host.textContent("#rtitle")); if (process.env.SHOTS) await host.screenshot({path: `/tmp/h-res${r}.jpg`, type: "jpeg", quality: 60});
}
await host.click("#b-next"); await host.waitForSelector("#final:not([hidden])");
for (let q = 0; q < 8; q++) {
  if (await host.isVisible("#end")) break;
  await host.click("#b-next"); console.log("host btn after", await host.textContent("#b-next"), await host.textContent("#fq")); await kids[0].waitForSelector("#fn-btns:not([hidden])").catch(async e => { console.log("kid1:", await kids[0].evaluate(() => [...document.querySelectorAll(".scr")].filter(s => !s.hidden).map(s => s.id + ":" + s.textContent.slice(0, 80)).join("|"))); throw e; });
  for (const [i, k] of kids.entries()) if (await k.isVisible("#final")) await k.click(`[data-ox="${i % 2 ? "O" : "X"}"]`).catch(() => {});
  await host.waitForTimeout(1500); if (process.env.SHOTS && !q) await host.screenshot({path: "/tmp/h-fin.jpg", type: "jpeg", quality: 60}); if (process.env.SHOTS && !q) await kids[0].screenshot({path: "/tmp/k-fin.jpg", type: "jpeg", quality: 60}); await host.click("#b-next");   // 정답 공개
  await host.waitForTimeout(4200); console.log("Q", q + 1, await host.textContent("#why"));
}
if (!(await host.isVisible("#end"))) await host.click("#b-next");
await host.waitForSelector("#end:not([hidden])", {timeout: 30000}); console.log("winner", await host.textContent("#wname"));
await host.screenshot({path: "/tmp/race-end.jpg", quality: 60, type: "jpeg"});
if (errs.length) { console.log(errs.join("\n")); process.exit(1); }
console.log("RACE PASS"); await b.close();
