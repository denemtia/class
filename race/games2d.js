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
export function quizPop(c, every = 13) { let t = every * .5, open = null; return dt => { if (open) return; t -= dt; if (t > 0) return; const q = pick(MCQ), opts = shuffle(q.opts), el = document.createElement("div"); el.className = "tyquiz";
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
  cargo: {topic: "t", name: "컨테이너 싣기", icon: "🚢", view: "2D", bg: "harbor", how: "크레인에 매달린 컨테이너를 배에 실어요! <b>갑판의 칸을 탭</b>하면 그 자리에 내려놓아요. 무거운 짐(숫자가 큰 것)이 한쪽에 몰리면 <b>배가 기울어 쏟아져요</b> — 좌우 무게를 맞추세요. 맨 아래층을 다 채우면 <b>출항 보너스</b>! 배는 무게 중심이 가운데 있어야 안전해요.", start(c) {
    const COLS = 8, MAXH = 4, LIMIT = 11, WCOL = ["#4d8dff", "#ffb23d", "#ff5b5b"]; let grid, piece, tilt = 0, spill = 0, hover = -1, timer = 0, fall = null;
    const newPiece = () => { piece = {wide: Math.random() < .3 ? 2 : 1, wt: 1 + R(3)}; timer = 4.5; }, reset = () => { grid = Array.from({length: MAXH}, () => Array(COLS).fill(null)); }; reset(); newPiece();
    const hgt = col => { let r = 0; while (r < MAXH && grid[r][col]) r++; return r; }, tq = () => grid.reduce((a, row) => a + row.reduce((b, v, j) => b + (v ? v.wt / v.wide * (j - (COLS - 1) / 2) : 0), 0), 0);
    const geo = () => { const w = c.W(), h = c.H(), cw = w * .59 / COLS; return {w, h, cw, ch: cw * .6, dx: w / 2 - w * .37, dy: h * .6}; };
    const colAt = x => { const {cw, dx} = geo(); return Math.max(0, Math.min(COLS - piece.wide, Math.floor((x - dx) / cw - (piece.wide - 1) / 2))); };
    const drop = col => { if (spill || fall) return; const r = Math.max(hgt(col), piece.wide > 1 ? hgt(col + 1) : 0); if (r >= MAXH) return c.toast("거긴 너무 높아요!", false); fall = {col, r, k: 0, p: piece}; sfx("tap"); };
    const land = () => { const {col, r, p} = fall; fall = null; for (let k = 0; k < p.wide; k++) grid[r][col + k] = {...p, head: k === 0}; c.add(10); sfx("take");
      if (Math.abs(tq()) > LIMIT) { spill = 1.3; c.add(-40); c.toast("💦 한쪽이 너무 무거워 쏟아졌어요!", false); sfx("bad"); splash(); setTimeout(() => { reset(); spill = 0; }, 1300); }
      else if (grid[0].every(Boolean)) { const bal = Math.abs(tq()) < 3; c.add(100 + (bal ? 50 : 0)); c.toast(bal ? "⛵ 균형 완벽! 출항 +150" : "⛵ 한 층 완성! 출항 +100", true); sfx("win"); grid.shift(); grid.push(Array(COLS).fill(null)); }
      newPiece(); };
    c.on(window, "pointermove", e => { hover = colAt(e.clientX); });
    c.on(window, "pointerdown", e => { if (e.target.closest?.("button, .tyquiz")) return; hover = colAt(e.clientX); drop(hover); });
    c.on(window, "keydown", e => { if (hover < 0) hover = 3; if (e.key === "ArrowLeft") hover = Math.max(0, hover - 1); if (e.key === "ArrowRight") hover = Math.min(COLS - piece.wide, hover + 1); if (e.key === "ArrowDown" || e.code === "Space") drop(Math.min(hover, COLS - piece.wide)); });
    const quiz = quizPop(c, 15);
    return {update(dt, t) { quiz(dt);
      const g = c.g, {w, h, cw, ch, dy} = geo(), T0 = tq(); tilt += (Math.max(-LIMIT, Math.min(LIMIT, T0)) * .012 + (spill ? Math.sign(T0) * .25 : 0) - tilt) * Math.min(1, dt * 5);
      if (!fall && !spill) { timer -= dt; if (timer <= 0) { const free = [...Array(COLS - piece.wide + 1).keys()].filter(j => Math.max(hgt(j), piece.wide > 1 ? hgt(j + 1) : 0) < MAXH); free.length ? drop(pick(free)) : reset(); } } // 너무 오래 끌면 아무 데나 떨어진다
      if (fall) { fall.k += dt * 3.2; if (fall.k >= 1) land(); }
      scene2(g, "harbor", w, h);
      const box = (x, y, p) => { const bw = cw * p.wide - 3; if (!pic(g, "container", x + bw / 2, y + ch / 2, ch * 1.25)) { g.fillStyle = "#3a6fb0"; g.fillRect(x, y, bw, ch - 2); } if (p.wide > 1) pic(g, "container", x + bw * .75, y + ch / 2, ch * 1.25); g.globalAlpha = .55; g.fillStyle = WCOL[p.wt - 1]; roundRect(g, x, y + 1, bw, ch - 3, 4); g.fill(); g.globalAlpha = 1; g.strokeStyle = "#0008"; g.lineWidth = 2; g.stroke(); text(g, `${p.wt}t`, x + bw / 2, y + ch / 2, ch * .5, "#fff"); };
      g.save(); g.translate(w / 2, dy + Math.sin(t / 500) * 4 + (spill ? 26 : 0)); g.rotate(tilt);
      const sim = img("ship"), sw = w * .86, sh = sim.naturalWidth ? sw * sim.naturalHeight / sim.naturalWidth : sw * .3; if (sim.naturalWidth) g.drawImage(sim, -sw / 2, -sh * SHIP_DECK, sw, sh); else { g.fillStyle = "#b5402f"; g.fillRect(-w * .38, -10, w * .76, 60); }
      const X = j => -w * .37 + j * cw, Yr = r => -6 - (r + 1) * ch;
      for (let j = 0; j < COLS; j++) { g.strokeStyle = "#ffffff55"; g.lineWidth = 1.5; g.setLineDash([5, 5]); g.strokeRect(X(j) + 1, Yr(hgt(j)), cw - 3, ch - 2); g.setLineDash([]); }
      grid.forEach((row, r) => row.forEach((v, j) => { if (v && v.head) box(X(j), Yr(r) + (spill ? spill * 0 : 0), v); }));
      if (hover >= 0 && !fall && !spill) { const j = Math.min(hover, COLS - piece.wide), r = Math.max(hgt(j), piece.wide > 1 ? hgt(j + 1) : 0); if (r < MAXH) { g.globalAlpha = .45; box(X(j), Yr(r), piece); g.globalAlpha = 1; } }
      if (fall) box(X(fall.col), Yr(MAXH + 2) + (Yr(fall.r) - Yr(MAXH + 2)) * fall.k * fall.k, fall.p);
      g.restore(); g.fillStyle = "#1f6fd0aa"; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * .68 + Math.sin(x / 40 + t / 400) * 5); g.lineTo(w, h); g.fill();
      // 크레인에 매달린 다음 짐 + 남은 시간 + 무게 균형 막대
      if (!fall && !spill) { const hx = hover >= 0 ? w / 2 - w * .37 + (Math.min(hover, COLS - piece.wide) + piece.wide / 2) * cw : w / 2, hy = h * .2; g.strokeStyle = "#222"; g.lineWidth = 3; g.beginPath(); g.moveTo(hx, 44); g.lineTo(hx, hy); g.stroke(); box(hx - cw * piece.wide / 2, hy, piece); g.fillStyle = "#0008"; g.fillRect(hx - 40, hy - 12, 80, 6); g.fillStyle = timer < 1.5 ? "#ff5b5b" : "#5cffb0"; g.fillRect(hx - 40, hy - 12, 80 * Math.max(0, timer / 4.5), 6); }
      const mx = w / 2, my = h * .93, mw = Math.min(w * .6, 420); g.fillStyle = "#000b"; roundRect(g, mx - mw / 2 - 10, my - 20, mw + 20, 40, 12); g.fill(); g.fillStyle = "#5cffb0"; g.fillRect(mx - mw * .14, my - 6, mw * .28, 12); g.fillStyle = "#ff5b5b"; g.fillRect(mx - mw / 2, my - 6, mw * .12, 12); g.fillRect(mx + mw * .38, my - 6, mw * .12, 12);
      g.fillStyle = "#fff"; g.beginPath(); g.arc(mx + Math.max(-1, Math.min(1, T0 / LIMIT)) * mw * .44, my, 10, 0, 7); g.fill(); text(g, "◀ 왼쪽 무거움", mx - mw / 2 + 58, my - 28, 12, "#fff"); text(g, "오른쪽 무거움 ▶", mx + mw / 2 - 62, my - 28, 12, "#fff"); text(g, "⚖️ 무게 중심", mx, my - 28, 13, "#ffd93d");
      c.banner?.("갑판 칸을 탭해 싣기 — 좌우 무게를 맞춰요");
    }};
  }},

  // ⚖️ 화물선 균형: 상자를 놓을 자리를 골라 배가 뒤집히지 않게
};
