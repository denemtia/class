// 기술 파티 실시간 카트 레이싱: 닫힌 서킷(굽이·헤어핀이 있는 진짜 트랙)을 바퀴 수로 도는 경주. 같은 판의 친구들 차가 한 트랙에 보인다.
// 조종간으로 좌우로 움직이고(길은 차가 알아서 따라 돈다), 드리프트·아이템이 있다. 문제는 주황 바닥 부스터를 밟을 때만 나온다.
// 차 위치는 (d = 트랙을 따라 달린 거리, x = 길 가운데에서 옆으로 벗어난 거리) 두 숫자다. 친구에게도 이 둘만 보낸다.
import {label} from "./games3d.js";
import {COLORS, sfx, zap} from "./core.js";
import {pick, shuffle, MCQ} from "./qs.js";
import * as M from "./models.js";
import * as S from "./scenery.js";

const BOTS = ["번개봇", "질주봇", "터보봇", "로켓봇", "바람봇"];
const DBGCUT = new URLSearchParams(location.search).get("cut"), /* 점검용: ?cut=1 이면 지름길로 저절로 들어간다 */ T1 = .6, T2 = 1.3, /* 드리프트를 이만큼(초) 끌면 미니 부스터 / 터보 */ HALF = 11, /* 길 반폭(m). 30명이 같이 달려서 넓게 */ BASE = 21, BOOST = 35, SLOW = 9;
// 트랙 3개: 조절점(미터)을 부드럽게 이어 닫힌 길을 만든다. 같은 판 학생은 모두 같은 트랙(c.seed로 고름)
// 트랙 5개(한 경기에 3개를 차례로). 저마다 모양·풍경·특징이 다르다
//  wall: 길 가장자리 턱 그림 [이름, 가로세로비, 높이m] · near: 길가 띠들(0번 = 출발선 관중석) · far: 그 뒤 먼 띠들 · hill: 언덕 · grip: 미끄러움(1 = 보통) · grav: 중력
const TRACKS = [
  {name: "🌇 노을 시티 서킷", tip: "곧은 길이 길어요 — 부스터를 아껴 쓰세요", sky: ["#ff9a55", "#e39a6c"], pano: ["pano-sunset", .25], floor: "#3b5234", road: "#4a4d57",
    wall: ["b-city-wall", 7.31, 1.9], near: [["b-city-stand", 3.87, 7.5], ["b-city-shops", 4.21, 8.5], ["b-city-shops", 4.21, 7]], far: [["b-city-far", 3.93, 26]],
    pts: [[0,0],[50,0],[100,0],[140,10],[156,44],[136,76],[100,78],[78,56],[52,56],[32,78],[42,110],[24,134],[-14,134],[-36,108],[-30,72],[-46,46],[-38,12]]},
  {name: "🏖️ 해안 마을 서킷", tip: "바닷가 언덕을 넘어요", sky: ["#5aa8ff", "#cfe6f5"], pano: ["pano-sky", .21, "#3f8fe0"], floor: "#e8d6a0", road: "#7d7f86", hill: [[.55, .24, 5]],
    wall: ["b-coast-wall", 5.79, 2], near: [["b-coast-stand", 5.29, 5.5], ["b-coast-beach", 4.3, 8], ["b-coast-far", 3.29, 9]], far: [["b-coast-far", 3.29, 20], ["b-coast-beach", 4.3, 15]],
    pts: [[0,0],[60,0],[112,-8],[146,18],[138,58],[100,72],[88,106],[112,138],[88,168],[42,162],[26,128],[40,88],[14,64],[-26,74],[-58,52],[-48,12]]},
  {name: "🌲 포레스트 마을", tip: "언덕 3개와 계단 내리막! 손가락처럼 굽은 길", sky: ["#7cc4ff", "#d9f0d0"], pano: ["pano-sky", .21, "#3f8fe0"], floor: "#4f8a3f", road: "#9a7b55", curb: ["#6b4f2a", "#d9c08a"], line: "#f0e2bd", hill: [[.2, .16, 7], [.5, .2, 10, 1], [.8, .15, 6]],
    wall: ["b-forest-fence", 7.31, 1.8], near: [["b-forest-village", 4.25, 7.5], ["b-forest-cliff", 3.75, 9], ["b-forest-far", 3.68, 10], ["b-forest-village", 4.25, 6.5]], far: [["b-forest-far", 3.68, 22], ["b-forest-cliff", 3.75, 17]],
    pts: [[0,0],[60,0],[110,0],[140,20],[140,56],[110,70],[60,66],[40,84],[60,104],[112,108],[140,128],[132,164],[96,176],[40,172],[-10,170],[-44,150],[-50,110],[-30,84],[-36,50],[-52,20],[-36,2]]},
  {name: "🧊 얼음 협곡", tip: "빙판이라 미끄러워요 — 미리미리 꺾어요", sky: ["#1b2a5a", "#a9d6f0"], pano: ["pano-ice", .27, "#1b2a5a"], floor: "#e9f4fb", road: "#cfeaf7", curb: ["#4dabf7", "#ffffff"], line: "#5aa9e6", grip: .42, scale: 1.1, hill: [[.36, .2, 4]], cutCol: "#a9dcf5",
    wall: ["b-ice-wall", 8.05, 1.9], near: [["b-ice-stand", 3.84, 7.5], ["b-ice-village", 5.79, 6.5], ["b-ice-far", 3.29, 10]], far: [["b-ice-far", 3.29, 26]],
    pts: [[0,0],[70,0],[128,12],[150,56],[118,92],[60,84],[26,112],[40,156],[96,170],[120,210],[84,244],[20,236],[-30,200],[-36,150],[-60,108],[-50,56],[-58,16]]},
  {name: "🌌 우주 네온 서킷", tip: "중력이 약해요 — 언덕에서 멀리 날아요", sky: ["#0b0d2a", "#1a1440"], back: "nebula", road: "#1c1840", curb: ["#2ee6ff", "#ff3df0"], line: "#7cf0ff", cutCol: "#3a2a8a", grav: 10, hill: [[.3, .1, 6], [.62, .1, 7]],
    wall: ["b-space-wall", 9.21, 1.8], near: [["b-space-stand", 3.69, 8], ["b-space-dock", 4.01, 9.5], ["b-space-dock", 4.01, 7.5]], far: [["b-space-far", 3.75, 26]],
    pts: [[0,0],[52,-6],[100,8],[118,44],[98,76],[112,110],[86,142],[44,136],[28,102],[-8,94],[-40,118],[-76,100],[-74,58],[-44,32],[-40,6]]},
];
// 조절점 → 2m 간격 점들(위치·진행 방향·오른쪽 방향·휘는 정도). at(d, x) = 트랙을 따라 d만큼 간 곳에서 오른쪽으로 x
// hill: [[가운데(0~1), 폭(0~1), 높이m, 계단?], …] 언덕 목록. 계단이면 내리막 쪽을 1.3m 턱으로 끊는다
export function buildTrack(pts, hill = []) {
  const SM = 13; let fine = []; const n = pts.length; for (let i = 0; i < n; i++) { const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let k = 0; k < 40; k++) { const t = k / 40, t2 = t * t, t3 = t2 * t; fine.push([0, 1].map(a => .5 * (2 * p1[a] + (-p0[a] + p2[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (-p0[a] + 3 * p1[a] - 3 * p2[a] + p3[a]) * t3))); } }
  for (let pass = 0; pass < 3; pass++) fine = fine.map((_, i) => { let sx = 0, sz = 0; for (let q = -SM; q <= SM; q++) { const p = fine[(i + q + fine.length) % fine.length]; sx += p[0]; sz += p[1]; } return [sx / (2 * SM + 1), sz / (2 * SM + 1)]; }); /* 급한 모서리를 둥글게 다듬는다 */
  const m = fine.length, cum = [0]; for (let i = 0; i < m; i++) { const a = fine[i], b = fine[(i + 1) % m]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = cum[m], N = Math.round(L / 2), ds = L / N, P = []; let j = 0; for (let i = 0; i < N; i++) { const s = i * ds; while (cum[j + 1] < s) j++; const f = (s - cum[j]) / (cum[j + 1] - cum[j]), a = fine[j], b = fine[(j + 1) % m]; P.push({x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f}); }
  P.forEach((p, i) => { const q = P[(i + 1) % N], r = P[(i + N - 1) % N], l = Math.hypot(q.x - r.x, q.z - r.z); p.tx = (q.x - r.x) / l; p.tz = (q.z - r.z) / l; p.nx = -p.tz; p.nz = p.tx; });
  P.forEach((p, i) => { const q = P[(i + 1) % N]; p.k = (p.tx * q.tz - p.tz * q.tx) / ds; }); // k > 0 이면 오른쪽으로 휜다
  P.forEach((p, i) => { const f = i / N; p.y = 0; for (const [c, w, hgt, steps] of hill) { const u = (f - c) / w + .5; if (u <= 0 || u >= 1) continue; let y = hgt * .5 * (1 - Math.cos(u * 2 * Math.PI)); if (steps && u > .5) y = Math.round(y / 1.3) * 1.3; p.y += y; } });
  P.forEach((p, i) => { p.g = (P[(i + 1) % N].y - P[(i + N - 1) % N].y) / (2 * ds); }); /* g: 기울기(오르막 +) */
  const at = (d, x = 0) => { const u = (((d % L) + L) % L) / ds, i = Math.floor(u) % N, f = u - Math.floor(u), a = P[i], b = P[(i + 1) % N], tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f, nx = -tz, nz = tx; return {x: a.x + (b.x - a.x) * f + nx * x, z: a.z + (b.z - a.z) * f + nz * x, y: a.y + (b.y - a.y) * f, g: a.g + (b.g - a.g) * f, tx, tz, k: a.k + (b.k - a.k) * f}; };
  return {P, N, L, ds, at, cut: findCut(P, N, ds, at)};
}
// 지름길 찾기: 트랙의 두 지점을 곧게 잇는 샛길 중, 다른 길과 부딪히지 않고 가장 많이 줄여 주는 것(40~130m 절약)
function findCut(P, N, ds, at) {
  let best = null; const st = 3;
  for (let i = Math.round(40 / ds); i < N - Math.round(90 / ds); i += st) for (let j = i + Math.round(70 / ds); j < N - Math.round(30 / ds) && (j - i) * ds < 260; j += st) {
    const a = P[i], b = P[j], len = Math.hypot(b.x - a.x, b.z - a.z), save = (j - i) * ds - len; if (len < 28 || save < 40 || save > 140 || (best && save <= best.save)) continue;
    const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len; if (dx * a.tx + dz * a.tz < .2 || dx * b.tx + dz * b.tz < .2) continue; /* 들어가고 나오는 각도가 너무 꺾이면 안 됨 */
    let ok = true; for (let m = 16; m <= len - 16 && ok; m += 4) { const px = a.x + dx * m, pz = a.z + dz * m; for (let q = 0; q < N; q += 2) { if ((q > i - 4 && q < i + 40 / ds) || (q > j - 40 / ds && q < j + 4)) continue; /* 갈라지고 합쳐지는 바로 옆 길은 봐준다 */ if (Math.hypot(P[q].x - px, P[q].z - pz) < 17) { ok = false; break; } } }
    if (ok) best = {s1: i * ds, s2: j * ds, len, save, dx, dz, side1: Math.sign(dx * a.nx + dz * a.nz) || 1, side2: -(Math.sign(dx * b.nx + dz * b.nz) || 1)};
  }
  if (!best) return null;
  // 샛길 모양: 트랙에서 같은 방향으로 갈라져 나가(오른쪽·왼쪽 차로에서 자연스럽게 빠진다) 부드럽게 휘어, 다시 같은 방향으로 합쳐지는 곡선
  const A = at(best.s1, best.side1 * (HALF - 3.5)), B = at(best.s2, best.side2 * (HALF - 3.5)), M = Math.hypot(B.x - A.x, B.z - A.z) * .9, fine = [];
  for (let i = 0; i <= 300; i++) { const u = i / 300, u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2; fine.push([h00 * A.x + h10 * M * A.tx + h01 * B.x + h11 * M * B.tx, h00 * A.z + h10 * M * A.tz + h01 * B.z + h11 * M * B.tz]); }
  const cum = [0]; for (let i = 0; i < 300; i++) cum.push(cum[i] + Math.hypot(fine[i + 1][0] - fine[i][0], fine[i + 1][1] - fine[i][1]));
  const len = cum[300], n = Math.round(len), step = len / n, pts = []; let j = 0; for (let i = 0; i <= n; i++) { const m = i * step; while (j < 299 && cum[j + 1] < m) j++; const f = (m - cum[j]) / (cum[j + 1] - cum[j] || 1); pts.push({x: fine[j][0] + (fine[j + 1][0] - fine[j][0]) * f, z: fine[j][1] + (fine[j + 1][1] - fine[j][1]) * f}); }
  pts.forEach((p, i) => { const u = i / n, sm = u * u * (3 - 2 * u); p.y = A.y + (B.y - A.y) * sm; }); pts.forEach((p, i) => { const q = pts[Math.min(n, i + 1)], r = pts[Math.max(0, i - 1)], l = Math.hypot(q.x - r.x, q.z - r.z); p.tx = (q.x - r.x) / l; p.tz = (q.z - r.z) / l; p.nx = -p.tz; p.nz = p.tx; });
  // m(샛길을 따라 간 거리), x(옆) → 자리. 양 끝 밖은 곧게 이어서(카메라가 앞뒤를 볼 때 쓴다)
  const pos = (m, x = 0) => { const u = Math.max(0, Math.min(n - 1e-6, m / step)), i = Math.floor(u), f = u - i, a = pts[i], b = pts[i + 1], tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f, over = m < 0 ? m : m > len ? m - len : 0; return {x: a.x + (b.x - a.x) * f + tx * over - tz * x, z: a.z + (b.z - a.z) * f + tz * over + tx * x, y: a.y + (b.y - a.y) * f, g: (b.y - a.y) / step, tx, tz, k: 0}; };
  return {...best, len, pts, pos, ratio: (best.s2 - best.s1) / len, near: (x, z, r) => pts.some(p => Math.abs(p.x - x) < r && Math.abs(p.z - z) < r && Math.hypot(p.x - x, p.z - z) < r)};
}
const ITEMS = {b: ["🚀", "부스터", "쓰면 2초 동안 엄청 빨라져요"], s: ["🛡️", "방패", "8초 동안 고깔·기름을 한 번 막아 줘요"], o: ["🛢️", "기름 뿌리기", "내 뒤에 기름을 뿌려요 — 밟은 친구가 미끄러져요"], t: ["⭐", "무적 질주", "4초 동안 빨라지고 아무것도 안 걸려요"]};
const padTex = T => padTex.t ||= (() => { const cv = document.createElement("canvas"); cv.width = 128; cv.height = 128; const g = cv.getContext("2d"); g.fillStyle = "#ff9a1f"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#fff"; g.lineWidth = 14; g.lineCap = "round"; g.lineJoin = "round"; for (const y of [40, 92]) { g.beginPath(); g.moveTo(24, y + 16); g.lineTo(64, y - 16); g.lineTo(104, y + 16); g.stroke(); } const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.repeat.x = 7; return t; })();
const wallTex = (T, cols = ["#e53935", "#ffffff"]) => wallTex[cols[0]] ||= (() => { const cv = document.createElement("canvas"); cv.width = 64; cv.height = 16; const g = cv.getContext("2d"); g.fillStyle = cols[0]; g.fillRect(0, 0, 32, 16); g.fillStyle = cols[1]; g.fillRect(32, 0, 32, 16); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(0, 12, 64, 4); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; return t; })();
const chkTex = T => chkTex.t ||= (() => { const cv = document.createElement("canvas"); cv.width = 64; cv.height = 64; const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 64, 64); g.fillStyle = "#111"; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32); const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(11, 1); t.magFilter = T.NearestFilter; return t; })();

export const GLIVE = {
  liverace: {name: "실시간 카트 레이싱", icon: "🏁", view: "3D", bg: "kart", live: true,
    how: "친구들과 <b>서킷 3개</b>(도시·해안·숲 마을·얼음·우주 중)를 차례로 도는 <b>3분</b> 카트 그랑프리(<b>3라운드</b>, 라운드마다 다 같이 3·2·1 출발)! <b>화면을 누른 채 좌우로 끌면</b> 차가 움직여요(방향키도 돼요). <b>굽은 길은 그냥 돌면 느려져요</b> — <b>💨 드리프트</b>를 누른 채 돌면 안 느려지고 불꽃이 모여서, 떼는 순간 <b>부스터</b>가 터져요! 🎁 <b>아이템 상자</b>를 먹고 아이템 버튼으로 써요. <b>주황 바닥 부스터</b>를 밟으면 문제가 나와요 — 맞히면 🚀 큰 가속! 길가의 <b>⚡ 지름길</b>(지도에 초록 점선)도 찾아보세요.",
    start(c) {
      const {T, scene, camera} = c, k0 = Math.abs(+(new URLSearchParams(location.search).get("track") ?? c.seed) || 0); let TR, TK, L, dome, boxes, pads, cones, world = [], far = [], bx, msc;
      // 트랙 하나를 짓는다(전에 있던 트랙은 치운다). 경기 시간의 1/3마다 다음 트랙으로 넘어간다
      const band = (pts, [o1, y1, o2, y2], mat, lift = 0, skip, closed, uvLen = 3) => { const n = pts.length + (closed ? 1 : 0), pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), nor = new Float32Array(n * 6), idx = []; let run = 0;
        for (let i = 0; i < n; i++) { const p = pts[i % pts.length]; if (i) { const q = pts[(i - 1) % pts.length]; run += Math.hypot(p.x - q.x, p.z - q.z); } const py = (p.y || 0) + lift; pos.set([p.x + p.nx * o1, y1 < -900 ? -1.5 : y1 + py, p.z + p.nz * o1, p.x + p.nx * o2, y2 + py, p.z + p.nz * o2], i * 6); uv.set([run / uvLen, 0, run / uvLen, 1], i * 4); nor[i * 6 + 1] = nor[i * 6 + 4] = 1; if (i < n - 1 && !(skip && skip(p, i))) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
        const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.BufferAttribute(uv, 2)); geo.setAttribute("normal", new T.BufferAttribute(nor, 3)); geo.setIndex(idx); const m = new T.Mesh(geo, mat); m.frustumCulled = false; scene.add(m); return m; };
      const load = k => { world.forEach(o => scene.remove(o));
        TR = TRACKS[k % TRACKS.length]; { const sc = TR.scale || 1.25; TK = buildTrack(TR.pts.map(p => [p[0] * sc, p[1] * sc]), TR.hill); } /* 길이 넓어진 만큼 트랙도 키워 굽이가 접히지 않게 */ L = TK.L; const before = new Set(scene.children); M.sky(T, scene, TR.sky[0], TR.sky[1], [50, 210]);
        dome = TR.pano ? S.skydome(T, scene, TR.pano[0], {horizon: TR.pano[1], sky: TR.pano[2]}) : (M.backdrop(T, scene, TR.back), null);
        const cxm = TK.P.reduce((a, p) => a + p.x, 0) / TK.N, czm = TK.P.reduce((a, p) => a + p.z, 0) / TK.N; if (TR.floor) { const f = S.floor(T, scene, TR.floor, 900); f.mesh.position.set(cxm, 0, czm); }
        // 길: 트랙 점들을 따라 한 바퀴 이어 붙인 띠(한 번만 만든다)
        { const n = TK.N + 1, pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), nor = new Float32Array(n * 6), idx = [], hw = HALF + .6; for (let i = 0; i < n; i++) { const p = TK.P[i % TK.N]; pos.set([p.x - p.nx * hw, p.y + .02, p.z - p.nz * hw, p.x + p.nx * hw, p.y + .02, p.z + p.nz * hw], i * 6); uv.set([0, i * TK.ds / 10, 1, i * TK.ds / 10], i * 4); nor[i * 6 + 1] = nor[i * 6 + 4] = 1; if (i < n - 1) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
          const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.BufferAttribute(uv, 2)); geo.setAttribute("normal", new T.BufferAttribute(nor, 3)); geo.setIndex(idx); const rm = new T.Mesh(geo, new T.MeshLambertMaterial({map: S.roadTex(T, 6, TR.road, TR.curb, TR.line), side: T.DoubleSide})); rm.frustumCulled = false; scene.add(rm); }
        // 그림 재질(가로로 거울 반복)
        const mat = nm => { const t = S.tex(T, nm).clone(); t.wrapS = T.MirroredRepeatWrapping; t.needsUpdate = true; return new T.MeshBasicMaterial({map: t, alphaTest: .5, side: T.DoubleSide}); }, C0 = TK.cut, cutNear = (p, o, r) => C0 && C0.near(p.x + p.nx * o, p.z + p.nz * o, r);
        // 트랙 턱(양쪽 낮은 벽, 트랙마다 다른 그림): 밖으로 못 나가게 막는다. 지름길 들머리·날머리만 틔워 둔다
        { const [wn, wa, wh] = TR.wall, wm = mat(wn); for (const side of [-1, 1]) band(TK.P, [side * (HALF + .1), 0, side * (HALF + .1), wh], wm, 0, p => cutNear(p, side * (HALF + .1), 4.6), true, wh * wa); }
        if (TR.hill) for (const side of [-1, 1]) { band(TK.P, [side * (HALF + .1), -.02, side * (HALF + 11.2), -.02], new T.MeshLambertMaterial({color: TR.floor, side: T.DoubleSide}), 0, null, true); band(TK.P, [side * (HALF + 11.2), -1000, side * (HALF + 11.2), 0], new T.MeshLambertMaterial({color: 0x8a6a45, side: T.DoubleSide}), 0, null, true); }
        // 배경 채우기: 트랙을 70m쯤씩 구간으로 나눠, 구간마다 다른 길가 띠(가게·마을·절벽·숲…)를 세운다. 출발선 앞뒤만 관중석. 그 뒤에는 먼 띠(빌딩·빙벽…)
        { const SEC = Math.max(4, Math.round(L / 70)), secOf = i => Math.floor((i % TK.N) / TK.N * SEC), nearOf = q => q === 0 || q === SEC - 1 ? 0 : 1 + (q * 7 + TRACKS.indexOf(TR)) % (TR.near.length - 1), farOf = q => Math.floor(q / 2) % TR.far.length;
          TR.near.forEach(([nm, aa, hh], j) => { const m = mat(nm); for (const side of [-1, 1]) { const o = side * (HALF + 5); band(TK.P, [o, 0, o, hh], m, 0, (p, i) => nearOf(secOf(i)) !== j || cutNear(p, o, 8), true, hh * aa); } });
          TR.far.forEach(([nm, aa, hh], j) => { const m = mat(nm); for (const side of [-1, 1]) { const o = side * (HALF + 11); band(TK.P, [o, 0, o, hh], m, 0, (p, i) => farOf(secOf(i)) !== j || cutNear(p, o, 10), true, hh * aa); } }); }
        const yaw = p => Math.atan2(-p.tx, -p.tz), flat = (w, hgt, mat, p, y) => { const g = new T.Group(), m = new T.Mesh(new T.PlaneGeometry(w, hgt), mat); m.rotation.x = -Math.PI / 2; g.add(m); g.position.set(p.x, y + (p.y || 0), p.z); g.rotation.order = "YXZ"; g.rotation.y = yaw(p); g.rotation.x = Math.atan(p.g || 0); scene.add(g); return g; };
        if (TK.cut) { const C = TK.cut, e = TK.at(C.s1 - 6, C.side1 * (HALF + 3)), sg = label(T, "⚡ 지름길", {w: 5, h: 1.3, bg: "#16a34a", fg: "#fff", font: 84}); sg.position.set(e.x, e.y + 4.6, e.z); scene.add(sg);
          const rt = S.roadTex(T, 2, TR.cutCol || "#b08a55", TR.curb, TR.line).clone(); rt.needsUpdate = true; const rm = band(C.pts, [-4.2, 0, 4.2, 0], new T.MeshLambertMaterial({map: rt, side: T.DoubleSide}), .015, null, false, 10); { const uv = rm.geometry.attributes.uv; for (let i = 0; i < uv.count; i += 2) { const v = uv.getX(i); uv.setXY(i, 0, v); uv.setXY(i + 1, 1, v); } uv.needsUpdate = true; } /* 찻길 무늬는 가로가 폭, 세로가 길이 */
          // 본 트랙과 겹치는 들머리·날머리에는 아무것도 세우지 않는다(o만큼 옆으로 떨어진 자리가 트랙에서 가까우면 건너뜀)
          const onTrack = (p, o, r) => { let m = 1e9; for (let q = 0; q < TK.N; q += 3) { const t = TK.P[q], dd = Math.abs(t.x - p.x - p.nx * o) + Math.abs(t.z - p.z - p.nz * o); if (dd < m) m = dd; } return m < r; };
          const [wn, wa, wh] = TR.wall, wm = mat(wn), [sn, sa, sh] = TR.near[1], sm = mat(sn);
          for (const sd of [-1, 1]) { band(C.pts, [sd * 4.2, 0, sd * 4.2, wh * .8], wm, 0, p => onTrack(p, sd * 4.2, HALF + 1.5), false, wh * .8 * wa); band(C.pts, [sd * 7, 0, sd * 7, sh * .85], sm, 0, p => onTrack(p, sd * 7, HALF + 7), false, sh * .85 * sa); } }
        // 결승선(바닥 체크무늬 + 구조물), 아이템 상자 줄, 문제 부스터, 고깔 — 모두 트랙 위 정해진 자리(같은 판이면 누구에게나 같다)
        { const p = TK.at(0); flat(HALF * 2, 3, new T.MeshBasicMaterial({map: chkTex(T)}), p, .04); const gan = S.prop(T, "startarch", 14, 1.57), l = label(T, "기술 파티 GP", {w: 8, h: 1.5, bg: "#c62828", fg: "#fff", font: 96}); gan.position.set(p.x, p.y, p.z); l.position.set(p.x, p.y + 14.6, p.z); scene.add(gan, l); }
        const rnd = n => { const v = Math.sin(n * 127.1 + TRACKS.indexOf(TR) * 31.7) * 43758.5453; return v - Math.floor(v); };
        boxes = []; for (let s = 70; s < L - 40; s += 140) for (let j = 0; j < 5; j++) { const x = (j - 2) * 4.4, p = TK.at(s, x), b = S.glow(T, ["#ff5b8a", "#ffd93d", "#5cffb0", "#5cd5ff", "#c77dff"][j], 2.6), l = label(T, "🎁", {w: 1.1, h: 1.1, bg: "#00000000", font: 200}); b.add(l); l.scale.setScalar(.42); b.position.set(p.x, p.y + 1.1, p.z); scene.add(b); boxes.push({s, x, m: b, off: 0}); }
        pads = [.3, .76].map(f => { const s = Math.round(L * f), p = TK.at(s); flat(HALF * 2, 4.5, new T.MeshBasicMaterial({map: padTex(T)}), p, .04); const sign = label(T, "❓ 문제 부스터", {w: 7, h: 1.4, bg: "#ff9a1f", fg: "#fff", font: 80}); sign.position.set(p.x, p.y + 5.5, p.z); scene.add(sign); return {s, lap: -1}; });
        cones = []; for (let i = 0; i < 9; i++) { const s = 45 + i * (L - 60) / 9 + rnd(i) * 18, x = (rnd(i + 20) * 2 - 1) * (HALF - 1.5); if (boxes.some(b => Math.abs(b.s - s) < 12) || pads.some(p => Math.abs(p.s - s) < 14)) continue; const p = TK.at(s, x), m = M.cone(T); m.scale.setScalar(1.5); m.position.set(p.x, p.y, p.z); scene.add(m); cones.push({s, x, m, off: 0}); }
        bx = TK.P.reduce((a, p) => [Math.min(a[0], p.x), Math.max(a[1], p.x), Math.min(a[2], p.z), Math.max(a[3], p.z)], [1e9, -1e9, 1e9, -1e9]); msc = 112 / Math.max(bx[1] - bx[0], bx[3] - bx[2]);
        world = scene.children.filter(o => !before.has(o)); far = world.filter(o => o.isSprite || (o.isGroup && (o.position.x || o.position.z))); }; /* far: 자리가 있는 낱개 물건 → 멀면 안 그린다 */
      load(k0);
      const slines = []; for (let i = 0; i < 14; i++) { const m = new T.Mesh(new T.BoxGeometry(.05, .05, 5), new T.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0})); m.userData = {x: (Math.random() < .5 ? -1 : 1) * (3 + Math.random() * 9), a: Math.random() * 50, y: .6 + Math.random() * 4}; scene.add(m); slines.push(m); }
      const fire = S.glow(T, "#ff7a1a", 1.8); fire.position.set(0, .45, .25); fire.visible = false; const sparkL = S.glow(T, "#5cd5ff", 1), sparkR = S.glow(T, "#5cd5ff", 1), bubble = S.glow(T, "#7cf0ff", 4.2); sparkL.position.set(-1, .25, 0); sparkR.position.set(1, .25, 0); bubble.position.y = .9; bubble.material.opacity = .45;
      const me = S.kart(T, c.ava?.c || 0); scene.add(me); me.add(fire, sparkL, sparkR, bubble);
      const meTag = label(T, "나", {w: 1.2, h: .5, bg: "#ffd93dee", font: 60}); meTag.position.y = 2.5; me.add(meTag);
      let d = 0, x = (Math.random() - .5) * 17, vx = 0, sp = 0, steer = 0, boostT = 0, slowT = 0, shieldT = 0, starT = 0, gave = 0, lap = 0, item = null, drift = false, charge = 0, quiz = null, quizT = 0, streak = 0, stage = 0, tot0 = 0, hold = 0, rdKey = "", lastK = 0, getT = 0, ky = 0, vky = 0, gy0 = 0, lastG = 0, camY = 0, cut = false, camOK = false, drag = null, oilN = 0, myOil = null, uiT = 0, near = null, now = 0; const keys = {}, hitOil = new Set();
      const camP = new T.Vector3(), camL = new T.Vector3(), place = (dl, xx, ct) => { const C = TK.cut; if (!ct || !C) return TK.at(dl, xx); return C.pos(((((dl % L) + L) % L) - C.s1) / C.ratio, xx); }; /* 지름길 위에서는 곧은 샛길을 따라 놓는다 */
      const oilMesh = new Map(), putOil = (id, od, ox) => { if (oilMesh.has(id)) return; const p = TK.at(od, ox), m = new T.Mesh(new T.CircleGeometry(1.6, 18), new T.MeshBasicMaterial({color: 0x120a1e, transparent: true, opacity: .85})); m.rotation.x = -Math.PI / 2; m.position.set(p.x, p.y + .06, p.z); scene.add(m); oilMesh.set(id, {m, d: od, x: ox}); };
      // 친구들(연습이거나 친구가 1명 이하면 봇이 같이 달린다)
      const rivals = new Map(), bots = BOTS.map((n, k) => ({uid: "bot" + k, name: n, ava: {c: (k * 3 + 1) % COLORS.length}, bot: {d: -4 - k * 3, x: (k - 2) * 3.6, ph: k * 1.7, v: BASE * (.85 + Math.random() * .2)}}));
      const rivalObj = p => { let r = rivals.get(p.uid); if (r) return r; const car = S.kart(T, p.ava?.c || 0), tag = label(T, p.name, {w: 2, h: .55, bg: "#ffffffdd", font: 56}); tag.position.y = 2.5; car.add(tag); scene.add(car); r = {car, d: 0, x: 0}; rivals.set(p.uid, r); return r; };
      c.ui.innerHTML = `<div class="stick"><i></i></div><button type="button" class="kbtn kitem" id="k-item" disabled>🎁<small>아이템</small></button><button type="button" class="kbtn kdrift" id="k-drift">💨<small>드리프트</small></button><div class="lrank"><b id="lr-rank">-</b><div id="lr-map"></div></div><canvas class="kmap" width="132" height="132"></canvas><div class="krank"><b id="k-rank">1</b>등</div><div class="klap">🏁 <b id="k-lap">1</b>바퀴째</div><div class="kquiz" hidden></div><div class="kget" hidden></div><div class="kround" hidden></div>`;
      const stick = c.ui.querySelector(".stick"), knob = stick.firstChild, itemB = c.ui.querySelector("#k-item"), driftB = c.ui.querySelector("#k-drift"), qEl = c.ui.querySelector(".kquiz"), getEl = c.ui.querySelector(".kget"), rdEl = c.ui.querySelector(".kround"), rankEl = c.ui.querySelector("#lr-rank"), mapEl = c.ui.querySelector("#lr-map"), mm = c.ui.querySelector(".kmap").getContext("2d"), kRank = c.ui.querySelector("#k-rank"), kLap = c.ui.querySelector("#k-lap");
      // 작은 지도: 트랙 모양 + 친구들 점
      const mp = p => [10 + (p.x - bx[0]) * msc, 10 + (p.z - bx[2]) * msc];
      const drawMap = all => { mm.clearRect(0, 0, 132, 132); mm.lineJoin = "round"; mm.beginPath(); TK.P.forEach((p, i) => { const [a, b] = mp(p); i ? mm.lineTo(a, b) : mm.moveTo(a, b); }); mm.closePath(); mm.strokeStyle = "#000a"; mm.lineWidth = 9; mm.stroke(); mm.strokeStyle = "#fff"; mm.lineWidth = 5; mm.stroke(); if (TK.cut) { const C = TK.cut; mm.strokeStyle = "#5cff8a"; mm.lineWidth = 3; mm.setLineDash([4, 3]); mm.beginPath(); C.pts.forEach((p, i) => { if (i % 6 && i < C.pts.length - 1) return; const [a1, b1] = mp(p); i ? mm.lineTo(a1, b1) : mm.moveTo(a1, b1); }); mm.stroke(); mm.setLineDash([]); } const [fa, fb] = mp(TK.P[0]); mm.fillStyle = "#111"; mm.fillRect(fa - 3, fb - 3, 6, 6);
        for (const a of all) { const [px, pz] = mp(TK.at(a.l)); mm.fillStyle = a.uid === "me" ? "#ffd93d" : "#4d8dff"; mm.beginPath(); mm.arc(px, pz, a.uid === "me" ? 5 : 3.2, 0, 7); mm.fill(); if (a.uid === "me") { mm.strokeStyle = "#000"; mm.lineWidth = 1.5; mm.stroke(); } } };
      c.on(window, "pointerdown", e => { if (e.target.closest?.("button")) return; drag = {x: e.clientX, id: e.pointerId}; stick.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; knob.style.transform = ""; });
      c.on(window, "pointermove", e => { if (!drag || e.pointerId !== drag.id) return; steer = Math.max(-1, Math.min(1, (e.clientX - drag.x) / 70)); knob.style.transform = `translateX(${steer * 34}px)`; });
      const up = e => { if (drag && e.pointerId === drag.id) { drag = null; steer = 0; stick.style.display = "none"; } }; c.on(window, "pointerup", up); c.on(window, "pointercancel", up);
      const endDrift = () => { if (!drift) return; drift = false; driftB.classList.remove("on"); if (charge >= T1) { boostT = Math.max(boostT, charge >= T2 ? 2.4 : 1.3); c.add(charge >= T2 ? 25 : 10); c.toast(charge >= T2 ? "🔥 드리프트 터보!" : "💨 미니 부스터!", true); zap(true); } charge = 0; };
      driftB.onpointerdown = e => { e.stopPropagation(); drift = true; charge = 0; driftB.classList.add("on"); }; driftB.onpointerup = driftB.onpointercancel = driftB.onpointerleave = endDrift;
      const use = () => { if (!item) return; const k = item; item = null; itemB.disabled = true; itemB.firstChild.textContent = "🎁"; itemB.lastChild.textContent = "아이템"; getEl.hidden = true; sfx("take");
        if (k === "b") { boostT = Math.max(boostT, 2.4); c.toast("🚀 부스터!", true); } if (k === "s") { shieldT = 8; c.toast("🛡️ 방패 8초!", true); } if (k === "t") { starT = 4; boostT = Math.max(boostT, 4); c.toast("⭐ 무적 질주!", true); }
        if (k === "o") { myOil = [Math.round(d - 3), Math.round(x * 10) / 10, ++oilN, stage]; putOil("me" + oilN, myOil[0], myOil[1]); c.toast("🛢️ 기름을 뿌렸다!", true); } };
      itemB.onpointerdown = e => { e.stopPropagation(); use(); };
      c.on(window, "keydown", e => { keys[e.key] = 1; if (e.key === "Shift" || e.code === "Space") { if (!drift) { drift = true; charge = 0; driftB.classList.add("on"); } } if (e.key === "x" || e.key === "Enter") use(); if (quiz && "123".includes(e.key)) qEl.querySelectorAll("button")[+e.key - 1]?.dispatchEvent(new Event("pointerdown")); });
      c.on(window, "keyup", e => { keys[e.key] = 0; if (e.key === "Shift" || e.code === "Space") endDrift(); });
      const bump = msg => { if (starT > 0) return false; if (shieldT > 0) { shieldT = 0; c.toast("🛡️ 방패가 막아 줬다!", true); return false; } slowT = 1.3; boostT = 0; streak = 0; c.add(-10); c.toast(msg, false); sfx("bad"); return true; };
      const ask = () => { const q = pick(MCQ), opts = shuffle([q.opts[0], ...shuffle(q.opts.slice(1)).slice(0, 2)]); quiz = q; quizT = 6; qEl.hidden = false; qEl.innerHTML = `<b>❓ ${q.q}</b><div>` + opts.map((o, i) => `<button type="button" data-qa="${i}">${o}</button>`).join("") + `</div><i></i>`;
        qEl.querySelectorAll("[data-qa]").forEach(b => b.addEventListener("pointerdown", e => { e.stopPropagation(); if (!quiz) return; if (opts[+b.dataset.qa] === q.opts[0]) { streak++; boostT = Math.max(boostT, 3.2); c.add(80 + streak * 10); c.toast(streak > 1 ? `🚀 ${streak}연속 정답 부스터!` : "🚀 정답 부스터!", true); zap(true); } else { streak = 0; c.toast(`정답은 「${q.opts[0]}」`, false); } quiz = null; qEl.hidden = true; })); };
      const near2 = (s, s2, r) => { const dd = Math.abs(s - s2); return Math.min(dd, L - dd) < r; }; // 트랙 위 두 자리가 가까운가(한 바퀴 넘어가는 곳 포함)
      camera.far = 900; 
      return {update(dt, t) {
        now += dt; const RL = c.len / 3, el = Math.max(0, c.len - c.left()), stg = Math.max(0, Math.min(2, Math.floor(el / RL))), HOLD = Math.min(4.5, RL * .3);
        hold = Math.max(0, HOLD - (el - stg * RL)); /* 라운드 시작 뒤 4.5초는 출발 준비(모든 기기가 같은 시계로 맞춘다) */
        if (stg !== stage) { stage = stg; tot0 += d; d = 0; lap = 0; cut = false; camOK = false; ky = vky = gy0 = 0; x = Math.max(-HALF + 1, Math.min(HALF - 1, x)); for (const o of oilMesh.values()) scene.remove(o.m); oilMesh.clear(); hitOil.clear(); myOil = null; quiz = null; qEl.hidden = true; load(k0 + stage); c.add(50); sp = 0; vx = 0; x = (Math.random() - .5) * 17; getEl.hidden = true; getT = 0; sfx("win"); }
        { const cnt = Math.ceil(hold - .7), key = hold > 0 ? stage + ":" + cnt : ""; if (key !== rdKey) { rdKey = key; rdEl.hidden = !key; if (key) { rdEl.innerHTML = `<small>ROUND</small><b>${stage + 1} <i>/ 3</i></b><span>${TR.name}</span><em>${TR.tip}</em><u>${cnt > 0 ? cnt : "GO!"}</u>`; if (cnt > 0 && cnt <= 3) sfx("tap"); else if (cnt <= 0) zap(true); } } }
        boostT = Math.max(0, boostT - dt); if (getT > 0 && (getT -= dt) <= 0) getEl.hidden = true; slowT = Math.max(0, slowT - dt); shieldT = Math.max(0, shieldT - dt); starT = Math.max(0, starT - dt);
        if (quiz) { quizT -= dt; qEl.lastChild.style.width = Math.max(0, quizT / 6 * 100) + "%"; if (quizT <= 0) { c.toast(`⏰ 정답은 「${quiz.opts[0]}」`, false); quiz = null; qEl.hidden = true; streak = 0; } }
        const st = Math.max(-1, Math.min(1, steer + (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0))), C = TK.cut, WALL = cut ? 3.6 : HALF - .8, off = Math.abs(x) >= WALL - .05; /* off: 턱(벽)에 붙었다 → 느려진다 */
        const curve = Math.min(1, Math.abs(lastK) * 28), /* 굽은 정도 0~1. 그냥 돌면 굽이에서 속도가 크게 줄고, 드리프트하면 오히려 조금 빨라진다 */ want = boostT ? BOOST : slowT ? SLOW : off ? 12 : keys.ArrowDown ? 10 : (drift ? BASE * (1 + .08 * curve) : BASE * (1 - .32 * curve)) * (1 - Math.max(-.25, Math.min(.3, lastG * 1.1))); /* 오르막은 느리고 내리막은 빠르다 */ sp += (want - sp) * Math.min(1, dt * (want > sp ? 2.2 : 3.5)); if (hold > .7) sp = 0; d += sp * dt * (cut ? C.ratio : 1);
        const s = ((d % L) + L) % L; if (DBGCUT && C && !cut && s < C.s1) x = C.side1 * (HALF - 2); if (!cut && C && Math.abs(s - C.s1) < 2 && x * C.side1 > HALF - 6.5) { cut = true; x = Math.max(-3.3, Math.min(3.3, x - C.side1 * (HALF - 3.5))); c.toast("⚡ 지름길!", true); sfx("take"); } /* 갈림목에서 그쪽 차로에 있으면 그대로 샛길로 이어진다(자리·방향이 끊기지 않음) */ else if (cut && s >= C.s2) { cut = false; x = C.side2 * (HALF - 3.5) + x; }
        const kk = cut ? 0 : TK.at(d).k; lastK = cut ? 0 : TK.at(d + 6).k;
        // 옆 움직임: 조종 + 굽은 길에서 바깥으로 밀리는 힘(빠를수록·급할수록 크다). 드리프트 중에는 더 날카롭게 돌고 덜 밀린다
        { const gr = TR.grip || 1; vx += (st * (drift ? 15 : 11) - vx) * Math.min(1, dt * (drift ? 5 : 7) * gr); x += vx * dt - kk * sp * sp * (drift ? .08 : .2) * (gr < 1 ? 1.6 : 1) * dt; } /* 빙판(grip < 1): 핸들이 늦게 먹고 굽이에서 더 밀린다 */ { const lim = cut ? 3.6 : HALF - .8; if (Math.abs(x) > lim) { x = Math.sign(x) * lim; vx = 0; } }
        if (drift && (Math.abs(st) > .3 || curve > .35) && sp > 12) charge += dt; const sparkC = charge >= T2 ? "#ff9a1f" : "#5cd5ff"; sparkL.visible = sparkR.visible = drift && charge > .25; if (sparkL.visible) { sparkL.material.color.set(sparkC); sparkR.material.color.set(sparkC); sparkL.scale.setScalar(.7 + Math.random() * (charge >= T1 ? 1.3 : .6)); sparkR.scale.copy(sparkL.scale); }
        const newLap = Math.floor(d / L); if (newLap > lap) { lap = newLap; c.add(80); c.toast(`🏁 ${lap + 1}바퀴째!`, true); sfx("win"); }
        const mpos = place(d, x, cut); lastG = mpos.g || 0;
        /* 높이: 땅을 따라가다, 땅이 갑자기 꺼지면(계단·언덕 꼭대기) 공중에 떴다가 떨어진다 */ { const gnd = mpos.y || 0; if (ky > gnd + .02) { vky -= (TR.grav || 26) * dt; ky = Math.max(gnd, ky + vky * dt); if (ky === gnd) { if (vky < -7) sfx("tap"); vky = 0; } } else { vky = Math.max(0, Math.min(9, (gnd - gy0) / Math.max(dt, .001))); ky = gnd; } gy0 = gnd; }
        me.position.set(mpos.x, ky, mpos.z); me.spr.material.rotation = (slowT ? Math.sin(t / 50) * .5 : 0) - kk * 9 - vx * (drift ? .035 : .014); fire.visible = boostT > 0; fire.scale.setScalar(1.5 + Math.random() * .8); bubble.visible = shieldT > 0 || starT > 0; if (bubble.visible) bubble.material.color.set(starT > 0 ? `hsl(${t / 3 % 360},90%,65%)` : "#7cf0ff");
        slines.forEach(m => { const u = m.userData; u.a -= sp * dt * .5; if (u.a < -6) u.a = 20 + Math.random() * 40; const p = TK.at(d + u.a, x * .5 + u.x); m.material.opacity = boostT ? .7 : 0; m.position.set(p.x, (p.y || 0) + u.y, p.z); m.rotation.y = Math.atan2(p.tx, p.tz); });
        // 카메라: 차 뒤에서 트랙 방향을 따라 본다
        const cr = cut ? C.ratio : 1, cp = place(d - 9.5 * cr, x * .82, cut), lk = place(d + 11 * cr, x * .6, cut), ck = camOK ? Math.min(1, dt * 9) : 1; camOK = true; camP.lerp({x: cp.x, y: (cp.y || 0) + 4.6, z: cp.z}, ck); camL.lerp({x: lk.x, y: (lk.y || 0) + 1.2, z: lk.z}, ck); camera.position.copy(camP); camera.lookAt(camL); camera.rotation.z += -kk * 2.2 - vx * .004; camera.fov = 72 + (sp - BASE) * .7; camera.updateProjectionMatrix(); if (dome) dome.follow(cp.x, cp.z);
        // 아이템 상자·문제 부스터·고깔
        if (!cut) for (const b of boxes) { if (b.off && now > b.off) { b.off = 0; b.m.visible = true; } if (!b.off && near2(s, b.s, 1.7) && Math.abs(x - b.x) < 1.9) { b.off = now + 5; b.m.visible = false; if (!item) { item = pick(["b", "b", "s", "o", "o", "t"]); itemB.disabled = false; itemB.firstChild.textContent = ITEMS[item][0]; itemB.lastChild.textContent = ITEMS[item][1]; getEl.innerHTML = `<i>${ITEMS[item][0]}</i><b>${ITEMS[item][1]} 획득!</b><span>${ITEMS[item][2]}</span><small>왼쪽 아래 버튼(또는 X 키)으로 써요</small>`; getEl.hidden = false; getT = 2.6; sfx("take"); } else c.add(10); } }
        if (!cut) for (const p of pads) if (p.lap !== lap && near2(s, p.s, 2.4) && Math.abs(x) <= HALF) { p.lap = lap; if (!quiz) ask(); }
        if (!cut) for (const k of cones) { if (k.off && now > k.off) { k.off = 0; k.m.visible = true; } if (!k.off && near2(s, k.s, 1.5) && Math.abs(x - k.x) < 1.5) { k.off = now + 7; k.m.visible = false; bump("💥 고깔에 부딪혔다!"); } }
        gave += sp * dt; if (gave >= 10) { c.add(Math.floor(gave / 10) * 5); gave %= 10; }
        c.send && c.send({d: Math.round((tot0 + d) * 10) / 10, b: Math.round(tot0 * 10) / 10, c: cut ? 1 : 0, x: Math.round(x * 10) / 10, s: Math.round(sp), t: c.now(), o: myOil});
        // 상대 위치 + 상대가 뿌린 기름
        let ps = c.peers ? c.peers().filter(p => p.rp) : [];
        if (!c.live || ps.length < 2) ps = [...ps, ...bots.slice(0, c.live ? 3 : bots.length).map(b => { b.bot.v += (BASE * (.8 + Math.random() * .45) - b.bot.v) * dt * .5; if (hold > .7) b.bot.v = 0; b.bot.d += b.bot.v * dt; b.bot.ph += dt * .5; return {...b, rp: {d: b.bot.d, b: tot0, x: b.bot.x + Math.sin(b.bot.ph) * 3, s: b.bot.v, t: c.now()}}; })];
        const all = [{uid: "me", name: "나", d: tot0 + d, l: d}];
        for (const p of ps) { const r = rivalObj(p), pd = p.rp.d + (p.rp.s || 0) * Math.max(0, Math.min(2, (c.now() - (p.rp.t || c.now())) / 1000));
          r.d += (pd - r.d) * Math.min(1, dt * 5); r.x += ((p.rp.x || 0) - r.x) * Math.min(1, dt * 5); const rl = r.d - (p.rp.b || 0), rp = place(rl, r.x, p.rp.c); r.car.position.set(rp.x, rp.y || 0, rp.z); r.car.visible = Math.hypot(rp.x - mpos.x, rp.z - mpos.z) < 150 && (!near || near.has(p.uid)); all.push({uid: p.uid, name: p.name, d: r.d, l: rl});
          if (p.rp.o && p.rp.o[3] === stage) putOil(p.uid + ":" + p.rp.o[2], p.rp.o[0], p.rp.o[1]); }
        for (const [id, o] of oilMesh) { if (o.d < d - L * .9) { scene.remove(o.m); oilMesh.delete(id); continue; } if (!cut && !id.startsWith("me") && !hitOil.has(id) && near2(s, ((o.d % L) + L) % L, 1.6) && Math.abs(o.x - x) < 1.9) { hitOil.add(id); bump("🛢️ 기름에 미끄러졌다!"); } }
        uiT -= dt; if (uiT <= 0) { uiT = .3; for (const o of far) { const v = Math.abs(o.position.x - mpos.x) + Math.abs(o.position.z - mpos.z) < 150; if (o.userData.off !== !v) { o.userData.off = !v; o.visible = v && !o.userData.gone; } } near = all.length > 9 ? new Set([...all].sort((a, b) => Math.abs(a.l - d) - Math.abs(b.l - d)).slice(0, 9).map(a => a.uid)) : null; drawMap(all); all.sort((a, b) => b.d - a.d); const k = all.findIndex(a => a.uid === "me") + 1, lo = all[all.length - 1].d, hi = Math.max(lo + 1, all[0].d);
          rankEl.textContent = `${all.length}명 중`; kRank.textContent = k; kLap.textContent = `ROUND ${stage + 1}/3 · ${lap + 1}`; mapEl.innerHTML = all.map(a => `<i class="${a.uid === "me" ? "me" : ""}" style="left:${(a.d - lo) / (hi - lo) * 100}%" title="${a.name}"></i>`).join(""); if (!quiz) c.banner(off ? "⚠️ 벽에 붙으면 느려져요 — 가운데로!" : drift ? (charge >= T2 ? "🔥 지금 떼면 터보!" : charge >= T1 ? "💨 떼면 미니 부스터! (더 끌면 터보)" : "드리프트 중 — 굽이에서도 안 느려져요") : curve > .4 ? "↪ 커브! 💨 드리프트를 누르면 안 느려지고 부스터가 모여요" : "🎁 상자를 먹고, 주황 바닥에서 문제를 맞혀요"); }
      }};
    }},
};
