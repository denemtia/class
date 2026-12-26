// 기술 파티 3D 모델 (기본 도형을 조합한 로우폴리). 게임마다 새 장면을 쓰므로 공유 캐시 없음.
const L = (T, c, o = {}) => new T.MeshLambertMaterial({color: c, flatShading: true, ...o});
const B = (T, w, h, d, c) => new T.Mesh(new T.BoxGeometry(w, h, d), L(T, c));
const at = (m, x, y, z) => (m.position.set(x, y, z), m);
function canvasTex(T, w, h, draw) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d"), w, h); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t; }

// 하늘: 위→아래 그라데이션 배경 + 같은 색 안개
export function sky(T, scene, top, bottom, fog = [25, 140]) {
  scene.background = canvasTex(T, 4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  scene.fog = new T.Fog(bottom, ...fog);
  scene.add(new T.HemisphereLight(0xffffff, 0x556677, 1.9)); const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(5, 10, 4); scene.add(sun);
}
export function ground(T, scene, color, size = 500) { const m = new T.Mesh(new T.PlaneGeometry(size, size), L(T, color)); m.rotation.x = -Math.PI / 2; scene.add(m); return m; }

export function tree(T, s = 1) { const g = new T.Group(); g.add(at(new T.Mesh(new T.CylinderGeometry(.15, .2, 1, 6), L(T, 0x6b4a2e)), 0, .5, 0));
  [[1.1, 1.3, 0x2f8f3a], [.85, 1.9, 0x3fae49], [.55, 2.4, 0x56c45e]].forEach(([r, y, c]) => g.add(at(new T.Mesh(new T.ConeGeometry(r, 1.2, 7), L(T, c)), 0, y, 0))); g.scale.setScalar(s); return g; }
export function building(T, h, color) {
  const tex = canvasTex(T, 64, 128, (g, w, hh) => { g.fillStyle = "#" + new T.Color(color).getHexString(); g.fillRect(0, 0, w, hh); for (let y = 6; y < hh - 8; y += 14) for (let x = 6; x < w - 8; x += 14) { g.fillStyle = Math.random() < .55 ? "#ffe27a" : "#2a3350"; g.fillRect(x, y, 8, 9); } });
  tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(1, Math.max(1, h / 6));
  const m = new T.Mesh(new T.BoxGeometry(3, h, 3), new T.MeshLambertMaterial({map: tex})); m.position.y = h / 2; const g = new T.Group(); g.add(m, at(B(T, 3.2, .3, 3.2, 0x555b6e), 0, h, 0)); return g; }
export function cloud(T, s = 1) { const g = new T.Group(), m = L(T, 0xffffff); [[0, 0, 1], [-1, -.2, .75], [1, -.15, .8], [.4, .45, .7]].forEach(([x, y, r]) => g.add(at(new T.Mesh(new T.IcosahedronGeometry(r, 1), m), x, y, 0))); g.scale.setScalar(s); return g; }
export function cone(T) { const g = new T.Group(); g.add(at(B(T, .7, .08, .7, 0xff6a00), 0, .04, 0), at(new T.Mesh(new T.ConeGeometry(.3, .9, 10), L(T, 0xff7a1a)), 0, .5, 0), at(new T.Mesh(new T.CylinderGeometry(.17, .22, .14, 10), L(T, 0xffffff)), 0, .5, 0)); return g; }
export function barrier(T) { const g = new T.Group(); g.add(at(B(T, 1.8, .35, .2, 0xffffff), 0, .9, 0)); for (let i = 0; i < 3; i++) g.add(at(B(T, .3, .36, .22, 0xff3b3b), -.6 + i * .6, .9, 0)); for (const x of [-.75, .75]) g.add(at(B(T, .1, .9, .1, 0x888888), x, .45, 0)); return g; }

// 자동차(밖에서 보이는 차)
export function car(T, color = 0x4d8dff) {
  const g = new T.Group(); g.add(at(B(T, 1.6, .5, 3, color), 0, .55, 0), at(B(T, 1.3, .45, 1.5, color), 0, 1.02, .1));
  g.add(at(new T.Mesh(new T.BoxGeometry(1.32, .36, 1.3), L(T, 0x9fd8ff, {emissive: 0x112233})), 0, 1.04, .1));
  for (const [x, z] of [[-.8, -1], [.8, -1], [-.8, 1], [.8, 1]]) { const w = new T.Mesh(new T.CylinderGeometry(.32, .32, .25, 12), L(T, 0x222222)); w.rotation.z = Math.PI / 2; g.add(at(w, x, .32, z)); }
  for (const x of [-.55, .55]) { g.add(at(new T.Mesh(new T.BoxGeometry(.3, .15, .05), new T.MeshBasicMaterial({color: 0xfff6c0})), x, .6, -1.52), at(new T.Mesh(new T.BoxGeometry(.3, .15, .05), new T.MeshBasicMaterial({color: 0xff2a2a})), x, .6, 1.52)); }
  return g; }

// 기차(기관차)
export function train(T, color = 0x2b6fd6) {
  const g = new T.Group(); g.add(at(B(T, 2.2, 2.2, 7, color), 0, 1.5, 0), at(B(T, 2.25, .3, 7.05, 0xffffff), 0, 1.7, 0));
  const nose = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 2.2, 12, 1, false, 0, Math.PI), L(T, color)); nose.rotation.z = Math.PI / 2; nose.scale.set(1, 1, .8); g.add(at(nose, 0, 1.5, -3.5));
  g.add(at(new T.Mesh(new T.BoxGeometry(1.8, .7, .1), L(T, 0x9fd8ff, {emissive: 0x223344})), 0, 2, -4.25));
  for (let i = -2; i <= 2; i++) for (const x of [-1.13, 1.13]) g.add(at(new T.Mesh(new T.BoxGeometry(.05, .6, .9), L(T, 0x9fd8ff)), x, 2, i * 1.3));
  return g; }

