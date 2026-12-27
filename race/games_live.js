// 기술 파티 실시간 레이싱: 같은 판의 친구들 차가 한 굽은 트랙에 보인다. 바닥 부스터 3개 중 문제의 정답이 적힌 것을 밟으면 가속, 틀리면 감속.
import {label} from "./games3d.js";
import {COLORS} from "./core.js";
import {pick, shuffle, MCQ} from "./qs.js";
import * as M from "./models.js";
import * as S from "./scenery.js";

const BOTS = ["번개봇", "질주봇", "터보봇", "로켓봇", "바람봇"];
const LX = [-2.6, 0, 2.6], BASE = 18, BOOST = 33, SLOW = 8, PADC = ["#ff5b8a", "#4d8dff", "#ffb23d"];
// 트랙 3개: 배경·길 색·길가 소품·굽이가 다르다. 같은 판 학생은 모두 같은 트랙(c.seed로 고름)
const TRACKS = [
  {name: "🌇 노을 시티", sky: ["#ff9a55", "#e39a6c"], pano: ["pano-sunset", .25], floor: "#3b5234", road: "#3a3d46", bend: z => 9 * Math.sin(z / 40) + 3.5 * Math.sin(z / 17),
    props: [["palm", 9, .67, 2], ["lamp-flag", 6, .38], ["tree", 6.5, .99, 4], ["lamp-red", 6, .38], ["planter", 1.3, 1.62, .6]]},
  {name: "🌳 초원 해안", sky: ["#5aa8ff", "#cfe6f5"], pano: ["pano-sky", .21, "#3f8fe0"], floor: "#5c9a4c", road: "#555a63", bend: z => 13 * Math.sin(z / 52) + 2 * Math.sin(z / 13),
    props: [["tree", 7, .99, 2], ["tree", 5, .99, 5], ["planter", 1.3, 1.62, .6], ["lamp-red", 6, .38], ["tree", 6, .99, 3]]},
  {name: "🌌 우주 네온", sky: ["#0b0d2a", "#1a1440"], back: "nebula", road: "#1c1840", curb: ["#2ee6ff", "#ff3df0"], line: "#7cf0ff", bend: z => 8 * Math.sin(z / 31) + 6 * Math.sin(z / 73),
    props: [["hoop", 5, 1.03, 1], ["satellite", 3, 2.08, 4], ["asteroid", 2.2, 1.07, 2], ["hoop", 5, 1.03, 1], ["earth", 6, 1.01, 9]]},
];
// 바닥 부스터 무늬(화살표): 색 3가지를 한 번만 만든다
const padTex = (T, j) => padTex[j] ||= (() => { const cv = document.createElement("canvas"); cv.width = 128; cv.height = 192; const g = cv.getContext("2d"); g.fillStyle = PADC[j]; g.beginPath(); g.roundRect(4, 4, 120, 184, 18); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 6; g.stroke(); g.lineWidth = 14; g.lineCap = "round"; g.lineJoin = "round"; for (const y of [50, 100, 150]) { g.beginPath(); g.moveTo(30, y + 18); g.lineTo(64, y - 18); g.lineTo(98, y + 18); g.stroke(); } const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t; })();

