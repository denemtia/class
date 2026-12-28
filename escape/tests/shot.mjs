// 방탈출 화면 찍기: node shot.mjs <테마> [가로 세로]  → 각 장소·단계의 가까이 본 화면을 /tmp/es-<테마>-<장소>-<단계>.jpg 로 저장하고, 스크롤이 생기는지(넘치는 높이) 알려 준다
import {chromium} from "playwright";
const [theme, VW = 1024, VH = 768] = process.argv.slice(2), BASE = process.env.BASE || "http://localhost:8765/escape/";
const {THEMES} = await import("../themes.js"); const T = THEMES[theme];
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"]});
for (let i = 0; i < T.stations.length; i++) { const st = T.stations[i]; for (let k = 0; k < st.steps.length; k++) {
  const p = await b.newPage({viewport: {width: +VW, height: +VH}}); const errs = []; p.on("pageerror", e => errs.push(e.message));
  // 앞 장소는 다 푼 것으로, 가방에는 모든 물건을 넣어 둔 저장 상태로 시작한다
  const S = {room: "", no: 7, name: "시험", theme, sol: Object.fromEntries(T.stations.slice(0, i).map(s => [s.id, true])), prog: {[st.id]: k}, inv: Object.keys(T.items || {}), notes: [], at: "", t0: Date.now(), pen: 0, hints: 0, done: 0, calm: false};
  await p.addInitScript(([key, v]) => localStorage.setItem(key, v), ["escape-v2", JSON.stringify(S)]); await p.goto(BASE); await p.waitForTimeout(2500);
  for (let n = 0; n < 6 && await p.locator("#story").isVisible(); n++) await p.click("#st-next").catch(() => {});
  await p.click(`#chips [data-st="${i}"]`).catch(() => {}); await p.waitForTimeout(900); for (let n = 0; n < 4 && await p.locator("#story").isVisible(); n++) { await p.click("#st-next").catch(() => {}); await p.waitForTimeout(300); }
  const m = await p.evaluate(() => { const e = document.getElementById("ov-main"), o = document.getElementById("ov"); return o.hidden ? null : {over: e.scrollHeight - e.clientHeight, text: (document.getElementById("ov-clue").innerText || "").length}; });
  console.log(st.id.padEnd(9), k, st.steps[k].type.padEnd(9), m ? `넘침 ${m.over}px · 설명 ${m.text}자` : "안 열림", errs.slice(0, 1).join("")); await p.screenshot({path: `/tmp/es-${theme}-${st.id}-${k}.jpg`, type: "jpeg", quality: 70}); await p.close(); } }
await b.close();
