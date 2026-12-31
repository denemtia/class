// 카트 중에 한 친구의 위치 기록(rp)이 다른 게임 것(d 없음)으로 남아 있을 때 다른 기기가 멈추지 않는지 본다
import {chromium} from "playwright";
const BASE = process.env.BASE || "http://localhost:8765/race/";
const b = await chromium.launch({executablePath: process.env.CHROME || undefined, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]});
const host = await (await b.newContext({viewport: {width: 1366, height: 768}})).newPage(); host.on("dialog", d => d.accept()); await host.goto(BASE + "host.html"); await host.waitForFunction(() => /^[a-z0-9]{6}$/.test(document.getElementById("code").textContent)); const code = await host.textContent("#code");
const kids = [], seen = [[], [], []];
for (let i = 0; i < 3; i++) { const p = await (await b.newContext({viewport: {width: 390, height: 844}, hasTouch: true})).newPage(); p.on("pageerror", e => seen[i].push("pageerror " + e.message)); p.on("console", m => /tx|문제/.test(m.text()) && seen[i].push(m.text().slice(0, 90))); await p.goto(BASE + "?room=" + code); await p.fill("#j-no", String(i + 1)); await p.fill("#j-name", "학생" + (i + 1)); await p.click(`#colors [data-c="${i + 1}"]`); await p.click("#join-form .big"); kids.push(p); }
await host.waitForFunction(() => +document.getElementById("cnt").textContent >= 3); await host.selectOption("#b-one", "liverace"); await host.click("#b-start");
await kids[0].waitForSelector("#game:not([hidden])", {timeout: 40000}); await kids[0].waitForTimeout(9000);
// 학생3: 게임 화면을 떠난 뒤(위치 보내기 멈춤) 자기 기록에 다른 게임 모양의 rp를 남긴다
const gi = await kids[2].evaluate(() => JSON.parse(Object.entries(localStorage).find(([k]) => k.startsWith("party-"))[1]).gi ?? 0);
kids[2].evaluate(async ([room, gi]) => { const {connect} = await import("./core.js"); const n = await connect(room); for (let i = 0; i < 80; i++) { n.db.update(n.me, {rp: {p: 3, st: 0, z: 0}, gi}); await new Promise(r => setTimeout(r, 50)); } }, [code, gi]).catch(() => {});
let oops = 0; for (let i = 0; i < 12; i++) { await kids[0].waitForTimeout(1000); for (const k of kids.slice(0, 2)) if (await k.evaluate(() => !!document.querySelector(".oops") || /문제가 생겼/.test(document.body.innerText))) oops++; }
if (oops || seen[0].length || seen[1].length) process.exitCode = 1; console.log(oops ? "FAIL" : "STALE-RP PASS", "학생1·2 화면에 '문제' 표시 횟수:", oops, "| 학생1:", [...new Set(seen[0])].join(" / ") || "오류 없음", "| 학생2:", [...new Set(seen[1])].join(" / ") || "오류 없음");
await b.close();
