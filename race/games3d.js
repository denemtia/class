// 기술 파티 3D(1인칭) 미니게임. ctx에 T(three), scene, camera, renderer가 더해진다.
import {pick, shuffle, VEH, VCAT, COMM, DATA, MCQ, FLOW, allowed} from "./qs.js";
import {sky, tree, building, cloud, cone, cockpit, backdrop, overlay} from "./models.js";
import {COLORS, sfx, zap} from "./core.js";
import {asset} from "./assets.js";
import * as S from "./scenery.js";

// 글자 판(스프라이트)
export function label(T, txt, {bg = "#ffffffee", fg = "#111", w = 3, h = .9, font = 64, far = null} = {}) { // far: [거리, 최대 배율, 숨길 거리(선택)] — 멀리 있을 때 글씨가 너무 작아지지 않게 키우고, 아주 먼 것은 숨겨 겹침을 줄인다
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = Math.round(512 * h / w); const g = cv.getContext("2d");
  g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, cv.width - 8, cv.height - 8, 30); g.fill();
  g.fillStyle = fg; g.font = `bold ${font}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, cv.width / 2, cv.height / 2, cv.width - 30);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({map: tex, depthWrite: false})); s.scale.set(w, h, 1);
  if (far) { const a = new T.Vector3(), b = new T.Vector3(); s.material.transparent = true; s.onBeforeRender = (r, sc, cam) => { const d = cam.getWorldPosition(a).distanceTo(s.getWorldPosition(b)), k = Math.max(1, Math.min(far[1], d / far[0])); s.scale.set(w * k, h * k, 1); if (far[2]) s.material.opacity = Math.max(0, Math.min(1, (far[2] - d) / 6)); }; }
  return s;
}
const steerUI = (c, dirs) => { c.ui.innerHTML = `<div class="pad3">${dirs.map(([k, t]) => `<button type="button" data-k="${k}">${t}</button>`).join("")}</div>`; };
const lanes3 = [-2.4, 0, 2.4];

export const G3D = {
  // 🧱 블록 오비 런: 위에서 내려다보는 3인칭. 블록은 피하고 허들은 점프, 문 앞에서 문제가 나오면 정답 문으로
  run: {name: "블록 오비 런", icon: "🧱", view: "3D", bg: "run", how: "위에서 내려다보며 달려요! <b>◀ ▶</b>로 줄을 바꿔 주황 블록을 피하고, <b>⬆ 점프</b>로 낮은 허들과 <b>좌우로 움직이는 막대</b>를 넘어요(공중에서 한 번 더 누르면 <b>이중 점프</b>). 앞에서 <b>굴러오는 공</b>, 위에서 <b>떨어지는 블록</b>(빨간 동그라미)도 피해요. <b>⚡ 번개 발판</b>을 밟으면 부스터로 쌩! <b>문 앞</b>에 가면 문제가 나와요 — <b>정답이 적힌 문</b>으로 들어가면 문이 부서져요!", start(c) {
    const {T, scene, camera} = c; sky(T, scene, "#5ec8ff", "#cfeecb", [60, 170]); const pano = S.panorama(T, scene, "pano-fairy", {w: 520, dist: 150, horizon: .2, sky: "#4aa3f5", wide: true});
    // 바닥에 겹쳐 놓는 면(길 → 답 발판 → 그림자): 높이를 서로 다르게 하고 polygonOffset으로 순서를 못 박는다. 길과 답 발판이 같은 높이라 패드에서 번갈아 비쳐 지지직거렸고, 그림자는 길 밑에 깔려 안 보였다
    const flat = n => ({polygonOffset: true, polygonOffsetFactor: -2 * n, polygonOffsetUnits: -4 * n});
    const mat = (col, o) => new T.MeshLambertMaterial({color: col, flatShading: true, ...o}), box = (w, h, d, col) => new T.Mesh(new T.BoxGeometry(w, h, d), mat(col));
    // 길: 잔디밭 위의 육상 트랙(3레인). 무늬가 미끄러지지 않게 5m 단위로만 옮긴다
    const cv = document.createElement("canvas"); cv.width = cv.height = 256; const cg = cv.getContext("2d"); cg.fillStyle = "#d9b27a"; cg.fillRect(0, 0, 256, 256); cg.fillStyle = "#e6c591"; cg.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 1800; i++) { cg.fillStyle = Math.random() < .5 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.09)"; cg.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
    cg.fillStyle = "#fff"; for (const x of [0, 85, 170, 250]) cg.fillRect(x, 0, 6, 256); cg.fillStyle = "rgba(255,255,255,.35)"; cg.fillRect(0, 0, 256, 5);
    const tex = new T.CanvasTexture(cv); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(1, 40); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    const path = new T.Mesh(new T.PlaneGeometry(7.5, 200), new T.MeshLambertMaterial({map: tex, ...flat(1)})); path.rotation.x = -Math.PI / 2; path.position.y = .03; scene.add(path);
    const edge = [], grass = S.floor(T, scene, "#4f8a3f", 300);
    const DECO = [["f-balloon", 4.5, .64], ["f-mush", 4.2, .87], ["f-lolli", 5.5, .82], ["f-flag", 4, .95], ["f-tree", 5.5, .96], ["f-sign", 2.6, .79], ["f-trophy", 3.4, .64], ["f-island", 5, .79]];
    // 트랙 양옆을 빈틈없이 두른다(카트 숲 마을 서킷의 그림을 다시 쓴다): 울타리 → 마을·관중석 → 먼 숲. 그림 한 장 너비만큼씩만 옮겨서 무늬가 미끄러지지 않는다
    const walls = []; for (const [nm, aa, hh, off] of [["b-forest-fence", 7.31, 1.7, 4.25], ["b-forest-village", 4.25, 8, 7.2], ["b-forest-cliff", 3.75, 15, 12.5], ["b-forest-far", 3.68, 26, 19]]) { const tile = hh * aa, LEN = 260, tx = S.tex(T, nm).clone(); tx.wrapS = T.MirroredRepeatWrapping; tx.repeat.set(LEN / tile, 1); tx.needsUpdate = true; const m = new T.MeshBasicMaterial({map: tx, alphaTest: .5, side: T.DoubleSide});
      for (const sd of [-1, 1]) { const w = new T.Mesh(new T.PlaneGeometry(LEN, hh), m); w.rotation.y = -sd * Math.PI / 2; w.position.set(sd * off, hh / 2, 0); w.userData.tile = tile * 2; scene.add(w); walls.push(w); } }
    const deco = []; for (let i = 0; i < 22; i++) { const [nm, hh, aa] = DECO[i % (DECO.length - 1)], m = S.prop(T, nm, hh * .8, aa); m.position.set((i % 2 ? -1 : 1) * (5.2 + (i * 13 % 3) * .5), 0, -i * 8.3); scene.add(m); deco.push(m); } /* 울타리와 마을 사이 장식 */
    const arches = []; for (let i = 0; i < 4; i++) { const a = new T.Group(); ["#ff5b8a", "#ffd93d", "#4d8dff"].forEach((col, k) => { const r = new T.Mesh(new T.TorusGeometry(4.6 - k * .42, .22, 6, 20, Math.PI), new T.MeshLambertMaterial({color: col})); a.add(r); }); a.position.set(0, 0, -30 - i * 45.5); scene.add(a); arches.push(a); } /* 풍선 아치(무지개 문) */
    // 내 캐릭터: 뒤에서 본 달리는 학생(6장짜리 달리기 그림을 차례로 보여 준다)
    const rt = S.tex(T, "chibi6").clone(); rt.repeat.set(1 / 6, 1); const me = new T.Group(), body = new T.Sprite(new T.SpriteMaterial({map: rt, transparent: true, alphaTest: .25})); body.center.set(.5, 0); body.scale.set(3.5 * .545, 3.5, 1); me.add(body); scene.add(me);
    const shadow = new T.Mesh(new T.CircleGeometry(.55, 16), new T.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: .25, depthWrite: false, ...flat(3)})); shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
    const SEE = 26; let boost = 0, hold = 4.2, /* 처음 4초: 조작법을 보여 주고 3·2·1 */ passed = 0, d = 0, lane = 1, lx = 0, y = 0, vy = 0, stun = 0, slow = 0, gave = 0, items = [], gate = null, genTo = 12;
    const mkGate = z => { const q = pick(MCQ), opts = shuffle(q.opts), grp = new T.Group(), doors = [], tags = [];
      for (const x of [-3.7, -1.2, 1.2, 3.7]) { const p = box(.4, 3.2, .5, 0xffffff); p.position.set(x, 1.6, 0); grp.add(p); }
      const top = box(7.8, .5, .5, 0x5b6cff); top.position.y = 3.2; grp.add(top);
      opts.forEach((o, j) => { const dr = box(2.05, 2.9, .25, [0xff5b8a, 0x4d8dff, 0xffb23d][j]); dr.position.set(lanes3[j], 1.45, 0); const knob = box(.2, .2, .2, 0xffffff); knob.position.set(.7, 0, .2); dr.add(knob);
        const tag = label(T, o, {w: 2.35, h: 1, font: 70}); tag.position.set(lanes3[j], 4.2, .4); tag.visible = false; grp.add(dr, tag); doors.push(dr); tags.push(tag);
        // 위에서 내려다보니까 답은 문 앞 바닥에도 크게 적는다
        const fc = document.createElement("canvas"); fc.width = fc.height = 256; const fg = fc.getContext("2d"); fg.fillStyle = ["#ff5b8a", "#4d8dff", "#ffb23d"][j]; fg.beginPath(); fg.roundRect(6, 6, 244, 244, 28); fg.fill(); fg.strokeStyle = "#fff"; fg.lineWidth = 10; fg.stroke();
        const lines = o.length > 6 ? [o.slice(0, Math.ceil(o.length / 2)), o.slice(Math.ceil(o.length / 2))] : [o]; fg.fillStyle = "#fff"; fg.textAlign = "center"; fg.textBaseline = "middle"; fg.font = `bold ${o.length > 6 ? 46 : o.length > 3 ? 58 : 80}px sans-serif`; lines.forEach((ln, k) => fg.fillText(ln.trim(), 128, 128 + (k - (lines.length - 1) / 2) * 62, 232));
        const ft = new T.CanvasTexture(fc); ft.colorSpace = T.SRGBColorSpace; const mat2 = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), new T.MeshBasicMaterial({map: ft, ...flat(2)})); mat2.rotation.x = -Math.PI / 2; mat2.position.set(lanes3[j], .06, 2.4); mat2.visible = false; grp.add(mat2); tags.push(mat2); });
      grp.position.z = -z; scene.add(grp); return {z, q, ans: opts.indexOf(q.opts[0]), grp, doors, tags, shown: false, wrong: 0}; };
    const ballTex = (() => { const bc = document.createElement("canvas"); bc.width = bc.height = 64; const bg = bc.getContext("2d"); bg.fillStyle = "#ff5b8a"; bg.fillRect(0, 0, 64, 64); bg.fillStyle = "#fff"; for (let k = 0; k < 4; k++) bg.fillRect(0, k * 16, 64, 7); const bt = new T.CanvasTexture(bc); bt.colorSpace = T.SRGBColorSpace; return bt; })(), ballGeo = new T.SphereGeometry(.85, 12, 9), ballMat = new T.MeshLambertMaterial({map: ballTex}), ringMat = new T.MeshBasicMaterial({color: 0xff3b3b, transparent: true, opacity: .55, depthWrite: false, ...flat(2)});
    // 굴러오는 공(앞에서) · 좌우로 오가는 막대(옆에서) · 떨어지는 블록(위에서)
    const mkRoll = z => { const ln = Math.floor(Math.random() * 3), m = new T.Mesh(ballGeo, ballMat); m.position.set(lanes3[ln], .85, -z - 26); scene.add(m); items.push({z: z + 26, m, lane: ln, roll: true}); };
    const mkSweep = z => { const m = new T.Group(), bar = box(2.3, .45, .45, 0xffd400), rail = box(7.4, .12, .2, 0x444444); bar.position.y = .5; rail.position.y = .1; m.add(rail, bar); for (const sx of [-3.7, 3.7]) { const post = box(.3, 1, .3, 0x444444); post.position.set(sx, .5, 0); m.add(post); } m.position.set(0, 0, -z); scene.add(m); items.push({z, m, bar, sweep: true, x: 0, ph: Math.random() * 6}); };
    const mkDrop = z => { const ln = Math.floor(Math.random() * 3), m = new T.Group(), bk = S.prop(T, "brick", 1.9, 1.21), ring = new T.Mesh(new T.CircleGeometry(1, 18), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.y = .08; bk.position.y = 11; m.add(ring, bk); m.position.set(lanes3[ln], 0, -z); scene.add(m); items.push({z, m, bk, lane: ln, drop: true, y: 11}); };
    const course = (from, to) => { for (let z = from; z < to; z += 13 + Math.random() * 4) { const kind = Math.random(); if (kind < .14) mkRoll(z); else if (kind < .28) mkSweep(z); else if (kind < .4) mkDrop(z); else if (kind < .6) { const m = new T.Group(); for (const hx of lanes3) { const hd = S.prop(T, "hurdle", 1.35, 1.74); hd.position.x = hx; m.add(hd); }
          const warn = label(T, "⬆ 점프!", {w: 2.6, h: .8, bg: "#ffd400ee", fg: "#111", font: 70}); warn.position.set(0, 2.1, 0); m.add(warn); m.position.set(0, 0, -z); scene.add(m); items.push({z, m, hurdle: true}); }
        else { const free = Math.floor(Math.random() * 3); for (let j = 0; j < 3; j++) if (j !== free && Math.random() < .7) { const m = S.prop(T, "brick", 1.9, 1.21); m.position.set(lanes3[j], 0, -z); scene.add(m); items.push({z, m, lane: j}); }
          if (Math.random() < .55) { const pm = new T.Mesh(padGeo, padMat); pm.rotation.x = -Math.PI / 2; pm.position.set(lanes3[free], .07, -z); scene.add(pm); items.push({z, m: pm, lane: free, pad: true}); } /* 빈 줄에 번개 발판 */
          else { const cm = S.prop(T, "coin", .95, 1.01); cm.position.set(lanes3[free], .3, -z); scene.add(cm); items.push({z, m: cm, lane: free, coin: true}); } } } };
    const padGeo = new T.PlaneGeometry(2.1, 3.2), padMat = (() => { const pc = document.createElement("canvas"); pc.width = 128; pc.height = 192; const pg = pc.getContext("2d"); pg.fillStyle = "#1fd6ff"; pg.beginPath(); pg.roundRect(4, 4, 120, 184, 18); pg.fill(); pg.strokeStyle = "#fff"; pg.lineWidth = 8; pg.stroke(); pg.strokeStyle = "#fff36b"; pg.lineWidth = 16; pg.lineCap = pg.lineJoin = "round"; for (const y0 of [150, 100, 50]) { pg.beginPath(); pg.moveTo(28, y0); pg.lineTo(64, y0 - 30); pg.lineTo(100, y0); pg.stroke(); } const pt = new T.CanvasTexture(pc); pt.colorSpace = T.SRGBColorSpace; return new T.MeshBasicMaterial({map: pt, ...flat(2)}); })();
    const aura = S.glow(T, "#5cf0ff", 3.4); aura.visible = false; scene.add(aura);
    const nextGate = from => { const z = from + 100; /* 문 사이를 길게: 달리는 구간이 충분히 있게 */ course(from + 13, z - SEE - 4); gate = mkGate(z); };
    nextGate(8); c.banner("🏃 준비!");
    const steer = k => { if (!stun) lane = Math.max(0, Math.min(2, lane + k)); }, jump = () => { if (stun || jumps >= 2) return; jumps++; vy = jumps === 1 ? 8.5 : 7.5; sfx("tap"); if (jumps === 2) c.toast("⬆⬆ 이중 점프!", true); }; let jumps = 0; /* 공중에서 한 번 더 뛸 수 있다 */
    steerUI(c, [["-1", "◀"], ["1", "▶"], ["j", "⬆"]]); c.ui.insertAdjacentHTML("beforeend", `<div class="runhow"><b>이렇게 달려요</b><p><i>◀ ▶</i>줄 바꾸기 — 블록·굴러오는 공 피하기</p><p><i>⬆</i>점프 — 허들·움직이는 막대 넘기</p><p><i>🔴</i>빨간 동그라미 = 블록이 떨어져요</p><p><i>⚡</i>번개 발판 = 부스터!</p><p><i>🚪</i>정답이 적힌 문으로</p><u>3</u></div>`); const howEl = c.ui.querySelector(".runhow"); c.ui.querySelector(".pad3")?.classList.add("split"); /* 패드에서 양손으로: 왼쪽 아래 ◀▶, 오른쪽 아래 큰 점프 */ c.ui.querySelectorAll("[data-k]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); b.dataset.k === "j" ? jump() : steer(+b.dataset.k); });
    c.on(window, "pointerdown", e => { if (e.target.closest("button")) return; const f = e.clientX / c.W(); f < .33 ? steer(-1) : f > .67 ? steer(1) : jump(); });
    c.on(window, "keydown", e => { if (e.key === "ArrowLeft") steer(-1); if (e.key === "ArrowRight") steer(1); if (e.code === "Space" || e.key === "ArrowUp") jump(); });
    return {update(dt, t) {
      stun = Math.max(0, stun - dt); slow = Math.max(0, slow - dt); boost = Math.max(0, boost - dt);
      if (hold > 0) { hold -= dt; const n = Math.ceil(hold - .7); howEl.lastChild.textContent = n > 0 ? Math.min(3, n) : "출발!"; if (hold <= 0) { howEl.remove(); c.banner("🏃 블록은 피하고, ⚡ 발판은 밟아요!"); zap(true); } }
      const near = gate.z - d < SEE; if (near && !gate.shown) { gate.shown = true; gate.tags.forEach(s => s.visible = true); c.banner(`🚪 ${gate.q.q}`); sfx("tap"); }
      const fast = Math.min(4, passed * .7), sp = hold > 0 || stun ? 0 : slow ? 3.5 : near ? 5.5 + fast * .35 : (10.5 + fast) * (boost ? 1.7 : 1), d0 = d; d += sp * dt; lx += (lanes3[lane] - lx) * Math.min(1, dt * 12);
      vy -= 20 * dt; y = Math.max(0, y + vy * dt); if (!y) { vy = 0; jumps = 0; }
      // 문: 정답 줄이면 부수고 통과, 아니면 튕겨 나옴
      if (d > gate.z - .7) { if (lane === gate.ans) { passed++; c.add((gate.wrong ? 50 : 100) + passed * 10); c.toast(passed > 1 ? `💥 정답! 속도 UP ×${passed}` : "💥 정답! 문 부수기", true); const g0 = gate; g0.doors[g0.ans].visible = false; setTimeout(() => scene.remove(g0.grp), 1500); c.banner("🏃 블록은 피하고, ⚡ 발판은 밟아요!"); nextGate(g0.z); }
        else { const dr = gate.doors[lane]; dr.material.color.setHex(0x555555); gate.wrong++; d = gate.z - 4.5; stun = .5; c.toast("쿵! 틀린 문 — 다른 문으로!", false); } }
      for (const o of items) { if (o.pad) { if (!o.hit && Math.abs(o.z - d) < 1.7 && Math.abs(lanes3[o.lane] - lx) < 1.1 && y < .6) { o.hit = true; boost = 2.6; slow = 0; c.add(15); c.toast("⚡ 부스터! 쌩—", true); zap(true); } continue; }
        if (o.coin) { if (!o.hit && Math.abs(o.z - d) < .8 && Math.abs(lanes3[o.lane] - lx) < 1.1) { o.hit = true; o.m.visible = false; c.add(10); sfx("take"); } continue; }
        if (o.roll) { if (d > o.z - 50) { o.z -= 6.5 * dt; o.m.position.z = -o.z; o.m.rotation.x += dt * 7; } } /* 가까워지면 내 쪽으로 굴러온다 */
        else if (o.sweep) { o.x = Math.sin(t / 520 + o.ph) * 2.5; o.bar.position.x = o.x; }
        else if (o.drop) { if (d > o.z - 14 && o.y > 0) { o.y = Math.max(0, o.y - 17 * dt); o.bk.position.y = o.y; } }
        if (o.hit || Math.abs(o.z - d) > (boost ? 1.4 : .8)) continue;
        if (o.hurdle ? y < .8 : o.roll ? Math.abs(lanes3[o.lane] - lx) < 1.25 && y < 1.5 : o.sweep ? Math.abs(o.x - lx) < 1.45 && y < .9 : o.drop ? o.y < 2 && Math.abs(lanes3[o.lane] - lx) < 1.3 && y < 1.7 : Math.abs(lanes3[o.lane] - lx) < 1.3 && y < 1.7) { o.hit = true; slow = .9; boost = 0; c.add(-5); c.toast(o.hurdle ? "앗! 허들에 걸림 — ⬆ 점프" : o.roll ? "앗! 굴러온 공에 쿵 — 줄을 바꿔요" : o.sweep ? "앗! 막대에 걸림 — ⬆ 점프하거나 피해요" : o.drop ? "앗! 떨어진 블록 — 빨간 동그라미를 피해요" : "앗! 블록에 쿵 — ◀ ▶", false); o.m.material ? o.m.material.color.setHex(0x777777) : (o.m.rotation.z = .5); } }
      items = items.filter(o => { if (o.z < d - 8) { scene.remove(o.m); return false; } return true; });
      gave += d - d0; if (gave >= 2) { c.add(2); gave -= 2; }
      // 그리기
      me.position.set(lx, y, -d); if (sp) rt.offset.x = Math.floor(d * 1.6 % 6) / 6; body.material.rotation = slow ? Math.sin(t / 50) * .25 : 0; shadow.position.set(lx, .09, -d); shadow.scale.setScalar(1 - y * .25);
      aura.visible = boost > 0 && !near; if (aura.visible) { aura.position.set(lx, y + 1.2, -d + .6); aura.scale.setScalar(3 + Math.random()); }
      { const f = boost && !near ? 86 : 70; if (Math.abs(camera.fov - f) > .3) { camera.fov += (f - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); } }
      camera.position.set(lx * .45, 7.2, -d + 8.5); camera.lookAt(lx * .45, 0, -d - 13); pano.follow(0, -d);
      const snap = -Math.floor(d / 5) * 5 - 80; path.position.z = snap; edge.forEach(e => e.position.z = snap); grass.follow(-d + 60); walls.forEach(w => { w.position.z = -Math.floor(d / w.userData.tile) * w.userData.tile - 90; }); deco.forEach(o => { if (o.position.z > -d + 12) o.position.z -= 182; }); arches.forEach(o => { if (o.position.z > -d + 1) o.position.z -= 182; }); /* 카메라 앞을 가리기 전에 뒤로 돌린다 */
    }};
  }},

  // 🏎️ 스피드 카트: 노을 진 네온 도시 고속도로. 연속으로 맞출수록 점점 빨라진다

  // 🛸 1인칭 드론 링: 네 개의 링 중 정답 링으로 비행
  drone: {name: "레이싱 드론 게이트", icon: "🛸", view: "3D", bg: "run", how: "레이싱 드론으로 하늘을 <b>자유롭게</b> 날아요! <b>화면을 누른 채 끌면</b>(또는 방향키) 그쪽으로 날아가요. 하늘에 흩어진 게이트 중 <b>정답 게이트</b>를 찾아 통과하고, 가는 길의 <b>🔋 배터리</b>도 모아요. 연속으로 맞출수록 빨라져요!", start(c) {
    const {T, scene, camera} = c; sky(T, scene, "#3f8fe0", "#cfe6f5", [60, 230]);
    // 배경은 그림: 구름 낀 하늘 지평선 + 아래로 흐르는 들판 + 사이사이 뭉게구름
    const pano = S.panorama(T, scene, "pano-sky", {horizon: .3, y: -26, sky: "#3f8fe0"}), land = S.fields(T, scene, -26);
    const clouds = []; for (let i = 0; i < 26; i++) { const m = S.puff(T, 6 + Math.random() * 10); m.position.set((Math.random() - .5) * 90, -12 + Math.random() * 30, -Math.random() * 200); scene.add(m); clouds.push(m); }
    const BX = Math.min(11, 2 + 7 * c.W() / c.H()), Y0 = -5, Y1 = 8, COL = [0xff5b8a, 0x5b8dff, 0xffb23d]; let streak = 0, spd = 10, z = 0, px = 0, py = 1, vx = 0, vy = 0, sx = 0, sy = 0, gates = null, cells = [], got = 0;
    const keys = {}; let drag = null;
    c.ui.innerHTML = `<img class="cockpit" src="img/cockpit-drone.webp" alt=""><div class="osd"><span>● REC</span><span id="osd-a">ALT 20m</span><span id="osd-s">64 km/h</span><span id="osd-c"></span><span id="osd-b">🔋 0</span></div><div class="osdx">┼</div><div class="stick"><i></i></div>`;
    const osdA = c.ui.querySelector("#osd-a"), osdS = c.ui.querySelector("#osd-s"), osdC = c.ui.querySelector("#osd-c"), osdB = c.ui.querySelector("#osd-b"), stick = c.ui.querySelector(".stick"), knob = stick.firstChild; let osdT = 0;
    // 조종: 누른 곳이 조종간 중심, 끈 방향·거리만큼 그쪽으로 난다(손을 떼면 서서히 멈춤)
    c.on(window, "pointerdown", e => { drag = {x: e.clientX, y: e.clientY}; stick.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; knob.style.transform = ""; });
    c.on(window, "pointermove", e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y, m = Math.max(1, Math.hypot(dx, dy) / 70); sx = dx / 70 / m; sy = -dy / 70 / m; knob.style.transform = `translate(${sx * 34}px,${-sy * 34}px)`; });
    const up = () => { drag = null; sx = sy = 0; stick.style.display = "none"; }; c.on(window, "pointerup", up); c.on(window, "pointercancel", up);
    c.on(window, "keydown", e => keys[e.key] = 1); c.on(window, "keyup", e => keys[e.key] = 0);
    const mk = () => { const q = pick(MCQ), grp = new T.Group(), gz = z - Math.max(48, spd * 4), list = shuffle([q.opts[0], ...shuffle(q.opts.slice(1)).slice(0, 2)]), pos = []; let sep = 7;
      while (pos.length < list.length) { sep *= .97; const p = [(Math.random() * 2 - 1) * (BX - 2.5), Y0 + 1.5 + Math.random() * (Y1 - Y0 - 3)]; if (pos.every(o => Math.hypot(o[0] - p[0], o[1] - p[1]) > sep)) pos.push(p); }
      list.forEach((o, j) => { const r = S.prop(T, "hoop", 4.8, 1.03), halo = S.glow(T, "#" + new T.Color(COL[j]).getHexString(), 8); halo.material.opacity = .35; r.center.set(.5, .5); r.position.set(pos[j][0], pos[j][1], 0); halo.position.copy(r.position);
        const l = label(T, o, {w: 3.9, h: 1.3, font: 76, far: [14, 1.8]}); l.position.set(pos[j][0], pos[j][1], .05); grp.add(halo, r, l); });
      grp.position.z = gz; scene.add(grp); gates = {z: gz, ans: list.indexOf(q.opts[0]), grp, q, pos}; c.banner(`❓ ${q.q}`);
      // 게이트까지 가는 길에 배터리를 흩어 놓는다
      for (let i = 1; i <= 3; i++) { const b = S.glow(T, "#5cffb0", 1.6), t = label(T, "🔋", {w: .8, h: .8, bg: "#00000000", font: 200}); b.add(t); t.scale.setScalar(.6); b.position.set((Math.random() * 2 - 1) * (BX - 2), Y0 + 1 + Math.random() * (Y1 - Y0 - 2), z + (gz - z) * i / 4); scene.add(b); cells.push(b); } };
    mk();
    return {update(dt, t) {
      spd += (10 + Math.min(streak, 6) * 2 - spd) * Math.min(1, dt * 2); z -= spd * dt;
      const ix = sx + (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0), iy = sy + (keys.ArrowUp || keys.w ? 1 : 0) - (keys.ArrowDown || keys.s ? 1 : 0), k = Math.min(1, dt * (ix || iy ? 3.2 : 1.6));
      vx += (ix * 11 - vx) * k; vy += (iy * 9 - vy) * k; px += vx * dt; py += vy * dt;
      if (Math.abs(px) > BX) { px = Math.sign(px) * BX; vx = 0; } if (py < Y0) { py = Y0; vy = 0; } if (py > Y1) { py = Y1; vy = 0; }
      camera.position.set(px, py, z); camera.rotation.set(-.06 + vy * .022, -vx * .012, -vx * .045); camera.fov = 74 + (spd - 10) * 1.5; camera.updateProjectionMatrix();
      pano.follow(px, z); land.follow(z); clouds.forEach(m => { if (m.position.z > z + 4) { m.position.z -= 200; m.position.x = px + (Math.random() - .5) * 90; } });
      osdT -= dt; if (osdT <= 0) { osdT = .2; osdA.textContent = `ALT ${Math.round(26 + py * 3)}m`; osdS.textContent = `${Math.round(spd * 6.4)} km/h`; osdC.textContent = streak > 1 ? `🔥 ${streak}연속` : ""; osdB.textContent = `🔋 ${got}`; }
      cells = cells.filter(b => { b.material.rotation += dt * 2; if (Math.abs(b.position.z - z) < 1.2 && Math.hypot(b.position.x - px, b.position.y - py) < 1.7) { got++; c.add(15); sfx("take"); scene.remove(b); return false; } if (b.position.z > z + 2) { scene.remove(b); return false; } return true; });
      if (gates && z < gates.z) { const j = gates.pos.findIndex(([x, y]) => Math.hypot(px - x, py - y) < 2.4), ok = j === gates.ans;
        streak = ok ? streak + 1 : 0; c.add(ok ? 100 + streak * 20 : 0); c.toast(ok ? (streak > 1 ? `🔥 ${streak}연속! 가속` : "✨ 정답 게이트 통과!") : j < 0 ? `💨 게이트를 놓쳤어요! 정답: ${gates.q.opts[0]}` : `❌ 정답: ${gates.q.opts[0]}`, ok); scene.remove(gates.grp); gates = null; setTimeout(mk, 300); }
    }};
  }},

  // 🎯 1인칭 네온 사격장: 미션에 맞는 표적만
  shoot: {name: "네온 사격장", icon: "🎯", view: "3D", bg: "shoot", how: "위에 나온 <b>미션에 맞는 표적만</b> 쏴요! <b>화면을 끌어 조준선(⊕)을 표적에 맞추고 🔥 발사 버튼</b>을 눌러요(마우스는 클릭하면 바로 발사). 틀린 표적은 점수가 깎여요. 15초마다 미션이 바뀌어요.", start(c) {
    const {T, scene, camera, renderer} = c; scene.background = new T.Color(0x0b1020); scene.fog = new T.Fog(0x0b1020, 10, 40); backdrop(T, scene, "shoot");
    scene.add(new T.AmbientLight(0xffffff, 1.2)); const pl = new T.PointLight(0xff4655, 30, 30); pl.position.set(0, 4, -4); scene.add(pl);
    camera.position.set(0, 0, 4); camera.rotation.set(0, 0, 0); scene.add(camera);
    c.ui.insertAdjacentHTML("beforeend", `<img class="blaster" src="img/blaster.webp" alt=""><div class="bflash"></div><div class="tracer"></div><div class="aim"><i></i></div><button type="button" class="kbtn kitem" id="b-fire">🔥<small>발사</small></button>`); const gun = c.ui.querySelector(".blaster"), flash = c.ui.querySelector(".bflash"), tracer = c.ui.querySelector(".tracer"), aim = c.ui.querySelector(".aim"), fireB = c.ui.querySelector("#b-fire");
    // 조준: 마우스는 움직이면 조준·클릭하면 발사. 터치는 화면을 끌어 조준(손가락에 안 가리게 조준선이 조금 위에 뜬다)하고 🔥 버튼으로 발사
    let kick = 0, ax = c.W() / 2, ay = c.H() * .42; const gx = () => (ax / c.W() - .5) * c.W() * .3; // 총과 손이 조준 쪽으로 따라 움직이는 양
    const setAim = e => { const r = c.ui.getBoundingClientRect(), up = e.pointerType === "mouse" ? 0 : 64; ax = Math.max(8, Math.min(r.width - 8, e.clientX - r.left)); ay = Math.max(8, Math.min(r.height - 8, e.clientY - r.top - up)); };
    c.on(window, "pointermove", e => { if (e.pointerType === "mouse" || e.buttons || e.pressure > 0) setAim(e); });
    const missions = shuffle([
      {q: "📶 무선 통신만!", src: COMM, pool: COMM.map(x => [`${x.e} ${x.n}`, x.c === "무선"])},
      {q: "🚢 해상 수송만!", src: VEH, pool: VEH.map(x => [`${x.e} ${x.n}`, x.c === "해상"])},
      {q: "📋 ‘정보’만!", src: DATA, pool: DATA.map(x => [x.t, x.c === "정보"])},
      {q: "✈️ 항공 수송만!", src: VEH, pool: VEH.map(x => [`${x.e} ${x.n}`, x.c === "항공"])},
      {q: "📥 받는 장치(수신)만!", src: FLOW, pool: FLOW.map(x => [`${x.e} ${x.n}`, x.c === "수신"])},
    ].filter(m => allowed(m.src)));
    let el = 0, spawn = 0, targets = [], mi = -1; const ray = new T.Raycaster(), v2 = new T.Vector2();
    const fire = () => { v2.set(ax / c.W() * 2 - 1, -(ay / c.H()) * 2 + 1); ray.setFromCamera(v2, camera); kick = .15; const hit = ray.intersectObjects(targets.map(o => o.disc))[0], o = hit && targets.find(x => x.disc === hit.object && !x.dead);
      const x0 = c.W() * .74 + gx(), y0 = c.H() * .62; tracer.style.cssText = `left:${x0}px;top:${y0}px;width:${Math.hypot(ax - x0, ay - y0)}px;transform:rotate(${Math.atan2(ay - y0, ax - x0)}rad);opacity:1;transition:none`; requestAnimationFrame(() => { tracer.style.transition = "opacity .18s"; tracer.style.opacity = 0; }); aim.classList.remove("hit", "miss"); void aim.offsetWidth; aim.classList.add(o ? "hit" : "miss"); zap(!!o);
      if (!o) return; o.dead = true; if (o.good) { c.add(50); c.toast("+50", true); } else { c.add(-30); c.toast(`−30 (${o.txt})`, false); } scene.remove(o.grp); };
    c.on(window, "pointerdown", e => { if (e.target.closest?.("button")) return; setAim(e); if (e.pointerType === "mouse") fire(); });
    fireB.onpointerdown = e => { e.stopPropagation(); e.preventDefault(); fire(); }; c.on(window, "keydown", e => { if (e.code === "Space" || e.key === "Enter") fire(); });
    return {update(dt) {
      kick = Math.max(0, kick - dt); const tilt = (ax / c.W() - .5) * -16 + (.45 - ay / c.H()) * 10; gun.style.transform = `translate(${gx() + kick * 60}px,${kick * 90}px) rotate(${tilt + kick * 40}deg)`; flash.style.transform = `translateX(${gx()}px)`; flash.style.opacity = kick > .1 ? 1 : 0; aim.style.left = ax + "px"; aim.style.top = ay + "px";
      el += dt; const m = Math.floor(el / 15) % missions.length; if (m !== mi) { mi = m; c.banner(`🎯 ${missions[m].q}`); targets.forEach(o => scene.remove(o.grp)); targets = []; }
      spawn -= dt; if (spawn <= 0) { spawn = .8; const pool = missions[m].pool, goods = pool.filter(p => p[1]), bads = pool.filter(p => !p[1]), [txt, good] = Math.random() < .55 ? pick(goods) : pick(bads);
        const grp = new T.Group(), disc = new T.Mesh(new T.CircleGeometry(1.15, 20), new T.MeshBasicMaterial({transparent: true, opacity: 0, depthWrite: false})), bot = S.prop(T, "bot", 2.3, 1.06); bot.material.color.setHSL(Math.random(), .75, .72); const l = label(T, txt, {w: 3.2, h: .9, bg: "#0f1923ee", fg: "#fff", font: 70}); l.position.set(0, -1.5, .02); bot.center.set(.5, .5); bot.position.set(0, 0, -.1); l.position.y = -1.7; grp.add(bot, disc, l);
        grp.position.set((Math.random() - .5) * 8, (Math.random() - .2) * 3, -4 - Math.random() * 6); grp.scale.setScalar(.01); scene.add(grp); targets.push({grp, disc, good, txt, life: 3.2, dead: false}); }
      targets.forEach(o => { o.life -= dt; const s = Math.min(1, (3.2 - o.life) * 5) * (o.life < .3 ? o.life / .3 : 1); o.grp.scale.setScalar(Math.max(.01, s)); o.grp.lookAt(camera.position); if (o.life <= 0) scene.remove(o.grp); });
      targets = targets.filter(o => o.life > 0 && !o.dead);
    }};
  }},
};
