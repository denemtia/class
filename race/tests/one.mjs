// 한 게임을 미리 해보기(?try=)로 열어 시점별 화면을 찍는다: node one.mjs <id> <초,초,...> [키 입력 "초:키,..."]
import {chromium} from "playwright";
const [id, times = "5,9,14", keys = "", code = ""] = process.argv.slice(2);
const b = await chromium.launch({executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]});
const p = await (await b.newContext({viewport: {width: +(process.env.VW || 1024), height: +(process.env.VH || 768)}})).newPage(); const errs = [];
p.on("pageerror", e => errs.push(e.message)); p.on("console", m => m.type() === "error" && !/Failed to load|net::/.test(m.text()) && errs.push(m.text()));
await p.goto(`${process.env.BASE || "http://localhost:8765/race/"}?try=${id}${process.env.Q || ""}`); const t0 = Date.now(); if (code) await p.evaluate(code);
const ev = [...times.split(",").map(s => ({t: +s, shot: 1})), ...keys.split(",").filter(Boolean).map(s => ({t: +s.split(":")[0], key: s.split(":")[1]}))].sort((a, b) => a.t - b.t);
for (const e of ev) { await p.waitForTimeout(Math.max(0, e.t * 1000 - (Date.now() - t0))); if (e.key) await p.keyboard.press(e.key); else await p.screenshot({path: `/tmp/one-${id}-${e.t}.jpg`, type: "jpeg", quality: 60}); }
console.log(errs.length ? "ERR " + [...new Set(errs)].join(" | ") : "ok"); await b.close();
