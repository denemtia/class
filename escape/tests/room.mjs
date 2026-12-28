// 방 살펴보기 확인: node room.mjs <테마> → 장소마다 방 화면을 찍고(/tmp/rm-<테마>-<장소>.jpg) 물건을 차례로 눌러 장치가 열리는지 본다
import {chromium} from "playwright";
const [theme, VW = 1024, VH = 768] = process.argv.slice(2), BASE = process.env.BASE || "http://localhost:8765/escape/";
const {THEMES} = await import("../themes.js"); const T = THEMES[theme]; let bad = 0;
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"]});
for (let i = 0; i < T.stations.length; i++) { const st = T.stations[i]; if (!st.spots) continue;
  const p = await b.newPage({viewport: {width: +VW, height: +VH}}); const errs = []; p.on("pageerror", e => errs.push(e.message));
  const S = {room: "", no: 7, name: "시험", theme, sol: Object.fromEntries(T.stations.slice(0, i).map(s => [s.id, true])), prog: {}, inv: i ? ["torch"] : [], notes: [], at: st.id, t0: Date.now(), pen: 0, hints: 0, done: 0, calm: false};
  await p.addInitScript(([key, v]) => localStorage.setItem(key, v), ["escape-v2", JSON.stringify(S)]); await p.goto(BASE); await p.waitForTimeout(2500);
  for (let n = 0; n < 6 && await p.locator("#story").isVisible(); n++) { await p.click("#st-next").catch(() => {}); await p.waitForTimeout(250); }
  const n = await p.locator("#stage .spot").count(); await p.screenshot({path: `/tmp/rm-${theme}-${st.id}.jpg`, type: "jpeg", quality: 70});
  const order = st.spots.map((sp, j) => j).filter(j => !st.spots[j].dev).sort((a, c) => !!st.spots[a].req - !!st.spots[c].req); let log = [];
  for (const j of order) { const sp = st.spots[j]; await p.locator("#stage .spot").nth(j).click({force: true}); await p.waitForTimeout(300); const g = p.locator("#st-text .gim");
    if (sp.kind === "slide") await g.locator(".cover").click(); if (sp.kind === "lever") await g.locator(".knob").click();
    if (sp.kind === "sw") for (const [q, c] of [...sp.ans].entries()) if (c === "1") await g.locator(`[data-q="${q}"]`).click();
    if (sp.kind === "num") for (const [q, c] of [...sp.ans].entries()) for (let m = 0; m < +c; m++) await g.locator(`[data-n="${q}:1"]`).click();
    if (sp.kind === "torch") { const r = await g.boundingBox(); await p.mouse.move(r.x + 40, r.y + 20); await p.mouse.down(); await p.mouse.up(); } if (sp.kind === "mirror") await p.click("#st-text .usebtn");
    await p.waitForTimeout(350); const txt = await p.locator("#st-text").innerText(), key = sp.t.replace(/<[^>]+>/g, "").slice(0, 8); const ok = txt.includes(key); if (!ok) bad++; log.push((ok ? "✓" : "✗") + (sp.kind || "look"));
    if (j === order[1]) await p.screenshot({path: `/tmp/rm-${theme}-${st.id}-spot.jpg`, type: "jpeg", quality: 70}); await p.click("#st-next"); await p.waitForTimeout(200); }
  const lab = await p.locator(".location strong").innerText(); await p.locator("#stage .spot.dev").click({force: true}); await p.waitForTimeout(600); const cards = await p.locator("#ov .seecard:not(.lock)").count(), locked = await p.locator("#ov .seecard.lock").count();
  if (locked || errs.length || n !== st.spots.length) bad++; console.log(st.id.padEnd(9), `점 ${n}`, log.join(" "), "|", lab, `| 단서 카드 ${cards} 잠김 ${locked}`, errs[0] || ""); await p.close(); }
await b.close(); console.log(bad ? "FAIL " + bad : "ROOM PASS");
