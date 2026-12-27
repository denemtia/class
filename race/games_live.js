// 기술 파티 실시간 레이싱(카트 레이싱 구성): 굽은 넓은 트랙을 바퀴 수로 도는 경주. 조종간으로 자유롭게 움직이고, 드리프트·아이템이 있다.
// 문제는 바닥 부스터를 밟을 때만 나온다(맞히면 큰 가속). 같은 판의 친구들 차가 한 트랙에 보인다.
import {label} from "./games3d.js";
import {COLORS, sfx, zap} from "./core.js";
import {pick, shuffle, MCQ} from "./qs.js";
import * as M from "./models.js";
import * as S from "./scenery.js";

const BOTS = ["번개봇", "질주봇", "터보봇", "로켓봇", "바람봇"];
const HALF = 11, LAP = 420, BASE = 21, BOOST = 35, SLOW = 9, TAU = Math.PI * 2;
// 트랙 3개: 배경·길 색·길가 소품·굽이가 다르다(굽이는 한 바퀴 LAP마다 되풀이). 같은 판 학생은 모두 같은 트랙(c.seed로 고름)
const wave = (a1, k1, a2, k2) => z => a1 * Math.sin(z * TAU * k1 / LAP) + a2 * Math.sin(z * TAU * k2 / LAP);
const TRACKS = [
  {name: "🌇 노을 시티", sky: ["#ff9a55", "#e39a6c"], pano: ["pano-sunset", .25], floor: "#3b5234", road: "#3a3d46", bend: wave(15, 2, 6, 5),
    props: [["palm", 9, .67, 2], ["lamp-flag", 6, .38], ["tree", 6.5, .99, 4], ["lamp-red", 6, .38], ["planter", 1.3, 1.62, .6]]},
  {name: "🌳 초원 해안", sky: ["#5aa8ff", "#cfe6f5"], pano: ["pano-sky", .21, "#3f8fe0"], floor: "#5c9a4c", road: "#555a63", bend: wave(20, 1, 7, 4),
    props: [["tree", 7, .99, 2], ["tree", 5, .99, 5], ["planter", 1.3, 1.62, .6], ["lamp-red", 6, .38], ["tree", 6, .99, 3]]},
  {name: "🌌 우주 네온", sky: ["#0b0d2a", "#1a1440"], back: "nebula", road: "#1c1840", curb: ["#2ee6ff", "#ff3df0"], line: "#7cf0ff", bend: wave(13, 3, 9, 1),
    props: [["hoop", 5, 1.03, 1], ["satellite", 3, 2.08, 4], ["asteroid", 2.2, 1.07, 2], ["hoop", 5, 1.03, 1], ["earth", 6, 1.01, 9]]},
];
const ITEMS = {b: ["🚀", "부스터"], s: ["🛡️", "방패"], o: ["🛢️", "기름 뿌리기"], t: ["⭐", "무적 질주"]};
// 바닥 부스터 무늬(화살표)
const padTex = T => padTex.t ||= (() => { const cv = document.createElement("canvas"); cv.width = 128; cv.height = 128; const g = cv.getContext("2d"); g.fillStyle = "#ff9a1f"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#fff"; g.lineWidth = 14; g.lineCap = "round"; g.lineJoin = "round"; for (const y of [40, 92]) { g.beginPath(); g.moveTo(24, y + 16); g.lineTo(64, y - 16); g.lineTo(104, y + 16); g.stroke(); } const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.repeat.x = 7; return t; })();

export const GLIVE = {
  liverace: {name: "실시간 카트 레이싱", icon: "🏁", view: "3D", bg: "kart", live: true,
    how: "친구들과 <b>한 트랙</b>을 도는 카트 경주! <b>화면을 누른 채 좌우로 끌면</b> 차가 움직여요(방향키도 돼요). 굽은 길에서 <b>드리프트</b>를 누르고 돌면 불꽃이 모이고, 떼면 <b>미니 부스터</b>! 🎁 <b>아이템 상자</b>를 먹고 아이템 버튼으로 써요. <b>주황 바닥 부스터</b>를 밟으면 문제가 나와요 — 맞히면 🚀 큰 가속!",
    start(c) {
      const {T, scene, camera} = c, TR = TRACKS[Math.abs(+(new URLSearchParams(location.search).get("track") ?? c.seed) || 0) % TRACKS.length], bend = TR.bend; M.sky(T, scene, TR.sky[0], TR.sky[1], [45, 185]);
      const pano = TR.pano ? S.panorama(T, scene, TR.pano[0], {horizon: TR.pano[1], sky: TR.pano[2], wide: true}) : (M.backdrop(T, scene, TR.back), null), flo = TR.floor ? S.floor(T, scene, TR.floor) : null;
      const rd = S.curvy(T, scene, {width: HALF * 2, lanes: 6, color: TR.road, curb: TR.curb, line: TR.line}), side = [S.roadside(T, scene, [["barrier", 1.1, 1.85]], {step: 7, count: 40, edge: HALF + 2.2}), S.roadside(T, scene, TR.props, {step: 11, count: 28, edge: HALF + 4.5})];
      const slines = []; for (let i = 0; i < 16; i++) { const m = new T.Mesh(new T.BoxGeometry(.05, .05, 5), new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0})); m.userData.x = (Math.random() < .5 ? -1 : 1) * (3 + Math.random() * 9); m.position.set(0, .6 + Math.random() * 4, -Math.random() * 50); scene.add(m); slines.push(m); }
      const fire = S.glow(T, "#ff7a1a", 1.8); fire.position.set(0, .45, .25); fire.visible = false; const sparkL = S.glow(T, "#5cd5ff", 1), sparkR = S.glow(T, "#5cd5ff", 1), bubble = S.glow(T, "#7cf0ff", 4.2); sparkL.position.set(-1, .25, .3); sparkR.position.set(1, .25, .3); bubble.position.y = .9; bubble.material.opacity = .45;
      const me = S.racecar(T, c.ava?.c || 0); scene.add(me); me.add(fire, sparkL, sparkR, bubble);
      const meTag = label(T, "나", {w: 1.2, h: .5, bg: "#ffd93dee", font: 60}); meTag.position.y = 2.1; me.add(meTag);
      let d = 0, x = (Math.random() - .5) * 12, vx = 0, sp = 0, steer = 0, boostT = 0, slowT = 0, shieldT = 0, starT = 0, gave = 0, lap = 0, item = null, drift = false, charge = 0, quiz = null, quizT = 0, streak = 0, drag = null, oilN = 0, myOil = null, uiT = 0, near = null; const keys = {}, hitOil = new Set();
      // 트랙 위 물건: 같은 판이면 누구에게나 같은 자리(거리로 정해지고 seed로 좌우가 정해진다)
      const rnd = n => { const v = Math.sin(n * 127.1 + (c.seed || 1) * .0007) * 43758.5453; return v - Math.floor(v); }, things = new Map();
      const thing = k => { let o = things.get(k); if (o !== undefined) return o; const [kind, n] = [k[0], +k.slice(1)]; o = null;
        if (kind === "i") { const g = new T.Group(); for (let j = 0; j < 5; j++) { const b = S.glow(T, ["#ff5b8a", "#ffd93d", "#5cffb0", "#5cd5ff", "#c77dff"][j], 2.6), l = label(T, "🎁", {w: 1.1, h: 1.1, bg: "#00000000", font: 200}); b.add(l); l.scale.setScalar(.42); b.position.set((j - 2) * 4.2, 1.1, 0); g.add(b); } o = {g, z: n * 140 + 70, taken: []}; }
        if (kind === "p") { const g = new T.Group(), pad = new T.Mesh(new T.PlaneGeometry(HALF * 2, 4.5), new T.MeshBasicMaterial({map: padTex(T)})), sign = label(T, "❓ 문제 부스터", {w: 7, h: 1.4, bg: "#ff9a1f", fg: "#fff", font: 80}); pad.rotation.x = -Math.PI / 2; pad.position.y = .04; sign.position.set(0, 5.5, 0); g.add(pad, sign); o = {g, z: n * 210 + 150, done: false}; }
        if (kind === "c") { const g = new T.Group(), m = M.cone(T); m.scale.setScalar(1.5); g.add(m); o = {g, z: n * 37 + 95, x: (rnd(n) * 2 - 1) * (HALF - 1.5), hit: false}; if (rnd(n + 50) < .45) { o = null; } else g.position.x = o.x; }
        if (kind === "f") { const g = new T.Group(), gan = S.prop(T, "gantry", 13, 1.83), l = label(T, "🏁 FINISH", {w: 9, h: 1.8, bg: "#111", fg: "#fff", font: 90}); l.position.set(-1, 11, .1); g.add(gan, l); o = {g, z: n * LAP}; }
        if (o) { o.g.position.z = -o.z; o.g.position.x = bend(-o.z) + (o.g.position.x || 0); o.bx = bend(-o.z); scene.add(o.g); } things.set(k, o); return o; };
      const oilMesh = new Map(), putOil = (id, od, ox) => { if (oilMesh.has(id)) return; const m = new T.Mesh(new T.CircleGeometry(1.6, 18), new T.MeshBasicMaterial({color: 0x120a1e, transparent: true, opacity: .85})); m.rotation.x = -Math.PI / 2; m.scale.y = .7; m.position.set(bend(-od) + ox, .05, -od); scene.add(m); oilMesh.set(id, {m, d: od, x: ox}); };
      // 친구들(연습이거나 친구가 1명 이하면 봇이 같이 달린다)
      const rivals = new Map(), bots = BOTS.map((n, k) => ({uid: "bot" + k, name: n, ava: {c: (k * 3 + 1) % COLORS.length}, bot: {d: -4 - k * 3, x: (k - 2) * 3.5, ph: k * 1.7, v: BASE * (.85 + Math.random() * .2)}}));
      const rivalObj = p => { let r = rivals.get(p.uid); if (r) return r; const car = S.racecar(T, p.ava?.c || 0), tag = label(T, p.name, {w: 2, h: .55, bg: "#ffffffdd", font: 56}); tag.position.y = 2.1; car.add(tag); scene.add(car); r = {car, d: 0, x: 0}; rivals.set(p.uid, r); return r; };
      c.ui.innerHTML = `<div class="stick"><i></i></div><button type="button" class="kbtn kitem" id="k-item" disabled>🎁<small>아이템</small></button><button type="button" class="kbtn kdrift" id="k-drift">💨<small>드리프트</small></button><div class="lrank"><b id="lr-rank">-</b><div id="lr-map"></div></div><div class="kquiz" hidden></div>`;
      const stick = c.ui.querySelector(".stick"), knob = stick.firstChild, itemB = c.ui.querySelector("#k-item"), driftB = c.ui.querySelector("#k-drift"), qEl = c.ui.querySelector(".kquiz"), rankEl = c.ui.querySelector("#lr-rank"), mapEl = c.ui.querySelector("#lr-map");
      c.on(window, "pointerdown", e => { if (e.target.closest?.("button")) return; drag = {x: e.clientX, id: e.pointerId}; stick.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; knob.style.transform = ""; });
      c.on(window, "pointermove", e => { if (!drag || e.pointerId !== drag.id) return; steer = Math.max(-1, Math.min(1, (e.clientX - drag.x) / 70)); knob.style.transform = `translateX(${steer * 34}px)`; });
      const up = e => { if (drag && e.pointerId === drag.id) { drag = null; steer = 0; stick.style.display = "none"; } }; c.on(window, "pointerup", up); c.on(window, "pointercancel", up);
      const endDrift = () => { if (!drift) return; drift = false; driftB.classList.remove("on"); if (charge >= 1) { boostT = Math.max(boostT, charge >= 2 ? 1.8 : .9); c.add(charge >= 2 ? 25 : 10); c.toast(charge >= 2 ? "🔥 드리프트 터보!" : "💨 미니 부스터!", true); zap(true); } charge = 0; };
      driftB.onpointerdown = e => { e.stopPropagation(); drift = true; charge = 0; driftB.classList.add("on"); }; driftB.onpointerup = driftB.onpointercancel = driftB.onpointerleave = endDrift;
      const use = () => { if (!item) return; const k = item; item = null; itemB.disabled = true; itemB.firstChild.textContent = "🎁"; sfx("take");
        if (k === "b") { boostT = Math.max(boostT, 2.4); c.toast("🚀 부스터!", true); } if (k === "s") { shieldT = 8; c.toast("🛡️ 방패 8초!", true); } if (k === "t") { starT = 4; boostT = Math.max(boostT, 4); c.toast("⭐ 무적 질주!", true); }
        if (k === "o") { myOil = [Math.round(d - 3), Math.round(x * 10) / 10, ++oilN]; putOil("me" + oilN, myOil[0], myOil[1]); c.toast("🛢️ 기름을 뿌렸다!", true); } };
      itemB.onpointerdown = e => { e.stopPropagation(); use(); };
      c.on(window, "keydown", e => { keys[e.key] = 1; if (e.key === "Shift" || e.code === "Space") { if (!drift) { drift = true; charge = 0; driftB.classList.add("on"); } } if (e.key === "x" || e.key === "Enter") use(); if (quiz && "123".includes(e.key)) qEl.querySelectorAll("button")[+e.key - 1]?.dispatchEvent(new Event("pointerdown")); });
      c.on(window, "keyup", e => { keys[e.key] = 0; if (e.key === "Shift" || e.code === "Space") endDrift(); });
      const bump = msg => { if (starT > 0) return false; if (shieldT > 0) { shieldT = 0; c.toast("🛡️ 방패가 막아 줬다!", true); return false; } slowT = 1.3; boostT = 0; streak = 0; c.add(-10); c.toast(msg, false); sfx("bad"); return true; };
      const ask = () => { const q = pick(MCQ), opts = shuffle([q.opts[0], ...shuffle(q.opts.slice(1)).slice(0, 2)]); quiz = q; quizT = 6; qEl.hidden = false; qEl.innerHTML = `<b>❓ ${q.q}</b><div>` + opts.map((o, i) => `<button type="button" data-qa="${i}">${o}</button>`).join("") + `</div><i></i>`;
        qEl.querySelectorAll("[data-qa]").forEach(b => b.addEventListener("pointerdown", e => { e.stopPropagation(); if (!quiz) return; if (opts[+b.dataset.qa] === q.opts[0]) { streak++; boostT = Math.max(boostT, 3.2); c.add(80 + streak * 10); c.toast(streak > 1 ? `🚀 ${streak}연속 정답 부스터!` : "🚀 정답 부스터!", true); zap(true); } else { streak = 0; c.toast(`정답은 「${q.opts[0]}」`, false); } quiz = null; qEl.hidden = true; })); };
      c.toast(`트랙: ${TR.name}`, true);
      return {update(dt, t) {
        boostT = Math.max(0, boostT - dt); slowT = Math.max(0, slowT - dt); shieldT = Math.max(0, shieldT - dt); starT = Math.max(0, starT - dt);
        if (quiz) { quizT -= dt; qEl.lastChild.style.width = Math.max(0, quizT / 6 * 100) + "%"; if (quizT <= 0) { c.toast(`⏰ 정답은 「${quiz.opts[0]}」`, false); quiz = null; qEl.hidden = true; streak = 0; } }
        const st = Math.max(-1, Math.min(1, steer + (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0))), off = Math.abs(x) > HALF + .3;
        const want = boostT ? BOOST : slowT ? SLOW : off ? 12 : keys.ArrowDown ? 10 : BASE; sp += (want - sp) * Math.min(1, dt * (want > sp ? 2.2 : 3.5)); d += sp * dt;
        const cx = bend(-d), ahead = bend(-d - 14), turn = (ahead - cx) / 14; // turn: 지금 길이 휘는 정도(오른쪽 +)
        // 옆 움직임: 조종 + 굽은 길에서 바깥으로 밀리는 힘. 드리프트 중에는 더 날카롭게 돌고 덜 밀린다
        vx += (st * (drift ? 15 : 11) - vx) * Math.min(1, dt * (drift ? 5 : 7)); x += vx * dt - turn * sp * (drift ? .12 : .3) * dt; x = Math.max(-HALF - 3, Math.min(HALF + 3, x));
        if (drift) { if (Math.abs(st) > .3 && sp > 14) charge += dt; } const sparkC = charge >= 2 ? "#ff9a1f" : "#5cd5ff"; sparkL.visible = sparkR.visible = drift && charge > .25; if (sparkL.visible) { sparkL.material.color.set(sparkC); sparkR.material.color.set(sparkC); sparkL.scale.setScalar(.7 + Math.random() * (charge >= 1 ? 1.3 : .6)); sparkR.scale.copy(sparkL.scale); }
        const newLap = Math.floor(d / LAP); if (newLap > lap) { lap = newLap; c.add(60); c.toast(`🏁 ${lap + 1}바퀴째!`, true); sfx("win"); }
        me.position.set(cx + x, 0, -d); me.spr.material.rotation = (slowT ? Math.sin(t / 50) * .5 : 0) - turn * .5 - vx * (drift ? .035 : .014); fire.visible = boostT > 0; fire.scale.setScalar(1.5 + Math.random() * .8); bubble.visible = shieldT > 0 || starT > 0; if (bubble.visible) bubble.material.color.set(starT > 0 ? `hsl(${t / 3 % 360},90%,65%)` : "#7cf0ff");
        slines.forEach(m => { m.material.opacity = boostT ? .7 : 0; m.position.z += sp * dt * .5; if (m.position.z > -d + 6) m.position.z = -d - 20 - Math.random() * 40; m.position.x = bend(m.position.z) + x * .5 + m.userData.x; });
        const camZ = -d + 9.5, camX = bend(camZ) * .3 + cx * .7 + x * .82; camera.position.set(camX, 4.6, camZ); camera.lookAt(ahead * .55 + cx * .45 + x * .6, 1.2, -d - 9); camera.rotation.z += -turn * .12 - vx * .004; camera.fov = 72 + (sp - BASE) * .7; camera.far = 900; camera.updateProjectionMatrix();
        if (pano) { pano.follow(camX, -d); pano.mesh.position.x -= turn * 260; } if (flo) flo.follow(-d); rd.follow(-d + 9.5, bend); side.forEach(s => s.follow(-d, bend));
        // 앞쪽 물건 만들기·지나간 것 치우기·부딪힘
        const keysNow = new Set(); for (let n = Math.max(0, Math.floor((d - 20 - 70) / 140)); n * 140 + 70 < d + 190; n++) keysNow.add("i" + n); for (let n = Math.max(0, Math.floor((d - 20 - 150) / 210)); n * 210 + 150 < d + 190; n++) keysNow.add("p" + n);
        for (let n = Math.max(0, Math.floor((d - 20 - 95) / 37)); n * 37 + 95 < d + 190; n++) keysNow.add("c" + n); for (let n = Math.max(1, Math.floor((d - 20) / LAP)); n * LAP < d + 190; n++) keysNow.add("f" + n);
        for (const k of keysNow) { const o = thing(k); if (!o) continue; const dz = o.z - d; if (Math.abs(dz) > 1.6) continue;
          if (k[0] === "i") { const j = Math.round(x / 4.2) + 2; if (j >= 0 && j < 5 && Math.abs(x - (j - 2) * 4.2) < 1.9 && !o.taken[j]) { o.taken[j] = 1; o.g.children[j].visible = false; if (!item) { item = pick(["b", "b", "s", "o", "o", "t"]); itemB.disabled = false; itemB.firstChild.textContent = ITEMS[item][0]; c.toast(`${ITEMS[item][0]} ${ITEMS[item][1]} 획득! 아이템 버튼으로 써요`, true); sfx("take"); } else c.add(10); } }
          if (k[0] === "p" && !o.done && Math.abs(x) <= HALF) { o.done = true; if (!quiz) ask(); }
          if (k[0] === "c" && !o.hit && Math.abs(x - o.x) < 1.5) { o.hit = true; o.g.visible = false; bump("💥 고깔에 부딪혔다!"); } }
        for (const [k, o] of things) if (!keysNow.has(k)) { if (o) scene.remove(o.g); things.delete(k); }
        gave += sp * dt; if (gave >= 10) { c.add(Math.floor(gave / 10) * 5); gave %= 10; }
        c.send && c.send({d: Math.round(d * 10) / 10, x: Math.round(x * 10) / 10, s: Math.round(sp), t: c.now(), o: myOil});
        // 상대 위치 + 상대가 뿌린 기름
        let ps = c.peers ? c.peers().filter(p => p.rp) : [];
        if (!c.live || ps.length < 2) ps = [...ps, ...bots.slice(0, c.live ? 3 : bots.length).map(b => { b.bot.v += (BASE * (.8 + Math.random() * .45) - b.bot.v) * dt * .5; b.bot.d += b.bot.v * dt; b.bot.ph += dt * .5; return {...b, rp: {d: b.bot.d, x: b.bot.x + Math.sin(b.bot.ph) * 4, s: b.bot.v, t: c.now()}}; })];
        const all = [{uid: "me", name: "나", d}];
        for (const p of ps) { const r = rivalObj(p), pd = p.rp.d + (p.rp.s || 0) * Math.max(0, Math.min(2, (c.now() - (p.rp.t || c.now())) / 1000));
          r.d += (pd - r.d) * Math.min(1, dt * 5); r.x += ((p.rp.x || 0) - r.x) * Math.min(1, dt * 5); r.car.position.set(bend(-r.d) + r.x, 0, -r.d); r.car.visible = r.d - d < 130 && r.d - d > -8 && (!near || near.has(p.uid)); all.push({uid: p.uid, name: p.name, d: r.d});
          if (p.rp.o) putOil(p.uid + ":" + p.rp.o[2], p.rp.o[0], p.rp.o[1]); }
        for (const [id, o] of oilMesh) { if (o.d < d - 30) { scene.remove(o.m); oilMesh.delete(id); continue; } if (!id.startsWith("me") && !hitOil.has(id) && Math.abs(o.d - d) < 1.6 && Math.abs(o.x - x) < 1.9) { hitOil.add(id); bump("🛢️ 기름에 미끄러졌다!"); } }
        uiT -= dt; if (uiT <= 0) { uiT = .3; near = all.length > 9 ? new Set([...all].sort((a, b) => Math.abs(a.d - d) - Math.abs(b.d - d)).slice(0, 9).map(a => a.uid)) : null; all.sort((a, b) => b.d - a.d); const k = all.findIndex(a => a.uid === "me") + 1, lo = all[all.length - 1].d, hi = Math.max(lo + 1, all[0].d);
          rankEl.textContent = `🏁 ${k}등 / ${all.length}명 · ${lap + 1}바퀴`; mapEl.innerHTML = all.map(a => `<i class="${a.uid === "me" ? "me" : ""}" style="left:${(a.d - lo) / (hi - lo) * 100}%" title="${a.name}"></i>`).join(""); if (!quiz) c.banner(off ? "⚠️ 길 밖이에요 — 느려져요!" : drift ? (charge >= 2 ? "🔥 지금 떼면 터보!" : charge >= 1 ? "💨 떼면 미니 부스터!" : "드리프트 중 — 좌우로 꺾어요") : "🎁 상자를 먹고, 주황 바닥에서 문제를 맞혀요"); }
      }};
    }},
};
