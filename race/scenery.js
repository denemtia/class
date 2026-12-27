// 그림으로 만든 배경·길·길가 소품. 로우폴리 모델 대신 그림(빌보드)을 세워서 실사에 가까운 느낌을 낸다. 패드에서도 가볍다(소품 하나 = 사각형 한 장).
const cache = {};
export const tex = (T, name) => cache[name] ||= (() => { const t = new T.TextureLoader().load(new URL(`img/${name}.webp`, import.meta.url).href); t.colorSpace = T.SRGBColorSpace; return t; })();

// 지평선 그림: 카메라를 따라다니는 큰 판. update에서 follow(x, z)를 부른다. horizon = 그림에서 지평선 높이(아래에서부터 비율)
export function panorama(T, scene, name, {w = 900, dist = 230, horizon = .08, y = 0, sky = "#ffb36b", wide = false} = {}) {
  let map = tex(T, name); if (wide) { map = map.clone(); map.wrapS = T.MirroredRepeatWrapping; map.repeat.x = 3; map.offset.x = -1; } // wide: 좌우로 거울 반복해 3배 넓게(길이 굽어 옆을 봐도 끝이 안 보인다)
  const h = w * 9 / 16, m = new T.Mesh(new T.PlaneGeometry(wide ? w * 3 : w, h), new T.MeshBasicMaterial({map, fog: false, depthWrite: false})); m.renderOrder = -1; scene.add(m);
  scene.background = new T.Color(sky);
  return {mesh: m, follow: (x, z) => m.position.set(x * .97, y + h / 2 - h * horizon, z - dist)};
}

// 소품 그림 한 장(아래쪽 가운데가 바닥에 닿는다). aspect = 가로/세로
export function prop(T, name, height, aspect = 1) {
  const s = new T.Sprite(new T.SpriteMaterial({map: tex(T, name), transparent: true, alphaTest: .25})); s.center.set(.5, 0); s.scale.set(height * aspect, height, 1); return s;
}

// 길 무늬: 잔 알갱이 + 차선 + 가장자리 선 + 연석(두 색 번갈아)
export function roadTex(T, lanes, color, curb = ["#e23b3b", "#f4f4f4"], line = "#f4f4f4") {
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 512; const g = cv.getContext("2d"); g.fillStyle = color; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) { const v = 40 + Math.random() * 60; g.fillStyle = `rgba(${v},${v},${v + 6},${.25 + Math.random() * .3})`; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  const cw = 30; for (let y = 0; y < 512; y += 128) for (const x of [0, 512 - cw]) { g.fillStyle = curb[0]; g.fillRect(x, y, cw, 64); g.fillStyle = curb[1]; g.fillRect(x, y + 64, cw, 64); }
  g.fillStyle = line; g.fillRect(cw + 6, 0, 6, 512); g.fillRect(512 - cw - 12, 0, 6, 512);
  for (let k = 1; k < lanes; k++) { const x = cw + (512 - cw * 2) * k / lanes - 4; g.fillRect(x, 40, 8, 180); g.fillRect(x, 296, 8, 180); }
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
}
// 아스팔트 길(곧은 길). tile = 무늬 한 칸 길이(이 길이 단위로만 옮겨야 무늬가 안 미끄러진다)
export function road(T, scene, {width = 9.6, lanes = 3, length = 400, tile = 10, color = "#3a3d46"} = {}) {
  const t = roadTex(T, lanes, color); t.repeat.set(1, length / tile);
  const m = new T.Mesh(new T.PlaneGeometry(width + 1.2, length), new T.MeshLambertMaterial({map: t})); m.rotation.x = -Math.PI / 2; m.position.y = .01; scene.add(m);
  return {mesh: m, follow: z => m.position.z = Math.floor(z / tile) * tile - length / 2 + 20};
}
// 굽은 띠: 짧은 조각을 이어 붙인다. follow(z, bend)에서 bend(z) = 그 지점의 가운데 x. map(무늬) 또는 color(단색)
export function strip(T, scene, {width = 4, map, color = "#888", segs = 64, seg = 3, tile = 10, y = .01, alpha = false} = {}) {
  const n = segs + 1, pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), nor = new Float32Array(n * 6), idx = []; for (let i = 0; i < n; i++) { nor[i * 6 + 1] = nor[i * 6 + 4] = 1; uv[i * 4] = 0; uv[i * 4 + 2] = 1; if (i < segs) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.BufferAttribute(uv, 2)); geo.setAttribute("normal", new T.BufferAttribute(nor, 3)); geo.setIndex(idx);
  const m = new T.Mesh(geo, new T.MeshLambertMaterial(map ? {map, transparent: alpha, alphaTest: alpha ? .3 : 0} : {color})); m.frustumCulled = false; scene.add(m); const hw = width / 2;
  return {mesh: m, follow: (z, bend) => { const z0 = Math.ceil(z / seg) * seg + 4 * seg; for (let i = 0; i < n; i++) { const zw = z0 - i * seg, x = bend(zw); pos[i * 6] = x - hw; pos[i * 6 + 1] = y; pos[i * 6 + 2] = zw; pos[i * 6 + 3] = x + hw; pos[i * 6 + 4] = y; pos[i * 6 + 5] = zw; uv[i * 4 + 1] = uv[i * 4 + 3] = -zw / tile; } geo.attributes.position.needsUpdate = true; geo.attributes.uv.needsUpdate = true; }};
}
// 굽은 길(아스팔트 무늬 띠)
export function curvy(T, scene, {width = 9.6, lanes = 3, segs = 64, seg = 3, tile = 10, color = "#3a3d46", curb, line} = {}) { return strip(T, scene, {width: width + 1.2, map: roadTex(T, lanes, color, curb, line), segs, seg, tile}); }

