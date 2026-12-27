// 기술 파티 1인칭 3D 미니게임 2차
import {label} from "./games3d.js";
import {pick, shuffle, VEH, VCAT, COMM, OX, MCQ} from "./qs.js";
import * as M from "./models.js";
import {asset} from "./assets.js";
import * as S from "./scenery.js";
import {quizPop} from "./games2d.js";
import {sfx, zap} from "./core.js";

const pad = (c, dirs) => { c.ui.innerHTML = `<div class="pad3">${dirs.map(([k, t]) => `<button type="button" data-k="${k}">${t}</button>`).join("")}</div>`; return [...c.ui.querySelectorAll("[data-k]")]; };
const sky = (T, scene, col, fog = [20, 120]) => { scene.background = new T.Color(col); scene.fog = new T.Fog(col, ...fog); scene.add(new T.HemisphereLight(0xffffff, 0x445566, 2.3)); };
const box = (T, w, h, d, col) => new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({color: col}));

export const G3B = {
  // 🚆 1인칭 열차: 선로 전환기를 바꾸면 실제로 그쪽 선로로 들어간다
  train: {name: "열차 기관사", icon: "🚆", view: "3D", bg: "rail", how: "열차 기관사가 되어 굽은 선로를 달려요! <b>▲ 가속 · ▼ 제동</b>을 <b>누르고 있으면</b> 속도가 바뀌어요. 역이 보이면 미리 속도를 줄여 <b>정지선에 딱 멈추고</b> 손님을 태워요. 멈추면 나오는 <b>출발 퀴즈</b>를 맞히면 보너스! <b>제한 속도 구간</b>에서는 천천히!", start(c) {
    const {T, scene, camera} = c; M.sky(T, scene, "#5aa8ff", "#cfe6f5", [40, 190]);
    const bend = z => 16 * Math.sin(z / 62) + 5 * Math.sin(z / 27), GAP = 175, FIRST = 110, NAMES = ["수송역", "통신역", "정보역", "기술역", "미래역", "에너지역"];
    const pano = S.panorama(T, scene, "pano-sky", {horizon: .21, sky: "#3f8fe0", wide: true}), ground = S.floor(T, scene, "#5c9a4c"), trees = S.roadside(T, scene, [["tree", 6.5, .99, 3], ["tree", 5, .99, 8], ["lamp-red", 6, .38, 1], ["tree", 7, .99, 5]], {step: 8, count: 40, edge: 8});
    const rt = S.tex(T, "rail").clone(); rt.wrapT = T.MirroredRepeatWrapping; const bed = S.strip(T, scene, {width: 5.2, color: "#8d8474", y: .02}), rails = S.strip(T, scene, {width: 3.6, map: rt, tile: 7.2, y: .05, alpha: true});
    // 역: 승강장 그림 + 기다리는 손님 + 역 이름판 + 정지선. 제한 속도 구간: 표지판 + 숫자
    const stations = [], signs = [];
    const mkStation = k => { const z = -(FIRST + k * GAP), g = new T.Group(), pf = S.prop(T, "platform", 6.5, 2.05), rid = S.prop(T, "riders", 2.1, 1.76), name = NAMES[k % NAMES.length], nm = label(T, `🚉 ${name}`, {w: 5, h: 1.3, bg: "#1b3a8f", fg: "#fff", font: 80}), line = new T.Mesh(new T.PlaneGeometry(4.4, .6), new T.MeshBasicMaterial({color: 0xffe600})), stop = label(T, "⬇ 정지선", {w: 3, h: .8, bg: "#ffe600", fg: "#111", font: 70});
      pf.position.set(9.5, 0, -6); rid.position.set(5.2, .9, -1); nm.position.set(6.5, 7.6, -6); line.rotation.x = -Math.PI / 2; line.position.set(0, .08, 0); stop.position.set(-3.6, 2.2, 0); g.add(pf, rid, nm, line, stop); g.position.set(bend(z), 0, z); scene.add(g); stations.push({z, g, rid, name, state: 0, k});
      const sz = z - GAP * .3, sg = new T.Group(), sp = S.prop(T, "speedsign", 4.2, .44), num = label(T, "60", {w: 1.25, h: 1.05, bg: "#ffffff", fg: "#111", font: 150}); num.position.set(0, 3.25, .05); sg.add(sp, num); sg.position.set(bend(sz) + 3.4, 0, sz); scene.add(sg); signs.push({z: sz, g: sg}); };
    for (let k = 0; k < 3; k++) mkStation(k);
    let z = 0, v = 0, thr = 0, st = 0, riders = 0, quiz = null, wait = 0, gave = 0, overT = 0, uiT = 0, shake = 0;
    c.ui.innerHTML = `<div class="pad3"><button type="button" data-k="1">▲<small>가속</small></button><button type="button" data-k="-1">▼<small>제동</small></button></div><div class="speedo"><b id="sp">0</b><small>km/h</small></div><div class="depth" id="next">다음 역</div>`;
    M.overlay(c, "cockpit-train"); const spEl = c.ui.querySelector("#sp"), nextEl = c.ui.querySelector("#next");
    c.ui.querySelectorAll("[data-k]").forEach(b => { b.onpointerdown = e => { e.stopPropagation(); thr = +b.dataset.k; try { b.setPointerCapture(e.pointerId); } catch {} }; b.onpointerup = b.onpointercancel = () => thr = 0; });
    c.on(window, "keydown", e => { if (e.key === "ArrowUp") thr = 1; if (e.key === "ArrowDown") thr = -1; }); c.on(window, "keyup", e => { if (e.key === "ArrowUp" || e.key === "ArrowDown") thr = 0; });
    const depart = s => { s.state = 2; quiz?.remove(); quiz = null; c.banner("🚆 출발! ▲ 가속"); };
    const ask = s => { const q = pick(MCQ), opts = shuffle(q.opts), el = document.createElement("div"); el.className = "tyquiz"; el.innerHTML = `<p>🚉 ${s.name} · 출발 퀴즈 ⭐100</p><b>${q.q}</b>` + opts.map((o, i) => `<button type="button" data-qa="${i}">${o}</button>`).join(""); c.ui.appendChild(el); quiz = el;
      el.querySelectorAll("[data-qa]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); if (opts[+b.dataset.qa] === q.opts[0]) { c.add(100); c.toast("✅ 정답! 출발 신호", true); } else c.toast(`정답: ${q.opts[0]}`, false); depart(s); }); setTimeout(() => quiz === el && depart(s), 8000); };
    return {update(dt, t) {
      const s = stations[st], dist = s ? z - s.z : 999; // dist: 정지선까지 남은 거리(+면 아직 앞)
      if (s && s.state === 1) { v = 0; wait -= dt; s.rid.material.opacity = Math.max(0, wait / 1.1); s.rid.position.x = 5.2 - (1 - Math.max(0, wait / 1.1)) * 3.5; if (wait <= 0 && !quiz) { s.rid.visible = false; riders += 5; ask(s); wait = 99; } }
      else { v = Math.max(0, Math.min(27, v + (thr > 0 ? 6.5 : thr < 0 ? -13 : -.6) * dt)); z -= v * dt; }
      if (s && s.state === 0) { if (Math.abs(dist) < 7 && v < .6) { s.state = 1; wait = 1.1; s.rid.material.transparent = true; const acc = Math.max(0, 1 - Math.abs(dist) / 7), pts = 60 + Math.round(acc * 60); c.add(pts); c.toast(acc > .8 ? `🎯 딱 맞게 정차! +${pts}` : `🚉 ${s.name} 도착 +${pts}`, true); sfx("ok"); c.banner("🚪 문이 열립니다 — 손님이 타는 중"); }
        else if (dist < -9) { s.state = 3; c.add(-30); c.toast(`😱 ${s.name}을 지나쳤어요! 손님이 못 탔어요`, false); sfx("bad"); } }
      if (s && s.state >= 2) { st++; mkStation(stations.length); }
      // 제한 속도 구간(표지판 지나서 60m): 60km/h(초속 15)보다 빠르면 손님이 흔들린다
      const inLimit = signs.some(g => z < g.z && z > g.z - 60), over = inLimit && v > 15.5; if (over) { overT += dt; shake = .3; if (overT > .5) { overT = 0; c.add(-8); c.toast("⚠️ 과속! 제한 60 — ▼ 제동", false); } } else overT = 0; shake = Math.max(0, shake - dt);
      gave += v * dt; if (gave >= 25) { c.add(5); gave -= 25; }
      const cx = bend(z), yaw = (bend(z - 10) - cx) / 10;
      camera.position.set(cx + (shake ? Math.sin(t / 30) * .08 : 0), 2.7 + Math.sin(t / 70) * .015 * Math.min(1, v / 5), z); camera.rotation.set(-.2, -Math.atan(yaw), -yaw * .25, "YXZ");
      pano.follow(cx, z); ground.follow(z); trees.follow(z, bend); bed.follow(z, bend); rails.follow(z, bend);
      uiT -= dt; if (uiT <= 0) { uiT = .15; spEl.textContent = Math.round(v * 4); spEl.style.color = over ? "#ff6b6b" : inLimit ? "#ffd93d" : ""; const nx = stations[st]; nextEl.textContent = nx && nx.state === 0 ? `🚉 ${nx.name}까지 ${Math.max(0, Math.round(z - nx.z))}m · 🧑‍🤝‍🧑 ${riders}명` + (inLimit ? " · ⚠️ 제한 60" : "") : `🧑‍🤝‍🧑 ${riders}명`;
        if (nx && nx.state === 0 && !quiz) c.banner(dist < 70 && dist > 7 ? "🚉 역이 가까워요 — ▼ 제동으로 정지선에 멈춰요!" : v < 1 && dist > 7 ? "▲ 가속을 누르고 있으면 출발해요" : inLimit ? "⚠️ 제한 속도 구간: 60km/h 아래로" : "🚆 다음 역까지 달려요"); }
      signs.forEach(g => { if (g.z > z + 20 && g.g.parent) scene.remove(g.g); }); stations.forEach(o => { if (o.z > z + 30 && o.g.parent) scene.remove(o.g); });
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
  rocket: {name: "로켓 우주 비행", icon: "🚀", view: "3D", bg: "space", how: "로켓을 타고 <b>우주를 앞으로</b> 날아가요! <b>화면을 누른 채 끌면</b>(또는 방향키) 그쪽으로 움직여요. <b>미션에 맞는 이름이 적힌 고리</b>만 통과하고, 틀린 고리와 운석은 피해요. 로켓은 가스를 뒤로 뿜는 힘의 <b>반작용</b>으로 앞으로 나아가요!", start(c) {
    const {T, scene, camera} = c; sky(T, scene, 0x05081a, [30, 150]); M.backdrop(T, scene, "nebula");
    const starP = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) { starP[i * 3] = (Math.random() - .5) * 70; starP[i * 3 + 1] = (Math.random() - .5) * 44; starP[i * 3 + 2] = -Math.random() * 120; }
    const stars = new T.Points(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(starP, 3)), new T.PointsMaterial({color: 0xffffff, size: .16})), stars2 = stars.clone(); scene.add(stars, stars2);
    const rk = S.prop(T, "rocketback", 2.8, .89); rk.center.set(.5, .5); scene.add(rk); const flame = S.glow(T, "#ff9a3d", 3); scene.add(flame);
    const planet = M.earth(T, 16); scene.add(planet); const moon = M.asteroid(T); moon.scale.setScalar(5); scene.add(moon);
    const BX = Math.min(7, 1.5 + 4.2 * c.W() / c.H()), BY = 3.8; let z = 0, px = 0, py = 0, vx = 0, vy = 0, sx = 0, sy = 0, items = [], sp = 1, el = 0, mi = -1, streak = 0, hurt = 0, drag = null; const keys = {};
    const MS = shuffle([{q: "🚀 우주 수송 수단 고리만!", pool: VEH, ok: v => v.c === "우주"}, {q: "✈️ 항공 수송 수단 고리만!", pool: VEH, ok: v => v.c === "항공"}, {q: "📶 무선 통신 고리만!", pool: COMM, ok: v => v.c === "무선"}, {q: "🚢 해상 수송 수단 고리만!", pool: VEH, ok: v => v.c === "해상"}, {q: "🔌 유선 통신 고리만!", pool: COMM, ok: v => v.c === "유선"}]);
    c.ui.innerHTML = `<div class="stick"><i></i></div>`; const stick = c.ui.firstChild, knob = stick.firstChild;
    c.on(window, "pointerdown", e => { drag = {x: e.clientX, y: e.clientY}; stick.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; knob.style.transform = ""; });
    c.on(window, "pointermove", e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y, m = Math.max(1, Math.hypot(dx, dy) / 70); sx = dx / 70 / m; sy = -dy / 70 / m; knob.style.transform = `translate(${sx * 34}px,${-sy * 34}px)`; });
    const up = () => { drag = null; sx = sy = 0; stick.style.display = "none"; }; c.on(window, "pointerup", up); c.on(window, "pointercancel", up);
    c.on(window, "keydown", e => keys[e.key] = 1); c.on(window, "keyup", e => keys[e.key] = 0);
    return {update(dt, t) {
      hurt = Math.max(0, hurt - dt); const spd = (hurt ? 9 : 16 + Math.min(streak, 6) * 2.2); z -= spd * dt;
      const ix = sx + (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0), iy = sy + (keys.ArrowUp || keys.w ? 1 : 0) - (keys.ArrowDown || keys.s ? 1 : 0), k = Math.min(1, dt * (ix || iy ? 4 : 2));
      vx += (ix * 9 - vx) * k; vy += (iy * 7 - vy) * k; px = Math.max(-BX, Math.min(BX, px + vx * dt)); py = Math.max(-BY, Math.min(BY, py + vy * dt));
      const rz = z - 7.5; rk.position.set(px + (hurt ? Math.sin(t / 22) * .2 : 0), py, rz); rk.material.rotation = -vx * .05; flame.position.set(px, py - 1.2, rz + .3); flame.scale.setScalar(2.2 + Math.random() * .9 + streak * .2);
      camera.position.set(px * .55, py * .55 + 1.1, z); camera.rotation.set(-.06, 0, -vx * .012); camera.fov = 72 + (spd - 16) * .8; camera.updateProjectionMatrix();
      stars.position.z = z - ((-z) % 120) + 120 - 120; stars2.position.z = stars.position.z - 120; planet.position.set(-26 + px * .1, -13, z - 80); moon.position.set(20, 9, z - 110);
      el += dt; const mNow = Math.floor(el / 12) % MS.length; if (mNow !== mi) { mi = mNow; items.forEach(o => scene.remove(o.m)); items = []; c.banner(`🎯 ${MS[mi].q}`); }
      sp -= dt; if (sp <= 0) { sp = Math.max(.6, 1.15 - streak * .06); const Mi = MS[mi], rock = Math.random() < .2, good = Math.random() < .55, v = rock ? null : pick(Mi.pool.filter(p => Mi.ok(p) === good)), m = new T.Group();
        if (rock) { const a = M.asteroid(T); a.scale.setScalar(1.8); m.add(a); } else { const ring = S.prop(T, "warpgate", 3.6, 1.01); ring.center.set(.5, .5); const tag = label(T, `${v.e} ${v.n}`, {w: 3.6, h: 1, bg: "#0b0d2a", fg: "#fff", font: 66}); tag.position.set(0, 0, .05); m.add(ring, tag); }
        m.position.set((Math.random() * 2 - 1) * (BX - .8), (Math.random() * 2 - 1) * (BY - .6), z - 95); scene.add(m); items.push({m, good, rock, v}); }
      items = items.filter(o => { if (o.rock) o.m.children[0].spr.material.rotation += dt; if (o.m.position.z < rz) return true;
        if (Math.hypot(o.m.position.x - px, o.m.position.y - py) < (o.rock ? 1.5 : 1.75)) { if (o.rock) { hurt = .8; streak = 0; c.add(-30); c.toast("💥 운석 충돌!", false); sfx("bad"); } else if (o.good) { streak++; c.add(50 + streak * 10); c.toast(streak > 1 ? `⭐ ${streak}연속! 가속` : "⭐ 맞는 고리!", true); sfx("take"); } else { streak = 0; c.add(-20); c.toast(`✖ ${o.v.n}는 아니에요`, false); sfx("bad"); } }
        scene.remove(o.m); return false; });
    }};
  }},

  // 📡 안테나 조준: 움직이는 위성에 조준을 계속 맞추기
  dish: {name: "위성 관제 센터", icon: "📡", view: "3D", bg: "space", how: "우주 관제 센터예요! 임무를 읽고 하늘을 떠다니는 것 중 <b>알맞은 위성</b>을 찾아요. 조준(⊕)을 <b>손가락으로 끌어</b> 그 위성을 계속 따라가면 <b>자동으로 조준이 잠기고 신호 빔</b>이 나가요. 틀린 위성을 쏘면 감점! 우주 쓰레기는 회수 임무 때만 잡아요.", start(c) {
    const {T, scene, camera} = c; sky(T, scene, 0x0a1230, [30, 200]); M.backdrop(T, scene, "nebula");
    const stars = new T.Points(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(Array.from({length: 1200}, () => (Math.random() - .5) * 200), 3)), new T.PointsMaterial({color: 0xffffff, size: .3})); scene.add(stars);
    const planet = M.earth(T, 44); planet.position.set(0, -44, -40); scene.add(planet);
    const KINDS = [{n: "GPS 위성", m: "🧭 길 안내에 쓸 위치 신호가 필요해요"}, {n: "기상 위성", m: "🌦 태풍 구름 사진이 필요해요"}, {n: "방송 위성", m: "📺 TV 방송을 전국에 보내야 해요"}, {n: "통신 위성", m: "📞 먼 나라와 통화·인터넷을 이어요"}, {n: "관측 위성", m: "🗺 지도에 쓸 지구 사진이 필요해요"}, {n: "우주 쓰레기", m: "🧹 고장 난 위성 조각을 회수해요", junk: 1}];
    camera.position.set(0, 0, 0); camera.rotation.set(.12, 0, 0); let objs = [], goal = null, ax = 0, ay = .2, lock = 0, cur = null, streak = 0, t0 = 0, wait = 0; const wide = Math.min(1, c.W() / c.H() * .75);
    const round = () => { objs.forEach(o => scene.remove(o.g)); const ks = shuffle(KINDS).slice(0, 4); goal = ks[0];
      objs = shuffle(ks).map((k, i) => { const g = new T.Group(), m = k.junk ? M.asteroid(T) : M.satellite(T); if (k.junk) m.scale.setScalar(1.7); const l = label(T, k.n, {w: 3.8, h: 1, bg: "#0b1230", fg: "#fff", font: 72}); l.position.y = -2; g.add(m, l); g.scale.setScalar(1.5); scene.add(g);
        return {k, g, m, a: Math.random() * 7, sp: (.35 + Math.random() * .35) * (1 + Math.min(streak, 5) * .12), cx: (i - 1.5) * 6 * wide, cy: 4 + (i % 2) * 3.2, rx: 1.6 + Math.random() * 2, ry: .8 + Math.random() * 1.4}; }); c.banner(`📡 ${goal.m}`); };
    c.ui.innerHTML = `<div class="tracer"></div><div class="aim"><i></i></div>`; const aim = c.ui.querySelector(".aim"), tracer = c.ui.querySelector(".tracer"); M.overlay(c, "cockpit-station");
    const setAim = e => { ax = e.clientX / c.W() * 2 - 1; ay = -(e.clientY / c.H() * 2 - 1); };
    c.on(window, "pointermove", e => { if (e.buttons || e.pointerType === "touch") setAim(e); }); c.on(window, "pointerdown", setAim);
    const v = new T.Vector3(); round();
    return {update(dt) {
      t0 += dt; wait = Math.max(0, wait - dt); let near = null, nd = .11;
      for (const o of objs) { o.a += o.sp * dt; o.g.position.set(o.cx + Math.sin(o.a) * o.rx, o.cy + Math.cos(o.a * 1.3) * o.ry, -22); if (o.m.spr) o.m.spr.material.rotation = Math.sin(o.a * .7) * .2;
        v.copy(o.g.position).project(camera); const d = Math.hypot(v.x - ax, (v.y - ay) * c.H() / c.W()); if (d < nd) { nd = d; near = o; } }
      if (near !== cur) { cur = near; lock = 0; } if (cur && !wait) lock += dt; // 같은 것을 계속 따라가야 조준이 잠긴다
      aim.style.left = (ax + 1) / 2 * 100 + "%"; aim.style.top = (1 - ay) / 2 * 100 + "%"; aim.classList.toggle("on", !!cur); aim.style.transform = `translate(-50%,-50%) scale(${1.25 - Math.min(1, lock / .9) * .55})`;
      if (cur && lock >= .9) { const ok = cur.k === goal, W = c.W(), H = c.H(), x1 = (ax + 1) / 2 * W, y1 = (1 - ay) / 2 * H, x0 = W / 2, y0 = H * .6; tracer.style.cssText = `left:${x0}px;top:${y0}px;width:${Math.hypot(x1 - x0, y1 - y0)}px;transform:rotate(${Math.atan2(y1 - y0, x1 - x0)}rad);opacity:1;transition:none`; requestAnimationFrame(() => { tracer.style.transition = "opacity .3s"; tracer.style.opacity = 0; }); zap(ok);
        streak = ok ? streak + 1 : 0; c.add(ok ? 110 + streak * 15 : -30); c.toast(ok ? (goal.junk ? "🧹 우주 쓰레기 회수!" : `📶 ${goal.n} 연결!` + (streak > 1 ? ` ${streak}연속` : "")) : `❌ 그건 ${cur.k.n}!`, ok); lock = 0; wait = .6; if (ok) { cur = null; round(); } }
    }};
  }},

  // 🚙 자율 주행: 센서가 감지한 장애물을 피해 차선 변경

  // ☂️ 귀환 캡슐: 알맞은 높이에서 낙하산, 바다 착수 지점으로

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
