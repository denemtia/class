// 기술 파티 실시간 레이싱: 같은 판의 친구들 차가 한 도로에 보인다. 미션에 맞는 아이템 = 부스터, 틀린 아이템 = 감속.
import {label} from "./games3d.js";
import {COLORS} from "./core.js";
import {pick, shuffle, VEH, COMM, FLOW, DATA} from "./qs.js";
import * as M from "./models.js";
import {asset} from "./assets.js";
const TRUCKS = ["racing/vehicle-truck-red", "racing/vehicle-truck-yellow", "racing/vehicle-truck-green", "racing/vehicle-truck-purple", "racing/vehicle-motorcycle"];
const ride = (T, i, col) => { const fb = M.car(T, col); fb.rotation.y = Math.PI; const n = TRUCKS[i % TRUCKS.length]; return asset(T, n, {size: n.includes("motor") ? 2.2 : 3.4, rotY: Math.PI, fallback: fb}); };

const MISSIONS = [
  {q: "🚗 육상 수송", pool: VEH, ok: v => v.c === "육상", t: v => `${v.e} ${v.n}`},
  {q: "🚢 해상 수송", pool: VEH, ok: v => v.c === "해상", t: v => `${v.e} ${v.n}`},
  {q: "✈️ 항공 수송", pool: VEH, ok: v => v.c === "항공", t: v => `${v.e} ${v.n}`},
  {q: "🚀 우주 수송", pool: VEH, ok: v => v.c === "우주", t: v => `${v.e} ${v.n}`},
  {q: "📶 무선 통신", pool: COMM, ok: v => v.c === "무선", t: v => `${v.e} ${v.n}`},
  {q: "🔌 유선 통신", pool: COMM, ok: v => v.c === "유선", t: v => `${v.e} ${v.n}`},
  {q: "📥 수신 장치", pool: FLOW, ok: v => v.c === "수신", t: v => `${v.e} ${v.n}`},
  {q: "📤 송신 장치", pool: FLOW, ok: v => v.c === "송신", t: v => `${v.e} ${v.n}`},
  {q: "💡 정보", pool: DATA, ok: v => v.c === "정보", t: v => v.t},
];
const BOTS = ["번개봇", "질주봇", "터보봇", "로켓봇", "바람봇"];
const LX = [-2.6, 0, 2.6], BASE = 18, BOOST = 32, SLOW = 8;

