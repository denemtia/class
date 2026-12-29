// 튕김·중간 입장·끝난 뒤 대기 화면 확인: 선생님 1 + 학생 2, 게임 중에 학생1 새로고침, 학생3이 중간에 들어옴
import {chromium} from "playwright";
const BASE = process.argv[2] || "http://localhost:8765/race/", SH = process.env.SHOTS;
const b = await chromium.launch({executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]});
const errs = [], np = async (w, h, who) => { const p = await (await b.newContext({viewport: {width: w, height: h}, hasTouch: true})).newPage(); p.on("pageerror", e => errs.push(who + ": " + e.message)); return p; };
const shot = (p, n) => SH ? p.screenshot({path: `${SH}/${n}.jpg`, type: "jpeg", quality: 60}) : null, scr = p => p.evaluate(() => [...document.querySelectorAll(".scr,.view")].find(e => !e.hidden)?.id);
const host = await np(1280, 720, "host"); await host.goto(BASE + "host.html#test"); await host.waitForFunction(() => /^[a-z0-9]{6}$/.test(document.getElementById("code").textContent)); const code = await host.textContent("#code");
const join = async (i) => { const p = await np(1024, 768, "kid" + i); await p.goto(BASE + "?room=" + code + "#test"); await p.fill("#j-no", String(i)); await p.fill("#j-name", "학생" + i); await p.click("#join-form .big"); return p; };
const k1 = await join(1), k2 = await join(2); await host.waitForFunction(() => +document.getElementById("cnt").textContent >= 2, null, {timeout: 20000});
await host.selectOption("#b-count", "2"); await host.evaluate(() => { window.__only = ["catch"]; }); await host.click("#b-start");
await k1.waitForSelector("#game:not([hidden])", {timeout: 30000}); for (let i = 0; i < 25; i++) { await k1.mouse.click(200 + Math.random() * 600, 300 + Math.random() * 300); await k1.waitForTimeout(150); }
const before = await k1.textContent("#hud"); await k1.evaluate(() => new Promise(r => setTimeout(r, 1200)));
await k1.reload(); const t0 = Date.now(); await k1.waitForSelector("#game:not([hidden])", {timeout: 15000}); await k1.waitForTimeout(500); console.log("튕김→재참여", ((Date.now() - t0) / 1000).toFixed(1) + "초, 점수", before, "→", await k1.textContent("#hud")); await shot(k1, "rejoin-after");
const k3 = await join(3); await k3.waitForFunction(() => ["game", "card", "res"].some(id => !document.getElementById(id).hidden), null, {timeout: 15000}); console.log("중간 입장 → 화면:", await scr(k3)); await shot(k3, "midjoin-after");
await host.waitForSelector("#end:not([hidden])", {timeout: 120000}); await host.waitForTimeout(700); await shot(host, "end-host"); await k2.waitForSelector("#end:not([hidden])", {timeout: 10000}); console.log("학생 끝 화면:", await k2.textContent("#en-title")); await shot(k2, "end-kid");
await host.waitForSelector("#lobby:not([hidden])", {timeout: 20000}); console.log("선생님 → 대기 화면, 지난 판:", await host.textContent("#last"), "| 단추:", await host.textContent("#b-start")); await shot(host, "lobby-host");
await k2.waitForSelector("#lobby:not([hidden])", {timeout: 20000}); console.log("학생 → 대기 화면"); await shot(k2, "lobby-kid");
console.log(errs.length ? "ERR\n" + [...new Set(errs)].join("\n") : "REJOIN PASS"); await b.close(); process.exit(errs.length ? 1 : 0);