// 우주
export function rocket(T) {
  const g = new T.Group(), white = L(T, 0xf4f4f4), red = L(T, 0xff4655);
  g.add(at(new T.Mesh(new T.CylinderGeometry(.32, .38, 1.8, 14), white), 0, 0, 0), at(new T.Mesh(new T.ConeGeometry(.32, .7, 14), red), 0, 1.25, 0), at(new T.Mesh(new T.CylinderGeometry(.39, .39, .14, 14), red), 0, -.35, 0));
  const win = new T.Mesh(new T.CylinderGeometry(.13, .13, .08, 14), L(T, 0x5cd5ff, {emissive: 0x114466})); win.rotation.x = Math.PI / 2; g.add(at(win, 0, .4, .33));
  for (let i = 0; i < 4; i++) { const f = new T.Mesh(new T.BoxGeometry(.05, .55, .4), red), a = i * Math.PI / 2; f.position.set(Math.sin(a) * .4, -.75, Math.cos(a) * .4); f.rotation.y = a; g.add(f); }
  g.add(at(new T.Mesh(new T.CylinderGeometry(.22, .3, .2, 12), L(T, 0x555555)), 0, -1, 0)); return g; }
export function satellite(T) {
  const g = new T.Group(); g.add(B(T, .9, .9, 1.1, 0xd9a93a));
  const panelTex = canvasTex(T, 128, 64, (c, w, h) => { c.fillStyle = "#1c3f9e"; c.fillRect(0, 0, w, h); c.strokeStyle = "#8fb3ff"; c.lineWidth = 2; for (let x = 0; x <= w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } });
  for (const s of [-1, 1]) { g.add(at(B(T, .5, .06, .06, 0xaaaaaa), s * .7, 0, 0)); const p = new T.Mesh(new T.BoxGeometry(2, .04, .9), new T.MeshLambertMaterial({map: panelTex})); g.add(at(p, s * 1.95, 0, 0)); }
  const dish = new T.Mesh(new T.SphereGeometry(.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3), L(T, 0xeeeeee, {side: T.DoubleSide})); dish.rotation.x = Math.PI; g.add(at(dish, 0, .8, 0), at(B(T, .05, .4, .05, 0xcccccc), 0, .55, 0)); return g; }
export function capsule(T) {
  const g = new T.Group(); g.add(new T.Mesh(new T.CylinderGeometry(.35, .9, 1.1, 16), L(T, 0xe8e8e8)), at(new T.Mesh(new T.CylinderGeometry(.92, .92, .12, 16), L(T, 0x5a3a2a)), 0, -.6, 0));
  const w = new T.Mesh(new T.CylinderGeometry(.12, .12, .06, 12), L(T, 0x5cd5ff, {emissive: 0x113355})); w.rotation.x = Math.PI / 2.4; g.add(at(w, 0, .1, .66)); return g; }
