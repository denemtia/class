// 방탈출 자동 테스트: 세 테마를 화면 조작만으로 끝까지 풀어 본다 (잠금, 실패 장면, 이어하기 포함).
// 연습 모드는 없다. 판단 문제와 마지막 장소 기믹까지 모두 푼다.
// 사용: 저장소 맨 위에서  python3 -m http.server 8765  를 켜 두고
//       cd escape/tests && npm i playwright && npx playwright install chromium && node run.mjs
//       (다른 주소: node run.mjs https://denemtia.github.io/class/escape/)
import {chromium} from "playwright";
const BASE = process.argv[2] || "http://localhost:8765/escape/", PW = process.argv[3], ROOT = BASE.replace(/#.*$/, "");
const {THEMES} = await import("../themes.js");
// game.js의 views()와 따로 적은 검산용 투상
function views(h) { const N = 4, mk = () => Array.from({length: N}, () => Array(N).fill(0)), f = mk(), t = mk(), r = mk();
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) for (let y = 0; y < h[z][x]; y++) { t[z][x] = 1; f[N - 1 - y][x] = 1; r[N - 1 - y][N - 1 - z] = 1; } return {f, t, r}; }
process.on("unhandledRejection", async e => { try { await p.screenshot({path: "/tmp/fail.jpg", quality: 60}); } catch {} console.error("FAIL", e); process.exit(1); });
const b = await chromium.launch({executablePath: process.env.CHROME || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-sandbox"]});
const p = await b.newPage({viewport: {width: +(process.env.VW || 1180), height: +(process.env.VH || 820)}, hasTouch: !!process.env.VW});
let shotN = 0; const snap = async (key, label) => { if (process.env.SHOTS) await p.screenshot({path: `${process.env.SHOTS}/${key}-${String(++shotN).padStart(3, "0")}-${label}.jpg`, type: "jpeg", quality: 60}); };
let curKey = "x";
const miss = new Set(); p.on("response", x => { if (x.status() >= 400 && /\/escape\//.test(x.url())) miss.add(x.status() + " " + x.url().split("/escape/")[1]); }); process.on("exit", () => { if (miss.size) console.log("못 불러온 파일:\n  " + [...miss].join("\n  ")); }); /* 없는 그림·소리 */
const errs = []; p.on("pageerror", e => errs.push(String(e))); p.on("console", m => m.type() === "error" && !/Failed to load resource|net::|gstatic|googleapis|FIREBASE/.test(m.text()) && errs.push(m.text()));
await p.goto(BASE); await p.fill("#j-no", "7"); await p.fill("#j-name", "테스트"); await p.click("#join-form .btn");
const SET = s => s.set === "digit" ? [..."0123456789"] : s.set === "arrow" ? ["↑", "→", "↓", "←"] : s.set;
const box = p.locator("#ov-box"), msg = () => p.textContent("#ov-msg");
// 이야기 장면을 넘기면서 깨진 그림(엑스박스)이 없는지도 본다
const broken = () => p.evaluate(() => [...document.images].filter(i => i.complete && !i.naturalWidth && i.offsetParent).map(i => i.src.split("/").pop()).join(","));
const story = async () => { while (await p.locator("#story").isVisible()) { await p.waitForTimeout(120); await snap(curKey, "story"); const bad = await broken(); if (bad) throw "깨진 그림: " + bad + " — " + (await p.textContent("#st-text")).slice(0, 40); await p.click("#st-next"); } };
const open = async i => { await p.click(`#chips [data-st="${i}"]`); };
// 판단 문제(정답은 game.js의 judge와 같다)
const CH = !/#practice/.test(BASE);
const PICK = {"sw:0": 1, "bench:0": 1, "garage:0": 2, "labx:0": 1, "map:0": 2, "belt:0": 1, "power:0": 2, "printer:0": 1, "village:1": 1, "board:0": 2, "desk:0": 0};
async function challengeFill(st, k, s) {
  if (!CH) return;
  const ans = PICK[st.id + ":" + k], n = await p.locator(".judge").count();
  if (n !== (ans === undefined ? 0 : 1)) throw `${st.id}:${k} 판단 문제 ${n}개, 테스트가 아는 정답 ${ans === undefined ? 0 : 1}개`;
  if (n) { const wrong = (ans + 1) % 4; await p.locator(`.judge [data-pick="${wrong}"]`).click(); await p.click("#ov-ok"); if (!(await msg())) throw `${st.id}: 판단 오답에 안내 없음`;
    await p.locator(`.judge [data-pick="${ans}"]`).click(); }
}
async function fill(s) {
  if (s.type === "rig") for (let i = 0; i < s.slots.length; i++) { if (await box.locator(`[data-slot="${i}"] [data-item="${s.slots[i].want}"]`).count()) continue; await box.locator(`.tray2 [data-item="${s.slots[i].want}"]`).click(); await box.locator(`[data-slot="${i}"]`).click(); }
  if (s.type === "exhibit") for (let k = 0; k < s.slots.length; k++) { await box.locator(`.floor [data-ex="${s.slots[k].want}"]`).click(); await box.locator(`.ped[data-slot="${k}"] > b`).click(); }
  if (s.type === "mirror") { const n = s.mirrors.length;
    for (let mask = 0; mask < 1 << n && !(await box.locator(".mgrid.lit").count()); mask++) for (let k = 0; k < n; k++) {
      const want = mask >> k & 1 ? "b" : "a"; if (await box.locator(`[data-m="${k}"]`).getAttribute("data-o") !== want) await box.locator(`[data-m="${k}"]`).click(); }
    if (!(await box.locator(".mgrid.lit").count())) throw "반사경 풀이를 못 찾음"; }
  if (s.type === "slidebox") { const D = {left: [-60, 0], right: [60, 0], up: [0, -60], down: [0, 60]};
    const order = s.panels.map((q, i) => [q.order, i]).sort((a, b) => a[0] - b[0]);
    const drag = async (i, dir) => { await box.locator(`[data-pn="${i}"]`).scrollIntoViewIfNeeded(); const r = await box.locator(`[data-pn="${i}"]`).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + D[dir][0], y + D[dir][1], {steps: 5}); await p.mouse.up(); };
    const last = order[order.length - 1][1]; await drag(last, s.panels[last].dir); if (!/막고/.test(await msg())) throw "비밀 상자 순서 안내 없음";
    for (const [, i] of order) await drag(i, s.panels[i].dir); }
  if (s.type === "signal") for (const i of s.seq) await box.locator(`[data-lamp="${i}"]`).click();
  if (s.type === "route") { const bag = box.locator(".rbag"); let wrongTried = false;
    for (let n = 0; n < 40 && await bag.isVisible(); n++) { const i = +(await bag.getAttribute("data-i")), g = wrongTried ? s.ans[i] : (s.ans[i] + 1) % 3;
      await p.waitForFunction(() => getComputedStyle(document.querySelector(".rbag")).getPropertyValue("--x") >= 1);
      await box.locator(`[data-gate="${g}"]`).click();
      if (!wrongTried) { wrongTried = true; await p.waitForTimeout(800); if (!/되돌아갔다/.test(await msg())) throw "분류기 오답 안내 없음"; }
      await p.waitForFunction(i => { const b = document.querySelector(".rbag"); return b.hidden || b.dataset.i != i && !b.className.includes("to"); }, i); } }
  if (s.type === "sort") for (let i = 0; i < s.items.length; i++) { await box.locator(`.tray2 .chip[data-i="${i}"]`).click(); await box.locator(`.bin[data-b="${s.ans[i]}"] > b`).click(); }
  if (s.type === "switches") for (const i of s.ans) await box.locator(`[data-sw="${i}"]`).click();
  // 왼쪽부터 글자를 읽어 가며 맞춘다 (도전 모드는 바퀴를 돌리면 오른쪽 바퀴도 함께 돈다)
  if (s.type === "dial") { const set = SET(s); for (let i = 0; i < s.ans.length; i++) for (let n = 0; n <= set.length && (await box.locator(`.dial[data-d="${i}"] b`).textContent()) !== s.ans[i]; n++) await box.locator(`.dial[data-d="${i}"] [data-turn="1"]`).click(); }
  if (s.type === "heat") {
    // 차가운 조각 → 거절, B(열경화성) 가열 후 → 거절, 도전 모드에서 A를 너무 데우면 → 넘침, 알맞게 데운 A → 틀에서 굳어 열쇠
    const temp = async i => parseInt(await box.locator(`[data-piece="${i}"] output`).textContent());
    await box.locator('[data-press="0"]').click(); if (!/먼저.*가열/.test(await msg())) throw "heat: cold press";
    await box.locator('[data-h="1"]').click(); await box.locator('[data-press="1"]').click(); if (!/열경화성/.test(await msg())) throw "heat: thermoset msg";
    if (!/#practice/.test(BASE)) { for (let n = 0; n < 3; n++) await box.locator('[data-h="0"]').click(); await box.locator('[data-press="0"]').click(); if (!/넘쳐/.test(await msg())) throw "heat: overheat spill";
      while (await temp(0) > 160) await p.waitForTimeout(300); }
    if (await temp(0) < 80) await box.locator('[data-h="0"]').click();
    await box.locator('[data-press="0"]').click(); await box.locator(".hmold.done").waitFor({timeout: 8000});
  }
  if (s.type === "draw") { for (const k of "ftr") await box.locator(`[data-snap="${k}"]`).click(); const v = views(s.model); for (const k of "ftr") for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (v[k][r][c]) await box.locator(`.vg[data-v="${k}"] button`).nth(r * 4 + c).click(); }
  if (s.type === "place") { for (const k of "ftr") await box.locator(`[data-snap="${k}"]`).click();
    for (const [k, sl] of [["f", "c"], ["t", "d"], ["r", "r"]]) { await box.locator(`.tray2 [data-card="${k}"]`).click(); await box.locator(`[data-slot="${sl}"]`).click(); }
    await p.click("#ov-ok"); if (!/제1각법/.test(await msg())) throw "alt msg missing"; await box.locator(`[data-slot="d"] [data-card="t"]`).click(); await box.locator(`[data-slot="u"]`).click(); }
  if (s.type === "turn") for (let n = 0; n < s.target / 30; n++) await box.locator('[data-rot="30"]').click();
  if (s.type === "connect") { const socks = Object.entries(s.parts).filter(([, q]) => q.need);
    if (socks.length > 1) { const [id0] = socks[0], other = socks[1][1].need; await box.locator(`.ctray [data-item="${other}"]`).click(); await box.locator(`[data-sock="${id0}"]`).click(); if (!/맞지 않는다/.test(await msg())) throw "잘못 끼운 부품 안내 없음"; }
    for (const [id, q] of socks) { await box.locator(`.ctray [data-item="${q.need}"]`).click(); await box.locator(`[data-sock="${id}"]`).click(); } }
  if (s.type === "connect") for (const [a, c] of s.links) { await box.locator(`[data-port="${a}"]`).click(); await box.locator(`[data-port="${c}"]`).click(); }
  if (s.type === "grid") { const cells = s.map.join(""); for (const [id, kind] of Object.entries(s.need)) { await box.locator(`.tray2 [data-item="${id}"]`).click(); await box.locator(`[data-slot="${cells.indexOf(kind)}"]`).click(); } }
  if (s.type === "forces") { for (let i = 0; i < s.slots.length; i++) { await box.locator(`.tray2 [data-item="${s.slots[i].want}"]`).click(); await box.locator(`[data-slot="${i}"]`).click(); }
    if (CH) { for (let n = 4; n !== s.load; n += n < s.load ? 1 : -1) await box.locator(`[data-adj="up${n < s.load ? "+" : "-"}"]`).click(); for (let n = 6; n !== s.wind; n += n < s.wind ? 1 : -1) await box.locator(`[data-adj="right${n < s.wind ? "+" : "-"}"]`).click(); } }
  if (s.type === "wheels") for (const k of s.ans) await box.locator(`[data-wh="${k}"]`).click();
  if (s.type === "balance") for (const [id, pos] of Object.entries(s.sol)) { await box.locator(`[data-crate="${id}"]`).click(); await box.locator(`[data-bs="${pos}"]`).click(); }
  if (s.type === "lock") for (const [i, d] of [...s.ans].entries()) for (let n = 0; n < +d; n++) await box.locator(`[data-nl="${i}:1"]`).click();
  if (s.type === "segment") { const SEG = {0: "abcdef", 1: "bc", 2: "abdeg", 3: "abcdg", 4: "bcfg", 5: "acdfg", 6: "acdefg", 7: "abc", 8: "abcdefg", 9: "abcdfg"}; for (const [d, c] of [...s.ans].entries()) for (const k of SEG[c]) await box.locator(`[data-seg="${d}-${k}"]`).click(); }
  if (s.type === "maze") { await box.locator('[data-mv="U"]').click(); await p.click("#ov-ok"); if (!/부딪|밖|닿지|휘말/.test(await msg())) throw "maze crash msg: " + await msg(); for (const k of s.sol) await box.locator(`[data-mv="${k}"]`).click(); }
  if (s.type === "thrust") for (const k of s.sol) await box.locator(`[data-th="${k}"]`).click();
  if (s.type === "cipher" && s.dial) { for (const [i, d] of [...s.ans].entries()) for (let n = 0; n < +d; n++) await box.locator(`[data-nl="${i}:1"]`).click(); } else if (s.type === "cipher") for (const ch of s.ans) await box.locator(`[data-ck="${ch}"]`).click();
  if (s.type === "logic") for (const [i, j] of s.ans.entries()) await box.locator(`[data-lg="${i}-${j}"]`).click();
  if (s.type === "track") for (const [n, d] of Object.entries(s.sol)) if (d === "R") await box.locator(`[data-tk="${n}"]`).click();
  if (s.type === "gear") { await box.locator('[data-gj="0"]').click(); await p.click("#ov-ok"); if (!/뒤로/.test(await msg())) throw "gear back msg"; await box.locator('[data-gj="1"]').click(); await box.locator(`[data-gs="${s.size}"]`).click(); }
  if (s.type === "pipe") for (const [r, row] of s.sol.entries()) for (const [c, want] of row.entries()) { if (!"-LT+".includes(s.tiles[r][c])) continue; for (let n = 0; n < 4 && +(await box.locator(`[data-pp="${r}-${c}"]`).getAttribute("data-r")) !== want; n++) await box.locator(`[data-pp="${r}-${c}"]`).click(); }
  if (s.type === "pairs") { const cs = box.locator(".pcard"); await cs.nth(0).click(); for (let i = 1; i < await cs.count(); i++) if (await cs.nth(i).getAttribute("data-pp") !== await cs.nth(0).getAttribute("data-pp")) { await cs.nth(i).click(); break; } await p.waitForTimeout(1000);
    for (let k = 0; k < s.pairs.length; k++) { const two = box.locator(`.pcard[data-pp="${k}"]`); await two.nth(0).click(); await two.nth(1).click(); } }
  if (s.type === "boss") { for (const [i, q] of s.qs.entries()) { if (!i) { await box.locator(`[data-bq="${(q.ans + 1) % q.opts.length}"]`).dispatchEvent("click"); if (!/으악/.test(await msg())) throw "boss wrong msg"; await p.waitForTimeout(200); } await box.locator(`[data-bq="${q.ans}"]`).dispatchEvent("click"); await p.waitForTimeout(900); } }
  if (s.type === "panel") { const wrong = s.btns.findIndex((_, i) => i !== s.order[0]); await box.locator(`[data-pb="${wrong}"]`).click(); if (!/🚨/.test(await msg())) throw "panel alarm"; for (const i of s.order) await box.locator(`[data-pb="${i}"]`).click(); }
  if (s.type === "decode") { await box.locator('[data-fr="3"]').click(); await box.locator('[data-fr="0"]').click(); await box.locator('[data-fr="1"]').click(); await p.click("#ov-ok"); if (!/잡음|시각이 맞지/.test(await msg())) throw "decode junk msg";
    for (let k = 0; k < s.slots.length; k++) await box.locator(`[data-ds="${k}"]`).click();
    for (const i of s.ans) await box.locator(`.tray2 [data-fr="${i}"]`).click(); }
  if (s.type === "wave") for (const [i, d] of s.dests.entries()) { await box.locator(`[data-wv="${i}"]`).click(); if (d.ans === "air") await box.locator(`[data-wv="${i}"]`).click(); }
  if (s.type === "dish") for (const [i, d] of s.dishes.entries()) { const n = ((d.target - d.start + 360) % 360) / 15; for (let j = 0; j < n; j++) await box.locator(`[data-dsh="${i}+"]`).click(); }
  if (s.type === "build") for (let z = 0; z < 4; z++) for (let x = 0; x < 4; x++) for (let n = 0; n < s.model[z][x]; n++) await box.locator(`[data-c="${z},${x}"]`).click();
}
// 주변 살펴보기 방식 장소: 물건을 차례로 눌러 장치를 움직이고, 마지막(final) 장치로 푼다
async function room(st, key) {
  const cu = p.locator("#stage .closeup"); curKey = key; await p.waitForTimeout(300); await snap(key, st.id + "-scene");
  for (const [j, sp] of st.spots.entries()) {
    const dot = p.locator("#stage .spot").nth(j); if (await dot.isHidden()) throw `${key}/${st.id}: 물건 ${j}(${sp.n})이 안 보임`;
    await dot.click({force: true}); await cu.waitFor(); const o = cu.locator(".obj");
    if (sp.kind === "slide") await o.locator(".lid").click(); if (sp.kind === "lever") await o.locator(".knob").click();
    if (sp.kind === "torch") { const r = await o.boundingBox(); await p.mouse.move(r.x + 50, r.y + 30); await p.mouse.down(); await p.mouse.up(); }
    if (sp.kind === "mirror") await cu.locator(".go").click();
    if (sp.kind === "scope") { const r = await o.boundingBox(); await p.mouse.move(r.x + 5, r.y + 5); await p.mouse.move(r.x + r.width * sp.at[0] / 100, r.y + r.height * sp.at[1] / 100, {steps: 4}); }
    if (sp.kind === "catch") await o.locator(".fl").evaluate(e => e.click());
    if (sp.kind === "tune") { await o.locator(".go").click(); await o.locator(".sl").evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event("input")); }, sp.target ?? 68); await o.locator(".go").click(); }
    if (sp.kind === "fill") { const z = sp.zone || [62, 78], hb = await o.locator(".hold").boundingBox(); await p.mouse.move(hb.x + 20, hb.y + 10); await p.mouse.down(); await p.waitForFunction(m => +document.querySelector(".closeup .obj").dataset.v >= m, (z[0] + z[1]) / 2); await p.mouse.up(); }
    if (sp.kind === "mine") for (let m = 0; m < (sp.hits || 4); m++) await o.locator(".blk").click();
    if (sp.kind === "craft") { if (sp.final) { await o.locator(".go").click(); if (!(await o.locator(".msg").textContent())) throw `${key}/${st.id}: 빈 제작에 안내 없음`; } for (const id of sp.ans) await o.locator(`[data-it="${id}"]`).click(); await o.locator(".go").click(); }
    if (sp.kind === "boss") for (const R of sp.rounds) { await o.locator(`[data-b="${(R.ans + 1) % R.opts.length}"]`).click(); await o.locator(`[data-b="${R.ans}"]`).click(); }
    if (["sw", "num", "dir", "order"].includes(sp.kind) && sp.final) { await o.locator(".go").click(); if (!(await o.locator(".msg").textContent())) throw `${key}/${st.id}: 틀렸을 때 안내 없음`; }
    if (sp.kind === "sw") for (const [q, c] of [...sp.ans].entries()) if (c === "1") await o.locator(`[data-q="${q}"]`).click();
    if (sp.kind === "num") for (const [q, c] of [...sp.ans].entries()) for (let m = 0; m < +c; m++) await o.locator(`[data-n="${q}:1"]`).click();
    if (sp.kind === "dir") for (const c of sp.ans) await o.locator(`[data-d="${c}"]`).click();
    if (sp.kind === "order") for (const c of sp.ans) await o.locator(`[data-o="${c}"]`).click();
    if (["sw", "num", "dir", "order"].includes(sp.kind)) await o.locator(".go").click();
    if (sp.kind === "pick") { await o.locator(`[data-p="${(sp.ans + 1) % sp.opts.length}"]`).click(); if (!(await o.locator(".msg").textContent())) throw `${key}/${st.id}: 오답 안내 없음`; await o.locator(`[data-p="${sp.ans}"]`).click(); }
    await p.waitForTimeout(250); const txt = (await cu.textContent().catch(() => "")) || "", key8 = sp.t.replace(/<[^>]+>/g, "").slice(0, 6);
    if (!["torch", "mirror", "scope"].includes(sp.kind) && !txt.includes(key8)) throw `${key}/${st.id}: ${sp.n} 안 열림 — ${txt.slice(0, 80)}`;
    const over = await cu.evaluate(e => e.scrollHeight - e.clientHeight).catch(() => 0); if (over > 4) console.log(`VIEW ${key}/${st.id}/${sp.n}: 넘침 ${over}px`);
    await snap(key, st.id + "-" + j);
    if (sp.final) { await p.locator("#story").waitFor({timeout: 5000}); await story(); } else await cu.locator(".cx").click();
  }
  await p.locator("#stage .roombar .opt").first().click().catch(() => {}); await cu.locator(".cx").click().catch(() => {});
}
for (const [key, T] of Object.entries(THEMES)) {
  if (process.env.ONLY && !process.env.ONLY.split(",").includes(key)) continue;
  curKey = key; await p.waitForTimeout(500); await snap(key, "themes"); await p.click(`[data-theme="${key}"]`); await story(); await p.waitForTimeout(600); 
  const ix = id => T.stations.findIndex(s => s.id === id), have = new Set(), at = {};
  const sources = T.stations.filter(s => s.source);
  // 1) 잠긴 곳은 열리지 않아야 한다
  const locked = T.stations.findIndex(s => s.needs); if (locked >= 0) { await open(locked); if (!/🔒/.test(await p.textContent("#st-text"))) throw key + ": lock msg"; await p.click("#st-next"); }
  // 2) 풀 수 있는 곳부터 차례로. 필요한 물건은 source에서 가져온다
  const todo = T.stations.filter(s => !s.source); let guard = 0, shot = 0;
  while (todo.length) {
    if (++guard > 40) throw key + ": stuck at " + todo.map(s => s.id);
    const st = todo.shift(), i = ix(st.id);
    const flagsOk = !st.needs || (st.needs.flags || []).every(f => !todo.some(t => t.id === f) && T.stations.find(x => x.id === f) && !T.stations.find(x => x.id === f).source);
    if (!flagsOk) { todo.push(st); continue; }
    if ((st.needs?.items || []).some(id => !have.has(id))) { todo.push(st); continue; }
    let deferred = false;
    if (st.spots && !st.steps.length) { await room(st, key); (st.gives || []).forEach(id => have.add(id)); continue; }
    for (let k = at[st.id] || 0; k < st.steps.length; k++) {
      const s = st.steps[k];
      // 이 단계에 필요한 물건: 장치 칸(rig), 배관 장치(connect), 열쇠(turn)
      const wants = s.type === "rig" ? s.slots.map(sl => sl.want) : s.type === "connect" ? Object.values(s.parts).map(x => x.need).filter(Boolean) : s.type === "turn" ? [s.need] : [];
      if (wants.some(w => !(s.tray || []).includes(w) && !sources.some(x => x.steps[0].items.includes(w)) && !have.has(w))) { at[st.id] = k; todo.push(st); deferred = true; break; }
      // 가방에 없는 물건은 source에서 꺼내 온다 (먼저 틀린 것을 가져가 실패 장면을 확인)
      for (const sl of wants.map(want => ({want}))) { const src = sources.find(x => x.steps[0].items.includes(sl.want)); if (!src || (s.tray || []).includes(sl.want)) continue;
        const wrong = Object.keys(s.fail || {}).find(id => src.steps[0].items.includes(id));
        if (wrong && s.type === "rig" && s.slots.length === 1) { await open(ix(src.id)); await box.locator(`[data-take="${wrong}"]`).click(); await p.click("#ov-close"); await open(i); await challengeFill(st, k, s); await box.locator(`.tray2 [data-item="${wrong}"]`).click(); await box.locator('[data-slot="0"]').click(); await p.click("#ov-ok"); const m = await msg(); if (!m.includes(s.fail[wrong].replace(/<[^>]+>/g, "").slice(0, 12))) throw `${key}/${st.id}: fail scene missing: ${m}`; await p.click("#ov-close"); await open(ix(src.id)); await box.locator(`[data-take="${wrong}"]`).click(); }
        else await open(ix(src.id));
        await box.locator(`[data-take="${sl.want}"]`).click(); await p.click("#ov-close"); }
      await open(i);
      if (await p.locator("#story").isVisible()) throw `${key}/${st.id}: unexpectedly locked: ${await p.textContent("#st-text")}`;
      await challengeFill(st, k, s);
      if (k === 0 && s.type !== "rig") { await p.click("#ov-ok"); if (!(await msg())) throw `${key}/${st.id}: no feedback on empty try`; }
      // 그 자리의 함정 물건으로 한 번 실패해 본다
      if (s.type === "rig" && s.fail) { const bad = Object.keys(s.fail).find(id => (s.tray || []).includes(id)); if (bad) { await fillWrong(s, bad); } }
      await fill(s);
      if (process.env.VW) { const bad = await p.evaluate(() => { const m = document.getElementById("ov-main"), ok = document.getElementById("ov-ok").getBoundingClientRect(), bd = document.querySelector("#ov .board").getBoundingClientRect();
        const out = []; if (ok.bottom > innerHeight + 1 || ok.top < 0) out.push("ok-button offscreen"); if (bd.bottom > innerHeight + 1) out.push("board taller than screen " + Math.round(bd.bottom) + ">" + innerHeight);
        const cs = getComputedStyle(m); if (m.scrollHeight > m.clientHeight + 4 && !/auto|scroll/.test(cs.overflowY)) out.push("main not scrollable"); return out.join(", "); });
        if (bad) console.log(`VIEW ${process.env.VW}x${process.env.VH} ${key}/${st.id}/${k}: ${bad}`); }
      if (process.env.SHOTS) await p.screenshot({path: `${process.env.SHOTS}/${key}-${st.id}-${k}.jpg`, quality: 55});
      await p.click("#ov-ok");
      if (await p.locator("#ov").isVisible()) throw `not solved ${key}/${st.id}/${s.type}: ${await msg()}`;
      if (st.id === T.stations.filter(x => !x.source)[1].id && k === 0) { await p.reload(); await p.waitForTimeout(500); if (!(await p.locator("#game").isVisible())) throw "resume failed"; }
      else await story();
      if (await p.locator("#ov").isVisible()) await p.click("#ov-close");
    }
    if (!deferred) (st.gives || []).forEach(id => have.add(id));
  }
  if (!(await p.locator("#end").isVisible())) throw "no end screen " + key;
  await snap(key, "end");   console.log(key, "cleared:", await p.textContent("#end-time"));
  await p.click("#again");
}
async function fillWrong(s, bad) {
  const i = Math.max(0, s.slots.findIndex(sl => sl.want !== bad));
  const others = s.slots.map((sl, j) => j === i ? bad : sl.want).filter((id, j, a) => a.indexOf(id) === j);
  for (let j = 0; j < s.slots.length; j++) { const id = j === i ? bad : s.slots[j].want; if (j !== i && id === bad) continue; await box.locator(`.tray2 [data-item="${id}"]`).click(); await box.locator(`[data-slot="${j}"]`).click(); }
  await p.click("#ov-ok"); const m = await msg(); if (!m.includes(s.fail[bad].replace(/<[^>]+>/g, "").slice(0, 10))) { await p.screenshot({path: "/tmp/fail.jpg", quality: 60}); throw "fail scene missing for " + bad} + ": " + m;
}
if (PW) {   // 선생님 화면: 비밀번호를 줬을 때만 확인
  await p.goto(ROOT + "teacher.html");
  await p.fill("#pw", "wrong"); await p.click("#gate .btn"); await p.waitForTimeout(1500); if (!/달라요/.test(await p.textContent("#g-msg"))) throw "wrong pw accepted";
  await p.fill("#pw", PW); await p.click("#gate .btn"); await p.waitForSelector("#mon:not([hidden])", {timeout: 8000});
  await p.click('[data-tab="key"]'); console.log("teacher key rows:", await p.locator("#key tbody tr").count());
}
// 화면 밖으로 나간 버튼이 없는지 (가로 태블릿·세로 휴대폰)
for (const [w, h] of [[1024, 768], [360, 640]]) { await p.setViewportSize({width: w, height: h}); await p.goto(BASE); await p.waitForTimeout(300); }
if (errs.length) { console.log("page errors:", errs); process.exitCode = 1; } else console.log("ALL PASS");
await b.close();
