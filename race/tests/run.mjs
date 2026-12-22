// 테크 파티 자동 확인: 선생님 화면 1 + 학생 4명, 시험용 짧은 시간표(#test)로 5게임 → 시상식
// 사용: 저장소 맨 위에서 python3 -m http.server 8765 → cd race/tests && node run.mjs [BASE]
import {chromium} from "playwright";
const BASE = process.argv[2] || "http://localhost:8765/race/", ONLY = process.env.GAMES;
const b = await chromium.launch({executablePath: process.env.CHROME || undefined, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]});
const errs = [], watch = (p, who) => { p.on("pageerror", e => errs.push(who + ": " + e.stack)); p.on("console", m => m.type() === "error" && !/Failed to load resource|net::/.test(m.text()) && errs.push(who + ": " + m.text())); };
const host = await (await b.newContext({viewport: {width: 1366, height: 768}})).newPage(); watch(host, "host");
await host.goto(BASE + "host.html#test"); await host.waitForFunction(() => /^[a-z0-9]{6}$/.test(document.getElementById("code").textContent));
const code = await host.textContent("#code"); console.log("code", code);
const kids = [];
for (let i = 1; i <= 4; i++) { const p = await (await b.newContext({viewport: i % 2 ? {width: 820, height: 1180} : {width: 1024, height: 768}, hasTouch: true})).newPage(); watch(p, "kid" + i);
  await p.goto(BASE + "?room=" + code + "#test"); await p.fill("#j-no", String(i)); await p.fill("#j-name", "학생" + i); await p.click(`#colors [data-c="${i}"]`); await p.click("#join-form .big"); kids.push(p); }
await host.waitForFunction(() => +document.getElementById("cnt").textContent >= 4, null, {timeout: 20000}); console.log("lobby ok");
// 학생 관리: 딴짓 감시 · 이름 바꾸기 · 내보내기(다시 들어오기)
const vis = (k, h) => k.evaluate(h => { Object.defineProperty(document, "hidden", {get: () => h, configurable: true}); document.dispatchEvent(new Event("visibilitychange")); }, h);
await vis(kids[1], true); await host.waitForFunction(() => /다른 화면 1명/.test(document.getElementById("info").textContent), null, {timeout: 10000}); await vis(kids[1], false);
await host.waitForFunction(() => !/다른 화면/.test(document.getElementById("info").textContent), null, {timeout: 10000}); console.log("away ok");
await host.click("#b-mng"); host.once("dialog", d => d.accept("별명3"));
await host.locator(".mrow", {hasText: "학생3"}).locator("[data-ren]").click(); await kids[2].waitForFunction(() => /별명3/.test(document.getElementById("lb-name").textContent), null, {timeout: 10000}); console.log("rename ok");
host.once("dialog", d => d.accept()); await host.locator(".mrow", {hasText: "학생4"}).locator("[data-kick]").click();
await kids[3].waitForSelector("#join:not([hidden])", {timeout: 10000}); await host.waitForFunction(() => document.querySelectorAll(".mrow").length === 3, null, {timeout: 10000}); console.log("kick ok");
await kids[3].fill("#j-name", "학생4"); await kids[3].click("#join-form .big"); await host.waitForFunction(() => document.querySelectorAll(".mrow").length === 4, null, {timeout: 10000}); console.log("rejoin ok");
await host.click("#mng-x");
if (ONLY) await host.evaluate(list => { window.__only = list.split(","); }, ONLY);
await host.click("#b-start");
const seen = new Set(), t0 = Date.now();
while (!(await host.isVisible("#end")) && Date.now() - t0 < 200000) {
  for (const [i, k] of kids.entries()) {
    if (!(await k.isVisible("#game"))) continue;
    const name = await k.evaluate(() => document.getElementById("banner").textContent + "|" + document.getElementById("hud").textContent); seen.add(name.split("|")[0].slice(0, 10));
    const btns = k.locator("#gui button:visible"); const n = await btns.count();
    if (n && Math.random() < .7) await btns.nth(Math.floor(Math.random() * n)).dispatchEvent("pointerdown").then(() => btns.nth(Math.floor(Math.random() * n)).click({timeout: 300})).catch(() => {});
    else await k.mouse.click(200 + Math.random() * 500, 300 + Math.random() * 400).catch(() => {});
  }
  await host.waitForTimeout(250);
}
if (!(await host.isVisible("#end"))) throw "no end";
console.log("podium:", (await host.textContent("#podium")).replace(/\s+/g, " "));
const scores = await Promise.all(kids.map(k => k.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(x => x.startsWith("party-")))).gs)));
console.log("scores", JSON.stringify(scores));
await host.screenshot({path: "/tmp/party-end.jpg", type: "jpeg", quality: 60});
if (errs.length) { console.log([...new Set(errs)].slice(0, 10).join("\n")); process.exit(1); }
console.log("PARTY PASS"); await b.close();
