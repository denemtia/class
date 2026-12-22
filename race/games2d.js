// 기술 파티 2D 미니게임. 각 게임: {name, icon, view, how, start(ctx)} → {update(dt, t), stop()}
// ctx: g(2D 캔버스), W(), H(), ui(위에 겹치는 div), add(점수), toast(글, 좋음?), on(대상, 이벤트, 함수), ava
import {avatar, roundRect, COLORS} from "./core.js";
import {pick, shuffle, VEH, VCAT, COMM, DATA, MCQ, HIST, MORSE} from "./qs.js";

const IMG = {}; export const img = n => IMG[n] ||= (() => { const i = new Image(); i.src = `img/${n}.webp`; return i; })();
export function cover(g, im, W, H, ox = 0) {
  if (!im.complete || !im.naturalWidth) { g.fillStyle = "#1b2440"; g.fillRect(0, 0, W, H); return; }
  const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s, x = -((ox % w) + w) % w;
  g.drawImage(im, x, (H - h) / 2, w, h); if (x + w < W) g.drawImage(im, x + w, (H - h) / 2, w, h);
}
// 배경 그림 + 어둡게 덮기
export function scene2(g, name, W, H, dim = 0, ox = 0) { cover(g, img(name), W, H, ox); if (dim) { g.fillStyle = `rgba(5,10,25,${dim})`; g.fillRect(0, 0, W, H); } }
// 위에서 본 자동차
export function topCar(g, x, y, ang, col, s = 1) { g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s); g.fillStyle = "#0004"; roundRect(g, -20, -10, 44, 26, 8); g.fill(); g.fillStyle = col; roundRect(g, -22, -12, 44, 24, 8); g.fill(); g.fillStyle = "#9fd8ff"; roundRect(g, 2, -9, 10, 18, 3); g.fill(); g.fillStyle = "#7fb8df"; roundRect(g, -14, -9, 8, 18, 3); g.fill(); g.fillStyle = "#fff6c0"; g.fillRect(19, -10, 3, 5); g.fillRect(19, 5, 3, 5); g.restore(); }
export function banner(g, W, text, y = 60, col = "#000b") {
  g.font = `bold ${Math.min(26, W / 20)}px sans-serif`; const w = Math.min(W - 16, g.measureText(text).width + 40);
  g.fillStyle = col; roundRect(g, (W - w) / 2, y, w, 46, 14); g.fill(); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, W / 2, y + 23, W - 36);
}
const text = (g, t, x, y, size, col = "#fff", w) => { g.fillStyle = col; g.font = `bold ${size}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y, w); };

export const G2D = {
  // 🧱 블록 오비 런: 탭 점프, 정답 문 부수기
  run: {name: "블록 오비 런", icon: "🧱", view: "2D", bg: "run", how: "탭하면 점프! 주황 블록을 넘고, 문이 나오면 <b>정답 문</b>을 눌러 부수며 달려요.", start(c) {
    const bg = img("run"); let x = 0, y = 0, vy = 0, slow = 0, freeze = 0, gate = null, nextGate = 10; const obs = [];
    for (let i = 6; i < 400; i += 4 + Math.random() * 3) obs.push({x: i, hit: false});
    const jump = () => { if (y <= .001 && !freeze) vy = 11; };
    c.on(window, "pointerdown", e => { if (!e.target.closest("button")) jump(); }); c.on(window, "keydown", e => (e.code === "Space" || e.key === "ArrowUp") && jump());
    const ask = () => { const q = pick(MCQ), opts = shuffle(q.opts); gate = {x: nextGate, q, ans: opts.indexOf(q.opts[0]), wrong: 0};
      c.ui.innerHTML = `<div class="gq">🚪 ${q.q}</div><div class="doors">${opts.map((o, j) => `<button type="button" data-door="${j}">${o}</button>`).join("")}</div>`;
      c.ui.querySelectorAll("[data-door]").forEach(b => b.onclick = () => { if (+b.dataset.door === gate.ans) { c.add(gate.wrong ? 50 : 100); c.toast("💥 문 부수기!", true); c.ui.innerHTML = ""; obs.forEach(o => { if (Math.abs(o.x - gate.x) < 3) o.hit = true; }); gate = null; nextGate = x + 14; }
        else { b.disabled = true; b.classList.add("bad"); gate.wrong++; freeze = 1; c.toast("쿵! 틀린 문", false); } }); };
    return {update(dt, t) {
      const g = c.g, w = c.W(), h = c.H(), u = h / 9, gy = h * .78;
      freeze = Math.max(0, freeze - dt); slow = Math.max(0, slow - dt);
      if (!gate && nextGate - x < 7) ask();
      const sp = freeze ? 0 : slow ? 1.6 : 4.5; let nx = x + sp * dt; if (gate && nx > gate.x - .7) nx = Math.max(x, gate.x - .7); c.add(Math.round((nx - x) * 2)); x = nx;
      vy -= 32 * dt; y = Math.max(0, y + vy * dt); if (!y) vy = Math.max(0, vy);
      for (const o of obs) if (!o.hit && Math.abs(o.x - x) < .55 && y < .9) { o.hit = true; slow = 1; c.toast("앗! 걸려 넘어짐", false); }
      cover(g, bg, w, h, x * u * .25); g.fillStyle = "#3f9b3a"; g.fillRect(0, gy, w, h - gy); g.fillStyle = "#6b4a2e"; g.fillRect(0, gy + u * .35, w, h);
      const sx = X => w * .25 + (X - x) * u;
      for (let i = Math.floor(x) - 4; i < x + w / u; i++) { g.fillStyle = i % 2 ? "#4fb547" : "#46a640"; g.fillRect(sx(i), gy, u, u * .35); }
      for (const o of obs) { const ox = sx(o.x); if (ox < -u || ox > w + u || o.hit) continue; g.fillStyle = "#ff8a1f"; g.fillRect(ox - u * .45, gy - u * .9, u * .9, u * .9); g.strokeStyle = "#7a3b00"; g.lineWidth = 3; g.strokeRect(ox - u * .45, gy - u * .9, u * .9, u * .9); }
      if (gate) { const gx = sx(gate.x); g.fillStyle = "#5b6cff"; g.fillRect(gx, gy - u * 3.4, u * .5, u * 3.4); text(g, "🚪", gx + u * .25, gy - u * 1.6, u * .5); }
      avatar(g, w * .25, gy - u * .62 - y * u, u * 1.1, c.ava, {tilt: slow ? Math.sin(t / 60) * .3 : y > 0 ? -.15 : 0});
    }};
  }},

  // 📦 분류 컨베이어: 카드가 내려오면 왼쪽/오른쪽 상자로 밀기
  conveyor: {name: "분류 컨베이어", icon: "📦", view: "2D", bg: "key", how: "카드가 내려와요! 화면 <b>왼쪽·오른쪽 상자를 탭</b>하거나 그쪽으로 <b>밀어서</b> 분류해요. 20초마다 분류 기준이 바뀌어요.", start(c) {
    const sets = shuffle([
      {l: "자료", r: "정보", pool: DATA.map(d => ({t: d.t, c: d.c}))},
      {l: "유선", r: "무선", pool: COMM.map(d => ({t: `${d.e} ${d.n}`, c: d.c}))},
      {l: "육상", r: "해상", pool: VEH.filter(v => v.c === "육상" || v.c === "해상").map(v => ({t: `${v.e} ${v.n}`, c: v.c}))},
      {l: "항공", r: "우주", pool: VEH.filter(v => v.c === "항공" || v.c === "우주").map(v => ({t: `${v.e} ${v.n}`, c: v.c}))},
    ]);
    let el = 0, card = null, fly = [], speed = 1;
    const set = () => sets[Math.floor(el / 20) % sets.length];
    const send = dir => { if (!card) return; const S = set(), ok = (dir < 0 ? S.l : S.r) === card.c; c.add(ok ? 50 : -20); c.toast(ok ? "딱 맞아!" : `${card.t} → ${card.c}`, ok); fly.push({...card, dir, k: 0, ok}); card = null; speed = Math.min(2.4, speed + .06); };
    let sx0 = null; c.on(window, "pointerdown", e => { sx0 = e.clientX; });
    c.on(window, "pointerup", e => { if (sx0 == null) return; const d = e.clientX - sx0; send(Math.abs(d) > 40 ? Math.sign(d) : e.clientX < c.W() / 2 ? -1 : 1); sx0 = null; });
    c.on(window, "keydown", e => { if (e.key === "ArrowLeft") send(-1); if (e.key === "ArrowRight") send(1); });
    return {update(dt) {
      el += dt; const g = c.g, w = c.W(), h = c.H(), S = set();
      if (!card) card = {...pick(S.pool), y: -60};
      card.y += dt * h * .22 * speed; if (card.y > h * .72) { c.add(-20); c.toast("놓쳤다!", false); card = null; }
      scene2(g, "key", w, h, .35); g.fillStyle = "#596480"; g.fillRect(w * .29, 0, w * .42, h); g.fillStyle = "#2b3a5e"; g.fillRect(w * .3, 0, w * .4, h);
      for (let i = 0; i < 12; i++) { g.fillStyle = "#3a4d78"; g.fillRect(w * .3, ((i * 60 + el * 120 * speed) % (h + 60)) - 60, w * .4, 6); }
      [["l", -1], ["r", 1]].forEach(([k, d]) => { const bx = d < 0 ? 10 : w - w * .28 - 10; g.fillStyle = d < 0 ? "#ff5b8acc" : "#4d8dffcc"; roundRect(g, bx, h * .74, w * .28, h * .22, 18); g.fill(); text(g, S[k], bx + w * .14, h * .85, Math.min(40, w / 12)); });
      banner(g, w, `분류: ${S.l} ◀ ▶ ${S.r}`, 58, "#5b3bffdd");
      if (card) { g.fillStyle = "#fffbe6"; roundRect(g, w * .32, card.y, w * .36, 70, 14); g.fill(); text(g, card.t, w * .5, card.y + 35, Math.min(24, w / 18), "#222", w * .34); }
      fly = fly.filter(f => (f.k += dt * 3) < 1); for (const f of fly) { g.globalAlpha = 1 - f.k; g.fillStyle = f.ok ? "#5cffb0" : "#ff6b6b"; roundRect(g, w * .32 + f.dir * w * .35 * f.k, f.y + f.k * 80, w * .36, 70, 14); g.fill(); g.globalAlpha = 1; }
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
      const g = c.g, w = c.W(), h = c.H(); scene2(g, "key", w, h, .6);
      text(g, "보낼 단어", w / 2, h * .16, 18, "#7dff9b");
      [...word].forEach((ch, i) => { const x = w / 2 + (i - (word.length - 1) / 2) * Math.min(120, w / (word.length + 1)); text(g, ch, x, h * .26, 52, i < li ? "#5cffb0" : i === li ? "#ffd93d" : "#557"); text(g, MORSE[ch], x, h * .36, 34, i === li ? "#fff" : "#557"); });
      text(g, typed || " ", w / 2, h * .48, 48, "#ffd93d"); if (down) { const k = Math.min(1, (performance.now() - down) / 260); g.fillStyle = k >= 1 ? "#ff9b3d" : "#5cd5ff"; g.fillRect(w * .3, h * .54, w * .4 * k, 10); }
    }};
  }},

  // ⚖️ 화물선 균형: 상자를 놓을 자리를 골라 배가 뒤집히지 않게
  cargo: {name: "화물선 균형 잡기", icon: "⚖️", view: "2D", bg: "sea", how: "상자가 오면 <b>갑판 칸을 눌러</b> 실어요. 한쪽으로 너무 기울면 짐이 쏟아져요! 5칸을 다 채우면 출항 보너스.", start(c) {
    let slots, box, tilt = 0, sink = 0; const reset = () => { slots = [0, 0, 0, 0, 0]; box = 1 + Math.floor(Math.random() * 3); };
    reset(); const tq = () => slots.reduce((a, w, i) => a + w * (i - 2), 0);
    c.ui.innerHTML = `<div class="cgslots">${[0, 1, 2, 3, 4].map(i => `<button type="button" data-cg="${i}"></button>`).join("")}</div>`;
    const btns = [...c.ui.querySelectorAll("[data-cg]")];
    const draw = () => btns.forEach((b, i) => { b.textContent = slots[i] ? `📦${slots[i]}` : "+"; b.classList.toggle("full", !!slots[i]); });
    btns.forEach((b, i) => b.onclick = () => { if (slots[i] || sink) return; slots[i] = box; c.add(15); box = 1 + Math.floor(Math.random() * 3);
      if (Math.abs(tq()) > 3) { sink = 1.2; c.add(-40); c.toast("💦 기울어서 짐이 쏟아졌다!", false); setTimeout(() => { reset(); draw(); sink = 0; }, 1200); }
      else if (slots.every(Boolean)) { c.add(120); c.toast("⛵ 수평 유지! 출항!", true); setTimeout(() => { reset(); draw(); }, 600); }
      draw(); });
    draw();
    return {update(dt, t) {
      const g = c.g, w = c.W(), h = c.H(); tilt += (Math.max(-4, Math.min(4, tq())) * .07 - tilt) * Math.min(1, dt * 6);
      const sk = g.createLinearGradient(0, 0, 0, h * .62); sk.addColorStop(0, "#4fb6ff"); sk.addColorStop(1, "#d8f2ff"); g.fillStyle = sk; g.fillRect(0, 0, w, h);
      g.fillStyle = "#fff6a8"; g.beginPath(); g.arc(w * .85, h * .16, 40, 0, 7); g.fill(); g.fillStyle = "#fff"; for (const [cx, cy, r] of [[.15, .2, 30], [.45, .12, 24], [.7, .28, 20]]) for (const [dx, dy, k] of [[0, 0, 1], [-1, .3, .7], [1, .3, .75]]) { g.beginPath(); g.arc(cx * w + dx * r, cy * h + dy * r, r * k, 0, 7); g.fill(); }
      g.fillStyle = "#e8a23a"; g.fillRect(w * .04, h * .3, 10, h * .32); g.fillRect(w * .04, h * .3, w * .14, 10); g.fillStyle = "#555"; g.fillRect(w * .16, h * .32, 2, h * .1);
      g.fillStyle = "#2a6fd1"; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * .62 + Math.sin(x / 40 + t / 400) * 6); g.lineTo(w, h); g.fill();
      g.save(); g.translate(w / 2, h * .6 + Math.sin(t / 500) * 4 + (sink ? 30 : 0)); g.rotate(tilt + (sink ? .3 : 0));
      g.fillStyle = "#b5402f"; g.beginPath(); g.moveTo(-w * .38, -10); g.lineTo(w * .38, -10); g.lineTo(w * .3, 50); g.lineTo(-w * .3, 50); g.fill(); g.fillStyle = "#fff"; g.fillRect(-w * .37, 4, w * .74, 6);
      g.fillStyle = "#f2f2f2"; g.fillRect(w * .3, -60, w * .07, 50); g.fillStyle = "#9fd8ff"; g.fillRect(w * .31, -52, w * .05, 10); g.fillStyle = "#ff4655"; g.fillRect(w * .33, -80, 12, 20);
      slots.forEach((s, i) => { if (s) { g.fillStyle = "#c58b42"; const bw = w * .12, bh = 18 + s * 14; g.fillRect(-w * .36 + i * w * .145, -10 - bh, bw, bh); text(g, s, -w * .36 + i * w * .145 + bw / 2, -10 - bh / 2, 18, "#3a2200"); } });
      g.restore();
      banner(g, w, `다음 상자 무게: ${"📦".repeat(box)} (${box})`, 58, "#0b4a7acc");
      text(g, Math.abs(tq()) <= 1 ? "⚖️ 수평" : tq() < 0 ? "↙ 왼쪽으로 기울어짐" : "↘ 오른쪽으로 기울어짐", w / 2, h * .2, 22, Math.abs(tq()) > 2 ? "#ffef5c" : "#0b2a4a");
    }};
  }},
};