export const GLIVE = {
  liverace: {name: "실시간 레이싱", icon: "🏁", view: "3D", bg: "kart", live: true,
    how: "친구들과 <b>한 트랙</b>에서 동시에 달려요! 굽은 길을 따라 <b>◀ ▶</b>(또는 화면 왼쪽·오른쪽 탭)으로 차선을 바꿔요. 문제를 읽고 <b>정답이 적힌 바닥 부스터</b>를 밟으면 🚀 가속, 틀린 걸 밟으면 🐢 느려져요. 가장 멀리 간 사람이 1등!",
    start(c) {
      const {T, scene, camera} = c, TR = TRACKS[Math.abs(+(new URLSearchParams(location.search).get("track") ?? c.seed) || 0) % TRACKS.length], bend = TR.bend; M.sky(T, scene, TR.sky[0], TR.sky[1], [45, 175]);
      const pano = TR.pano ? S.panorama(T, scene, TR.pano[0], {horizon: TR.pano[1], sky: TR.pano[2], wide: true}) : (M.backdrop(T, scene, TR.back), null), flo = TR.floor ? S.floor(T, scene, TR.floor) : null;
      const rd = S.curvy(T, scene, {color: TR.road, curb: TR.curb, line: TR.line}), side = [S.roadside(T, scene, [["barrier", 1.1, 1.85]], {step: 7, count: 40, edge: 6.5}), S.roadside(T, scene, TR.props, {step: 11, count: 28, edge: 8.2})];
      const slines = []; for (let i = 0; i < 16; i++) { const m = new T.Mesh(new T.BoxGeometry(.05, .05, 5), new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0})); m.userData.x = (Math.random() < .5 ? -1 : 1) * (3 + Math.random() * 5); m.position.set(0, .6 + Math.random() * 4, -Math.random() * 50); scene.add(m); slines.push(m); }
      const fire = S.glow(T, "#ff7a1a", 1.8); fire.position.set(0, .45, .25); fire.visible = false;
      const me = S.racecar(T, c.ava?.c || 0); scene.add(me); me.add(fire);
      const meTag = label(T, "나", {w: 1.2, h: .5, bg: "#ffd93dee", font: 60}); meTag.position.y = 2.1; me.add(meTag);
      let d = 0, lane = 1, lx = 0, sp = BASE, boostT = 0, slowT = 0, gave = 0, nextRow = 70, rows = [], streak = 0, shown = null;
      // 부스터 줄: 문제 하나 + 답 3개(차선마다 하나). 답은 바닥 발판 위에 세운 표지로 보인다
      const row = z => { const q = pick(MCQ), opts = shuffle([q.opts[0], ...shuffle(q.opts.slice(1)).slice(0, 2)]), grp = new T.Group(), pads = [];
        opts.forEach((o, j) => { const pad = new T.Mesh(new T.PlaneGeometry(2.3, 3.6), new T.MeshBasicMaterial({map: padTex(T, j), transparent: true})); pad.rotation.x = -Math.PI / 2; pad.position.set(LX[j], .04, 0);
          const tag = label(T, o, {w: 2.55, h: 1.3, bg: PADC[j], fg: "#fff", font: 84}); tag.position.set(LX[j], 2.7, 0); grp.add(pad, tag); pads.push(pad); });
        grp.position.set(bend(-z), 0, -z); scene.add(grp); rows.push({z, q, ans: opts.indexOf(q.opts[0]), grp, pads, done: false}); };
      // 친구들(또는 연습용 봇)
      const rivals = new Map(), bots = BOTS.map((n, k) => ({uid: "bot" + k, name: n, ava: {c: (k * 3 + 1) % COLORS.length}, bot: {d: -6 - k * 4, x: k % 3, v: BASE * (.85 + Math.random() * .2)}}));
      const rivalObj = p => { let r = rivals.get(p.uid); if (r) return r; const car = S.racecar(T, p.ava?.c || 0), tag = label(T, p.name, {w: 2, h: .55, bg: "#ffffffdd", font: 56}); tag.position.y = 2.1; car.add(tag); scene.add(car); r = {car, d: 0, x: 0}; rivals.set(p.uid, r); return r; };
      const steer = k => { lane = Math.max(0, Math.min(2, lane + k)); };
      c.ui.innerHTML = `<div class="pad3"><button type="button" data-k="-1">◀</button><button type="button" data-k="1">▶</button></div><div class="lrank"><b id="lr-rank">-</b><div id="lr-map"></div></div>`;
      c.ui.querySelectorAll("[data-k]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); steer(+b.dataset.k); });
      c.on(window, "pointerdown", e => { if (!e.target.closest("button")) steer(e.clientX < c.W() / 2 ? -1 : 1); });
      c.on(window, "keydown", e => { if (e.key === "ArrowLeft") steer(-1); if (e.key === "ArrowRight") steer(1); });
      const rankEl = c.ui.querySelector("#lr-rank"), mapEl = c.ui.querySelector("#lr-map"); let uiT = 0, near = null; c.toast(`트랙: ${TR.name}`, true);
      return {update(dt, t) {
        boostT = Math.max(0, boostT - dt); slowT = Math.max(0, slowT - dt); const want = boostT ? BOOST + Math.min(streak, 5) * 1.5 : slowT ? SLOW : BASE; sp += (want - sp) * Math.min(1, dt * 3);
        d += sp * dt; lx += (LX[lane] - lx) * Math.min(1, dt * 10);
        const cx = bend(-d), ahead = bend(-d - 14), turn = (ahead - cx) / 14; // turn: 지금 길이 휘는 정도(오른쪽 +)
        me.position.set(cx + lx, 0, -d); me.spr.material.rotation = (slowT ? Math.sin(t / 60) * .15 : 0) - turn * .5; fire.visible = boostT > 0; fire.scale.setScalar(1.5 + Math.random() * .8);
        slines.forEach(m => { m.material.opacity = boostT ? .7 : 0; m.position.z += sp * dt * .5; if (m.position.z > -d + 6) m.position.z = -d - 20 - Math.random() * 40; m.position.x = bend(m.position.z) + m.userData.x; });
        const camZ = -d + 8.5, camX = bend(camZ) * .35 + cx * .65 + lx * .6; camera.position.set(camX, 4.2, camZ); camera.lookAt(ahead * .6 + cx * .4 + lx * .3, 1, -d - 8); camera.rotation.z += -turn * .12; camera.fov = 70 + (sp - BASE) * .6; camera.updateProjectionMatrix();
        if (pano) { pano.follow(camX, -d); pano.mesh.position.x -= turn * 260; } if (flo) flo.follow(-d); rd.follow(-d + 8.5, bend); side.forEach(s => s.follow(-d, bend));
        while (nextRow < d + 130) { row(nextRow); nextRow += 58 + Math.random() * 10; }
        const up = rows.find(r => !r.done); if (up && up !== shown) { shown = up; c.banner(`❓ ${up.q.q}`); }
        rows = rows.filter(r => { if (!r.done && d > r.z - .6) { r.done = true; const ok = lane === r.ans;
            if (ok) { streak++; boostT = 2.6; slowT = 0; c.add(70 + streak * 10); c.toast(streak > 1 ? `🚀 ${streak}연속 부스터!` : "🚀 정답 부스터!", true); } else { streak = 0; slowT = 1.5; boostT = 0; c.add(-15); c.toast(`🐢 정답은 「${r.q.opts[0]}」`, false); } r.pads[lane].visible = false; }
          if (d > r.z + 2) { scene.remove(r.grp); return false; } return true; });
        gave += sp * dt; if (gave >= 10) { c.add(Math.floor(gave / 10) * 5); gave %= 10; }
        c.send && c.send({d: Math.round(d * 10) / 10, x: lane, s: Math.round(sp), t: c.now()});
        // 상대 위치
        let ps = c.peers ? c.peers().filter(p => p.rp) : [];
        if (!c.live || ps.length < 2) ps = [...ps, ...bots.slice(0, c.live ? 3 : bots.length).map(b => { b.bot.v += (BASE * (.8 + Math.random() * .45) - b.bot.v) * dt * .5; b.bot.d += b.bot.v * dt; if (Math.random() < dt * .3) b.bot.x = Math.floor(Math.random() * 3); return {...b, rp: {d: b.bot.d, x: b.bot.x, s: b.bot.v, t: c.now()}}; })];
        const all = [{uid: "me", name: "나", d}];
        for (const p of ps) { const r = rivalObj(p), pd = p.rp.d + (p.rp.s || 0) * Math.max(0, Math.min(2, (c.now() - (p.rp.t || c.now())) / 1000));
          r.d += (pd - r.d) * Math.min(1, dt * 5); r.x += (LX[p.rp.x ?? 1] - r.x) * Math.min(1, dt * 6); r.car.position.set(bend(-r.d) + r.x, 0, -r.d); r.car.visible = r.d - d < 120 && r.d - d > -7 && (!near || near.has(p.uid)); all.push({uid: p.uid, name: p.name, d: r.d}); }
        uiT -= dt; if (uiT <= 0) { uiT = .3; near = all.length > 9 ? new Set([...all].sort((a, b) => Math.abs(a.d - d) - Math.abs(b.d - d)).slice(0, 9).map(a => a.uid)) : null; /* 반 전체가 달려도 가까운 8대만 그린다(패드 성능) */ all.sort((a, b) => b.d - a.d); const k = all.findIndex(a => a.uid === "me") + 1, lo = all[all.length - 1].d, hi = Math.max(lo + 1, all[0].d);
          rankEl.textContent = `🏁 ${k}등 / ${all.length}명`; mapEl.innerHTML = all.map(a => `<i class="${a.uid === "me" ? "me" : ""}" style="left:${(a.d - lo) / (hi - lo) * 100}%" title="${a.name}"></i>`).join(""); }
      }};
    }},
};
