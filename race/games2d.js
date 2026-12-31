// 기술 파티 2D 미니게임. 각 게임: {name, icon, view, how, start(ctx)} → {update(dt, t), stop()}
// ctx: g(2D 캔버스), W(), H(), ui(위에 겹치는 div), add(점수), toast(글, 좋음?), on(대상, 이벤트, 함수), ava
import {avatar, roundRect, COLORS, sfx, beep, splash} from "./core.js";
import {pick, shuffle, VEH, VCAT, COMM, DATA, FLOW, MCQ, HIST} from "./qs.js";

const IMG = {}; export const img = n => IMG[n] ||= (() => { const i = new Image(); i.src = `img/${n}.webp`; return i; })();
// 그림을 가운데(cx, cy) 기준 높이 h로 그린다. 아직 안 불러왔으면 false
export function pic(g, n, cx, cy, h, flip) { const im = img(n); if (!im.complete || !im.naturalWidth) return false; const w = h * im.naturalWidth / im.naturalHeight; if (flip) { g.save(); g.translate(cx, 0); g.scale(-1, 1); g.drawImage(im, -w / 2, cy - h / 2, w, h); g.restore(); } else g.drawImage(im, cx - w / 2, cy - h / 2, w, h); return true; }
// 아이 캐릭터(그림 6종, 색 번호로 고른다). 그림이 아직 없으면 블록 아바타
export function kid(g, x, y, s, ava = {}, opt = {}) { const im = img("kid" + ((ava.c || 0) % 6)); if (!im.complete || !im.naturalWidth) return avatar(g, x, y, s, ava, opt); const hh = s * 1.25, ww = hh * im.naturalWidth / im.naturalHeight; g.save(); g.translate(x, y); if (opt.tilt) g.rotate(opt.tilt); g.drawImage(im, -ww / 2, -hh / 2, ww, hh); g.restore(); }
export function cover(g, im, W, H, ox = 0) {
  if (!im.complete || !im.naturalWidth) { g.fillStyle = "#1b2440"; g.fillRect(0, 0, W, H); return; }
  const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s, x = -((ox % w) + w) % w;
  const k = Math.floor(ox / w), y = (H - h) / 2, tile = (px, flip) => { if (!flip) return g.drawImage(im, px, y, w, h); g.save(); g.translate(px + w, 0); g.scale(-1, 1); g.drawImage(im, 0, y, w, h); g.restore(); };
  tile(x, k & 1); if (x + w < W) tile(x + w - 1, !(k & 1)); // 한 장 걸러 좌우로 뒤집어 이음매를 없앤다
}
// 배경 그림 + 어둡게 덮기
export function scene2(g, name, W, H, dim = 0, ox = 0) { cover(g, img(name), W, H, ox); if (dim) { g.fillStyle = `rgba(5,10,25,${dim})`; g.fillRect(0, 0, W, H); } }
// 위에서 본 자동차
export function topCar(g, x, y, ang, col, s = 1) { g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s); g.fillStyle = "#0004"; roundRect(g, -20, -10, 44, 26, 8); g.fill(); g.fillStyle = col; roundRect(g, -22, -12, 44, 24, 8); g.fill(); g.fillStyle = "#9fd8ff"; roundRect(g, 2, -9, 10, 18, 3); g.fill(); g.fillStyle = "#7fb8df"; roundRect(g, -14, -9, 8, 18, 3); g.fill(); g.fillStyle = "#fff6c0"; g.fillRect(19, -10, 3, 5); g.fillRect(19, 5, 3, 5); g.restore(); }
// 보너스 퀴즈: 조작 위주 게임에도 교과 내용을 넣는다. update에서 quiz(dt)로 부른다(안 풀어도 게임은 계속)
export function quizPop(c, every = 13, up = false) { /* up: 세로 화면에서도 위쪽에 둔다(바닥에 볼 것이 있는 게임) */ let t = every * .5, open = null; return dt => { if (open) return; t -= dt; if (t > 0) return; const q = pick(MCQ), opts = shuffle(q.opts), el = document.createElement("div"); el.className = up ? "tyquiz up" : "tyquiz";
  el.innerHTML = `<p>📋 보너스 퀴즈 ⭐80</p><b>${q.q}</b>` + opts.map((o, i) => `<button type="button" data-qa="${i}">${o}</button>`).join(""); c.ui.appendChild(el); open = el; const close = () => { el.remove(); open = null; t = every; };
  el.querySelectorAll("[data-qa]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); if (opts[+b.dataset.qa] === q.opts[0]) { c.add(80); c.toast("📋 정답! +80", true); } else c.toast(`정답: ${q.opts[0]}`, false); close(); }); setTimeout(() => open === el && close(), 9000); }; }
export function banner(g, W, text, y = 60, col = "#000b") {
  g.font = `bold ${Math.min(26, W / 20)}px sans-serif`; const w = Math.min(W - 16, g.measureText(text).width + 40);
  g.fillStyle = col; roundRect(g, (W - w) / 2, y, w, 46, 14); g.fill(); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, W / 2, y + 23, W - 36);
}
const text = (g, t, x, y, size, col = "#fff", w) => { g.fillStyle = col; g.font = `bold ${size}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y, w); };

const R = n => Math.floor(Math.random() * n), SHIP_DECK = .62; // 배 그림에서 갑판 높이(위에서부터 비율)
export const G2D = {
  // 📦 분류 컨베이어: 카드가 내려오면 왼쪽/오른쪽 상자로 밀기

  // 🃏 연표 카드 뒤집기: 탈것과 발명 연도 짝 맞추기

  // 📡 모스 부호 리듬: 짧게 탭 = · , 길게 누르기 = −

  // ⚖️ 화물선 균형: 상자를 놓을 자리를 골라 배가 뒤집히지 않게
};