export const GLIVE = {
  liverace: {name: "실시간 레이싱", icon: "🏁", view: "3D", bg: "kart", live: true,
    how: "친구들과 <b>한 도로</b>에서 동시에 달려요! <b>◀ ▶</b>(또는 화면 왼쪽·오른쪽 탭)으로 차선을 바꿔 <b>미션에 맞는 아이템</b>을 먹으면 🚀 부스터, 틀린 걸 먹으면 🐢 느려져요. 가장 멀리 간 사람이 1등!",
    start(c) {
      const {T, scene, camera} = c; M.sky(T, scene, "#ffb36b", "#ffe8c8", [30, 150]); M.ground(T, scene, 0x5bbf4f);
      const road = new T.Mesh(new T.PlaneGeometry(9, 400), new T.MeshLambertMaterial({color: 0x3b3f4a})); road.rotation.x = -Math.PI / 2; road.position.y = .01; scene.add(road);
      const lines = []; for (let i = 0; i < 50; i++) for (const x of [-1.3, 1.3]) { const m = new T.Mesh(new T.PlaneGeometry(.12, 2), new T.MeshBasicMaterial({color: 0xffffff})); m.rotation.x = -Math.PI / 2; m.position.set(x, .02, -i * 5); scene.add(m); lines.push(m); }
      const curbs = []; for (let i = 0; i < 60; i++) for (const x of [-4.7, 4.7]) { const m = new T.Mesh(new T.BoxGeometry(.4, .15, 2), new T.MeshLambertMaterial({color: i % 2 ? 0xff3b3b : 0xffffff})); m.position.set(x, .07, -i * 2); scene.add(m); curbs.push(m); }
      const deco = []; for (let i = 0; i < 40; i++) { const side = i % 2 ? -1 : 1, m = i % 5 === 0 ? asset(T, ["city/building-small-a", "city/building-small-b", "city/building-small-c", "city/building-small-d", "racing/decoration-tents"][(i / 5) % 5], {size: 8, rotY: side * -Math.PI / 2}) : i % 3 ? M.tree(T, 1 + Math.random()) : M.building(T, 6 + Math.random() * 14, new T.Color().setHSL(.6 + Math.random() * .25, .35, .55).getHex()); m.position.set(side * (i % 5 === 0 ? 9.5 : 12 + Math.random() * 8), 0, -i * 6); scene.add(m); deco.push(m); }
      // 꾸미기: 결승 아치 · 관람석 천막 · 전광판 · 속도선 · 부스터 불꽃
      for (let i = 0; i < 2; i++) { const arch = asset(T, "racing/track-finish", {size: 13}); arch.position.set(0, 0, -60 - i * 120); scene.add(arch); deco.push(arch); }
      for (let i = 0; i < 6; i++) { const s = i % 2 ? -1 : 1, tent = asset(T, "racing/decoration-tents", {size: 9, rotY: s * -Math.PI / 2}); tent.position.set(s * 10, 0, -20 - i * 40); scene.add(tent); deco.push(tent); }
      [["🏁", "기술 파티 GP", "#ffd93d"], ["🚀", "BOOST!", "#ff3df0"], ["📡", "정보 통신", "#2ee6ff"], ["🚗", "수송 기술", "#5cffb0"]].forEach(([e, tx, col], i) => { const cv = document.createElement("canvas"); cv.width = 256; cv.height = 128; const g = cv.getContext("2d"); g.fillStyle = "#0b0d2a"; g.fillRect(0, 0, 256, 128); g.strokeStyle = col; g.lineWidth = 8; g.strokeRect(6, 6, 244, 116); g.textAlign = "center"; g.textBaseline = "middle"; g.font = "54px sans-serif"; g.fillText(e, 128, 44); g.fillStyle = col; g.font = "bold 34px sans-serif"; g.fillText(tx, 128, 96, 230);
        const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; const s = i % 2 ? -1 : 1, grp = new T.Group(), board = new T.Mesh(new T.BoxGeometry(6, 3, .2), new T.MeshBasicMaterial({map: tex})), post = new T.Mesh(new T.BoxGeometry(.3, 5, .3), new T.MeshLambertMaterial({color: 0x555b6e})); board.position.y = 6.5; post.position.y = 2.5; grp.add(board, post); grp.rotation.y = s * -.4; grp.position.set(s * 8, 0, -45 - i * 60); scene.add(grp); deco.push(grp); });
      const slines = []; for (let i = 0; i < 16; i++) { const m = new T.Mesh(new T.BoxGeometry(.05, .05, 5), new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0})); m.position.set((Math.random() < .5 ? -1 : 1) * (3 + Math.random() * 5), .6 + Math.random() * 4, -Math.random() * 50); scene.add(m); slines.push(m); }
      const fire = new T.Mesh(new T.ConeGeometry(.45, 2.2, 8), new T.MeshBasicMaterial({color: 0xffa31a})); fire.rotation.x = Math.PI / 2; fire.position.set(0, .7, 2.6); fire.visible = false;
      const myCol = COLORS[c.ava?.c || 0], me = ride(T, c.ava?.c || 0, new T.Color(myCol).getHex()); scene.add(me); me.add(fire);
      const meTag = label(T, "나", {w: 1.2, h: .5, bg: "#ffd93dee", font: 60}); meTag.position.y = 2.1; me.add(meTag);
      let d = 0, lane = 1, lx = 0, sp = BASE, boostT = 0, slowT = 0, el = 0, mi = 0, gave = 0, nextRow = 40, rows = [];
      const mission = () => MISSIONS[mi % MISSIONS.length]; let order = shuffle(MISSIONS.map((_, i) => i)); mi = order[0];
      const newMission = () => { rows.forEach(r => scene.remove(r.grp)); rows = []; nextRow = d + 35; /* 앞에 깔린 옛 미션 아이템은 치운다 */ mi = order[(order.indexOf(mi) + 1) % order.length]; c.banner(`🎯 미션: ${mission().q} 아이템을 먹어라!`); };
      newMission();
      const row = z => { const M0 = mission(), good = pick(M0.pool.filter(M0.ok)), bad = shuffle(M0.pool.filter(v => !M0.ok(v))).slice(0, 2), items = shuffle([{v: good, ok: true}, ...bad.map(v => ({v, ok: false}))]), grp = new T.Group();
        items.forEach((it, j) => { const box = new T.Mesh(new T.BoxGeometry(1.1, 1.1, 1.1), new T.MeshLambertMaterial({color: 0xffd93d, emissive: 0x664400, transparent: true, opacity: .9})); box.position.set(LX[j], 1, 0);
          const q = label(T, "?", {w: .7, h: .7, bg: "#00000000", fg: "#7a3d00", font: 300}); q.position.set(LX[j], 1, .6); const tag = label(T, M0.t(it.v), {w: 2.5, h: .95, bg: "#0f1923ee", fg: "#fff", font: 64}); tag.position.set(LX[j], 2.5, 0);
          grp.add(box, q, tag); it.box = box; });
        grp.position.z = -z; scene.add(grp); rows.push({z, items, grp, done: false}); };
      // 친구들(또는 연습용 봇)
      const rivals = new Map(), bots = BOTS.map((n, k) => ({uid: "bot" + k, name: n, ava: {c: (k * 3 + 1) % COLORS.length}, bot: {d: -2 - k * 3, x: k % 3, v: BASE * (.85 + Math.random() * .2)}}));
      const rivalObj = p => { let r = rivals.get(p.uid); if (r) return r; const car = ride(T, p.ava?.c || 0, new T.Color(COLORS[p.ava?.c || 0]).getHex()); const tag = label(T, p.name, {w: 2, h: .55, bg: "#ffffffdd", font: 56}); tag.position.y = 2.1; car.add(tag); scene.add(car); r = {car, d: 0, x: 0}; rivals.set(p.uid, r); return r; };
      const steer = k => { lane = Math.max(0, Math.min(2, lane + k)); };
      c.ui.innerHTML = `<div class="pad3"><button type="button" data-k="-1">◀</button><button type="button" data-k="1">▶</button></div><div class="lrank"><b id="lr-rank">-</b><div id="lr-map"></div></div>`;
      c.ui.querySelectorAll("[data-k]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); steer(+b.dataset.k); });
      c.on(window, "pointerdown", e => { if (!e.target.closest("button")) steer(e.clientX < c.W() / 2 ? -1 : 1); });
      c.on(window, "keydown", e => { if (e.key === "ArrowLeft") steer(-1); if (e.key === "ArrowRight") steer(1); });
      const rankEl = c.ui.querySelector("#lr-rank"), mapEl = c.ui.querySelector("#lr-map"); let uiT = 0;
      return {update(dt, t) {
        el += dt; if (Math.floor(el / 12) !== Math.floor((el - dt) / 12)) newMission();
        boostT = Math.max(0, boostT - dt); slowT = Math.max(0, slowT - dt); const want = boostT ? BOOST : slowT ? SLOW : BASE; sp += (want - sp) * Math.min(1, dt * 3);
        d += sp * dt; lx += (LX[lane] - lx) * Math.min(1, dt * 10);
        me.position.set(lx, 0, -d); me.rotation.z = slowT ? Math.sin(t / 60) * .15 : 0; fire.visible = boostT > 0; fire.scale.setScalar(.8 + Math.random() * .5);
        slines.forEach(m => { m.material.opacity = boostT ? .7 : 0; m.position.z += sp * dt * .5; if (m.position.z > -d + 6) m.position.z = -d - 20 - Math.random() * 40; });
        camera.position.set(lx * .6, 4.2, -d + 8); camera.lookAt(lx * .3, 1, -d - 6); camera.fov = 70 + (sp - BASE) * .6; camera.updateProjectionMatrix();
        road.position.z = -d - 150; lines.forEach(o => { if (o.position.z > -d + 8) o.position.z -= 250; }); curbs.forEach(o => { if (o.position.z > -d + 8) o.position.z -= 120; }); deco.forEach(o => { if (o.position.z > -d + 12) o.position.z -= 240; });
        while (nextRow < d + 120) { row(nextRow); nextRow += 32 + Math.random() * 12; }
        rows = rows.filter(r => { if (!r.done && d > r.z - .6) { r.done = true; const it = r.items[lane]; if (it) { if (it.ok) { boostT = 2; slowT = 0; c.add(60); c.toast("🚀 부스터!", true); } else { slowT = 1.6; boostT = 0; c.add(-15); c.toast(`🐢 앗! ${mission().q}가 아니야`, false); } it.box.visible = false; } }
          r.items.forEach(it => it.box.rotation.y += dt * 2); if (d > r.z + 1.5) { scene.remove(r.grp); return false; } return true; });
        gave += sp * dt; if (gave >= 10) { c.add(Math.floor(gave / 10) * 5); gave %= 10; }
        c.send && c.send({d: Math.round(d * 10) / 10, x: lane, s: Math.round(sp), t: c.now()});
        // 상대 위치
        let ps = c.peers ? c.peers().filter(p => p.rp) : [];
        if (!ps.length) ps = bots.map(b => { b.bot.v += (BASE * (.8 + Math.random() * .45) - b.bot.v) * dt * .5; b.bot.d += b.bot.v * dt; if (Math.random() < dt * .3) b.bot.x = Math.floor(Math.random() * 3); return {...b, rp: {d: b.bot.d, x: b.bot.x, s: b.bot.v, t: c.now()}}; });
        const all = [{uid: "me", name: "나", d}];
        for (const p of ps) { const r = rivalObj(p), pd = p.rp.d + (p.rp.s || 0) * Math.max(0, Math.min(2, (c.now() - (p.rp.t || c.now())) / 1000));
          r.d += (pd - r.d) * Math.min(1, dt * 5); r.x += (LX[p.rp.x ?? 1] - r.x) * Math.min(1, dt * 6); r.car.position.set(r.x, 0, -r.d); r.car.visible = Math.abs(r.d - d) < 120; all.push({uid: p.uid, name: p.name, d: r.d}); }
        uiT -= dt; if (uiT <= 0) { uiT = .3; all.sort((a, b) => b.d - a.d); const k = all.findIndex(a => a.uid === "me") + 1, lo = all[all.length - 1].d, hi = Math.max(lo + 1, all[0].d);
          rankEl.textContent = `🏁 ${k}등 / ${all.length}명`; mapEl.innerHTML = all.map(a => `<i class="${a.uid === "me" ? "me" : ""}" style="left:${(a.d - lo) / (hi - lo) * 100}%" title="${a.name}"></i>`).join(""); }
      }};
    }},
};
