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
  conveyor: {name: "분류 컨베이어", icon: "📦", view: "2D", bg: "key", how: "카드가 벨트를 타고 내려와요! 벨트 아래 <b>왼쪽·오른쪽 상자를 탭</b>(또는 그쪽으로 밀기)해서 분류해요. <b>많이 맞출수록 벨트가 1개 → 2개 → 3개로 늘어나고</b>, 벨트마다 분류 기준이 달라요. 연속으로 맞추면 더 빨라져요!", start(c) {
    const veh = (a, b) => ({l: a, r: b, pool: VEH.filter(v => v.c === a || v.c === b).map(v => ({t: `${v.e} ${v.n}`, c: v.c}))});
    const sets = shuffle([
      {l: "자료", r: "정보", pool: DATA.map(d => ({t: d.t, c: d.c}))},
      {l: "유선", r: "무선", pool: COMM.map(d => ({t: `${d.e} ${d.n}`, c: d.c}))},
      {l: "송신", r: "수신", pool: FLOW.filter(d => d.c !== "전송").map(d => ({t: `${d.e} ${d.n}`, c: d.c}))},
      veh("육상", "해상"), veh("항공", "우주"), veh("육상", "항공"), veh("해상", "우주"),
    ]);
    // 벨트: 맞힌 개수에 따라 1 → 2 → 3개. 벨트마다 기준(set)이 다르고 15초마다 다음 기준으로 넘어간다
    const NEED = [0, 4, 10], belts = []; let el = 0, right = 0, streak = 0, speed = 1, fly = [], rot = -1;
    const setOf = i => sets[(i + Math.max(0, rot)) % sets.length];
    const send = (i, dir) => { const b = belts[i]; if (!b || !b.card) return; const S = setOf(i), card = b.card, ok = (dir < 0 ? S.l : S.r) === card.c; streak = ok ? streak + 1 : 0; if (ok) right++; c.add(ok ? 40 + streak * 10 + (belts.length - 1) * 15 : -20);
      c.toast(ok ? (streak > 1 ? `🔥 ${streak}연속!` : "딱 맞아!") : `${card.t} → ${card.c}`, ok); fly.push({...card, i, dir, k: 0, ok}); b.card = null; b.wait = .25; speed = ok ? Math.min(3, 1 + streak * .15) : 1; };
    let sx0 = null; c.on(window, "pointerdown", e => { sx0 = e.clientX; });
    c.on(window, "pointerup", e => { if (sx0 == null) return; const cw = c.W() / belts.length, i = Math.min(belts.length - 1, Math.floor(sx0 / cw)), d = e.clientX - sx0; send(i, Math.abs(d) > 40 ? Math.sign(d) : sx0 - i * cw < cw / 2 ? -1 : 1); sx0 = null; });
    const lowest = () => belts.reduce((m, b, i) => b.card && (m < 0 || b.card.y > belts[m].card.y) ? i : m, -1); // 키보드는 가장 아래까지 온 카드를 보낸다
    c.on(window, "keydown", e => { if (e.key === "ArrowLeft") send(lowest(), -1); if (e.key === "ArrowRight") send(lowest(), 1); });
    return {update(dt) {
      el += dt; const g = c.g, w = c.W(), h = c.H();
      const r = Math.floor(el / 15); if (r !== rot) { if (rot >= 0) { belts.forEach(b => b.card = null); c.toast("분류 기준이 바뀌었어요!", true); } rot = r; } // 기준이 바뀌면 내려오던 카드는 치운다
      while (belts.length < 3 && right >= NEED[belts.length]) { belts.push({card: null, wait: belts.length * .6}); if (belts.length > 1) { c.toast(`📦 벨트 ${belts.length}개! 기준이 벨트마다 달라요`, true); sfx("win"); } }
      const n = belts.length, cw = w / n, fall = h * .2 * speed / (1 + (n - 1) * .45), ch = Math.min(70, h * .11);
      scene2(g, "factory", w, h, n > 1 ? .45 : .1);
      belts.forEach((b, i) => { const S = setOf(i), x0 = i * cw, bx = x0 + cw * .2, bw = cw * .6;
        if (n > 1) { g.fillStyle = "#1c2030f2"; roundRect(g, bx, 40, bw, h * .72, 10); g.fill(); g.strokeStyle = "#ffb23d"; g.lineWidth = 3; g.stroke(); }
        g.save(); g.beginPath(); g.rect(bx, 40, bw, h * .72); g.clip(); for (let k = 0; k < 12; k++) { g.fillStyle = "#ffffff22"; g.fillRect(bx, ((k * 60 + el * 120 * speed) % (h + 60)) - 60, bw, 6); } g.restore();
        if (!b.card && (b.wait -= dt) <= 0) b.card = {...pick(S.pool), y: 60};
        if (b.card) { b.card.y += dt * fall; if (b.card.y > h * .72 - ch) { c.add(-20); c.toast("놓쳤다!", false); b.card = null; b.wait = .3; streak = 0; speed = 1; } }
        [["l", 0], ["r", 1]].forEach(([k, s]) => { const px = x0 + 6 + s * (cw / 2), pw = cw / 2 - 12; g.fillStyle = s ? "#4d8dffdd" : "#ff5b8add"; roundRect(g, px, h * .76, pw, h * .2, 16); g.fill(); text(g, S[k], px + pw / 2, h * .86, Math.min(40, pw / 3.2), "#fff", pw - 10); });
        g.fillStyle = "#5b3bffee"; roundRect(g, x0 + cw * .12, 48, cw * .76, 34, 12); g.fill(); text(g, `${S.l} ◀ ▶ ${S.r}`, x0 + cw / 2, 65, Math.min(20, cw / 14), "#fff", cw * .7);
        if (b.card) { g.fillStyle = "#fffbe6"; roundRect(g, bx + 4, b.card.y, bw - 8, ch, 14); g.fill(); text(g, b.card.t, x0 + cw / 2, b.card.y + ch / 2, Math.min(24, bw / 9), "#222", bw - 20); } });
      text(g, n < 3 ? `벨트 추가까지 ${NEED[n] - right}개` + (streak > 1 ? ` · 🔥 ${streak}연속` : "") : streak > 1 ? `🔥 ${streak}연속 · 속도 ×${speed.toFixed(1)}` : "벨트 3개 가동 중!", w / 2, h * .745, 16, "#ffd93d");
      fly = fly.filter(f => (f.k += dt * 3) < 1); for (const f of fly) { const x0 = f.i * cw; g.globalAlpha = 1 - f.k; g.fillStyle = f.ok ? "#5cffb0" : "#ff6b6b"; roundRect(g, x0 + cw * .2 + f.dir * cw * .35 * f.k, f.y + f.k * 80, cw * .6, ch, 14); g.fill(); g.globalAlpha = 1; }
    }};
  }},

  // 🃏 연표 카드 뒤집기: 탈것과 발명 연도 짝 맞추기
  memory: {name: "연표 카드 짝", icon: "🃏", view: "2D", bg: "museum", how: "카드 두 장을 뒤집어 <b>탈것 ↔ 처음 나온 해</b> 짝을 찾아요. 다 찾으면 새 판이 나와요.", start(c) {
    const deal = () => { const six = shuffle(HIST).slice(0, 6); c.ui.innerHTML = `<div class="mgrid">${shuffle(six.flatMap((h, i) => [[`${h.e}<br>${h.n}`, i], [h.y < 0 ? `기원전 ${-h.y}년쯤` : `${h.y}년`, i]])).map(([t, i]) => `<button type="button" class="mcard" data-pp="${i}"><span>${t}</span></button>`).join("")}</div>`;
      let open = [], lock = false, got = 0;
      c.ui.querySelectorAll(".mcard").forEach(b => b.onclick = () => { if (lock || b.classList.contains("up")) return; b.classList.add("up"); open.push(b);
        if (open.length === 2) { const [p, q] = open; open = []; if (p.dataset.pp === q.dataset.pp) { p.classList.add("got"); q.classList.add("got"); c.add(60); c.toast("짝!", true); if (++got === 6) { c.add(100); setTimeout(deal, 500); } }
          else { lock = true; setTimeout(() => { p.classList.remove("up"); q.classList.remove("up"); lock = false; }, 700); } } }); };
    deal();
    return {update() { scene2(c.g, "museum", c.W(), c.H(), .25); }};
  }},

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
