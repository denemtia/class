// 테크 파티 3D(1인칭) 미니게임. ctx에 T(three), scene, camera, renderer가 더해진다.
import {pick, shuffle, VEH, VCAT, COMM, DATA, MCQ, FLOW} from "./qs.js";
import {sky, tree, building, cloud, cone, cockpit} from "./models.js";

// 글자 판(스프라이트)
export function label(T, txt, {bg = "#ffffffee", fg = "#111", w = 3, h = .9, font = 64} = {}) {
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = Math.round(512 * h / w); const g = cv.getContext("2d");
  g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, cv.width - 8, cv.height - 8, 30); g.fill();
  g.fillStyle = fg; g.font = `bold ${font}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, cv.width / 2, cv.height / 2, cv.width - 30);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({map: tex, depthWrite: false})); s.scale.set(w, h, 1); return s;
}
const steerUI = (c, dirs) => { c.ui.innerHTML = `<div class="pad3">${dirs.map(([k, t]) => `<button type="button" data-k="${k}">${t}</button>`).join("")}</div>`; };
const lanes3 = [-2.4, 0, 2.4];

export const G3D = {
  // 🏎️ 1인칭 카트: 다가오는 관문 세 개 중 맞는 차선으로
  kart: {name: "1인칭 카트 레이스", icon: "🏎️", view: "3D", bg: "kart", how: "<b>◀ ▶</b>(또는 화면 좌우 탭·밀기)로 차선을 바꿔요. 위에 나온 탈것이 다니는 곳의 <b>관문</b>으로 통과하면 부스터!", start(c) {
    const {T, scene, camera} = c; sky(T, scene, "#5ec8ff", "#d8f2ff", [30, 120]);
    const road = new T.Mesh(new T.PlaneGeometry(9, 400), new T.MeshLambertMaterial({color: 0x3b3f4a})); road.rotation.x = -Math.PI / 2; road.position.z = -190; scene.add(road);
    const grass = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshLambertMaterial({color: 0x4fb547})); grass.rotation.x = -Math.PI / 2; grass.position.set(0, -.01, -190); scene.add(grass);
    const stripes = []; for (let i = 0; i < 40; i++) for (const x of [-1.2, 1.2]) { const m = new T.Mesh(new T.PlaneGeometry(.15, 2), new T.MeshBasicMaterial({color: 0xffffff})); m.rotation.x = -Math.PI / 2; m.position.set(x, .01, -i * 10); scene.add(m); stripes.push(m); }
    const deco = []; for (let i = 0; i < 30; i++) { const side = i % 2 ? -1 : 1, m = i % 3 ? tree(T, 1 + Math.random() * .8) : building(T, 6 + Math.random() * 12, new T.Color().setHSL(.6 + Math.random() * .2, .35, .55).getHex()); m.position.set(side * (7 + Math.random() * 10), 0, -i * 13); scene.add(m); deco.push(m); }
    for (let i = 0; i < 20; i++) { const m = cone(T); m.position.set((i % 2 ? -1 : 1) * 4.9, 0, -i * 20); scene.add(m); deco.push(m); }
    const cp = cockpit(T, camera, scene, "kart"), kart = {position: {set() {}}};
    let z = 0, lane = 1, lx = 0, speed = 14, boost = 0, spin = 0, gate = null;
    const mk = () => { const v = pick(VEH), cats = shuffle([v.c, ...shuffle(VCAT.filter(x => x !== v.c)).slice(0, 2)]), gz = z - 55, grp = new T.Group();
      cats.forEach((cat, j) => { const a = new T.Mesh(new T.BoxGeometry(2.2, .3, .3), new T.MeshLambertMaterial({color: [0xff5b8a, 0x5b8dff, 0xffb23d][j]})); a.position.set(lanes3[j], 3, 0);
        const l = label(T, cat, {w: 2.2, h: 1}); l.position.set(lanes3[j], 2.1, 0); grp.add(a, l);
        for (const s of [-1, 1]) { const p = new T.Mesh(new T.BoxGeometry(.2, 3, .2), new T.MeshLambertMaterial({color: 0xffffff})); p.position.set(lanes3[j] + s * 1.05, 1.5, 0); grp.add(p); } });
      grp.position.z = gz; scene.add(grp); gate = {z: gz, ans: cats.indexOf(v.c), v, grp}; c.banner(`${v.e} ${v.n} → 어디로 다닐까?`); };
    const steer = d => { if (!spin) lane = Math.max(0, Math.min(2, lane + d)); };
    steerUI(c, [["-1", "◀"], ["1", "▶"]]); c.ui.querySelectorAll("[data-k]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); steer(+b.dataset.k); });
    c.on(window, "pointerdown", e => { if (!e.target.closest("button")) steer(e.clientX < c.W() / 2 ? -1 : 1); }); c.on(window, "keydown", e => { if (e.key === "ArrowLeft") steer(-1); if (e.key === "ArrowRight") steer(1); });
    mk();
    return {update(dt, t) {
      boost = Math.max(0, boost - dt); spin = Math.max(0, spin - dt);
      const sp = spin ? 6 : boost ? 26 : speed; z -= sp * dt; c.add(Math.round(sp * dt * .4)); lx += (lanes3[lane] - lx) * Math.min(1, dt * 10);
      camera.position.set(lx, 1.9 + Math.sin(t / 90) * .03, z + 1.2); camera.rotation.set(-.12, 0, (lanes3[lane] - lx) * -.05 + (spin ? Math.sin(t / 40) * .2 : 0)); cp.userData.wheel.rotation.z = (lanes3[lane] - lx) * .5 + (spin ? Math.sin(t / 30) : 0);
      stripes.forEach(s => { if (s.position.z > z + 5) s.position.z -= 400; }); deco.forEach(d => { if (d.position.z > z + 10) d.position.z -= 390; });
      road.position.z = z - 190; grass.position.z = z - 190;
      if (gate && z < gate.z) { const ok = lane === gate.ans; if (ok) { boost = 1.5; c.add(120); c.toast(`🚀 부스터! ${gate.v.n} = ${gate.v.c}`, true); } else { spin = 1; c.toast(`💫 ${gate.v.n}은(는) ${gate.v.c}`, false); }
        scene.remove(gate.grp); gate = null; setTimeout(mk, 400); }
    }};
  }},

  // 🛸 1인칭 드론 링: 네 개의 링 중 정답 링으로 비행
  drone: {name: "1인칭 드론 링 통과", icon: "🛸", view: "3D", bg: "run", how: "<b>⬆⬇⬅➡</b>(또는 화면을 끌어서)로 드론을 움직여요. 질문의 <b>정답이 적힌 링</b>으로 통과!", start(c) {
    const {T, scene, camera} = c; sky(T, scene, "#4fb6ff", "#e2f6ff", [20, 90]); const cp = cockpit(T, camera, scene, "drone");
    const clouds = []; for (let i = 0; i < 40; i++) { const m = cloud(T, .8 + Math.random() * 1.6); m.position.set((Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 14), (Math.random() - .5) * 20, -Math.random() * 100); scene.add(m); clouds.push(m); }
    const P = [[-2, 1.5], [2, 1.5], [-2, -1.5], [2, -1.5]]; let z = 0, px = 0, py = 0, tx = 0, ty = 0, rings = null;
    const mk = () => { const q = pick(MCQ), grp = new T.Group(), rz = z - 32;
      const list = shuffle([q.opts[0], ...shuffle(q.opts.slice(1)), pick(["모름", "글쎄", "패스"])]).slice(0, 4);
      list.forEach((o, j) => { const r = new T.Mesh(new T.TorusGeometry(1.3, .12, 8, 24), new T.MeshLambertMaterial({color: [0xff5b8a, 0x5b8dff, 0xffb23d, 0x6bdc5a][j]})); r.position.set(P[j][0], P[j][1], 0);
        const l = label(T, o, {w: 2.4, h: .8, font: 72}); l.position.set(P[j][0], P[j][1], .05); grp.add(r, l); });
      grp.position.z = rz; scene.add(grp); rings = {z: rz, ans: list.indexOf(q.opts[0]), grp, q}; c.banner(`❓ ${q.q}`); };
    steerUI(c, [["U", "⬆"], ["L", "⬅"], ["R", "➡"], ["D", "⬇"]]);
    const mv = k => { if (k === "U") ty = 1.5; if (k === "D") ty = -1.5; if (k === "L") tx = -2; if (k === "R") tx = 2; };
    c.ui.querySelectorAll("[data-k]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); mv(b.dataset.k); });
    c.on(window, "keydown", e => mv({ArrowUp: "U", ArrowDown: "D", ArrowLeft: "L", ArrowRight: "R"}[e.key]));
    c.on(window, "pointermove", e => { if (e.buttons && !e.target.closest("button")) { tx = (e.clientX / c.W() - .5) * 5; ty = -(e.clientY / c.H() - .5) * 4; } });
    mk();
    return {update(dt, t) {
      z -= 9 * dt; px += (tx - px) * Math.min(1, dt * 5); py += (ty - py) * Math.min(1, dt * 5);
      camera.position.set(px, py, z); camera.rotation.set(-(ty - py) * .1, 0, -(tx - px) * .12); cp.userData.props.forEach(p => p.rotation.y += dt * 40);
      clouds.forEach(m => { if (m.position.z > z + 5) m.position.z -= 100; });
      if (rings && z < rings.z) { const j = P.findIndex(([x, y]) => Math.hypot(px - x, py - y) < 1.4), ok = j === rings.ans;
        c.add(ok ? 120 : 0); c.toast(ok ? "✨ 정답 링 통과!" : `❌ 정답: ${rings.q.opts[0]}`, ok); scene.remove(rings.grp); rings = null; setTimeout(mk, 300); }
    }};
  }},

  // 🎯 1인칭 네온 사격장: 미션에 맞는 표적만
  shoot: {name: "네온 사격장", icon: "🎯", view: "3D", bg: "shoot", how: "위에 나온 <b>미션에 맞는 표적만</b> 탭해서 맞혀요. 틀린 표적은 점수가 깎여요. 15초마다 미션이 바뀌어요.", start(c) {
    const {T, scene, camera, renderer} = c; scene.background = new T.Color(0x0b1020); scene.fog = new T.Fog(0x0b1020, 10, 40);
    scene.add(new T.AmbientLight(0xffffff, 1.2)); const pl = new T.PointLight(0xff4655, 30, 30); pl.position.set(0, 4, -4); scene.add(pl);
    const floor = new T.GridHelper(40, 40, 0xff4655, 0x224455); floor.position.y = -1.6; scene.add(floor);
    for (const x of [-7, 7]) { const w = new T.Mesh(new T.BoxGeometry(.3, 6, 40), new T.MeshLambertMaterial({color: 0x1c2b3a})); w.position.set(x, 1, -15); scene.add(w); }
    camera.position.set(0, 0, 4); camera.rotation.set(0, 0, 0); scene.add(camera);
    const gun = new T.Group(), gm = c => new T.MeshLambertMaterial({color: c, flatShading: true}); gun.add(new T.Mesh(new T.BoxGeometry(.22, .22, .7), gm(0x2a2f3a)));
    const barrel = new T.Mesh(new T.CylinderGeometry(.05, .05, .5, 10), gm(0x9aa3b5)); barrel.rotation.x = Math.PI / 2; barrel.position.z = -.5; gun.add(barrel);
    const glow = new T.Mesh(new T.BoxGeometry(.24, .05, .5), new T.MeshBasicMaterial({color: 0xff4655})); glow.position.y = .1; gun.add(glow);
    const grip = new T.Mesh(new T.BoxGeometry(.14, .3, .16), gm(0x1a1d24)); grip.position.set(0, -.2, .2); grip.rotation.x = .3; gun.add(grip);
    gun.scale.setScalar(.55); gun.position.set(.42, -.36, -.9); camera.add(gun); let kick = 0;
    const flash = new T.Mesh(new T.SphereGeometry(.08, 8, 6), new T.MeshBasicMaterial({color: 0xffee88})); flash.position.set(.42, -.36, -1.25); flash.visible = false; camera.add(flash);
    const missions = shuffle([
      {q: "📶 무선 통신만!", pool: COMM.map(x => [`${x.e} ${x.n}`, x.c === "무선"])},
      {q: "🚢 해상 수송만!", pool: VEH.map(x => [`${x.e} ${x.n}`, x.c === "해상"])},
      {q: "📋 ‘정보’만!", pool: DATA.map(x => [x.t, x.c === "정보"])},
      {q: "✈️ 항공 수송만!", pool: VEH.map(x => [`${x.e} ${x.n}`, x.c === "항공"])},
      {q: "📥 받는 장치(수신)만!", pool: FLOW.map(x => [`${x.e} ${x.n}`, x.c === "수신"])},
    ]);
    let el = 0, spawn = 0, targets = [], mi = -1; const ray = new T.Raycaster(), v2 = new T.Vector2();
    c.on(renderer.domElement, "pointerdown", e => { const r = renderer.domElement.getBoundingClientRect(); v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, camera);
      kick = .15; const hit = ray.intersectObjects(targets.map(o => o.disc))[0]; if (!hit) return; const o = targets.find(x => x.disc === hit.object); if (!o || o.dead) return; o.dead = true;
      if (o.good) { c.add(50); c.toast("+50", true); } else { c.add(-30); c.toast(`−30 (${o.txt})`, false); } scene.remove(o.grp); });
    return {update(dt) {
      kick = Math.max(0, kick - dt); gun.position.z = -.9 + kick * .5; gun.rotation.x = kick * 1.5; flash.visible = kick > .1;
      el += dt; const m = Math.floor(el / 15) % missions.length; if (m !== mi) { mi = m; c.banner(`🎯 ${missions[m].q}`); targets.forEach(o => scene.remove(o.grp)); targets = []; }
      spawn -= dt; if (spawn <= 0) { spawn = .8; const pool = missions[m].pool, goods = pool.filter(p => p[1]), bads = pool.filter(p => !p[1]), [txt, good] = Math.random() < .55 ? pick(goods) : pick(bads);
        const grp = new T.Group(), disc = new T.Mesh(new T.CircleGeometry(1, 28), new T.MeshBasicMaterial({color: 0xff4655})), ring = new T.Mesh(new T.RingGeometry(.55, .75, 28), new T.MeshBasicMaterial({color: 0xffffff}));
        ring.position.z = .01; const l = label(T, txt, {w: 3.2, h: .9, bg: "#0f1923ee", fg: "#fff", font: 70}); l.position.set(0, -1.5, .02); grp.add(disc, ring, l);
        grp.position.set((Math.random() - .5) * 8, (Math.random() - .2) * 3, -4 - Math.random() * 6); grp.scale.setScalar(.01); scene.add(grp); targets.push({grp, disc, good, txt, life: 3.2, dead: false}); }
      targets.forEach(o => { o.life -= dt; const s = Math.min(1, (3.2 - o.life) * 5) * (o.life < .3 ? o.life / .3 : 1); o.grp.scale.setScalar(Math.max(.01, s)); o.grp.lookAt(camera.position); if (o.life <= 0) scene.remove(o.grp); });
      targets = targets.filter(o => o.life > 0 && !o.dead);
    }};
  }},
};