export function parachute(T) { const g = new T.Group(), dome = new T.Mesh(new T.SphereGeometry(2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), new T.MeshLambertMaterial({color: 0xff9b3d, side: T.DoubleSide, flatShading: true}));
  dome.geometry.getAttribute("position"); const stripes = new T.Mesh(new T.SphereGeometry(2.02, 12, 6, 0, Math.PI / 6, 0, Math.PI / 2.4), L(T, 0xffffff, {side: T.DoubleSide})); g.add(dome); for (let i = 0; i < 6; i++) { const s = stripes.clone(); s.rotation.y = i * Math.PI / 3; g.add(s); }
  const lineM = new T.LineBasicMaterial({color: 0xdddddd}); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(Math.cos(a) * 1.6, .7, Math.sin(a) * 1.6), new T.Vector3(0, -2.2, 0)]), lineM)); } return g; }
export function earth(T, r = 5) {
  const tex = canvasTex(T, 512, 256, (g, w, h) => { g.fillStyle = "#1f6fd0"; g.fillRect(0, 0, w, h); let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let k = 0; k < 9; k++) { const cx = rnd() * w, cy = h * .2 + rnd() * h * .6; g.fillStyle = ["#4fbf6a", "#3fa85a", "#c9b26b"][k % 3]; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(cx + (rnd() - .5) * 90, cy + (rnd() - .5) * 50, 10 + rnd() * 26, 0, 7); g.fill(); } }
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14); g.globalAlpha = .5; for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 20 + rnd() * 40, 5 + rnd() * 6, 0, 0, 7); g.fill(); } });
  const m = new T.Mesh(new T.SphereGeometry(r, 48, 32), new T.MeshLambertMaterial({map: tex, emissive: 0x081830})), glow = new T.Mesh(new T.SphereGeometry(r * 1.06, 32, 16), new T.MeshBasicMaterial({color: 0x7fd4ff, transparent: true, opacity: .18, side: T.BackSide}));
  m.add(glow); return m; }
export function starfield(T, n = 1500, spread = 200) { return new T.Points(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(Array.from({length: n * 3}, () => (Math.random() - .5) * spread), 3)), new T.PointsMaterial({color: 0xffffff, size: .25})); }
export function asteroid(T) { const m = new T.Mesh(new T.DodecahedronGeometry(.6, 0), L(T, 0x7a6a5a)); m.scale.set(1, .8, 1.1); return m; }

// 바다
export function fish(T, color) { const g = new T.Group(), m = L(T, color); const body = new T.Mesh(new T.SphereGeometry(.4, 8, 6), m); body.scale.set(1.6, 1, .6); g.add(body);
  const tail = new T.Mesh(new T.ConeGeometry(.3, .5, 4), m); tail.rotation.z = Math.PI / 2; g.add(at(tail, -.8, 0, 0), at(new T.Mesh(new T.SphereGeometry(.07, 6, 4), L(T, 0x111111)), .45, .1, .2)); return g; }
export function seaweed(T) { const g = new T.Group(), c = [0xff6b8a, 0xffa63d, 0x5cffb0, 0xb46bff][Math.floor(Math.random() * 4)]; for (let i = 0; i < 4; i++) { const m = new T.Mesh(new T.ConeGeometry(.15, 1.6 + Math.random(), 5), L(T, c)); m.position.set((Math.random() - .5) * .6, .8, (Math.random() - .5) * .6); m.rotation.z = (Math.random() - .5) * .4; g.add(m); } return g; }
export function rock(T, c = 0x6b5a48) { const m = new T.Mesh(new T.DodecahedronGeometry(1, 0), L(T, c)); m.scale.set(1 + Math.random(), .6 + Math.random() * .5, 1 + Math.random()); return m; }
export function ship(T) { const g = new T.Group(); g.add(at(B(T, 3, 1, 8, 0x2b3a55), 0, .5, 0), at(B(T, 2.6, 1.4, 2.4, 0xffffff), 0, 1.7, 1.4), at(B(T, 3.05, .2, 8.05, 0xff4655), 0, .95, 0), at(B(T, .4, 1.6, .4, 0xffcc33), 0, 3.1, 1.4)); return g; }

// 드론(밖에서 보이는 모습, 프로펠러는 g.userData.props)
export function drone(T, color = 0x333a46) { const g = new T.Group(), props = []; g.add(B(T, .6, .2, .6, color));
  for (const [x, z] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) { const arm = B(T, .9, .06, .08, color); arm.rotation.y = Math.atan2(z, -x); g.add(at(arm, x / 2, 0, z / 2)); const p = new T.Mesh(new T.CylinderGeometry(.32, .32, .02, 16), new T.MeshBasicMaterial({color: 0xbbeeff, transparent: true, opacity: .55})); g.add(at(p, x, .12, z)); props.push(p); }
  g.userData.props = props; return g; }

