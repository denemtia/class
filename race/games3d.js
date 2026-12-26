// 기술 파티 3D(1인칭) 미니게임. ctx에 T(three), scene, camera, renderer가 더해진다.
import {pick, shuffle, VEH, VCAT, COMM, DATA, MCQ, FLOW} from "./qs.js";
import {sky, tree, building, cloud, cone, cockpit, backdrop, overlay} from "./models.js";
import {COLORS, sfx} from "./core.js";
import {asset} from "./assets.js";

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
  // 🧱 블록 오비 런: 위에서 내려다보는 3인칭. 블록은 피하고 허들은 점프, 문 앞에서 문제가 나오면 정답 문으로
  run: {name: "블록 오비 런", icon: "🧱", view: "3D", bg: "run", how: "위에서 내려다보며 달려요! <b>◀ ▶</b>로 줄을 바꿔 주황 블록을 피하고, <b>⬆ 점프</b>로 낮은 허들을 넘어요. <b>문 앞</b>에 가면 문제가 나와요 — <b>정답이 적힌 문</b>으로 들어가면 문이 부서져요!", start(c) {
    const {T, scene, camera} = c; sky(T, scene, "#5ec8ff", "#d8f2ff", [34, 90]);
    const mat = (col, o) => new T.MeshLambertMaterial({color: col, flatShading: true, ...o}), box = (w, h, d, col) => new T.Mesh(new T.BoxGeometry(w, h, d), mat(col));
    // 길: 체크무늬 블록 길(2칸 단위로만 옮겨서 무늬가 미끄러지지 않게)
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const cg = cv.getContext("2d"); cg.fillStyle = "#7fd36b"; cg.fillRect(0, 0, 64, 64); cg.fillStyle = "#63bf52"; cg.fillRect(0, 0, 32, 32); cg.fillRect(32, 32, 32, 32);
    const tex = new T.CanvasTexture(cv); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(1.5, 40); tex.magFilter = T.NearestFilter; tex.colorSpace = T.SRGBColorSpace;
    const path = new T.Mesh(new T.PlaneGeometry(7.5, 200), new T.MeshLambertMaterial({map: tex})); path.rotation.x = -Math.PI / 2; scene.add(path);
    const edge = [-1, 1].map(s => { const m = box(.5, .6, 200, 0x8a5a2e); m.position.set(s * 4, -.1, 0); scene.add(m); return m; });
    const sea = new T.Mesh(new T.PlaneGeometry(300, 300), mat(0x3ccfff)); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.2; scene.add(sea);
    const deco = []; for (let i = 0; i < 26; i++) { const m = i % 3 ? tree(T, 1 + Math.random()) : box(2, 1 + Math.random() * 3, 2, [0xffd93d, 0x4d8dff, 0xff5b8a, 0xff8a1f][i % 4]); m.position.set((i % 2 ? -1 : 1) * (6.5 + Math.random() * 7), m.isGroup ? -1 : 0, -i * 7); scene.add(m); deco.push(m); }
    // 내 캐릭터(블록 사람)
    const col = new T.Color(COLORS[(c.ava?.c || 0) % COLORS.length]).getHex(), me = new T.Group(), body = box(.9, .8, .6, col), head = box(.8, .7, .7, 0xffe0bd), legL = box(.3, .5, .3, 0x2b3a67), legR = legL.clone();
    body.position.y = .9; head.position.y = 1.65; legL.position.set(-.22, .25, 0); legR.position.set(.22, .25, 0); const cap = box(.84, .2, .74, col); cap.position.y = 2.05; const prim = new T.Group(); prim.add(body, head, legL, legR, cap); let mixer = null, walk = null;
    me.add(asset(T, "platformer/character", {size: 2, rotY: Math.PI, fallback: prim, onLoad: (m, g) => { mixer = new T.AnimationMixer(m); const clip = g.animations.find(a => a.name === "walk"); if (clip) { walk = mixer.clipAction(clip); walk.play(); } }})); scene.add(me);
    for (let i = 0; i < 8; i++) { const cl = cloud(T, 1.5 + Math.random()); cl.position.set((i % 2 ? -1 : 1) * (9 + Math.random() * 8), 1 + Math.random() * 3, -i * 22); scene.add(cl); deco.push(cl); }
    const shadow = new T.Mesh(new T.CircleGeometry(.55, 16), new T.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: .25})); shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
    const SEE = 20; let passed = 0, d = 0, lane = 1, lx = 0, y = 0, vy = 0, stun = 0, slow = 0, gave = 0, items = [], gate = null, genTo = 12;
    const mkGate = z => { const q = pick(MCQ), opts = shuffle(q.opts), grp = new T.Group(), doors = [], tags = [];
      for (const x of [-3.7, -1.2, 1.2, 3.7]) { const p = box(.4, 3.2, .5, 0xffffff); p.position.set(x, 1.6, 0); grp.add(p); }
      const top = box(7.8, .5, .5, 0x5b6cff); top.position.y = 3.2; grp.add(top);
      opts.forEach((o, j) => { const dr = box(2.05, 2.9, .25, [0xff5b8a, 0x4d8dff, 0xffb23d][j]); dr.position.set(lanes3[j], 1.45, 0); const knob = box(.2, .2, .2, 0xffffff); knob.position.set(.7, 0, .2); dr.add(knob);
        const tag = label(T, o, {w: 2.35, h: 1, font: 70}); tag.position.set(lanes3[j], 4.2, .4); tag.visible = false; grp.add(dr, tag); doors.push(dr); tags.push(tag);
        // 위에서 내려다보니까 답은 문 앞 바닥에도 크게 적는다
        const fc = document.createElement("canvas"); fc.width = fc.height = 256; const fg = fc.getContext("2d"); fg.fillStyle = ["#ff5b8a", "#4d8dff", "#ffb23d"][j]; fg.beginPath(); fg.roundRect(6, 6, 244, 244, 28); fg.fill(); fg.strokeStyle = "#fff"; fg.lineWidth = 10; fg.stroke();
        const lines = o.length > 6 ? [o.slice(0, Math.ceil(o.length / 2)), o.slice(Math.ceil(o.length / 2))] : [o]; fg.fillStyle = "#fff"; fg.textAlign = "center"; fg.textBaseline = "middle"; fg.font = `bold ${o.length > 6 ? 46 : o.length > 3 ? 58 : 80}px sans-serif`; lines.forEach((ln, k) => fg.fillText(ln.trim(), 128, 128 + (k - (lines.length - 1) / 2) * 62, 232));
        const ft = new T.CanvasTexture(fc); ft.colorSpace = T.SRGBColorSpace; const mat2 = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), new T.MeshBasicMaterial({map: ft})); mat2.rotation.x = -Math.PI / 2; mat2.position.set(lanes3[j], .03, 2.4); mat2.visible = false; grp.add(mat2); tags.push(mat2); });
      grp.position.z = -z; scene.add(grp); return {z, q, ans: opts.indexOf(q.opts[0]), grp, doors, tags, shown: false, wrong: 0}; };
    const course = (from, to) => { for (let z = from; z < to; z += 7 + Math.random() * 3) { if (Math.random() < .4) { const m = new T.Group(); for (let k = 0; k < 10; k++) { const seg = new T.Mesh(new T.BoxGeometry(.74, .7, .35), new T.MeshBasicMaterial({color: k % 2 ? 0x111111 : 0xffd400})); seg.position.set(-3.33 + k * .74, .55, 0); m.add(seg); }
          for (const px of [-3.8, 3.8]) { const post = box(.3, 1.5, .3, 0xff4655); post.position.set(px, .75, 0); const lampB = new T.Mesh(new T.SphereGeometry(.25, 8, 6), new T.MeshBasicMaterial({color: 0xff2a2a})); lampB.position.set(px, 1.65, 0); m.add(post, lampB); }
          const warn = label(T, "⬆ 점프!", {w: 2.6, h: .8, bg: "#ffd400ee", fg: "#111", font: 70}); warn.position.set(0, 2.1, 0); m.add(warn); m.position.set(0, 0, -z); scene.add(m); items.push({z, m, hurdle: true}); }
        else { const free = Math.floor(Math.random() * 3); for (let j = 0; j < 3; j++) if (j !== free && Math.random() < .7) { const m = asset(T, "platformer/brick", {size: 2, fallback: box(1.9, 1.9, 1.9, 0xff8a1f)}); m.position.set(lanes3[j], 0, -z); scene.add(m); items.push({z, m, lane: j}); }
          const cm = asset(T, "platformer/coin", {size: .9}); cm.position.set(lanes3[free], .5, -z); scene.add(cm); items.push({z, m: cm, lane: free, coin: true}); } } };
    const nextGate = from => { const z = from + 44; course(from + 9, z - SEE - 2); gate = mkGate(z); };
    nextGate(0); c.banner("🏃 블록은 피하고, 허들은 점프!");
    const steer = k => { if (!stun) lane = Math.max(0, Math.min(2, lane + k)); }, jump = () => { if (y <= .001 && !stun) { vy = 8.5; sfx("tap"); } };
    steerUI(c, [["-1", "◀"], ["j", "⬆"], ["1", "▶"]]); c.ui.querySelectorAll("[data-k]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); b.dataset.k === "j" ? jump() : steer(+b.dataset.k); });
    c.on(window, "pointerdown", e => { if (e.target.closest("button")) return; const f = e.clientX / c.W(); f < .33 ? steer(-1) : f > .67 ? steer(1) : jump(); });
    c.on(window, "keydown", e => { if (e.key === "ArrowLeft") steer(-1); if (e.key === "ArrowRight") steer(1); if (e.code === "Space" || e.key === "ArrowUp") jump(); });
    return {update(dt, t) {
      stun = Math.max(0, stun - dt); slow = Math.max(0, slow - dt);
      const near = gate.z - d < SEE; if (near && !gate.shown) { gate.shown = true; gate.tags.forEach(s => s.visible = true); c.banner(`🚪 ${gate.q.q}`); sfx("tap"); }
      const fast = Math.min(7, passed * 1.2), sp = stun ? 0 : slow ? 3.5 : near ? 5.5 + fast * .35 : 9 + fast, d0 = d; // 문을 통과할수록 점점 빨라진다 d += sp * dt; lx += (lanes3[lane] - lx) * Math.min(1, dt * 12);
      vy -= 20 * dt; y = Math.max(0, y + vy * dt); if (!y) vy = 0;
      // 문: 정답 줄이면 부수고 통과, 아니면 튕겨 나옴
      if (d > gate.z - .7) { if (lane === gate.ans) { passed++; c.add((gate.wrong ? 50 : 100) + passed * 10); c.toast(passed > 1 ? `💥 정답! 속도 UP ×${passed}` : "💥 정답! 문 부수기", true); const g0 = gate; g0.doors[g0.ans].visible = false; setTimeout(() => scene.remove(g0.grp), 1500); c.banner("🏃 블록은 피하고, 허들은 점프!"); nextGate(g0.z); }
        else { const dr = gate.doors[lane]; dr.material.color.setHex(0x555555); gate.wrong++; d = gate.z - 4.5; stun = .5; c.toast("쿵! 틀린 문 — 다른 문으로!", false); } }
      for (const o of items) { if (o.coin) { o.m.rotation.y += dt * 4; if (!o.hit && Math.abs(o.z - d) < .8 && Math.abs(lanes3[o.lane] - lx) < 1.1) { o.hit = true; o.m.visible = false; c.add(10); sfx("take"); } continue; }
        if (o.hit || Math.abs(o.z - d) > .8) continue; if (o.hurdle ? y < .8 : Math.abs(lanes3[o.lane] - lx) < 1.3 && y < 1.7) { o.hit = true; slow = .9; c.add(-5); c.toast(o.hurdle ? "앗! 허들에 걸림 — ⬆ 점프" : "앗! 블록에 쿵 — ◀ ▶", false); o.m.material ? o.m.material.color.setHex(0x777777) : (o.m.rotation.z = .5); } }
      items = items.filter(o => { if (o.z < d - 8) { scene.remove(o.m); return false; } return true; });
      gave += d - d0; if (gave >= 2) { c.add(2); gave -= 2; }
      // 그리기
      const run = sp ? Math.sin(t / 60) : 0; if (mixer) mixer.update(sp ? dt * (sp / 5) : 0); me.position.set(lx, y, -d); me.rotation.z = slow ? Math.sin(t / 50) * .25 : 0; legL.position.z = run * .25; legR.position.z = -run * .25; shadow.position.set(lx, .02, -d); shadow.scale.setScalar(1 - y * .25);
      camera.position.set(lx * .45, 10.5, -d + 7); camera.lookAt(lx * .45, 0, -d - 6.5);
      const snap = -Math.floor(d / 5) * 5 - 80; path.position.z = snap; edge.forEach(e => e.position.z = snap); sea.position.z = -d - 100; deco.forEach(o => { if (o.position.z > -d + 12) o.position.z -= 182; });
    }};
  }},

  // 🏎️ 스피드 카트: 노을 진 네온 도시 고속도로. 연속으로 맞출수록 점점 빨라진다
  kart: {name: "스피드 카트 레이스", icon: "🏎️", view: "3D", bg: "kart", how: "<b>◀ ▶</b>로 차선을 바꿔 위에 나온 탈것이 다니는 곳의 <b>관문</b>으로 통과해요. <b>연속으로 맞출수록 🔥 점점 빨라지고</b> 점수도 커져요! 틀리면 속도가 처음으로 돌아가요.", start(c) {
    const {T, scene, camera} = c; sky(T, scene, "#241a6b", "#ff8a5c", [45, 170]);
    const basic = (col, o) => new T.MeshBasicMaterial({color: col, ...o}), lam = col => new T.MeshLambertMaterial({color: col, flatShading: true}), bx = (w, h, d, m) => new T.Mesh(new T.BoxGeometry(w, h, d), m);
    const flat = (w, l, m, y) => { const p = new T.Mesh(new T.PlaneGeometry(w, l), m); p.rotation.x = -Math.PI / 2; p.position.y = y; scene.add(p); return p; };
    const follow = [flat(400, 400, lam(0x2a2350), -.02), flat(9.6, 400, lam(0x23252e), 0)];
    for (const s of [-1, 1]) { const neon = bx(.18, .06, 400, basic(s < 0 ? 0xff3df0 : 0x2ee6ff)); neon.position.set(s * 4.7, .04, 0); const rail = bx(.15, .5, 400, lam(0xc9ced8)); rail.position.set(s * 5.3, .45, 0); scene.add(neon, rail); follow.push(neon, rail); }
    const sun = new T.Mesh(new T.CircleGeometry(26, 40), basic(0xffd36b, {fog: false})); sun.position.set(0, 14, -168); scene.add(sun);
    const stripes = []; for (let i = 0; i < 40; i++) for (const x of [-1.2, 1.2]) { const m = flat(.16, 2.4, basic(0xffffff), .01); m.position.set(x, .01, -i * 10); stripes.push(m); }
    // 길가: 불 켜진 빌딩 · 가로등 · 전광판 · 네온 아치
    const deco = [], put = (m, x, z) => { m.position.set(x, 0, z); scene.add(m); deco.push(m); };
    for (let i = 0; i < 24; i++) put(building(T, 8 + Math.random() * 22, new T.Color().setHSL(.62 + Math.random() * .2, .45, .32).getHex()), (i % 2 ? -1 : 1) * (9 + Math.random() * 12), -i * 16);
    const glowM = basic(0xfff2a8), poleM = lam(0x555b6e);
    for (let i = 0; i < 14; i++) { const s = i % 2 ? -1 : 1, g = new T.Group(), pole = bx(.14, 5, .14, poleM), arm = bx(1.6, .1, .1, poleM), bulb = new T.Mesh(new T.SphereGeometry(.28, 8, 6), glowM); pole.position.y = 2.5; arm.position.set(-s * .8, 5, 0); bulb.position.set(-s * 1.5, 4.9, 0); g.add(pole, arm, bulb); put(g, s * 5.9, -i * 28 - 6); }
    [["🚀", "SPEED UP", "#ff3df0"], ["📡", "5G 통신", "#2ee6ff"], ["⚡", "전기차 충전", "#5cffb0"], ["🛰️", "GPS 안내", "#ffd93d"], ["🚄", "KTX 300", "#ff8a5c"], ["🎉", "기술 파티", "#b46bff"]].forEach(([e, tx, col], i) => {
      const cv = document.createElement("canvas"); cv.width = 256; cv.height = 128; const g = cv.getContext("2d"); g.fillStyle = "#0b0d2a"; g.fillRect(0, 0, 256, 128); g.strokeStyle = col; g.lineWidth = 8; g.strokeRect(6, 6, 244, 116); g.textAlign = "center"; g.textBaseline = "middle"; g.font = "54px sans-serif"; g.fillText(e, 128, 44); g.fillStyle = col; g.font = "bold 34px sans-serif"; g.fillText(tx, 128, 96, 230);
      const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace; const s = i % 2 ? -1 : 1, grp = new T.Group(), board = bx(6, 3, .2, basic(0xffffff, {map: tex})), post = bx(.3, 5, .3, poleM); board.position.y = 6.5; post.position.y = 2.5; grp.add(board, post); grp.rotation.y = s * -.35; put(grp, s * 9, -i * 65 - 30); });
    for (let i = 0; i < 3; i++) { const a = new T.Mesh(new T.TorusGeometry(6.4, .22, 6, 24, Math.PI), basic([0xff3df0, 0x2ee6ff, 0xffd93d][i])); put(a, 0, -i * 130 - 70); }
    const lines = []; for (let i = 0; i < 20; i++) { const m = bx(.04, .04, 5, basic(0xffffff, {transparent: true, opacity: 0})); m.position.set((Math.random() < .5 ? -1 : 1) * (2.5 + Math.random() * 5), .6 + Math.random() * 4, -Math.random() * 60); scene.add(m); lines.push(m); }
    // 길가 건물·숲·관람석(Kenney 모델)과 옆길을 달리는 차들 — 추월하면서 속도감이 난다
    ["city/building-small-a", "city/building-small-b", "city/building-small-c", "city/building-small-d", "city/building-garage", "racing/decoration-forest", "racing/decoration-tents", "city/grass-trees-tall"].forEach((n, i) => { for (let k = 0; k < 3; k++) { const s = (i + k) % 2 ? -1 : 1; put(asset(T, n, {size: n.includes("building") ? 9 : 8, rotY: s * -Math.PI / 2}), s * (11.5 + (k % 2) * 3), -(i * 3 + k) * 16 - 8); } });
    const traffic = ["racing/vehicle-truck-red", "racing/vehicle-truck-yellow", "racing/vehicle-truck-green", "racing/vehicle-truck-purple", "racing/vehicle-motorcycle", "racing/vehicle-truck-red"].map((n, i) => { const m = asset(T, n, {size: n.includes("motor") ? 2 : 3.4, rotY: Math.PI}); m.position.set((i % 2 ? -1 : 1) * 7.2, 0, -30 - i * 28); scene.add(m); return m; });
    for (const s of [-1, 1]) { const side = flat(2.6, 400, lam(0x2c2f3a), .0); side.position.x = s * 7.2; follow.push(side); }
    let z = 0, lane = 1, lx = 0, sp = 15, streak = 0, best = 0, boost = 0, spin = 0, gate = null, gave = 0;
    const want = () => 15 + Math.min(streak, 8) * 2.7;
    const mk = () => { const v = pick(VEH), cats = shuffle([v.c, ...shuffle(VCAT.filter(x => x !== v.c)).slice(0, 2)]), gz = z - Math.max(60, want() * 3.3), grp = new T.Group();
      cats.forEach((cat, j) => { const col = [0xff5b8a, 0x5b8dff, 0xffb23d][j], a = bx(2.3, .35, .3, basic(col)); a.position.set(lanes3[j], 3.6, 0);
        const l = label(T, cat, {w: 2.3, h: 1.25, font: 120, bg: "#0b0d2aee", fg: "#fff"}); l.position.set(lanes3[j], 2.75, 0); grp.add(a, l);
        for (const s of [-1, 1]) { const p = bx(.16, 3.6, .16, basic(col)); p.position.set(lanes3[j] + s * 1.1, 1.8, 0); grp.add(p); } });
      grp.position.z = gz; scene.add(grp); gate = {z: gz, ans: cats.indexOf(v.c), v, grp}; c.banner(`${v.e} ${v.n} → 어디로 다닐까?`); };
    const steer = d => { if (!spin) lane = Math.max(0, Math.min(2, lane + d)); };
    c.ui.innerHTML = `<img class="cockpit" src="img/cockpit-car.webp" alt=""><img class="swheel" src="img/wheel.webp" alt=""><div class="pad3 side"><button type="button" data-k="-1">◀</button><button type="button" data-k="1">▶</button></div><div class="speedo"><b id="sp-kmh">0</b><small>km/h</small><i id="sp-combo"></i></div>`;
    c.ui.querySelectorAll("[data-k]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); steer(+b.dataset.k); });
    c.on(window, "pointerdown", e => { if (!e.target.closest("button")) steer(e.clientX < c.W() / 2 ? -1 : 1); }); c.on(window, "keydown", e => { if (e.key === "ArrowLeft") steer(-1); if (e.key === "ArrowRight") steer(1); });
    const wheel = c.ui.querySelector(".swheel"), kmh = c.ui.querySelector("#sp-kmh"), combo = c.ui.querySelector("#sp-combo"); let uiT = 0;
    mk();
    return {update(dt, t) {
      boost = Math.max(0, boost - dt); spin = Math.max(0, spin - dt);
      const target = spin ? 7 : want() + (boost ? 6 : 0); sp += (target - sp) * Math.min(1, dt * (target > sp ? 1.6 : 5)); const dz = sp * dt; z -= dz;
      gave += dz; if (gave >= 10) { c.add(4 + streak); gave -= 10; } lx += (lanes3[lane] - lx) * Math.min(1, dt * 10);
      const fast = Math.max(0, Math.min(1, (sp - 17) / 18));
      camera.position.set(lx + (Math.random() - .5) * fast * .03, 1.9 + Math.sin(t / 90) * .03 + (Math.random() - .5) * fast * .03, z + 1.2); camera.rotation.set(-.2, 0, (lanes3[lane] - lx) * -.05 + (spin ? Math.sin(t / 40) * .2 : 0)); camera.fov = 70 + fast * 22; camera.updateProjectionMatrix();
      wheel.style.transform = `translateX(-50%) rotate(${(lanes3[lane] - lx) * -28 + (spin ? Math.sin(t / 30) * 60 : 0)}deg)`;
      traffic.forEach(m => { m.position.z -= 9 * dt; if (m.position.z > z + 8) m.position.z = z - 150 - Math.random() * 40; });
      stripes.forEach(s => { if (s.position.z > z + 5) s.position.z -= 400; }); deco.forEach(d => { if (d.position.z > z + 10) d.position.z -= 390; });
      follow.forEach(m => m.position.z = z - 190); sun.position.z = z - 168;
      lines.forEach(m => { m.material.opacity = fast * .7; m.position.z += sp * dt * .6; if (m.position.z > z + 2) m.position.z = z - 40 - Math.random() * 30; });
      uiT -= dt; if (uiT <= 0) { uiT = .15; kmh.textContent = Math.round(sp * 7); combo.textContent = streak > 1 ? `🔥 ${streak}연속` : ""; kmh.parentNode.classList.toggle("hot", streak >= 3); }
      if (gate && z < gate.z) { const ok = lane === gate.ans; if (ok) { streak++; best = Math.max(best, streak); boost = 1.2; c.add(80 + streak * 20); c.toast(streak > 1 ? `🔥 ${streak}연속! 속도 UP` : `🚀 부스터! ${gate.v.n} = ${gate.v.c}`, true); } else { streak = 0; spin = 1; c.toast(`💫 ${gate.v.n}은(는) ${gate.v.c} — 속도 초기화`, false); }
        scene.remove(gate.grp); gate = null; setTimeout(mk, 350); }
    }};
  }},

  // 🛸 1인칭 드론 링: 네 개의 링 중 정답 링으로 비행
  drone: {name: "레이싱 드론 게이트", icon: "🛸", view: "3D", bg: "run", how: "레이싱 드론을 조종해요! <b>⬆⬇⬅➡</b>(또는 화면을 끌어서)로 움직여 질문의 <b>정답이 적힌 게이트</b>를 통과해요. <b>연속으로 맞출수록 점점 빨라져요!</b>", start(c) {
    const {T, scene, camera} = c; sky(T, scene, "#3fa8ff", "#d6f0ff", [30, 130]);
    const gnd = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshLambertMaterial({color: 0x63bf52})); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -9; scene.add(gnd);
    const strip = new T.Mesh(new T.PlaneGeometry(9, 400), new T.MeshLambertMaterial({color: 0x3b3f4a})); strip.rotation.x = -Math.PI / 2; strip.position.y = -8.98; scene.add(strip);
    const land = []; ["racing/decoration-forest", "city/building-small-a", "racing/decoration-tents", "city/grass-trees-tall", "city/building-small-c", "racing/decoration-forest", "city/building-garage", "city/grass-trees"].forEach((n, i) => { for (let k = 0; k < 2; k++) { const sd = (i + k) % 2 ? -1 : 1, m = asset(T, n, {size: 10, rotY: sd * -Math.PI / 2}); m.position.set(sd * (9 + k * 12 + Math.random() * 4), -9, -(i * 2 + k) * 11); scene.add(m); land.push(m); } });
    for (let i = 0; i < 12; i++) for (const sd of [-1, 1]) { const pole = new T.Mesh(new T.BoxGeometry(.18, 9, .18), new T.MeshLambertMaterial({color: 0xffffff})), flag = new T.Mesh(new T.BoxGeometry(.05, .9, 1.6), new T.MeshBasicMaterial({color: i % 2 ? 0xff3df0 : 0x2ee6ff})), g = new T.Group(); pole.position.y = -4.5; flag.position.set(0, -.6, .8); g.add(pole, flag); g.position.set(sd * 5.2, 0, -i * 15); scene.add(g); land.push(g); }
    const mts = []; for (let i = 0; i < 7; i++) { const mt = new T.Mesh(new T.ConeGeometry(22 + Math.random() * 14, 30 + Math.random() * 22, 6), new T.MeshLambertMaterial({color: 0x8fb3d6, flatShading: true})); mt.position.set(-110 + i * 37, -9, -125); scene.add(mt); mts.push(mt); }
    let streak = 0, spd = 10;
    const clouds = []; for (let i = 0; i < 40; i++) { const m = cloud(T, .8 + Math.random() * 1.6); m.position.set((Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 14), (Math.random() - .5) * 20, -Math.random() * 100); scene.add(m); clouds.push(m); }
    const P = [[-2, 1.5], [2, 1.5], [-2, -1.5], [2, -1.5]]; let z = 0, px = 0, py = 0, tx = 0, ty = 0, rings = null;
    const mk = () => { const q = pick(MCQ), grp = new T.Group(), rz = z - Math.max(36, spd * 3.4);
      const list = shuffle([q.opts[0], ...shuffle(q.opts.slice(1)), pick(["모름", "글쎄", "패스"])]).slice(0, 4);
      list.forEach((o, j) => { const r = new T.Mesh(new T.TorusGeometry(1.3, .16, 8, 28), new T.MeshBasicMaterial({color: [0xff5b8a, 0x5b8dff, 0xffb23d, 0x6bdc5a][j]})); r.position.set(P[j][0], P[j][1], 0);
        const l = label(T, o, {w: 2.4, h: .8, font: 72}); l.position.set(P[j][0], P[j][1], .05); grp.add(r, l); });
      grp.position.z = rz; scene.add(grp); rings = {z: rz, ans: list.indexOf(q.opts[0]), grp, q}; c.banner(`❓ ${q.q}`); };
    steerUI(c, [["U", "⬆"], ["L", "⬅"], ["R", "➡"], ["D", "⬇"]]); c.ui.insertAdjacentHTML("afterbegin", `<img class="cockpit" src="img/cockpit-drone.webp" alt=""><div class="osd"><span>● REC</span><span id="osd-a">ALT 20m</span><span id="osd-s">64 km/h</span><span id="osd-c"></span><span>🔋 87%</span></div><div class="osdx">┼</div>`); const osdA = c.ui.querySelector("#osd-a"), osdS = c.ui.querySelector("#osd-s"), osdC = c.ui.querySelector("#osd-c"); let osdT = 0;
    const mv = k => { if (k === "U") ty = 1.5; if (k === "D") ty = -1.5; if (k === "L") tx = -2; if (k === "R") tx = 2; };
    c.ui.querySelectorAll("[data-k]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); mv(b.dataset.k); });
    c.on(window, "keydown", e => mv({ArrowUp: "U", ArrowDown: "D", ArrowLeft: "L", ArrowRight: "R"}[e.key]));
    c.on(window, "pointermove", e => { if (e.buttons && !e.target.closest("button")) { tx = (e.clientX / c.W() - .5) * 5; ty = -(e.clientY / c.H() - .5) * 4; } });
    mk();
    return {update(dt, t) {
      spd += (10 + Math.min(streak, 6) * 2 - spd) * Math.min(1, dt * 2); z -= spd * dt; px += (tx - px) * Math.min(1, dt * 5); py += (ty - py) * Math.min(1, dt * 5);
      camera.position.set(px, py, z); camera.rotation.set(-.1 - (ty - py) * .1, 0, -(tx - px) * .22); camera.fov = 72 + (spd - 10) * 1.5; camera.updateProjectionMatrix();
      gnd.position.z = strip.position.z = z - 150; land.forEach(m => { if (m.position.z > z + 8) m.position.z -= 180; }); mts.forEach(m => m.position.z = z - 125);
      osdT -= dt; if (osdT <= 0) { osdT = .2; osdA.textContent = `ALT ${Math.round(18 + py * 3)}m`; osdS.textContent = `${Math.round(spd * 6.4)} km/h`; osdC.textContent = streak > 1 ? `🔥 ${streak}연속` : ""; }
      clouds.forEach(m => { if (m.position.z > z + 5) m.position.z -= 100; });
      if (rings && z < rings.z) { const j = P.findIndex(([x, y]) => Math.hypot(px - x, py - y) < 1.4), ok = j === rings.ans;
        streak = ok ? streak + 1 : 0; c.add(ok ? 100 + streak * 20 : 0); c.toast(ok ? (streak > 1 ? `🔥 ${streak}연속! 가속` : "✨ 정답 게이트 통과!") : `❌ 정답: ${rings.q.opts[0]}`, ok); scene.remove(rings.grp); rings = null; setTimeout(mk, 300); }
    }};
  }},

  // 🎯 1인칭 네온 사격장: 미션에 맞는 표적만
  shoot: {name: "네온 사격장", icon: "🎯", view: "3D", bg: "shoot", how: "위에 나온 <b>미션에 맞는 표적만</b> 탭해서 맞혀요. 틀린 표적은 점수가 깎여요. 15초마다 미션이 바뀌어요.", start(c) {
    const {T, scene, camera, renderer} = c; scene.background = new T.Color(0x0b1020); scene.fog = new T.Fog(0x0b1020, 10, 40); backdrop(T, scene, "shoot");
    scene.add(new T.AmbientLight(0xffffff, 1.2)); const pl = new T.PointLight(0xff4655, 30, 30); pl.position.set(0, 4, -4); scene.add(pl);
    // 로봇 색 바꾸기: 모델 그림(colormap)의 색조를 돌린 사본을 만들어 입힌다(색조마다 한 번만)
    const hues = [0, 60, 120, 180, 240, 300], hueTex = {}, tint = (m, deg) => m.traverse(o => { if (!o.isMesh || !o.material.map || !deg) return; const src = o.material.map; let t = hueTex[deg];
      if (!t) { const cv = document.createElement("canvas"), im = src.image; cv.width = im.width; cv.height = im.height; const g = cv.getContext("2d"); if (!("filter" in g)) return; g.filter = `hue-rotate(${deg}deg)`; g.drawImage(im, 0, 0);
        t = hueTex[deg] = new T.CanvasTexture(cv); t.flipY = src.flipY; t.colorSpace = src.colorSpace; t.wrapS = src.wrapS; t.wrapT = src.wrapT; t.magFilter = src.magFilter; t.minFilter = src.minFilter; }
      o.material = o.material.clone(); o.material.map = t; });
    camera.position.set(0, 0, 4); camera.rotation.set(0, 0, 0); scene.add(camera);
    const gun = new T.Group(), gm = c => new T.MeshLambertMaterial({color: c, flatShading: true}); gun.add(new T.Mesh(new T.BoxGeometry(.22, .22, .7), gm(0x2a2f3a)));
    const barrel = new T.Mesh(new T.CylinderGeometry(.05, .05, .5, 10), gm(0x9aa3b5)); barrel.rotation.x = Math.PI / 2; barrel.position.z = -.5; gun.add(barrel);
    const glow = new T.Mesh(new T.BoxGeometry(.24, .05, .5), new T.MeshBasicMaterial({color: 0xff4655})); glow.position.y = .1; gun.add(glow);
    const grip = new T.Mesh(new T.BoxGeometry(.14, .3, .16), gm(0x1a1d24)); grip.position.set(0, -.2, .2); grip.rotation.x = .3; gun.add(grip);
    const prim = new T.Group(); prim.add(...gun.children); gun.add(asset(T, "fps/blaster", {size: .9, rotY: Math.PI, fallback: prim})); gun.scale.setScalar(.55); gun.position.set(.6, -.52, -.9); camera.add(gun); let kick = 0;
    const flash = new T.Mesh(new T.SphereGeometry(.08, 8, 6), new T.MeshBasicMaterial({color: 0xffee88})); flash.position.set(.6, -.4, -1.4); flash.visible = false; camera.add(flash);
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
        const grp = new T.Group(), disc = new T.Mesh(new T.CircleGeometry(1.15, 20), new T.MeshBasicMaterial({transparent: true, opacity: 0, depthWrite: false})), hue = hues[Math.floor(Math.random() * hues.length)], bot = asset(T, "fps/enemy-flying", {size: 3, onLoad: m => tint(m, hue), fallback: new T.Mesh(new T.CircleGeometry(1, 28), new T.MeshBasicMaterial({color: 0xff4655}))}), ring = new T.Mesh(new T.RingGeometry(.55, .75, 28), new T.MeshBasicMaterial({color: 0xffffff}));
        ring.position.z = .01; const l = label(T, txt, {w: 3.2, h: .9, bg: "#0f1923ee", fg: "#fff", font: 70}); l.position.set(0, -1.5, .02); bot.position.set(0, -1.5, -.4); l.position.y = -1.9; grp.add(bot, disc, l);
        grp.position.set((Math.random() - .5) * 8, (Math.random() - .2) * 3, -4 - Math.random() * 6); grp.scale.setScalar(.01); scene.add(grp); targets.push({grp, disc, good, txt, life: 3.2, dead: false}); }
      targets.forEach(o => { o.life -= dt; const s = Math.min(1, (3.2 - o.life) * 5) * (o.life < .3 ? o.life / .3 : 1); o.grp.scale.setScalar(Math.max(.01, s)); o.grp.lookAt(camera.position); if (o.life <= 0) scene.remove(o.grp); });
      targets = targets.filter(o => o.life > 0 && !o.dead);
    }};
  }},
};
