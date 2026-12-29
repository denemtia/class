// 기술 파티 1인칭 3D 미니게임 2차
import {label} from "./games3d.js";
import {pick, shuffle, VEH, VCAT, COMM, OX, MCQ, allowed} from "./qs.js";
import * as M from "./models.js";
import {asset} from "./assets.js";
import * as S from "./scenery.js";
import {quizPop} from "./games2d.js";
import {sfx, zap} from "./core.js";

const pad = (c, dirs) => { c.ui.innerHTML = `<div class="pad3">${dirs.map(([k, t]) => `<button type="button" data-k="${k}">${t}</button>`).join("")}</div>`; return [...c.ui.querySelectorAll("[data-k]")]; };
const sky = (T, scene, col, fog = [20, 120]) => { scene.background = new T.Color(col); scene.fog = new T.Fog(col, ...fog); scene.add(new T.HemisphereLight(0xffffff, 0x445566, 2.3)); };
const box = (T, w, h, d, col) => new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({color: col}));

export const G3B = {
  // 🌊 심해 잠수정: 해저 동굴을 지나며 공기·물 탱크(부력)로 오르내려 정답 통로로
  sub: {name: "심해 동굴 잠수정", icon: "🌊", view: "3D", bg: "sea", how: "잠수정으로 <b>해저 동굴</b>을 탐험해요! <b>화면을 누른 채 끌면</b>(또는 방향키) 그쪽으로 움직여요. 바위벽에 뚫린 굴 중 <b>정답이 적힌 굴</b>로 들어가요. 틀린 굴에서는 <b>심술쟁이 괴물</b>이 튀어나와요! 잠수함은 탱크에 공기를 넣으면 뜨고, 물을 넣으면 가라앉아요.", start(c) {
    const {T, scene, camera} = c; M.sky(T, scene, "#0f6fa3", "#04263f", [14, 95]); scene.add(camera);
    const lamp = new T.PointLight(0xdff6ff, 90, 46, 1.5); lamp.position.set(0, .5, 1); camera.add(lamp); // 잠수정 조명
    // 바위는 사진 무늬를 입힌다(굴 벽·입구·정답 벽 모두)
    const rockT = (rx, ry) => { const t = S.tex(T, "rockwall").clone(); t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.repeat.set(rx, ry); return t; };
    const rockM = new T.MeshLambertMaterial({map: rockT(4, 2), side: T.DoubleSide}), darkM = new T.MeshLambertMaterial({map: rockT(2, 2), color: 0xb0b8c8});
    const rough = (geo, k) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + (Math.random() - .5) * k, p.getY(i) + (Math.random() - .5) * k, p.getZ(i) + (Math.random() - .5) * k * .4); geo.computeVertexNormals(); return geo; };
    // 동굴: 울퉁불퉁한 굴 + 종유석. 3개를 돌려 쓴다
    const CAVE = 36, GAP = 30, PERIOD = CAVE + GAP, caves = [];
    for (let k = 0; k < 3; k++) { const g = new T.Group(), tube = new T.Mesh(rough(new T.CylinderGeometry(10.5, 10.5, CAVE, 14, 8, true), 2.6), rockM); tube.rotation.x = Math.PI / 2; g.add(tube);
      for (const zz of [-CAVE / 2, CAVE / 2]) { const rim = new T.Mesh(rough(new T.TorusGeometry(12.5, 3.2, 6, 14), 2.2), darkM); rim.position.z = zz; g.add(rim); }
      for (let i = 0; i < 14; i++) { const up = i % 2, h = 1.5 + Math.random() * 3, s = new T.Mesh(new T.ConeGeometry(.5 + Math.random() * .6, h, 6), darkM); s.position.set((Math.random() - .5) * 15, up ? 8.4 - h / 2 : -8.4 + h / 2, (Math.random() - .5) * CAVE); if (up) s.rotation.z = Math.PI; g.add(s); }
      for (let i = 0; i < 6; i++) { const cr = S.glow(T, ["#2ee6ff", "#ff3df0", "#5cffb0"][i % 3], 1.6), a = Math.random() * Math.PI * 2; cr.position.set(Math.cos(a) * 8, Math.sin(a) * 7, (Math.random() - .5) * CAVE); g.add(cr); } // 빛나는 수정
      g.position.z = -(k * PERIOD + 46); scene.add(g); caves.push(g); }
    // 열린 바다 구간: 모래 바닥 · 해초 · 바위 · 보물 · 물고기 떼 · 햇살
    const floor = S.floor(T, scene, "#8a7a55", 300); floor.mesh.position.y = -8.6;
    const deco = []; for (let i = 0; i < 26; i++) { const m = i % 3 ? M.seaweed(T) : i % 2 ? M.rock(T) : new T.Group().add(S.prop(T, "chest", 1.1, 1.14)); m.position.set((Math.random() - .5) * 28, -8.6, -i * 5); m.scale.multiplyScalar(1.8); scene.add(m); deco.push(m); }
    const rays = []; for (let i = 0; i < 6; i++) { const r = new T.Mesh(new T.ConeGeometry(2.2, 30, 8, 1, true), new T.MeshBasicMaterial({color: 0x9fe8ff, transparent: true, opacity: .07, side: T.DoubleSide, depthWrite: false})); r.position.set((Math.random() - .5) * 24, 9, -i * 22); r.rotation.z = .25; scene.add(r); rays.push(r); }
    const fishes = []; for (let i = 0; i < 12; i++) { const f = i % 4 === 3 ? new T.Group().add(S.prop(T, "jelly", 1.6, .87)) : M.fish(T); f.face ||= () => {}; f.position.set((Math.random() - .5) * 14, (Math.random() - .5) * 9, -Math.random() * 60); f.userData.v = 1 + Math.random() * 2; f.rotation.y = Math.random() < .5 ? 0 : Math.PI; f.face(f.rotation.y); scene.add(f); fishes.push(f); }
    const snowN = 260, snowP = new Float32Array(snowN * 3); for (let i = 0; i < snowN; i++) { snowP[i * 3] = (Math.random() - .5) * 26; snowP[i * 3 + 1] = (Math.random() - .5) * 16; snowP[i * 3 + 2] = -Math.random() * 50; }
    const snow = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(snowP, 3)), new T.PointsMaterial({color: 0xd8f6ff, size: .09, transparent: true, opacity: .7})); scene.add(snow);
    // 정답 벽: 바위벽에 굴 3개가 여기저기 뚫려 있다. 굴마다 불빛 테두리와 답
    const BX = Math.min(6.5, 1.5 + 4 * c.W() / c.H()), BY = 4.6, HOLE = 2.3, COL = ["#2ee6ff", "#ffd93d", "#ff7ad9"];
    let z = 0, px = 0, py = 0, vx = 0, vy = 0, sx = 0, sy = 0, wall = null, hurt = 0, uiT = 0, streak = 0, mon = null, drag = null; const keys = {};
    const mk = () => { const q = pick(MCQ), opts = shuffle([q.opts[0], q.opts[1], q.opts[2] || "모름"]), wz = z - 46, grp = new T.Group(), pos = []; let sep = 6;
      while (pos.length < 3) { sep *= .97; const p = [(Math.random() * 2 - 1) * (BX - 1.2), (Math.random() * 2 - 1) * (BY - 1.6)]; if (pos.every(o => Math.hypot(o[0] - p[0], o[1] - p[1]) > sep)) pos.push(p); }
      const face = new T.Mesh(rough(new T.PlaneGeometry(34, 24, 12, 8), .9), darkM); grp.add(face);
      opts.forEach((o, j) => { const [hx, hy] = pos[j], hole = new T.Mesh(new T.CircleGeometry(HOLE, 20), new T.MeshBasicMaterial({color: 0x01060c})); hole.scale.y = .85; hole.position.set(hx, hy, .5);
        const rim = S.glow(T, COL[j], HOLE * 3.4); rim.material.opacity = .95; rim.position.set(hx, hy, .45);
        const s = label(T, o, {w: 4.6, h: 1.4, bg: "#021626", fg: COL[j], font: 76, far: [24, 1.6]}); s.position.set(hx, hy, .9); grp.add(rim, hole, s); });
      grp.position.z = wz; scene.add(grp); wall = {z: wz, ans: opts.indexOf(q.opts[0]), grp, q, pos}; c.banner(`❓ ${q.q}`); };
    c.ui.innerHTML = `<img class="cockpit" src="img/cockpit-sub.webp" alt=""><div class="depth">수심 <b id="dp">200</b> m · <span id="tank">⚖️ 중립 부력</span></div><div class="stick"><i></i></div>`;
    const dp = c.ui.querySelector("#dp"), tank = c.ui.querySelector("#tank"), stick = c.ui.querySelector(".stick"), knob = stick.firstChild;
    // 조종: 누른 곳이 조종간 중심, 끈 방향으로 움직인다
    c.on(window, "pointerdown", e => { drag = {x: e.clientX, y: e.clientY}; stick.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; knob.style.transform = ""; });
    c.on(window, "pointermove", e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y, m = Math.max(1, Math.hypot(dx, dy) / 70); sx = dx / 70 / m; sy = -dy / 70 / m; knob.style.transform = `translate(${sx * 34}px,${-sy * 34}px)`; });
    const up = () => { drag = null; sx = sy = 0; stick.style.display = "none"; }; c.on(window, "pointerup", up); c.on(window, "pointercancel", up);
    c.on(window, "keydown", e => keys[e.key] = 1); c.on(window, "keyup", e => keys[e.key] = 0); mk();
    return {update(dt, t) {
      hurt = Math.max(0, hurt - dt); const spd = hurt ? 2.5 : 7 + Math.min(streak, 5) * .8; z -= spd * dt;
      const ix = sx + (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0), iy = sy + (keys.ArrowUp || keys.w ? 1 : 0) - (keys.ArrowDown || keys.s ? 1 : 0), k = Math.min(1, dt * (ix || iy ? 3 : 1.5));
      vx += (ix * 8 - vx) * k; vy += (iy * 6.5 - vy) * k; px = Math.max(-BX, Math.min(BX, px + vx * dt)); py = Math.max(-BY, Math.min(BY, py + vy * dt));
      camera.position.set(px + (hurt ? Math.sin(t / 25) * .15 : 0), py + Math.sin(t / 700) * .08, z); camera.rotation.set(vy * .03, -vx * .02, -vx * .03);
      caves.forEach(g => { if (g.position.z - CAVE / 2 > z + 4) g.position.z -= PERIOD * 3; }); floor.follow(z + 60);
      deco.forEach(o => { if (o.position.z > z + 3) o.position.z -= 130; }); rays.forEach(o => { if (o.position.z > z + 3) o.position.z -= 132; });
      fishes.forEach(f => { f.position.x += (f.rotation.y ? -1 : 1) * f.userData.v * dt; if (Math.abs(f.position.x) > 9) { f.rotation.y = f.rotation.y ? 0 : Math.PI; f.face(f.rotation.y); } if (f.position.z > z + 2) f.position.z -= 60; });
      snow.position.set(px, py + Math.sin(t / 2000) * .5, z - ((t / 1000 * 2) % 6));
      uiT -= dt; if (uiT <= 0) { uiT = .2; dp.textContent = Math.round(200 - py * 12); tank.textContent = vy > .8 ? "💨 공기 넣기(상승)" : vy < -.8 ? "💧 물 넣기(하강)" : "⚖️ 중립 부력"; }
      // 괴물: 틀린 굴에서 튀어나와 화면 앞까지 달려든다
      if (mon) { mon.t += dt; const k = Math.min(1, mon.t / .45); mon.s.position.set(mon.x + (px - mon.x) * k, mon.y + (py - mon.y) * k, z - 9 + k * 5.5); mon.s.scale.set(mon.a * (1 + k * 4.5), 1 + k * 4.5, 1); mon.s.material.rotation = Math.sin(t / 40) * .06; if (mon.t > 1.2) { scene.remove(mon.s); mon = null; } }
      if (wall && z < wall.z + 1.5) { const j = wall.pos.findIndex(([x, y]) => Math.hypot(px - x, (py - y) / .85) < HOLE + .5), ok = j === wall.ans;
        if (ok) { streak++; c.add(120 + streak * 15); c.toast(streak > 1 ? `🌊 ${streak}연속 정답 굴!` : "🌊 정답 굴 통과!", true); }
        else { streak = 0; hurt = 1.3; sfx("bad"); if (j >= 0) { const i = Math.floor(Math.random() * 3), a = [.85, .59, 1][i], s = S.prop(T, "monster" + i, 1, a); s.center.set(.5, .5); s.material.fog = false; s.position.set(wall.pos[j][0], wall.pos[j][1], z - 9); scene.add(s); mon = {s, a, t: 0, x: wall.pos[j][0], y: wall.pos[j][1]}; c.toast(`👾 괴물 굴이다! 정답은 「${wall.q.opts[0]}」`, false); } else c.toast(`쿵! 바위벽 — 정답은 「${wall.q.opts[0]}」`, false); }
        const g0 = wall.grp; setTimeout(() => scene.remove(g0), ok ? 0 : 300); wall = null; setTimeout(mk, 700); }
    }};
  }},

  // 🚀 로켓 분사: 탭할 때마다 가스를 아래로 뿜어(작용) 위로(반작용)
  rocket: {name: "로켓 우주 비행", icon: "🚀", view: "3D", bg: "space", how: "로켓을 타고 <b>우주를 앞으로</b> 날아가요! <b>화면을 누른 채 끌면</b>(또는 방향키) 그쪽으로 움직여요. <b>미션에 맞는 이름이 적힌 고리</b>만 통과하고, 틀린 고리와 운석은 피해요. 로켓은 가스를 뒤로 뿜는 힘의 <b>반작용</b>으로 앞으로 나아가요!", start(c) {
    const {T, scene, camera} = c; sky(T, scene, 0x05081a, [30, 150]); M.backdrop(T, scene, "nebula");
    const starP = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) { starP[i * 3] = (Math.random() - .5) * 70; starP[i * 3 + 1] = (Math.random() - .5) * 44; starP[i * 3 + 2] = -Math.random() * 120; }
    const stars = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(starP, 3)), new T.PointsMaterial({color: 0xffffff, size: .16})), stars2 = stars.clone(); scene.add(stars, stars2);
    const rk = S.prop(T, "rocketback", 2.8, .89); rk.center.set(.5, .5); scene.add(rk); const flame = S.glow(T, "#ff9a3d", 3); scene.add(flame);
    const planet = M.earth(T, 16); scene.add(planet); const moon = M.asteroid(T); moon.scale.setScalar(5); scene.add(moon);
    const BX = Math.min(7, 1.5 + 4.2 * c.W() / c.H()), BY = 3.8; let z = 0, px = 0, py = 0, vx = 0, vy = 0, sx = 0, sy = 0, items = [], sp = 1, el = 0, mi = -1, streak = 0, hurt = 0, drag = null; const keys = {};
    const MS = shuffle([{q: "🚀 우주 수송 수단 고리만!", pool: VEH, ok: v => v.c === "우주"}, {q: "✈️ 항공 수송 수단 고리만!", pool: VEH, ok: v => v.c === "항공"}, {q: "📶 무선 통신 고리만!", pool: COMM, ok: v => v.c === "무선"}, {q: "🚢 해상 수송 수단 고리만!", pool: VEH, ok: v => v.c === "해상"}, {q: "🔌 유선 통신 고리만!", pool: COMM, ok: v => v.c === "유선"}, {q: "🚗 육상 수송 수단 고리만!", pool: VEH, ok: v => v.c === "육상"}].filter(m => allowed(m.pool)));
    c.ui.innerHTML = `<div class="stick"><i></i></div>`; const stick = c.ui.firstChild, knob = stick.firstChild;
    c.on(window, "pointerdown", e => { drag = {x: e.clientX, y: e.clientY}; stick.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; knob.style.transform = ""; });
    c.on(window, "pointermove", e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y, m = Math.max(1, Math.hypot(dx, dy) / 70); sx = dx / 70 / m; sy = -dy / 70 / m; knob.style.transform = `translate(${sx * 34}px,${-sy * 34}px)`; });
    const up = () => { drag = null; sx = sy = 0; stick.style.display = "none"; }; c.on(window, "pointerup", up); c.on(window, "pointercancel", up);
    c.on(window, "keydown", e => keys[e.key] = 1); c.on(window, "keyup", e => keys[e.key] = 0);
    return {update(dt, t) {
      hurt = Math.max(0, hurt - dt); const spd = (hurt ? 7 : 11 + Math.min(streak, 6) * 1.2); /* 너무 빠르다는 말이 있어 낮췄다(전에는 16 + 2.2씩) */ z -= spd * dt;
      const ix = sx + (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0), iy = sy + (keys.ArrowUp || keys.w ? 1 : 0) - (keys.ArrowDown || keys.s ? 1 : 0), k = Math.min(1, dt * (ix || iy ? 4 : 2));
      vx += (ix * 9 - vx) * k; vy += (iy * 7 - vy) * k; px = Math.max(-BX, Math.min(BX, px + vx * dt)); py = Math.max(-BY, Math.min(BY, py + vy * dt));
      const rz = z - 7.5; rk.position.set(px + (hurt ? Math.sin(t / 22) * .2 : 0), py, rz); rk.material.rotation = -vx * .05; flame.position.set(px, py - 1.2, rz + .3); flame.scale.setScalar(2.2 + Math.random() * .9 + streak * .2);
      camera.position.set(px * .55, py * .55 + 1.1, z); camera.rotation.set(-.06, 0, -vx * .012); camera.fov = 72 + (spd - 11) * .8; camera.updateProjectionMatrix();
      stars.position.z = z - ((-z) % 120) + 120 - 120; stars2.position.z = stars.position.z - 120; planet.position.set(-26 + px * .1, -13, z - 80); moon.position.set(20, 9, z - 110);
      el += dt; const mNow = Math.floor(el / 12) % MS.length; if (mNow !== mi) { mi = mNow; items.forEach(o => scene.remove(o.m)); items = []; c.banner(`🎯 ${MS[mi].q}`); }
      sp -= dt; if (sp <= 0) { sp = Math.max(.6, 1.15 - streak * .06); const Mi = MS[mi], rock = Math.random() < .2, good = Math.random() < .55, v = rock ? null : pick(Mi.pool.filter(p => Mi.ok(p) === good)), m = new T.Group();
        if (rock) { const a = M.asteroid(T); a.scale.setScalar(1.8); m.add(a); } else { const ring = S.prop(T, "warpgate", 3.6, 1.01); ring.center.set(.5, .5); const tag = label(T, `${v.e} ${v.n}`, {w: 4.2, h: 1.2, bg: "#0b0d2a", fg: "#fff", font: 70, far: [16, 3, 52]}); tag.position.set(0, 0, .05); m.add(ring, tag); }
        m.position.set((Math.random() * 2 - 1) * (BX - .8), (Math.random() * 2 - 1) * (BY - .6), z - 95); scene.add(m); items.push({m, good, rock, v}); }
      items = items.filter(o => { if (o.rock) o.m.children[0].spr.material.rotation += dt; if (o.m.position.z < rz) return true;
        if (Math.hypot(o.m.position.x - px, o.m.position.y - py) < (o.rock ? 1.5 : 1.75)) { if (o.rock) { hurt = .8; streak = 0; c.add(-30); c.toast("💥 운석 충돌!", false); sfx("bad"); } else if (o.good) { streak++; c.add(50 + streak * 10); c.toast(streak > 1 ? `⭐ ${streak}연속! 가속` : "⭐ 맞는 고리!", true); sfx("take"); } else { streak = 0; c.add(-20); c.toast(`✖ ${o.v.n}는 아니에요`, false); sfx("bad"); } }
        scene.remove(o.m); return false; });
    }};
  }},

  // 📡 안테나 조준: 움직이는 위성에 조준을 계속 맞추기

  // 🚙 자율 주행: 센서가 감지한 장애물을 피해 차선 변경

  // ☂️ 귀환 캡슐: 알맞은 높이에서 낙하산, 바다 착수 지점으로

  // 🛰️ 인공위성 궤도 미션: 임무에 맞는 궤도(저궤도·중궤도·정지 궤도)로 올리고 내려 신호를 중계
};
