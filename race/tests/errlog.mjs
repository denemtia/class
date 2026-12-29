// 학생 기기에서 올라온 게임 오류 기록(escape/0errlg)을 읽는다: node errlog.mjs [몇 시간 전까지=24]
import {chromium} from "playwright";
const hours = +(process.argv[2] || 24), BASE = process.env.BASE || "https://denemtia.github.io/class/race/";
const b = await chromium.launch({executablePath: process.env.CHROME || undefined, args: ["--no-sandbox"]}); const p = await b.newPage(); await p.goto(BASE);
const rows = await p.evaluate(async () => { const {connect} = await import("./core.js"); const n = await connect("0errlg"); const v = (await n.db.get(n.all)).val() || {}; return Object.entries(v).flatMap(([uid, r]) => Object.values((r && r.e) || {}).map(e => ({uid: uid.slice(0, 5), ...e}))); });
const from = Date.now() - hours * 3600e3, list = rows.filter(r => (r.t || 0) > from).sort((a, b) => a.t - b.t);
for (const r of list) console.log(new Date(r.t).toLocaleString("ko-KR", {timeZone: "Asia/Seoul"}), `| 기기 ${r.uid} | ${r.g} | ${r.m} | 다시 띄움 ${r.n} | 화면 ${r.px} q${r.q} 메모리 ${r.mem}GB | ${r.ua}`);
const by = {}; for (const r of list) by[r.g + " — " + r.m] = (by[r.g + " — " + r.m] || new Set()).add(r.uid);
console.log(`\n최근 ${hours}시간: 기록 ${list.length}건, 기기 ${new Set(list.map(r => r.uid)).size}대`); for (const [k, s] of Object.entries(by).sort((a, b) => b[1].size - a[1].size)) console.log(`  ${s.size}대  ${k}`);
await b.close();
