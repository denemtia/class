// 기술 파티 1인칭 3D 미니게임 2차
import {label} from "./games3d.js";
import {pick, shuffle, VEH, VCAT, COMM, OX, MCQ} from "./qs.js";
import * as M from "./models.js";

const pad = (c, dirs) => { c.ui.innerHTML = `<div class="pad3">${dirs.map(([k, t]) => `<button type="button" data-k="${k}">${t}</button>`).join("")}</div>`; return [...c.ui.querySelectorAll("[data-k]")]; };
const sky = (T, scene, col, fog = [20, 120]) => { scene.background = new T.Color(col); scene.fog = new T.Fog(col, ...fog); scene.add(new T.HemisphereLight(0xffffff, 0x445566, 2.3)); };
const box = (T, w, h, d, col) => new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({color: col}));

export const G3B = {
  // 🚆 1인칭 열차: 갈림길에서 맞는 선로로
  train: {name: "1인칭 열차 선로 전환", icon: "🚆", view: "3D", bg: "rail", how: "갈림길이 다가오면 <b>⬅ / ➡</b>로 선로 전환기를 바꿔요. 표지판에서 <b>정답 쪽 선로</b>로 들어가면 통과!", start(c) {
    const {T, scene, camera} = c; M.sky(T, scene, "#6cc4ff", "#e6f7ff", [30, 140]); const ground = M.ground(T, scene, 0x7cba5b), cp = M.cockpit(T, camera, scene, "train");
    const bed = new T.Mesh(new T.PlaneGeometry(4, 400), new T.MeshLambertMaterial({color: 0xa9875f})); bed.rotation.x = -Math.PI / 2; bed.position.y = .02; scene.add(bed);
    const deco = []; for (let i = 0; i < 36; i++) { const m = i % 4 === 0 ? M.building(T, 4 + Math.random() * 6, 0xc4b8a8) : M.tree(T, 1 + Math.random()); m.position.set((i % 2 ? -1 : 1) * (6 + Math.random() * 14), 0, -i * 6); scene.add(m); deco.push(m); }
    const mts = []; for (let i = 0; i < 8; i++) { const mt = new T.Mesh(new T.ConeGeometry(20 + Math.random() * 15, 25 + Math.random() * 20, 6), new T.MeshLambertMaterial({color: 0x8fb3d6, flatShading: true})); mt.position.set(-120 + i * 35, 0, -170); scene.add(mt); mts.push(mt); }
    const other = M.train(T, 0xff4655); other.position.set(-5, 0, -200); scene.add(other);
    const ties = []; for (let i = 0; i < 60; i++) { const t = box(T, 2.6, .1, .3, 0x6b4a2e); t.position.set(0, .05, -i * 2); scene.add(t); ties.push(t); }
    for (const x of [-.7, .7]) { const r = box(T, .1, .12, 400, 0x999999); r.position.set(x, .15, -150); scene.add(r); }
    let z = 0, side = 0, fork = null;
    const mk = () => { const q = pick(MCQ), [a, b] = shuffle([q.opts[0], q.opts[1]]), fz = z - 60, grp = new T.Group();
      [[-3, a], [3, b]].forEach(([x, t]) => { const s = label(T, t, {w: 3, h: .9, bg: "#1b5e20ee", fg: "#fff"}); s.position.set(x, 3.4, 0); const pole = box(T, .15, 3, .15, 0x555555); pole.position.set(x, 1.5, 0); const lamp = new T.Mesh(new T.SphereGeometry(.22, 10, 8), new T.MeshBasicMaterial({color: 0x5cff7a})); lamp.position.set(x, 2.7, .1); grp.add(lamp); const rail = box(T, 1.6, .1, 24, 0x888888); rail.position.set(x * .7, .12, -10); rail.rotation.y = -x * .06; grp.add(s, pole, rail); });
      grp.position.z = fz; scene.add(grp); fork = {z: fz, ans: a === q.opts[0] ? -1 : 1, grp, q}; c.banner(`❓ ${q.q}`); };
    pad(c, [["-1", "⬅"], ["1", "➡"]]).forEach(b => b.onpointerdown = e => { e.stopPropagation(); side = +b.dataset.k; });
    c.on(window, "pointerdown", e => { if (!e.target.closest("button")) side = e.clientX < c.W() / 2 ? -1 : 1; }); c.on(window, "keydown", e => { if (e.key === "ArrowLeft") side = -1; if (e.key === "ArrowRight") side = 1; });
    mk(); let lean = 0;
    return {update(dt, t) {
      z -= 16 * dt; lean += (side * .25 - lean) * Math.min(1, dt * 4); camera.position.set(lean * 2, 2.2 + Math.sin(t / 70) * .02, z); camera.rotation.set(-.08, -lean * .3, 0);
      ties.forEach(o => { if (o.position.z > z + 3) o.position.z -= 120; }); ground.position.z = bed.position.z = z - 150; deco.forEach(o => { if (o.position.z > z + 10) o.position.z -= 216; }); mts.forEach(o => o.position.z = z - 170);
      other.position.z += 40 * dt; if (other.position.z > z + 20) other.position.z = z - 220; cp.userData.lever.rotation.z = side * -.5;
      if (fork && z < fork.z) { const ok = side === fork.ans; c.add(ok ? 120 : 0); c.toast(ok ? "🚆 맞는 선로!" : `❌ 정답: ${fork.q.opts[0]}`, ok); const g = fork.grp; setTimeout(() => scene.remove(g), 900); fork = null; side = 0; setTimeout(mk, 500); }
    }};
  }},

  // 🌊 1인칭 잠수함: 공기·물 탱크로 오르내려 정답 통로로
  sub: {name: "1인칭 잠수함 탐사", icon: "🌊", view: "3D", bg: "sea", how: "<b>💨 공기 넣기(뜨기)</b> · <b>💧 물 넣기(가라앉기)</b>로 깊이를 바꿔요. 질문의 <b>정답이 적힌 통로</b>로 지나가요. 잠수함은 부력을 조절해 오르내려요!", start(c) {
    const {T, scene, camera} = c; M.sky(T, scene, "#1a8cc8", "#073a62", [6, 60]); scene.add(new T.AmbientLight(0x66ccff, .8)); const cp = M.cockpit(T, camera, scene, "sub");
    const deco = []; for (let i = 0; i < 30; i++) { const m = i % 3 ? M.seaweed(T) : M.rock(T); m.position.set((Math.random() - .5) * 20, -6, -i * 2.2); scene.add(m); deco.push(m); }
    const fishes = []; for (let i = 0; i < 14; i++) { const f = M.fish(T, [0xffd93d, 0xff8a3d, 0x5cffd2, 0xff6bd2][i % 4]); f.position.set((Math.random() - .5) * 16, (Math.random() - .5) * 8, -Math.random() * 60); f.userData.v = 1 + Math.random() * 2; f.rotation.y = Math.random() < .5 ? 0 : Math.PI; scene.add(f); fishes.push(f); }
    const bub = []; for (let i = 0; i < 60; i++) { const m = new T.Mesh(new T.SphereGeometry(.08, 6, 4), new T.MeshBasicMaterial({color: 0xaee8ff})); m.position.set((Math.random() - .5) * 16, (Math.random() - .5) * 10, -Math.random() * 60); scene.add(m); bub.push(m); }
    const floor = new T.Mesh(new T.PlaneGeometry(200, 200), new T.MeshLambertMaterial({color: 0xc2a56b})); floor.rotation.x = -Math.PI / 2; floor.position.y = -6; scene.add(floor);
    const Y = [3, 0, -3]; let z = 0, y = 0, vy = 0, wall = null;
    const mk = () => { const q = pick(MCQ), opts = shuffle([q.opts[0], q.opts[1], q.opts[2] || "모름"]), wz = z - 40, grp = new T.Group();
      opts.forEach((o, j) => { const s = label(T, o, {w: 3, h: .8, bg: "#003a5cee", fg: "#fff"}); s.position.set(0, Y[j], .2); grp.add(s);
        if (j < 2) { const rock = box(T, 14, .6, .8, 0x6b5a48); rock.material.flatShading = true; rock.position.set(0, (Y[j] + Y[j + 1]) / 2, 0); grp.add(rock); } });
      grp.position.z = wz; scene.add(grp); wall = {z: wz, ans: opts.indexOf(q.opts[0]), grp, q}; c.banner(`❓ ${q.q}`); };
    pad(c, [["up", "💨 공기"], ["down", "💧 물"]]).forEach(b => b.onpointerdown = e => { e.stopPropagation(); vy = b.dataset.k === "up" ? 3.2 : -3.2; });
    c.on(window, "keydown", e => { if (e.key === "ArrowUp") vy = 3.2; if (e.key === "ArrowDown") vy = -3.2; });
    mk();
    return {update(dt, t) {
      z -= 7 * dt; vy *= Math.pow(.25, dt); y = Math.max(-4, Math.min(4, y + vy * dt)); camera.position.set(Math.sin(t / 900) * .3, y, z); camera.rotation.set(vy * .03, 0, 0);
      bub.forEach(m => { m.position.y += dt * .8; if (m.position.y > 6) m.position.y = -6; if (m.position.z > z + 2) m.position.z -= 60; }); floor.position.z = z - 50;
      deco.forEach(o => { if (o.position.z > z + 2) o.position.z -= 66; }); fishes.forEach(f => { f.position.x += (f.rotation.y ? -1 : 1) * f.userData.v * dt; if (Math.abs(f.position.x) > 10) f.rotation.y = f.rotation.y ? 0 : Math.PI; if (f.position.z > z + 2) f.position.z -= 60; });
      cp.userData.needle.rotation.z = -y * .35;
      if (wall && z < wall.z) { const j = Y.reduce((bi, v, i) => Math.abs(v - y) < Math.abs(Y[bi] - y) ? i : bi, 0), ok = j === wall.ans; c.add(ok ? 120 : 0); c.toast(ok ? "🌊 정답 통로 통과!" : `❌ 정답: ${wall.q.opts[0]}`, ok); scene.remove(wall.grp); wall = null; setTimeout(mk, 300); }
    }};
  }},

  // 🚀 로켓 분사: 탭할 때마다 가스를 아래로 뿜어(작용) 위로(반작용)
  rocket: {name: "로켓 분사 비행", icon: "🚀", view: "3D", bg: "space", how: "화면을 <b>탭할 때마다 엔진 분사!</b> 가스를 아래로 뿜으면 로켓은 위로 올라가요(작용·반작용). 별 고리를 통과하고 우주 쓰레기는 피해요!", start(c) {
    const {T, scene, camera} = c; sky(T, scene, 0x05081a, [10, 80]);
    const stars = new T.Points(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(Array.from({length: 1500}, () => (Math.random() - .5) * 120), 3)), new T.PointsMaterial({color: 0xffffff, size: .2})); scene.add(stars);
    scene.add(new T.DirectionalLight(0xffffff, 2)); const rk = M.rocket(T), flame = new T.Mesh(new T.ConeGeometry(.22, .8, 10), new T.MeshBasicMaterial({color: 0xffa31a})); flame.rotation.x = Math.PI; flame.position.y = -1.5; rk.add(flame); scene.add(rk);
    const planet = M.earth(T, 14); planet.position.set(0, -24, -30); scene.add(planet);
    let x = 0, y = 0, vy = 0, items = [], sp = 0, burn = 0;
    c.on(window, "pointerdown", e => { if (!e.target.closest("button")) { vy = 4.2; burn = .25; } }); c.on(window, "keydown", e => { if (e.code === "Space") { vy = 4.2; burn = .25; } });
    return {update(dt) {
      vy -= 7 * dt; y = Math.max(-4, Math.min(4, y + vy * dt)); if (Math.abs(y) >= 4) vy = 0; x += 6 * dt; burn = Math.max(0, burn - dt);
      rk.position.set(x, y, 0); rk.rotation.z = -Math.PI / 2 + vy * .06; flame.scale.setScalar(burn ? 1.2 : .3);
      camera.position.set(x - 6, y * .5, 7); camera.lookAt(x + 2, y * .5, 0); stars.position.x = x * .9; planet.position.x = x * .95; planet.rotation.y += dt * .05;
      sp -= dt; if (sp <= 0) { sp = 1.1; const good = Math.random() < .6, m = good ? new T.Mesh(new T.TorusGeometry(.9, .1, 8, 20), new T.MeshBasicMaterial({color: 0xffd93d})) : M.asteroid(T);
        if (good) m.rotation.y = Math.PI / 2; m.position.set(x + 18, (Math.random() - .5) * 6, 0); scene.add(m); items.push({m, good}); }
      items = items.filter(o => { if (o.m.position.x < x - 4) { scene.remove(o.m); return false; } if (Math.abs(o.m.position.x - x) < .6 && Math.abs(o.m.position.y - y) < .9) { scene.remove(o.m); c.add(o.good ? 40 : -30); c.toast(o.good ? "⭐ +40" : "💥 우주 쓰레기!", o.good); return false; } if (!o.good) o.m.rotation.x += dt; return true; });
      c.banner("탭 = 분사! (작용 ↓ · 반작용 ↑)");
    }};
  }},

  // 📡 안테나 조준: 움직이는 위성에 조준을 계속 맞추기
  dish: {name: "위성 안테나 조준", icon: "📡", view: "3D", bg: "space", how: "하늘을 움직이는 <b>통신 위성</b>에 조준(⊕)을 <b>손가락으로 끌어</b> 계속 맞춰요. 맞추고 있는 동안 신호가 들어와 점수가 올라요! (송신 → 위성 → 수신)", start(c) {
    const {T, scene, camera} = c; sky(T, scene, 0x0a1230, [30, 200]);
    const stars = new T.Points(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(Array.from({length: 1200}, () => (Math.random() - .5) * 200), 3)), new T.PointsMaterial({color: 0xffffff, size: .3})); scene.add(stars);
    scene.add(new T.DirectionalLight(0xffffff, 2)); const sat = M.satellite(T); scene.add(sat);
    const planet = M.earth(T, 40); planet.position.set(0, -46, -30); scene.add(planet); const moon = new T.Mesh(new T.SphereGeometry(2, 16, 12), new T.MeshLambertMaterial({color: 0xcccccc, flatShading: true})); moon.position.set(-25, 14, -60); scene.add(moon);
    camera.position.set(0, 0, 0); let ax = 0, ay = 0, t0 = 0, lockT = 0;
    c.ui.innerHTML = `<div class="aim">⊕</div>`; const aim = c.ui.firstChild;
    c.on(window, "pointermove", e => { if (e.buttons || e.pointerType === "touch") { ax = e.clientX / c.W() * 2 - 1; ay = -(e.clientY / c.H() * 2 - 1); } }); c.on(window, "pointerdown", e => { ax = e.clientX / c.W() * 2 - 1; ay = -(e.clientY / c.H() * 2 - 1); });
    const v = new T.Vector3();
    return {update(dt) {
      t0 += dt; sat.position.set(Math.sin(t0 * .5) * 9 + Math.sin(t0 * 1.3) * 2, Math.cos(t0 * .37) * 4.5, -18); sat.rotation.y += dt * .6; planet.rotation.y += dt * .03;
      v.copy(sat.position).project(camera); const d = Math.hypot(v.x - ax, (v.y - ay) * c.H() / c.W()), on = d < .09;
      aim.style.left = (ax + 1) / 2 * 100 + "%"; aim.style.top = (1 - ay) / 2 * 100 + "%"; aim.classList.toggle("on", on);
      if (on) { lockT += dt; if (lockT > .25) { c.add(2); lockT = 0; } } c.banner(on ? "📶 신호 수신 중!" : "📡 위성을 따라가요!");
    }};
  }},

  // 🚙 자율 주행: 센서가 감지한 장애물을 피해 차선 변경
  auto: {name: "자율 주행 장애물 피하기", icon: "🚙", view: "3D", bg: "kart", how: "센서(📡)가 장애물을 <b>감지</b>하면 경고가 떠요. 빨리 <b>판단</b>해서 <b>◀ ▶</b>로 차선을 바꿔 <b>작동</b>! 부딪히지 않고 오래 달릴수록 점수가 올라요.", start(c) {
    const {T, scene, camera} = c; M.sky(T, scene, "#ffb36b", "#ffe8c8", [20, 110]); const cp = M.cockpit(T, camera, scene, "car");
    const deco = []; for (let i = 0; i < 30; i++) { const m = i % 2 ? M.building(T, 6 + Math.random() * 14, new T.Color().setHSL(.65 + Math.random() * .15, .3, .5).getHex()) : M.tree(T, 1.2); m.position.set((i % 4 < 2 ? -1 : 1) * (8 + Math.random() * 8), 0, -i * 4); scene.add(m); deco.push(m); }
    const lines = []; for (let i = 0; i < 40; i++) for (const x of [-1.2, 1.2]) { const m = new T.Mesh(new T.PlaneGeometry(.12, 2), new T.MeshBasicMaterial({color: 0xffffff})); m.rotation.x = -Math.PI / 2; m.position.set(x, .02, -i * 5); scene.add(m); lines.push(m); }
    const scr = cp.userData.screen.material;
    const road = new T.Mesh(new T.PlaneGeometry(9, 400), new T.MeshLambertMaterial({color: 0x444955})); road.rotation.x = -Math.PI / 2; scene.add(road);
    const grass = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshLambertMaterial({color: 0x6bb85a})); grass.rotation.x = -Math.PI / 2; grass.position.y = -.01; scene.add(grass);
    const L = [-2.4, 0, 2.4]; let z = 0, lane = 1, lx = 0, obs = [], sp = 0, hurt = 0;
    const steer = d => lane = Math.max(0, Math.min(2, lane + d));
    pad(c, [["-1", "◀"], ["1", "▶"]]).forEach(b => b.onpointerdown = e => { e.stopPropagation(); steer(+b.dataset.k); });
    c.on(window, "pointerdown", e => { if (!e.target.closest("button")) steer(e.clientX < c.W() / 2 ? -1 : 1); }); c.on(window, "keydown", e => { if (e.key === "ArrowLeft") steer(-1); if (e.key === "ArrowRight") steer(1); });
    return {update(dt, t) {
      hurt = Math.max(0, hurt - dt); const v = hurt ? 6 : 17; z -= v * dt; c.add(Math.round(v * dt * .5)); lx += (L[lane] - lx) * Math.min(1, dt * 10);
      camera.position.set(lx, 1.6, z); camera.rotation.set(-.06, 0, hurt ? Math.sin(t / 30) * .05 : 0); road.position.z = grass.position.z = z - 150;
      sp -= dt; if (sp <= 0) { sp = .9; const j = Math.floor(Math.random() * 3), m = Math.random() < .5 ? new T.Mesh(new T.ConeGeometry(.5, 1.2, 10), new T.MeshLambertMaterial({color: 0xff7a1a})) : box(T, 1.6, 1.2, 1.2, 0x5577ff); m.position.set(L[j], .6, z - 60); scene.add(m); obs.push({m, j}); }
      const near = obs.find(o => o.m.position.z < z && o.m.position.z > z - 18 && o.j === lane); c.banner(near ? "⚠️ 감지! 차선을 바꿔요" : "📡 센서 정상"); scr.color.setHex(near ? (Math.floor(t / 150) % 2 ? 0xff2a2a : 0x551111) : 0x0a5a3a);
      deco.forEach(o => { if (o.position.z > z + 8) o.position.z -= 120; }); lines.forEach(o => { if (o.position.z > z + 3) o.position.z -= 200; }); cp.userData.wheel.rotation.z = (L[lane] - lx) * .6;
      obs = obs.filter(o => { if (o.m.position.z > z + 2) { scene.remove(o.m); return false; } if (Math.abs(o.m.position.z - z) < 1 && o.j === lane && !hurt) { hurt = 1; c.add(-30); c.toast("💥 쿵! 센서를 잘 봐요", false); } return true; });
    }};
  }},

  // ☂️ 귀환 캡슐: 알맞은 높이에서 낙하산, 바다 착수 지점으로
  chute: {name: "귀환 캡슐 착수", icon: "☂️", view: "3D", bg: "sea", how: "캡슐이 떨어져요! <b>◀ ▶</b>로 바다의 <b>착수 지점(🎯)</b> 위로 움직이고, 높이 계기가 <b>초록색일 때 ☂️ 낙하산</b>을 펴요. 너무 빨리 펴면 바람에 밀리고, 늦으면 쿵!", start(c) {
    const {T, scene, camera} = c; M.sky(T, scene, "#4fa8ff", "#d8eeff", [30, 160]);
    for (let i = 0; i < 16; i++) { const cl = M.cloud(T, 2 + Math.random() * 2); cl.position.set((Math.random() - .5) * 60, 15 + Math.random() * 50, -10 - Math.random() * 30); scene.add(cl); }
    const sea = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshLambertMaterial({color: 0x1b6fc2})); sea.rotation.x = -Math.PI / 2; scene.add(sea);
    const tgt = new T.Mesh(new T.RingGeometry(1.5, 2.2, 32), new T.MeshBasicMaterial({color: 0xff4655, side: T.DoubleSide})); tgt.rotation.x = -Math.PI / 2; tgt.position.y = .05; scene.add(tgt);
    const cap = M.capsule(T), chute = M.parachute(T), boat = M.ship(T); chute.visible = false; scene.add(cap, chute, boat);
    const buoys = []; for (let i = 0; i < 4; i++) { const b = new T.Mesh(new T.SphereGeometry(.3, 8, 6), new T.MeshLambertMaterial({color: 0xffcc33})); scene.add(b); buoys.push(b); }
    let x, y, vy, open, tx, mv = 0, state; sea.material.flatShading = true;
    const reset = () => { x = (Math.random() - .5) * 10; y = 60; vy = -14; open = false; tx = (Math.random() - .5) * 14; state = 0; tgt.position.x = tx; boat.position.set(tx + 9, 0, -16); boat.rotation.y = .6; buoys.forEach((b, i) => b.position.set(tx + Math.cos(i * 1.57) * 2.6, .1, Math.sin(i * 1.57) * 2.6)); };
    reset();
    const btns = pad(c, [["-1", "◀"], ["chute", "☂️"], ["1", "▶"]]);
    btns.forEach(b => { b.onpointerdown = e => { e.stopPropagation(); const k = b.dataset.k; if (k === "chute") { if (!open) { open = true; if (y > 30) { c.toast("너무 일찍 폈다! 바람에 밀린다", false); mv = (Math.random() - .5) * 6; } } } else mv = +k * 5; }; b.onpointerup = () => { if (b.dataset.k !== "chute") mv = 0; }; });
    return {update(dt) {
      if (state) { state -= dt; if (state <= 0) reset(); return; }
      vy = open ? Math.max(vy + 30 * dt, -3) : vy - 6 * dt; y += vy * dt; x += mv * dt;
      cap.position.set(x, y, 0); chute.visible = open; chute.position.set(x, y + 3, 0); chute.scale.setScalar(open ? Math.min(1, chute.scale.x + dt * 3) : .1);
      camera.position.set(x * .6, y + 6, 10); camera.lookAt(x, y - 4, 0);
      const zone = y < 30 && y > 8; c.banner(open ? "☂️ 천천히 내려가는 중…" : zone ? "🟢 지금 낙하산!" : y >= 30 ? "⬇ 높이가 아직 높아요" : "🔴 너무 낮아요!");
      if (y <= .6) { const dx = Math.abs(x - tx), soft = open; const pts = (soft ? 60 : 0) + (dx < 2.2 ? 60 : dx < 5 ? 25 : 0); c.add(pts); c.toast(soft ? (dx < 2.2 ? "🎯 정확한 착수!" : "🌊 착수 성공") : "💥 쿵! 낙하산이 늦었다", soft); state = 1.2; }
    }};
  }},

  // 🛰️ 궤도 유지: 탭으로 추진해 위성이 궤도 띠 안에 머물게
  orbit: {name: "인공위성 궤도 유지", icon: "🛰️", view: "3D", bg: "space", how: "위성이 지구를 돌아요. 지구 쪽으로 끌려 내려가면 <b>탭해서 추진</b>! <b>초록 궤도 띠 안</b>에 있는 동안 점수가 올라요.", start(c) {
    const {T, scene, camera} = c; sky(T, scene, 0x030616, [60, 300]);
    const earth = M.earth(T, 5); scene.add(earth); scene.add(M.starfield(T, 1500, 260)); scene.add(new T.DirectionalLight(0xffffff, 1.5));
    const band = new T.Mesh(new T.RingGeometry(8, 10, 64), new T.MeshBasicMaterial({color: 0x5cffb0, side: T.DoubleSide, transparent: true, opacity: .25})); scene.add(band);
    const sat = M.satellite(T); sat.scale.setScalar(.35); scene.add(sat); scene.add(new T.PointLight(0xffffff, 200, 0)); camera.position.set(0, 0, 26); camera.lookAt(0, 0, 0);
    let a = 0, r = 9, vr = 0, tk = 0;
    c.on(window, "pointerdown", e => { if (!e.target.closest("button")) vr = 3.2; }); c.on(window, "keydown", e => { if (e.code === "Space") vr = 3.2; });
    return {update(dt) {
      vr -= 2.6 * dt; r = Math.max(5.6, Math.min(13, r + vr * dt)); if (r === 13) vr = Math.min(0, vr); a += dt * (6 / r);
      sat.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); sat.rotation.z = a + Math.PI / 2; earth.rotation.y += dt * .2;
      const ok = r > 8 && r < 10; band.material.opacity = ok ? .45 : .2; if (ok && (tk += dt) > .3) { tk = 0; c.add(3); }
      if (r <= 5.6) { c.add(-30); c.toast("🔥 대기권에 떨어질 뻔! 다시 띄워요", false); r = 9; vr = 0; }
      c.banner(ok ? "🟢 궤도 유지 중!" : r <= 8 ? "⬇ 너무 낮아요 — 탭!" : "⬆ 너무 높아요");
    }};
  }},
};
