// 기술 파티 1인칭 3D 미니게임 2차
import {label} from "./games3d.js";
import {pick, shuffle, VEH, VCAT, COMM, OX, MCQ} from "./qs.js";
import * as M from "./models.js";
import {asset} from "./assets.js";
import * as S from "./scenery.js";
import {quizPop} from "./games2d.js";
import {sfx} from "./core.js";

const pad = (c, dirs) => { c.ui.innerHTML = `<div class="pad3">${dirs.map(([k, t]) => `<button type="button" data-k="${k}">${t}</button>`).join("")}</div>`; return [...c.ui.querySelectorAll("[data-k]")]; };
const sky = (T, scene, col, fog = [20, 120]) => { scene.background = new T.Color(col); scene.fog = new T.Fog(col, ...fog); scene.add(new T.HemisphereLight(0xffffff, 0x445566, 2.3)); };
const box = (T, w, h, d, col) => new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({color: col}));

export const G3B = {
  // 🚆 1인칭 열차: 선로 전환기를 바꾸면 실제로 그쪽 선로로 들어간다
  train: {name: "1인칭 열차 선로 전환", icon: "🚆", view: "3D", bg: "rail", how: "갈림길이 다가오기 전에 <b>⬅ / ➡</b>로 선로 전환기를 바꿔요. 열차는 <b>전환기가 가리키는 선로</b>로 들어가요. 표지판의 <b>정답 쪽 선로</b>로 가면 통과!", start(c) {
    const {T, scene, camera} = c; M.sky(T, scene, "#5aa8ff", "#cfe6f5", [40, 170]);
    const pano = S.panorama(T, scene, "pano-sky", {horizon: .21, sky: "#3f8fe0"}), ground = S.floor(T, scene, "#5c9a4c"), trees = S.roadside(T, scene, [["tree", 6.5, .99, 2], ["tree", 5, .99, 6], ["lamp-red", 6, .38], ["tree", 7, .99, 4]], {step: 8, count: 36, edge: 7});
    const tieM = new T.MeshLambertMaterial({color: 0x6b4a2e}), railM = new T.MeshLambertMaterial({color: 0xa8adb5}), bedM = new T.MeshLambertMaterial({color: 0xa9875f}), mesh = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m);
    const bed = new T.Mesh(new T.PlaneGeometry(4, 400), bedM); bed.rotation.x = -Math.PI / 2; bed.position.y = .02; scene.add(bed);
    const ties = []; for (let i = 0; i < 60; i++) { const t = mesh(2.6, .1, .3, tieM); t.position.set(0, .05, -i * 2); scene.add(t); ties.push(t); }
    const mainRails = [-.7, .7].map(x => { const r = mesh(.1, .12, 400, railM); r.position.set(x, .15, -150); scene.add(r); return r; });
    // 갈림길: 가운데 선로가 끊기고 왼쪽·오른쪽 선로(x=±BX)로 갈라졌다가 다시 합쳐진다. 로컬 z: IN(갈라지기 시작) → A(갈라짐 끝) → 표지판 0 → B → OUT(합쳐짐)
    const BX = 3.4, IN = 30, A = 18, B = -12, OUT = -24, ease = k => k * k * (3 - 2 * k);
    const offset = dz => dz > IN || dz < OUT ? 0 : dz > A ? ease((IN - dz) / (IN - A)) : dz > B ? 1 : ease((dz - OUT) / (B - OUT)); // 0 = 가운데, 1 = 옆 선로
    let z = 0, side = -1, fork = null, cx = 0;
    const mk = () => { const q = pick(MCQ), [a, b] = shuffle([q.opts[0], q.opts[1]]), fz = z - 64, grp = new T.Group();
      const cover = new T.Mesh(new T.PlaneGeometry(3.4, IN - OUT - 8), new T.MeshLambertMaterial({color: 0x7cba5b})); cover.rotation.x = -Math.PI / 2; cover.position.set(0, .24, (IN + OUT) / 2); grp.add(cover); // 가운데 선로 가리기
      [[-1, a], [1, b]].forEach(([sd, t]) => { for (let dz = IN; dz >= OUT; dz -= 2) { const x = sd * BX * offset(dz), x2 = sd * BX * offset(dz - 2), yaw = Math.atan2(x2 - x, 2);
          const tie = mesh(2.6, .1, .3, tieM); tie.position.set(x, .27, dz); tie.rotation.y = -yaw; grp.add(tie);
          for (const rx of [-.7, .7]) { const r = mesh(.1, .12, 2.1, railM); r.position.set((x + x2) / 2 + rx, .37, dz - 1); r.rotation.y = -yaw; grp.add(r); } }
        const s = label(T, t, {w: 4, h: 1.4, bg: "#1b5e20ee", fg: "#fff", font: 76}); s.position.set(sd * (BX + 1.6), 4.1, 0); const pole = mesh(.15, 3.4, .15, railM); pole.position.set(sd * (BX + 1.6), 1.7, 0);
        const lamp = new T.Mesh(new T.SphereGeometry(.26, 10, 8), new T.MeshBasicMaterial({color: 0xff4655})); lamp.position.set(sd * BX, 2.2, IN - 1); const lp = mesh(.12, 2.2, .12, railM); lp.position.set(sd * BX, 1.1, IN - 1); grp.add(s, pole, lamp, lp); (grp.userData.lamps ||= {})[sd] = lamp; });
      grp.position.z = fz; scene.add(grp); fork = {z: fz, ans: a === q.opts[0] ? -1 : 1, grp, q, done: false, locked: 0}; c.banner(`❓ ${q.q}`); };
    const set = k => { if (fork && fork.locked) return c.toast("이미 선로에 들어섰어요!", false); side = k; };
    pad(c, [["-1", "⬅"], ["1", "➡"]]).forEach(b => b.onpointerdown = e => { e.stopPropagation(); set(+b.dataset.k); });
    c.on(window, "pointerdown", e => { if (!e.target.closest("button")) set(e.clientX < c.W() / 2 ? -1 : 1); }); c.on(window, "keydown", e => { if (e.key === "ArrowLeft") set(-1); if (e.key === "ArrowRight") set(1); });
    M.overlay(c, "cockpit-train", `<div class="switch">선로 전환기 <b id="sw"></b></div>`); const sw = c.ui.querySelector("#sw"); mk();
    return {update(dt, t) {
      z -= 16 * dt; const dz = fork ? z - fork.z : 99;
      if (fork && !fork.locked && dz < IN) fork.locked = side; // 갈라지는 곳에 들어서면 그 선로로 확정
      const want = fork && fork.locked ? fork.locked * BX * offset(dz) : 0, yaw = (want - cx) * .5; cx = want;
      camera.position.set(cx, 2.6 + Math.sin(t / 70) * .02, z); camera.rotation.set(-.24, -yaw * 4, -yaw * .6);
      sw.textContent = side < 0 ? "⬅ 왼쪽" : "오른쪽 ➡"; if (fork) { const L = fork.grp.userData.lamps; L[-1].material.color.setHex(side < 0 ? 0x4fe36b : 0xff4655); L[1].material.color.setHex(side > 0 ? 0x4fe36b : 0xff4655); }
      ties.forEach(o => { if (o.position.z > z + 3) o.position.z -= 120; }); bed.position.z = z - 150; mainRails.forEach(r => r.position.z = z - 150); pano.follow(camera.position.x, z); ground.follow(z); trees.follow(z);
      if (fork && !fork.done && dz < 0) { fork.done = true; const ok = fork.locked === fork.ans; c.add(ok ? 120 : 0); c.toast(ok ? "🚆 맞는 선로!" : `❌ 정답: ${fork.q.opts[0]}`, ok); }
      if (fork && dz < OUT - 4) { scene.remove(fork.grp); fork = null; mk(); }
    }};
  }},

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
        const s = label(T, o, {w: 4.6, h: 1.4, bg: "#021626", fg: COL[j], font: 76}); s.position.set(hx, hy, .9); grp.add(rim, hole, s); });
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
  rocket: {name: "로켓 분사 비행", icon: "🚀", view: "3D", bg: "space", how: "화면을 <b>탭할 때마다 엔진 분사!</b> 가스를 아래로 뿜으면 로켓은 위로 올라가요(작용·반작용). <b>미션에 맞는 이름이 적힌 고리</b>만 통과하고, 틀린 고리와 우주 쓰레기는 피해요!", start(c) {
    const {T, scene, camera} = c; sky(T, scene, 0x05081a, [10, 80]); M.backdrop(T, scene, "nebula");
    const stars = new T.Points(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(Array.from({length: 1500}, () => (Math.random() - .5) * 120), 3)), new T.PointsMaterial({color: 0xffffff, size: .2})); scene.add(stars);
    scene.add(new T.DirectionalLight(0xffffff, 2)); const rk = M.rocket(T), flame = S.glow(T, "#ff7a1a", 1.4); flame.position.set(-1.9, 0, -.05); rk.add(flame); scene.add(rk);
    const planet = M.earth(T, 14); planet.position.set(0, -24, -30); scene.add(planet);
    let x = 0, y = 0, vy = 0, items = [], sp = 0, burn = 0, el = 0, mi = -1;
    const MS = shuffle([{q: "🚀 우주 수송 수단 고리만!", pool: VEH, ok: v => v.c === "우주"}, {q: "✈️ 항공 수송 수단 고리만!", pool: VEH, ok: v => v.c === "항공"}, {q: "📶 무선 통신 고리만!", pool: COMM, ok: v => v.c === "무선"}, {q: "🚢 해상 수송 수단 고리만!", pool: VEH, ok: v => v.c === "해상"}]);
    c.on(window, "pointerdown", e => { if (!e.target.closest("button")) { vy = 4.2; burn = .25; } }); c.on(window, "keydown", e => { if (e.code === "Space") { vy = 4.2; burn = .25; } });
    return {update(dt) {
      vy -= 7 * dt; y = Math.max(-4, Math.min(4, y + vy * dt)); if (Math.abs(y) >= 4) vy = 0; x += 6 * dt; burn = Math.max(0, burn - dt);
      rk.position.set(x, y, 0); rk.spr.material.rotation = vy * .06; flame.scale.setScalar(burn ? 2.6 : .9);
      camera.position.set(x - 6, y * .5, 7); camera.lookAt(x + 2, y * .5, 0); stars.position.x = x * .9; planet.position.x = x * .95;
      el += dt; const mNow = Math.floor(el / 12) % MS.length; if (mNow !== mi) { mi = mNow; items.forEach(o => scene.remove(o.m)); items = []; c.banner(`🎯 ${MS[mi].q} (탭 = 분사)`); }
      sp -= dt; if (sp <= 0) { sp = 1.5; const Mi = MS[mi], rock = Math.random() < .22, good = Math.random() < .5, v = rock ? null : pick(Mi.pool.filter(p => Mi.ok(p) === good)), m = new T.Group();
        if (rock) m.add(M.asteroid(T)); else { const ring = S.prop(T, "hoop", 2.3, 1.03); ring.center.set(.5, .5); const tag = label(T, `${v.e} ${v.n}`, {w: 3.4, h: .9, bg: "#0b0d2aee", fg: "#fff", font: 62}); tag.position.y = 1.7; m.add(ring, tag); }
        m.position.set(x + 20, (Math.random() - .5) * 5, 0); scene.add(m); items.push({m, good, rock, v}); }
      items = items.filter(o => { if (o.m.position.x < x - 4) { scene.remove(o.m); return false; } if (Math.abs(o.m.position.x - x) < .6 && Math.abs(o.m.position.y - y) < 1) { scene.remove(o.m); c.add(o.rock ? -30 : o.good ? 50 : -20); c.toast(o.rock ? "💥 우주 쓰레기!" : o.good ? "⭐ 맞는 고리!" : `✖ ${o.v.n}`, !o.rock && o.good); return false; } if (o.rock) o.m.children[0].spr.material.rotation += dt; return true; });

    }};
  }},

  // 📡 안테나 조준: 움직이는 위성에 조준을 계속 맞추기
  dish: {name: "위성 안테나 조준", icon: "📡", view: "3D", bg: "space", how: "하늘을 움직이는 <b>통신 위성</b>에 조준(⊕)을 <b>손가락으로 끌어</b> 계속 맞춰요. 맞추고 있는 동안 신호가 들어와 점수가 올라요! (송신 → 위성 → 수신)", start(c) {
    const {T, scene, camera} = c; sky(T, scene, 0x0a1230, [30, 200]); M.backdrop(T, scene, "nebula");
    const stars = new T.Points(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(Array.from({length: 1200}, () => (Math.random() - .5) * 200), 3)), new T.PointsMaterial({color: 0xffffff, size: .3})); scene.add(stars);
    scene.add(new T.DirectionalLight(0xffffff, 2)); const sat = M.satellite(T); scene.add(sat);
    const planet = M.earth(T, 40); planet.position.set(0, -46, -30); scene.add(planet); const moon = M.asteroid(T); moon.scale.setScalar(3); moon.position.set(-25, 14, -60); scene.add(moon);
    camera.position.set(0, 0, 0); let ax = 0, ay = 0, t0 = 0, lockT = 0;
    c.ui.innerHTML = `<div class="aim">⊕</div>`; const aim = c.ui.firstChild; M.overlay(c, "cockpit-station");
    c.on(window, "pointermove", e => { if (e.buttons || e.pointerType === "touch") { ax = e.clientX / c.W() * 2 - 1; ay = -(e.clientY / c.H() * 2 - 1); } }); c.on(window, "pointerdown", e => { ax = e.clientX / c.W() * 2 - 1; ay = -(e.clientY / c.H() * 2 - 1); });
    const v = new T.Vector3();
    const quiz = quizPop(c, 12); return {update(dt) { quiz(dt);
      t0 += dt; sat.position.set(Math.sin(t0 * .5) * 8 + Math.sin(t0 * 1.3) * 2, 3 + Math.cos(t0 * .37) * 3, -18); sat.rotation.y += dt * .6; planet.rotation.y += dt * .03;
      v.copy(sat.position).project(camera); const d = Math.hypot(v.x - ax, (v.y - ay) * c.H() / c.W()), on = d < .09;
      aim.style.left = (ax + 1) / 2 * 100 + "%"; aim.style.top = (1 - ay) / 2 * 100 + "%"; aim.classList.toggle("on", on);
      if (on) { lockT += dt; if (lockT > .25) { c.add(2); lockT = 0; } } c.banner(on ? "📶 신호 수신 중!" : "📡 위성을 따라가요!");
    }};
  }},

  // 🚙 자율 주행: 센서가 감지한 장애물을 피해 차선 변경
  auto: {name: "자율 주행 장애물 피하기", icon: "🚙", view: "3D", bg: "kart", how: "센서(📡)가 장애물을 <b>감지</b>하면 경고가 떠요. 빨리 <b>판단</b>해서 <b>◀ ▶</b>로 차선을 바꿔 <b>작동</b>! 부딪히지 않고 오래 달릴수록 점수가 올라요.", start(c) {
    const {T, scene, camera} = c; M.sky(T, scene, "#5aa8ff", "#cfe6f5", [40, 170]);
    // 배경은 그림: 낮 하늘 지평선 + 아스팔트 길 + 길가 나무·가로등
    const pano = S.panorama(T, scene, "pano-sky", {horizon: .21, sky: "#3f8fe0"}), flo = S.floor(T, scene, "#5c9a4c"), rd = S.road(T, scene), side = [S.roadside(T, scene, [["tree", 6.5, .99, 2], ["lamp-red", 6, .38], ["tree", 5, .99, 5], ["planter", 1.3, 1.62], ["palm", 9, .67, 3]], {step: 9, count: 32, edge: 7})];
    const L = [-2.4, 0, 2.4]; let z = 0, lane = 1, lx = 0, obs = [], sp = 0, hurt = 0;
    const steer = d => lane = Math.max(0, Math.min(2, lane + d));
    pad(c, [["-1", "◀"], ["1", "▶"]]).forEach(b => b.onpointerdown = e => { e.stopPropagation(); steer(+b.dataset.k); });
    c.ui.insertAdjacentHTML("afterbegin", `<img class="cockpit" src="img/cockpit-car.webp" alt=""><img class="swheel" src="img/wheel.webp" alt=""><div class="warnlamp">⚠️ 장애물 감지</div>`); c.ui.querySelector(".pad3").classList.add("side"); const wheel = c.ui.querySelector(".swheel"), warn = c.ui.querySelector(".warnlamp");
    c.on(window, "pointerdown", e => { if (!e.target.closest("button")) steer(e.clientX < c.W() / 2 ? -1 : 1); }); c.on(window, "keydown", e => { if (e.key === "ArrowLeft") steer(-1); if (e.key === "ArrowRight") steer(1); });
    const quiz = quizPop(c, 14); return {update(dt, t) { quiz(dt);
      hurt = Math.max(0, hurt - dt); const v = hurt ? 6 : 17; z -= v * dt; c.add(Math.round(v * dt * .5)); lx += (L[lane] - lx) * Math.min(1, dt * 10);
      camera.position.set(lx, 1.6, z); camera.rotation.set(-.2, 0, hurt ? Math.sin(t / 30) * .05 : 0); pano.follow(lx, z); flo.follow(z); rd.follow(z); side.forEach(s => s.follow(z));
      sp -= dt; if (sp <= 0) { sp = .9; const j = Math.floor(Math.random() * 3), r = Math.random(), m = r < .25 ? M.cone(T) : r < .5 ? S.prop(T, "barrier", 1.2, 1.85) : S.racecar(T, Math.floor(Math.random() * 6)); m.position.set(L[j], 0, z - 60); scene.add(m); obs.push({m, j}); }
      const near = obs.find(o => o.m.position.z < z && o.m.position.z > z - 18 && o.j === lane); c.banner(near ? "⚠️ 감지! 차선을 바꿔요" : "📡 센서 정상"); warn.classList.toggle("on", !!near);
      wheel.style.transform = `translateX(-50%) rotate(${(L[lane] - lx) * -28}deg)`;
      obs = obs.filter(o => { if (o.m.position.z > z + 2) { scene.remove(o.m); return false; } if (Math.abs(o.m.position.z - z) < 1 && o.j === lane && !hurt) { hurt = 1; c.add(-30); c.toast("💥 쿵! 센서를 잘 봐요", false); } return true; });
    }};
  }},

  // ☂️ 귀환 캡슐: 알맞은 높이에서 낙하산, 바다 착수 지점으로
  chute: {name: "귀환 캡슐 착수", icon: "☂️", view: "3D", bg: "sea", how: "우주에서 돌아온 캡슐이 떨어져요! 바다에 <b>답이 적힌 착수 지점 2곳</b>이 있어요. <b>◀ ▶</b>로 <b>정답 지점</b> 위로 움직이고, <b>🟢 초록 신호일 때 낙하산</b>을 펴요(공기 저항으로 속도를 줄여요). 너무 빨리 펴면 바람에 밀리고, 늦으면 쿵!", start(c) {
    const {T, scene, camera} = c; M.sky(T, scene, "#4fa8ff", "#d8eeff", [30, 160]);
    for (let i = 0; i < 16; i++) { const cl = M.cloud(T, 2 + Math.random() * 2); cl.position.set((Math.random() - .5) * 60, 15 + Math.random() * 50, -10 - Math.random() * 30); scene.add(cl); }
    const sea = S.floor(T, scene, "#1b6fc2", 400).mesh;
    const TX = [-6, 6], tg = TX.map((x, i) => { const m = new T.Mesh(new T.RingGeometry(1.6, 2.5, 32), new T.MeshBasicMaterial({color: i ? 0x4d8dff : 0xff4655, side: T.DoubleSide})); m.rotation.x = -Math.PI / 2; m.position.set(x, .05, 0); scene.add(m); return m; });
    const cap = M.capsule(T), chute = M.parachute(T), boat = M.ship(T); chute.visible = false; boat.position.set(0, 0, -18); boat.rotation.y = .6; scene.add(cap, chute, boat);
    let x, y, vy, open, mv = 0, state = 0, q, ans, tags = []; const hud = document.createElement("div"); hud.className = "opts2";
    const reset = () => { x = (Math.random() - .5) * 4; y = 60; vy = -14; open = false; state = 0; mv = 0; chute.scale.setScalar(.1); q = pick(MCQ); const opts = shuffle([q.opts[0], q.opts[1]]); ans = opts.indexOf(q.opts[0]);
      hud.innerHTML = opts.map((o, i) => `<span class="${i ? "b" : "a"}">${i ? "" : "◀ "}${o}${i ? " ▶" : ""}</span>`).join(""); tags.forEach(s => scene.remove(s)); tags = opts.map((o, i) => { const s = label(T, o, {w: 5, h: 1.4, bg: i ? "#1c3f9eee" : "#b3243aee", fg: "#fff", font: 70}); s.position.set(TX[i], 3.2, 0); scene.add(s); return s; }); };
    reset();
    const btns = pad(c, [["-1", "◀"], ["chute", "낙하산"], ["1", "▶"]]); c.ui.appendChild(hud); btns[1].style.fontSize = "18px";
    btns.forEach(b => { b.onpointerdown = e => { e.stopPropagation(); const k = b.dataset.k; if (k === "chute") { if (!open && !state) { open = true; if (y > 30) { c.toast("너무 일찍 폈다! 바람에 밀린다", false); mv = (Math.random() < .5 ? -1 : 1) * 3; } } } else mv = +k * 6; }; b.onpointerup = b.onpointerleave = () => { if (b.dataset.k !== "chute") mv = 0; }; });
    c.on(window, "keydown", e => { if (e.key === "ArrowLeft") mv = -6; if (e.key === "ArrowRight") mv = 6; if (e.code === "Space" && !open) open = true; }); c.on(window, "keyup", e => { if (e.key.startsWith("Arrow")) mv = 0; });
    return {update(dt) {
      if (state) { state -= dt; if (state <= 0) reset(); return; }
      vy = open ? Math.min(-3, vy + 30 * dt) : vy - 6 * dt; y += vy * dt; x = Math.max(-11, Math.min(11, x + mv * dt)); // 낙하산을 펴면 공기 저항으로 느려질 뿐, 위로 올라가지는 않는다
      cap.position.set(x, y, 0); chute.visible = open; chute.position.set(x, y + 3, 0); if (open) chute.scale.setScalar(Math.min(1, chute.scale.x + dt * 3));
      camera.position.set(x * .5, y + 7, 13); camera.lookAt(x * .5, y - 5, 0);
      const zone = y < 30 && y > 8; c.banner(`❓ ${q.q} · ${open ? "☂️ 천천히 내려가는 중" : zone ? "🟢 지금 낙하산!" : y >= 30 ? "⬇ 아직 높아요" : "🔴 너무 낮아요!"}`);
      if (y <= .6) { const hit = TX.findIndex(t => Math.abs(x - t) < 2.8), soft = open, right = hit === ans; c.add(soft ? (right ? 130 : hit >= 0 ? 30 : 20) : 0);
        c.toast(!soft ? "💥 쿵! 낙하산이 늦었다" : right ? "🎯 정답 지점에 착수!" : hit >= 0 ? `🌊 착수는 했지만 정답은 「${q.opts[0]}」` : "🌊 착수 성공 — 과녁 밖", soft && right); state = 1.3; }
    }};
  }},

  // 🛰️ 인공위성 궤도 미션: 임무에 맞는 궤도(저궤도·중궤도·정지 궤도)로 올리고 내려 신호를 중계
  orbit: {name: "인공위성 궤도 미션", icon: "🛰️", view: "3D", bg: "space", how: "인공위성은 하는 일에 따라 도는 높이가 달라요. <b>임무에 맞는 궤도</b>로 <b>▲ 추진(올리기)</b> · <b>▼ 역추진(내리기)</b>! 맞는 궤도에 머무는 동안 지구와 <b>신호를 주고받아</b> 점수가 올라요. 가만히 두면 지구 쪽으로 조금씩 끌려 내려가요.", start(c) {
    const {T, scene, camera} = c; sky(T, scene, 0x030616, [60, 300]); M.backdrop(T, scene, "nebula"); scene.add(new T.DirectionalLight(0xffffff, 1.5));
    const earth = M.earth(T, 4.2); scene.add(earth); camera.position.set(0, -12, 27); camera.lookAt(0, .5, 0);
    const ORB = [{r: 7, n: "저궤도", col: 0x5cffb0}, {r: 10.5, n: "중궤도", col: 0xffd93d}, {r: 14, n: "정지 궤도", col: 0xff7ad9}], HALF = 1.3;
    const JOBS = [{q: "📷 지구 사진 찍기(지구 관측)", o: 0}, {q: "🌐 빠른 위성 인터넷", o: 0}, {q: "🧭 길 안내 GPS", o: 1}, {q: "📺 위성 방송 중계", o: 2}, {q: "🌦️ 날씨 관측(기상 위성)", o: 2}, {q: "📞 먼 나라와 통신 중계", o: 2}];
    const bands = ORB.map(o => { const m = new T.Mesh(new T.RingGeometry(o.r - HALF, o.r + HALF, 72), new T.MeshBasicMaterial({color: o.col, side: T.DoubleSide, transparent: true, opacity: .16, depthWrite: false})); scene.add(m);
      const edge = new T.Mesh(new T.TorusGeometry(o.r, .05, 6, 90), new T.MeshBasicMaterial({color: o.col})); scene.add(edge);
      const tag = label(T, o.n, {w: 5, h: 1.4, bg: "#0b0d2add", fg: "#" + o.col.toString(16).padStart(6, "0"), font: 68}); tag.position.set(0, o.r + .2, .6); scene.add(tag); return m; });
    const sat = M.satellite(T); sat.scale.setScalar(.42); scene.add(sat);
    const beamM = new T.LineBasicMaterial({color: 0x7cf0ff}), beam = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(), new T.Vector3()]), beamM); scene.add(beam);
    const st = [0xff4655, 0x4d8dff].map(col => { const m = S.glow(T, "#" + new T.Color(col).getHexString(), 1.6); scene.add(m); return m; }); // 송신국(빨강) · 수신국(파랑)
    let a = 0, r = 7, vr = 0, tk = 0, el = 0, job = null, jobs = shuffle(JOBS), ji = 0, flame = 0;
    const next = () => { job = jobs[ji++ % jobs.length]; c.banner(`🎯 임무: ${job.q}`); c.toast(`${ORB[job.o].n}로!`, true); }; next();
    c.ui.innerHTML = `<div class="pad3 side"><button type="button" data-k="-1">▼<small>역추진</small></button><button type="button" data-k="1">▲<small>추진</small></button></div>`;
    const push = k => { vr = k * 3.2; flame = .3; sfx("tap"); };
    c.ui.querySelectorAll("[data-k]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); push(+b.dataset.k); });
    c.on(window, "pointerdown", e => { if (!e.target.closest("button")) push(e.clientX < c.W() / 2 ? -1 : 1); }); c.on(window, "keydown", e => { if (e.key === "ArrowUp" || e.code === "Space") push(1); if (e.key === "ArrowDown") push(-1); });
    const P = beam.geometry.attributes.position;
    return {update(dt, t) {
      el += dt; if (Math.floor(el / 11) !== Math.floor((el - dt) / 11)) next();
      vr += (-.55 - vr) * Math.min(1, dt * 1.2); r = Math.min(16, r + vr * dt); flame = Math.max(0, flame - dt); // 지구 중력에 조금씩 끌려 내려간다
      if (r < 5.2) { c.add(-30); c.toast("🔥 대기권에 닿아 타 버릴 뻔! 다시 올려요", false); r = 7; vr = 1; }
      a += dt * (5 / r); earth.rotation.y += dt * .15; const sx = Math.cos(a) * r, sy = Math.sin(a) * r; sat.position.set(sx, sy, 0); sat.rotation.z = a + Math.PI / 2;
      const now = ORB.findIndex(o => Math.abs(o.r - r) < HALF), ok = now === job.o;
      bands.forEach((m, i) => m.material.opacity = i === job.o ? .3 + Math.sin(t / 180) * .12 : .1);
      st.forEach((m, i) => { const sa = a + (i ? .45 : -.45); m.position.set(Math.cos(sa) * 4.3, Math.sin(sa) * 4.3, 0); m.rotation.z = sa - Math.PI / 2; });
      beam.visible = ok; if (ok) { P.setXYZ(0, st[0].position.x, st[0].position.y, 0); P.setXYZ(1, sx, sy, 0); P.setXYZ(2, st[1].position.x, st[1].position.y, 0); P.needsUpdate = true; beamM.color.setHex(Math.floor(t / 150) % 2 ? 0x7cf0ff : 0xffffff);
        if ((tk += dt) > .3) { tk = 0; c.add(5); } }
    }};
  }},
};
