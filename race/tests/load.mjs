// 부하 시험: 선생님 1 + 진짜 학생 1(?fps=1, 화면을 그린다) + 가짜 학생 N-1명(게임 화면 없이 0.7초마다 위치·점수만 보낸다 — 통신량은 진짜와 같다).
// 게임마다 진짜 학생의 fps · 계산 시간 · 통신 처리 시간을 찍는다.   사용: node load.mjs [N=30]   (저장소 맨 위에서 python3 -m http.server 8765)
import {chromium} from "playwright";
const N = +process.argv[2] || 30, BASE = "http://localhost:8765/race/";
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]});
const host = await b.newPage({viewport: {width: 1200, height: 700}}); await host.goto(BASE + "host.html#test"); await host.waitForFunction(() => /^[a-z0-9]{6}$/.test(document.getElementById("code").textContent)); const code = await host.textContent("#code");
const errs = [], log = [], me = await (await b.newContext({viewport: {width: 1024, height: 768}})).newPage(); me.on("pageerror", e => errs.push(e.message)); me.on("console", m => m.text().startsWith("FPS") && log.push(m.text().slice(4)));
await me.goto(BASE + "?room=" + code + "&fps=1#test"); await me.fill("#j-no", "1"); await me.fill("#j-name", "학생1"); await me.click("#join-form .big");
for (let i = 2; i <= N; i++) { const p = await (await b.newContext()).newPage(); p.on("pageerror", e => errs.push("bot" + i + ": " + e.message)); await p.goto(BASE + "README.md#test");
  await p.evaluate(async ([room, i]) => { await new Promise(r => { const sc = document.createElement("script"); sc.src = "/common.js"; sc.onload = r; (document.head || document.documentElement).append(sc); }); const {connect} = await import("/race/core.js"), {slot} = await import("/race/party.js"), n = await connect(room); let hostV = null, d = 0, pulls = 0;
    n.db.onValue(n.all, s => { const v = s.val() || {}; hostV = Object.values(v).find(x => x && x.host && x.party) || null; });
    await n.db.update(n.me, {no: i, name: "봇" + i, ava: {c: i % 6}, party: 1, gs: {}, cur: 0, gi: -1, on: true});
    setInterval(() => { if (!hostV || hostV.phase !== "party") return; const gi = slot((n.now() - hostV.t0) / 1000, hostV.plan).i; d += 15; pulls += Math.random() < .3 ? 1 : 0;
      n.db.update(n.me, {gi, cur: Math.round(d / 10), rp: {d, b: 0, x: (i % 9) - 4, s: 21, t: n.now(), c: 0, p: pulls, st: pulls % 4, z: 0, l: {["c" + (i % 40)]: n.now()}}}).catch(() => {}); }, 700); }, [code, i]); }
await host.waitForFunction(n => +document.getElementById("cnt").textContent >= n, N, {timeout: 90000}); console.log("joined", N); await host.click("#b-start");
await me.waitForSelector("#end:not([hidden])", {timeout: 400000});
const by = {}; for (const l of log) { const g = l.split("명")[0].replace(/ \d+$/, ""); (by[g] ||= []).push(l); } for (const g in by) console.log(by[g][Math.floor(by[g].length / 2)]);
console.log("errors:", [...new Set(errs)].slice(0, 5)); await b.close();
