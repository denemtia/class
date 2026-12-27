// 기술 파티 2D 미니게임. 각 게임: {name, icon, view, how, start(ctx)} → {update(dt, t), stop()}
// ctx: g(2D 캔버스), W(), H(), ui(위에 겹치는 div), add(점수), toast(글, 좋음?), on(대상, 이벤트, 함수), ava
import {avatar, roundRect, COLORS, sfx} from "./core.js";
import {pick, shuffle, VEH, VCAT, COMM, DATA, FLOW, MCQ, HIST, MORSE} from "./qs.js";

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

const SHIP_DECK = .62; // 배 그림에서 갑판 높이(위에서부터 비율)
export const G2D = {
  // 📦 분류 컨베이어: 카드가 내려오면 왼쪽/오른쪽 상자로 밀기

  // 🃏 연표 카드 뒤집기: 탈것과 발명 연도 짝 맞추기

  // 📡 모스 부호 리듬: 짧게 탭 = · , 길게 누르기 = −
  morse: {name: "모스 부호 리듬", icon: "📡", view: "2D", bg: "key", how: "큰 버튼을 <b>짧게 탭하면 ·</b>, <b>길게 누르면 −</b>. 화면의 부호를 따라 쳐서 단어를 보내요!", start(c) {
    const WORDS = ["SOS", "NET", "TEN", "SAT", "MAN", "MOON", "NOTE", "SEAT", "TEAM", "MAIN", "SIT", "TIME"].filter(w => [...w].every(ch => MORSE[ch]));
    let word = pick(WORDS), li = 0, typed = "", down = 0;
    c.ui.innerHTML = `<button type="button" class="mbtn" data-key>누르기</button>`;
    const btn = c.ui.querySelector("[data-key]");
    const press = () => { down = performance.now(); btn.classList.add("on"); };
    const release = () => { if (!down) return; const ms = performance.now() - down; down = 0; btn.classList.remove("on"); typed += ms > 260 ? "−" : "·";
      const want = MORSE[word[li]];
      if (!want.startsWith(typed)) { c.toast(`틀렸다! ${word[li]} = ${want}`, false); typed = ""; c.add(-10); return; }
      if (typed === want) { c.add(40); typed = ""; li++; if (li >= word.length) { c.add(80); c.toast(`📨 ${word} 전송 완료!`, true); word = pick(WORDS); li = 0; } } };
    btn.addEventListener("pointerdown", e => { e.preventDefault(); press(); }); c.on(window, "pointerup", release);
    c.on(window, "keydown", e => { if (e.code === "Space" && !down) press(); }); c.on(window, "keyup", e => { if (e.code === "Space") release(); });
    return {update() {
      const g = c.g, w = c.W(), h = c.H(); scene2(g, "telegraph", w, h, .3); g.fillStyle = "#0008"; roundRect(g, w * .14, h * .1, w * .72, h * .46, 24); g.fill();
      text(g, "보낼 단어", w / 2, h * .16, 18, "#7dff9b");
      [...word].forEach((ch, i) => { const x = w / 2 + (i - (word.length - 1) / 2) * Math.min(120, w / (word.length + 1)); text(g, ch, x, h * .26, 52, i < li ? "#5cffb0" : i === li ? "#ffd93d" : "#557"); text(g, MORSE[ch], x, h * .36, 34, i === li ? "#fff" : "#557"); });
      text(g, typed || " ", w / 2, h * .48, 48, "#ffd93d"); if (down) { const k = Math.min(1, (performance.now() - down) / 260); g.fillStyle = k >= 1 ? "#ff9b3d" : "#5cd5ff"; g.fillRect(w * .3, h * .54, w * .4 * k, 10); }
    }};
  }},

  // ⚖️ 화물선 균형: 상자를 놓을 자리를 골라 배가 뒤집히지 않게
  cargo: {name: "화물선 균형 잡기", icon: "⚖️", view: "2D", bg: "harbor", how: "상자가 오면 <b>갑판 칸을 눌러</b> 실어요. 한쪽으로 너무 기울면 짐이 쏟아져요! 5칸을 다 채우면 출항 보너스.", start(c) {
    let slots, box, tilt = 0, sink = 0; const reset = () => { slots = [0, 0, 0, 0, 0]; box = 1 + Math.floor(Math.random() * 3); };
    reset(); const tq = () => slots.reduce((a, w, i) => a + w * (i - 2), 0);
    c.ui.innerHTML = `<div class="cgslots">${[0, 1, 2, 3, 4].map(i => `<button type="button" data-cg="${i}"></button>`).join("")}</div>`;
    const btns = [...c.ui.querySelectorAll("[data-cg]")];
    const draw = () => btns.forEach((b, i) => { b.textContent = slots[i] ? `📦${slots[i]}` : "+"; b.classList.toggle("full", !!slots[i]); });
    btns.forEach((b, i) => b.onclick = () => { if (slots[i] || sink) return; slots[i] = box; c.add(15); box = 1 + Math.floor(Math.random() * 3);
      if (Math.abs(tq()) > 3) { sink = 1.2; c.add(-40); c.toast("💦 기울어서 짐이 쏟아졌다!", false); setTimeout(() => { reset(); draw(); sink = 0; }, 1200); }
      else if (slots.every(Boolean)) { c.add(120); c.toast("⛵ 수평 유지! 출항!", true); setTimeout(() => { reset(); draw(); }, 600); }
      draw(); });
    draw(); const quiz = quizPop(c, 14);
    return {update(dt, t) { quiz(dt);
      const g = c.g, w = c.W(), h = c.H(); tilt += (Math.max(-4, Math.min(4, tq())) * .07 - tilt) * Math.min(1, dt * 6);
      scene2(g, "harbor", w, h);
      g.save(); g.translate(w / 2, h * .6 + Math.sin(t / 500) * 4 + (sink ? 30 : 0)); g.rotate(tilt + (sink ? .3 : 0));
      const sim = img("ship"), sw = w * .86, sh = sim.naturalWidth ? sw * sim.naturalHeight / sim.naturalWidth : sw * .3; if (sim.naturalWidth) g.drawImage(sim, -sw / 2, -sh * SHIP_DECK, sw, sh); else { g.fillStyle = "#b5402f"; g.fillRect(-w * .38, -10, w * .76, 60); }
      slots.forEach((s, i) => { if (!s) return; const bw = w * .105, x0 = -w * .37 + i * w * .118; for (let k = 0; k < s; k++) { const y0 = -6 - (k + 1) * 26; if (pic(g, "container", x0 + bw / 2, y0 + 12, 30)) continue; g.fillStyle = ["#e0563a", "#3a8fe0", "#e0b13a"][(i + k) % 3]; roundRect(g, x0, y0, bw, 24, 3); g.fill(); g.strokeStyle = "#0004"; g.lineWidth = 2; for (let r = 1; r < 6; r++) { g.beginPath(); g.moveTo(x0 + bw * r / 6, y0 + 3); g.lineTo(x0 + bw * r / 6, y0 + 21); g.stroke(); } } text(g, s, x0 + bw / 2, -6 - s * 26 - 14, 18, "#fff"); });
      g.restore(); g.fillStyle = "#1f6fd0aa"; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * .66 + Math.sin(x / 40 + t / 400) * 5); g.lineTo(w, h); g.fill(); g.save();
      g.restore();
      banner(g, w, `다음 상자 무게: ${"📦".repeat(box)} (${box})`, 58, "#0b4a7acc");
      text(g, Math.abs(tq()) <= 1 ? "⚖️ 수평" : tq() < 0 ? "↙ 왼쪽으로 기울어짐" : "↘ 오른쪽으로 기울어짐", w / 2, h * .2, 22, Math.abs(tq()) > 2 ? "#ffef5c" : "#0b2a4a");
    }};
  }},
};
