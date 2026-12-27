// 기술 파티 3D 모델 (기본 도형을 조합한 로우폴리). 게임마다 새 장면을 쓰므로 공유 캐시 없음.
const L = (T, c, o = {}) => new T.MeshLambertMaterial({color: c, flatShading: true, ...o});
const B = (T, w, h, d, c) => new T.Mesh(new T.BoxGeometry(w, h, d), L(T, c));
const at = (m, x, y, z) => (m.position.set(x, y, z), m);
function canvasTex(T, w, h, draw) { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; draw(cv.getContext("2d"), w, h); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t; }

// 하늘: 위→아래 그라데이션 배경 + 같은 색 안개
import * as S from "./scenery.js";
// 그림 한 장짜리 물체. base=true면 바닥에 서고, 아니면 가운데가 원점. g.spr로 그림에 접근
const pic = (T, n, h, a, base) => { const g = new T.Group(), s = S.prop(T, n, h, a); if (!base) s.center.set(.5, .5); g.add(s); g.spr = s; return g; };
export function sky(T, scene, top, bottom, fog = [25, 140]) {
  scene.background = canvasTex(T, 4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  scene.fog = new T.Fog(bottom, ...fog);
  scene.add(new T.HemisphereLight(0xffffff, 0x556677, 1.9)); const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(5, 10, 4); scene.add(sun);
}
export function ground(T, scene, color, size = 500) { const m = new T.Mesh(new T.PlaneGeometry(size, size), L(T, color)); m.rotation.x = -Math.PI / 2; scene.add(m); return m; }

export function tree(T, s = 1) { return pic(T, "tree", 3 * s, .99, true); }
export function building(T, h, color) {
  const tex = canvasTex(T, 64, 128, (g, w, hh) => { g.fillStyle = "#" + new T.Color(color).getHexString(); g.fillRect(0, 0, w, hh); for (let y = 6; y < hh - 8; y += 14) for (let x = 6; x < w - 8; x += 14) { g.fillStyle = Math.random() < .55 ? "#ffe27a" : "#2a3350"; g.fillRect(x, y, 8, 9); } });
  tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(1, Math.max(1, h / 6));
  const m = new T.Mesh(new T.BoxGeometry(3, h, 3), new T.MeshLambertMaterial({map: tex})); m.position.y = h / 2; const g = new T.Group(); g.add(m, at(B(T, 3.2, .3, 3.2, 0x555b6e), 0, h, 0)); return g; }
export function cloud(T, s = 1) { return S.puff(T, 2.4 * s); }
export function cone(T) { return pic(T, "cone", 1, .82, true); }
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
export function rocket(T) { return pic(T, "rocket", .8, 4.55); }
export function satellite(T) { return pic(T, "satellite", 2.4, 2.08); }
export function capsule(T) { return pic(T, "capsule", 2.1, 1.2); }
export function parachute(T) { const g = pic(T, "chute", 3, 1.57, true); g.spr.position.y = -1.3; return g; }
export function earth(T, r = 5) { return pic(T, "earth", r * 2, 1.01); }
export function starfield(T, n = 1500, spread = 200) { return new T.Points(new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(Array.from({length: n * 3}, () => (Math.random() - .5) * spread), 3)), new T.PointsMaterial({color: 0xffffff, size: .25})); }
export function asteroid(T) { return pic(T, "asteroid", 1.3, 1.07); }

// 바다
// 물고기: 왼쪽 보는 그림과 오른쪽 보는 그림 두 장(g.face(왼쪽?)로 고른다)
export function fish(T) { const g = new T.Group(), l = S.prop(T, "fish0", .8, 1.57), r = S.prop(T, "fish1", .8, 1.82); l.center.set(.5, .5); r.center.set(.5, .5); g.add(l, r); g.face = left => { l.visible = !!left; r.visible = !left; }; g.face(Math.random() < .5); return g; }
export function seaweed(T) { return pic(T, "seaweed", 2.4, .73, true); }
export function rock(T) { return pic(T, "rock", 1.2, 1.25, true); }
// 위에서 본 구조선: 물 위에 눕힌 그림
export function ship(T) { const g = new T.Group(), p = new T.Mesh(new T.PlaneGeometry(6, 6.9), new T.MeshBasicMaterial({map: S.tex(T, "rship"), transparent: true, alphaTest: .25})); p.rotation.x = -Math.PI / 2; p.position.y = .08; g.add(p); return g; }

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