// 1인칭 조종석: 카메라에 붙인다(scene.add(camera) 필요). 돌려주는 값.userData 로 움직일 부품을 넘긴다.
export function cockpit(T, camera, scene, kind) {
  const g = new T.Group(); camera.add(g); scene.add(camera); const dark = L(T, 0x22262e), ud = g.userData;
  if (kind === "kart" || kind === "car") {
    const hood = new T.Mesh(new T.BoxGeometry(1.6, .3, 1.2), L(T, kind === "kart" ? 0xff4655 : 0xf2f2f2)); g.add(at(hood, 0, -.95, -1.6));
    g.add(at(new T.Mesh(new T.BoxGeometry(2.4, .35, .5), dark), 0, -.72, -.85));
    const wheel = new T.Mesh(new T.TorusGeometry(.2, .035, 8, 20), L(T, 0x111111)); wheel.rotation.x = -.5; g.add(at(wheel, 0, -.5, -.68)); ud.wheel = wheel;
    if (kind === "car") { const scr = new T.Mesh(new T.PlaneGeometry(.34, .2), new T.MeshBasicMaterial({color: 0x0a2a3a})); scr.rotation.x = -.3; g.add(at(scr, .45, -.5, -.66)); ud.screen = scr;
      for (const x of [-.95, .95]) { const p = B(T, .07, 1.4, .07, 0x22262e); p.rotation.z = -x * .35; g.add(at(p, x * 1.05, -.05, -.9)); } }
  }
  if (kind === "train") { g.add(at(new T.Mesh(new T.BoxGeometry(2.6, .45, .7), L(T, 0x3a4458)), 0, -.75, -.9));
    for (let i = 0; i < 3; i++) g.add(at(new T.Mesh(new T.CircleGeometry(.07, 16), new T.MeshBasicMaterial({color: [0x5cffb0, 0xffd93d, 0xff4655][i]})), -.5 + i * .18, -.51, -.62));
    const lever = B(T, .05, .25, .05, 0xcccccc); lever.rotation.x = -.4; g.add(at(lever, .5, -.45, -.68)); ud.lever = lever;
    for (const x of [-1, 1]) g.add(at(B(T, .12, 1.8, .12, 0x2b6fd6), x * 1.0, 0, -.9)); g.add(at(B(T, 2.2, .14, .12, 0x2b6fd6), 0, .62, -.9)); }
  if (kind === "sub") { const ring = new T.Mesh(new T.TorusGeometry(.95, .22, 10, 40), L(T, 0xb08a3a, {flatShading: false})); g.add(at(ring, 0, 0, -1));
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.add(at(new T.Mesh(new T.SphereGeometry(.05, 6, 4), L(T, 0xe0c070)), Math.cos(a) * .95, Math.sin(a) * .95, -.85)); }
    const outer = new T.Mesh(new T.RingGeometry(1.1, 6, 40), new T.MeshBasicMaterial({color: 0x24323f})); g.add(at(outer, 0, 0, -1.05));
    const gauge = new T.Mesh(new T.CircleGeometry(.15, 20), new T.MeshBasicMaterial({color: 0xfff6dd})); g.add(at(gauge, -1.15, -.75, -1)); const needle = B(T, .015, .12, .01, 0xff2a2a); needle.geometry.translate(0, .05, 0); g.add(at(needle, -1.15, -.75, -.99)); ud.needle = needle; }
  if (kind === "drone") { const props = []; for (const x of [-.75, .75]) { const arm = B(T, .5, .05, .05, 0x333a46); g.add(at(arm, x * .8, -.62, -1)); const p = new T.Mesh(new T.CylinderGeometry(.28, .28, .01, 16), new T.MeshBasicMaterial({color: 0xbbeeff, transparent: true, opacity: .45})); g.add(at(p, x * 1.05, -.56, -1.1)); props.push(p); }
    ud.props = props; }
  return g;
}

// 배경 그림을 3D 장면 뒤에 깐다(img/이름.webp)
export function backdrop(T, scene, name) { new T.TextureLoader().load(new URL(`img/${name}.webp`, import.meta.url).href, t => { t.colorSpace = T.SRGBColorSpace; scene.background = t; }); }
// 1인칭 조종석 그림을 화면에 겹친다
export function overlay(c, name, extra = "") { c.ui.insertAdjacentHTML("afterbegin", `<img class="cockpit" src="img/${name}.webp" alt="">${extra}`); c.ui.querySelector(".pad3")?.classList.add("side"); }