// 바닥(잔디·광장): 색 알갱이 무늬
export function floor(T, scene, base = "#4f8f46", size = 500) {
  const cv = document.createElement("canvas"); cv.width = cv.height = 256; const g = cv.getContext("2d"); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) { g.fillStyle = Math.random() < .5 ? "rgba(255,255,255,.06)" : "rgba(0,0,0,.08)"; g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(size / 8, size / 8);
  const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshLambertMaterial({map: t})); m.rotation.x = -Math.PI / 2; scene.add(m);
  return {mesh: m, follow: z => m.position.z = Math.floor(z / 8) * 8 - size / 2 + 40};
}

// 길가에 소품을 줄지어 세우고 지나간 것은 앞으로 다시 보낸다. list = [[이름, 높이, 가로/세로, 길에서 떨어진 거리], ...]
export function roadside(T, scene, list, {step = 9, count = 40, edge = 6} = {}) {
  const items = [], span = step * count / 2;
  for (let i = 0; i < count; i++) { const [name, h, a, off = 0] = list[Math.floor(i / 2) % list.length], s = prop(T, name, h, a), side = i % 2 ? -1 : 1; s.userData.off = side * (edge + off); s.position.set(s.userData.off, 0, -Math.floor(i / 2) * step - (side > 0 ? step / 2 : 0)); scene.add(s); items.push(s); }
  return {items, follow: (z, bend) => items.forEach(s => { if (s.position.z > z + 6) s.position.z -= span; if (bend) s.position.x = s.userData.off + bend(s.position.z); })}; // bend를 주면 굽은 길을 따라 선다
}

// 부드러운 그림 조각(캔버스로 그림): 구름·빛 덩어리
const soft = (T, key, draw) => cache[key] ||= (() => { const cv = document.createElement("canvas"); cv.width = cv.height = 128; draw(cv.getContext("2d")); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t; })();
export function puff(T, size = 8) {
  const t = soft(T, "~puff", g => { for (let i = 0; i < 9; i++) { const x = 28 + Math.random() * 72, y = 52 + Math.random() * 30, r = 18 + Math.random() * 16, gr = g.createRadialGradient(x, y - 4, 0, x, y, r); gr.addColorStop(0, "rgba(255,255,255,.9)"); gr.addColorStop(.6, "rgba(240,246,255,.45)"); gr.addColorStop(1, "rgba(230,240,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
  const s = new T.Sprite(new T.SpriteMaterial({map: t, transparent: true, depthWrite: false, opacity: .9})); s.scale.set(size * 1.7, size, 1); return s;
}
export function glow(T, color = "#ffd93d", size = 1) {
  const t = soft(T, "~glow" + color, g => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "#fff"); gr.addColorStop(.25, color); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
  const s = new T.Sprite(new T.SpriteMaterial({map: t, transparent: true, depthWrite: false, blending: T.AdditiveBlending})); s.scale.setScalar(size); return s;
}
// 뒤에서 본 경주차 그림 + 바닥 그림자
export function racecar(T, i = 0, h = 1.7) {
  const g = new T.Group(), s = prop(T, "rcar" + ((i % 6) + 6) % 6, h, 1.48), sh = new T.Mesh(new T.CircleGeometry(h * .75, 16), new T.MeshBasicMaterial({color: 0, transparent: true, opacity: .35, depthWrite: false})); sh.rotation.x = -Math.PI / 2; sh.scale.y = .45; sh.position.y = .03; g.add(sh, s); g.spr = s; return g;
}
// 하늘에서 내려다본 땅(드론용): 항공 사진을 거울 반복으로 이어 붙인다
export function fields(T, scene, y = -26, size = 1050, tile = 175) {
  const t = tex(T, "aerial").clone(); t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.repeat.set(size / tile, size / tile); t.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({map: t})); m.rotation.x = -Math.PI / 2; m.position.y = y; scene.add(m);
  return {mesh: m, follow: z => m.position.z = Math.round(z / (tile * 2)) * tile * 2};
}

// 둥근 하늘(원통): 차가 한 바퀴 돌아도 끊기지 않게 지평선 그림을 거울 반복으로 빙 둘러 붙인다. follow(x, z)로 카메라를 따라다닌다
export function skydome(T, scene, name, {horizon = .2, sky = "#ffb36b", r = 420} = {}) {
  const map = tex(T, name).clone(); map.wrapS = T.MirroredRepeatWrapping; map.repeat.x = 4; const hgt = r * 1.5;
  const m = new T.Mesh(new T.CylinderGeometry(r, r, hgt, 40, 1, true), new T.MeshBasicMaterial({map, side: T.BackSide, fog: false, depthWrite: false})); m.renderOrder = -1; m.frustumCulled = false; scene.add(m); scene.background = new T.Color(sky);
  return {mesh: m, follow: (x, z) => m.position.set(x, hgt / 2 - hgt * horizon, z)};
}
// 뒤에서 본 카트(운전자 포함) + 바닥 그림자
export function kart(T, i = 0, h = 2.1) {
  const g = new T.Group(), s = prop(T, "kart" + ((i % 6) + 6) % 6, h, 1.13), sh = new T.Mesh(new T.CircleGeometry(h * .6, 16), new T.MeshBasicMaterial({color: 0, transparent: true, opacity: .35, depthWrite: false})); sh.rotation.x = -Math.PI / 2; sh.scale.y = .45; sh.position.y = .03; g.add(sh, s); g.spr = s; return g;
}
