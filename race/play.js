// 테크 레이스 — 학생 화면. 블록 런 → 네온 사격장 → 카트 레이스 → (선생님 진행) 젤리 서바이벌 결승
import {COLORS, HATS, STAGES, avatar, avatarURL, roundRect, connect, sfx} from "./core.js";
import {GATES, SHOOT, KART, OX} from "./qs.js";

const $ = id => document.getElementById(id);
const room = typeof ROOM === "string" ? ROOM : "";
const KEY = "race-" + (room || "solo");
let S = {}; try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} put(); };
const show = id => document.querySelectorAll(".scr").forEach(e => e.hidden = e.id !== id);
const shuffle = (a, seed = 7) => a.map((x, i) => [((i + 1) * 9301 + seed * 49297) % 233280, x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);

// ───── 연결 ─────
let net = null, host = null, lastPut = 0, putTimer = 0;
function put(force) {
  if (!net || !S.name) return;
  const go = () => { lastPut = Date.now(); net.db.update(net.me, {no: S.no, name: S.name, ava: S.ava || {c: 0, h: 0}, race: 1, stage: S.stage || 0, dist: Math.round((S.dist || 0) * 10) / 10, score: S.score || 0, rd: S.rd || {}, fq: S.fq ?? -1, fa: S.fa || "", fok: S.fok || 0, on: true, seen: net.db.serverTimestamp()})
    .then(() => net.db.onDisconnect(net.me).update({on: false})).catch(() => {}); };
  clearTimeout(putTimer); if (force || Date.now() - lastPut > 900) go(); else putTimer = setTimeout(go, 900);
}
async function startNet() {
  if (!room || typeof fb !== "function") return;
  try {
    net = await connect(room); put(true);
    net.db.onValue(net.all, s => { const v = s.val() || {}; host = Object.values(v).filter(x => x && x.host).sort((a, b) => (b.seen || 0) - (a.seen || 0))[0] || null; onHost(); });
    $("net").textContent = "📡 연결됨";
  } catch { $("net").textContent = "⚠ 연결 안 됨 (혼자 하기)"; }
}

// ───── 가입: 번호·이름·캐릭터 ─────
function joinScreen() {
  show("join"); S.ava ||= {c: Math.floor(Math.random() * COLORS.length), h: 0};
  const pv = $("ava-pv"), draw = () => { const g = pv.getContext("2d"); g.clearRect(0, 0, 160, 160); avatar(g, 80, 92, 110, S.ava); };
  $("colors").innerHTML = COLORS.map((c, i) => `<button type="button" style="background:${c}" data-c="${i}"></button>`).join("");
  $("hats").innerHTML = HATS.map((h, i) => `<button type="button" data-h="${i}">${h || "✖"}</button>`).join("");
  $("colors").onclick = e => { const b = e.target.closest("[data-c]"); if (b) { S.ava.c = +b.dataset.c; draw(); } };
  $("hats").onclick = e => { const b = e.target.closest("[data-h]"); if (b) { S.ava.h = +b.dataset.h; draw(); } };
  $("j-no").value = S.no || ""; $("j-name").value = S.name || ""; draw();
  $("join-form").onsubmit = e => { e.preventDefault(); const no = +$("j-no").value, name = $("j-name").value.trim().slice(0, 12);
    if (!no || !name) return void ($("j-msg").textContent = "번호와 이름을 적어 주세요."); S.no = no; S.name = name; save(); startNet().then(() => put(true)); lobby(); };
}

// ───── 대기실 / 선생님 신호 (배틀로얄: 선생님이 라운드를 열고, 끝나면 하위권 탈락·부활전) ─────
let running = false;
const alive = () => !host || !host.alive || !net || host.alive.includes(net.uid);
function lobby(noHost) {
  show("lobby"); $("lb-ava").src = avatarURL(S.ava, 128); $("lb-name").textContent = `${S.no}번 ${S.name}`;
  $("lb-solo").hidden = !!room; $("lb-wait").hidden = !room;
  $("lb-solo").onclick = () => soloRace();
  if (!noHost) onHost();
}
function badge() { $("me-badge").textContent = !host || host.phase === "lobby" ? "" : alive() ? "🟢 생존" : "👻 탈락 · 부활전 도전 중"; $("me-badge").className = alive() ? "alive" : "ghost"; }
function onHost() {
  if (!host || !S.name || running) return; badge();
  S.rd ||= {}; const k = host.round ?? 0, endAt = (host.t0 || 0) + (host.dur || 0) * 1000;
  if (host.phase === "lobby") { if ($("join").hidden && $("lobby").hidden) lobby(true); return; }
  if (host.phase === "play" && !(k in S.rd) && net && net.now() < endAt - 3000) return void runRound(k, endAt);
  if (host.phase === "play") return waitScreen("라운드가 끝나길 기다리는 중… 선생님 화면을 보세요!");
  if (host.phase === "result") return resultScreen();
  if (host.phase === "final") return finalRound();
  if (host.phase === "end") return endScreen();
}
async function runRound(k, endAt) {
  running = true; S.stage = k; save();
  await intro(k, true);
  const r = await play(ROUNDS[k], k, endAt);
  S.rd[k] = r; S.score = (S.score || 0) + r; S.dist = 100; save(); put(true);
  running = false; onHost();
}
function waitScreen(msg) { show("wait"); badge(); $("wt-score").textContent = S.score || 0; $("wt-msg").textContent = msg; }
function resultScreen() {
  show("wait"); badge(); $("wt-score").textContent = S.score || 0;
  const k = host.round ?? 0, back = (host.revived || []).includes(net && net.uid);
  $("wt-msg").innerHTML = back ? `🎉 <b>부활!</b> 이번 라운드 탈락자 중 상위권이라 다시 살아났어요!` : alive() ? `🟢 <b>라운드 ${k + 1} 생존!</b> 다음 라운드를 기다려요.` : `👻 이번에는 탈락… 하지만 <b>다음 라운드에서 탈락자 상위 2명은 부활</b>해요!`;
}
// 혼자 하기(연습): 세 라운드를 이어서
async function soloRace() {
  if (running) return; running = true; S.rd ||= {};
  for (let k = 0; k < 3; k++) { if (k in S.rd) continue; S.stage = k; await intro(k); const r = await play(ROUNDS[k], k, 0); S.rd[k] = r; S.score = (S.score || 0) + r; save(); }
  running = false; waitScreen("혼자 하기는 여기까지! 수업에서는 선생님 화면과 함께 배틀로얄 결승(O/X 서바이벌)이 이어져요.");
}
const ROUNDS = [blockRun, shootRange, kartRace];
function intro(k, auto) {
  return new Promise(res => {
    show("intro"); const I = INTRO[k];
    $("in-img").src = `img/${I.img}.webp`; $("in-title").textContent = STAGES[k]; $("in-how").innerHTML = I.how; $("in-go").hidden = false; $("in-count").textContent = "";
    let started = false; const go = $("in-go").onclick = () => { if (started) return; started = true; $("in-go").hidden = true; let n = 3; const t = () => { $("in-count").textContent = n || "GO!"; sfx(n ? "tap" : "unlock"); if (n-- > 0) setTimeout(t, 650); else setTimeout(res, 450); }; t(); };
    if (auto) setTimeout(go, 6000);   // 다 같이 하는 라운드: 6초 뒤 자동 출발
  });
}
const INTRO = [
  {img: "run", how: "화면을 <b>탭</b>하면 점프! 블록을 넘으며 달려요.<br>관문에 오면 <b>정답 문</b>을 눌러 부수고 지나가요. 틀린 문은 쿵!"},
  {img: "shoot", how: "위에 나온 <b>미션에 맞는 표적만</b> 탭해서 맞혀요.<br>엉뚱한 표적을 맞히면 점수가 깎여요."},
  {img: "kart", how: "<b>◀ ▶</b>(또는 화면 왼쪽·오른쪽 탭)로 차선을 바꿔요.<br>위에 나온 것과 맞는 <b>관문 차선</b>으로 지나가면 부스터!"},
];
function play(fn, k, endAt) {
  return new Promise(res => {
    show("game"); const cv = $("cv"), g = cv.getContext("2d"), hud = $("hud"), ui = $("gui");
    ui.innerHTML = ""; hud.textContent = "";
    const fit = () => { const r = devicePixelRatio > 1.5 ? 1.5 : devicePixelRatio || 1; cv.width = innerWidth * r; cv.height = innerHeight * r; g.setTransform(r, 0, 0, r, 0, 0); };
    fit(); addEventListener("resize", fit);
    const W = () => innerWidth, H = () => innerHeight;
    const prog = f => { S.dist = Math.min(1, f) * 100; put(); $("bar").style.width = (Math.min(1, f) * 100) + "%"; };
    const timeUp = () => endAt && net && net.now() >= endAt;
    fn({cv, g, W, H, hud, ui, prog, timeUp, done: score => { removeEventListener("resize", fit); res(score); }});
  });
}
const loadImg = n => { const i = new Image(); i.src = `img/${n}.webp`; return i; };
function cover(g, img, W, H, ox = 0) {
  if (!img.complete || !img.naturalWidth) { g.fillStyle = "#223"; g.fillRect(0, 0, W, H); return; }
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight), w = img.naturalWidth * s, h = img.naturalHeight * s;
  const x = -((ox % w) + w) % w; g.drawImage(img, x, (H - h) / 2, w, h); if (x + w < W) g.drawImage(img, x + w, (H - h) / 2, w, h);
}
function banner(g, W, text, y = 14, col = "#000b") {
  g.font = `bold ${Math.min(26, W / 22)}px sans-serif`; const w = Math.min(W - 20, g.measureText(text).width + 40);
  g.fillStyle = col; roundRect(g, (W - w) / 2, y, w, 44, 14); g.fill(); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, W / 2, y + 22, W - 40);
}

// 🧱 1. 블록 런 (오비 달리기 + 문 고르기)
function blockRun({g, W, H, hud, ui, prog, timeUp, done}) {
  const bg = loadImg("run"), gates = shuffle(GATES, S.no || 1).slice(0, 4), END = 92;
  const obs = []; for (let x = 8; x < END - 4; x += 4.5 + ((x * 7) % 3)) if (!gates.some((_, i) => Math.abs(x - (18 + i * 20)) < 3)) obs.push({x, hit: false});
  let x = 0, y = 0, vy = 0, slow = 0, freeze = 0, score = 0, ask = -1, wrong = new Set(), last = performance.now(), over = false;
  const gateX = i => 18 + i * 20, open = gates.map(() => false);
  const jump = () => { if (y <= 0.001 && !freeze) { vy = 11; sfx("tap"); } };
  const onTap = e => { if (e.target.closest("button")) return; jump(); };
  addEventListener("pointerdown", onTap); const key = e => (e.code === "Space" || e.key === "ArrowUp") && jump(); addEventListener("keydown", key);
  function askGate(i) {
    ask = i; wrong = new Set(); const q = gates[i]; ui.innerHTML = `<div class="gq">🚪 ${q.q}</div><div class="doors">${q.opts.map((o, j) => `<button type="button" data-door="${j}">${o}</button>`).join("")}</div>`;
    ui.querySelectorAll("[data-door]").forEach(b => b.onclick = () => { const j = +b.dataset.door;
      if (j === q.ans) { open[i] = true; score += wrong.size ? 60 : 120; sfx("ok"); ui.innerHTML = `<div class="pop good">💥 문 부수기 성공! +${wrong.size ? 60 : 120}</div>`; setTimeout(() => ui.innerHTML = "", 900); ask = -1; }
      else { wrong.add(j); b.disabled = true; b.classList.add("bad"); freeze = 1.2; sfx("bad"); } });
  }
  function frame(t) {
    if (over) return; const dt = Math.min(.05, (t - last) / 1000); last = t;
    const w = W(), h = H(), u = h / 9, gy = h * .78;
    freeze = Math.max(0, freeze - dt); slow = Math.max(0, slow - dt);
    const ng = gates.findIndex((_, i) => !open[i] && gateX(i) > x - .2);
    if (ng >= 0 && ask < 0 && gateX(ng) - x < 7) askGate(ng);
    let sp = freeze ? 0 : slow ? 1.6 : 4.2; const nx = x + sp * dt;
    x = ng >= 0 && nx > gateX(ng) - .7 ? Math.max(x, gateX(ng) - .7) : nx;
    vy -= 32 * dt; y = Math.max(0, y + vy * dt); if (y === 0) vy = Math.max(0, vy);
    for (const o of obs) if (!o.hit && Math.abs(o.x - x) < .55 && y < .9) { o.hit = true; slow = 1; sfx("bad"); }
    // 그리기
    cover(g, bg, w, h, x * u * .25);
    g.fillStyle = "#3f9b3a"; g.fillRect(0, gy, w, h - gy); g.fillStyle = "#6b4a2e"; g.fillRect(0, gy + u * .35, w, h);
    for (let i = Math.floor(x) - 4; i < x + w / u; i++) { const sx = w * .25 + (i - x) * u; g.fillStyle = i % 2 ? "#4fb547" : "#46a640"; g.fillRect(sx, gy, u, u * .35); }
    const sx = X => w * .25 + (X - x) * u;
    for (const o of obs) { const ox = sx(o.x); if (ox < -u || ox > w + u) continue; g.fillStyle = o.hit ? "#ff9b3d88" : "#ff8a1f"; g.strokeStyle = "#7a3b00"; g.lineWidth = 3; g.fillRect(ox - u * .45, gy - u * .9, u * .9, u * .9); g.strokeRect(ox - u * .45, gy - u * .9, u * .9, u * .9); }
    gates.forEach((q, i) => { const gx = sx(gateX(i)); if (gx < -u * 2 || gx > w + u) return; if (open[i]) { g.fillStyle = "#ffffff33"; g.fillRect(gx, gy - u * 3.4, u * .4, u * 3.4); return; }
      g.fillStyle = "#5b6cff"; g.fillRect(gx, gy - u * 3.4, u * .5, u * 3.4); g.fillStyle = "#fff"; g.font = `${u * .5}px sans-serif`; g.textAlign = "center"; g.fillText("🚪", gx + u * .25, gy - u * 1.6); });
    const fx = sx(END); g.fillStyle = "#fff"; for (let j = 0; j < 8; j++) { g.fillStyle = j % 2 ? "#000" : "#fff"; g.fillRect(fx, gy - u * 4 + j * u * .5, u * .5, u * .5); }
    avatar(g, w * .25, gy - u * .62 - y * u, u * 1.1, S.ava, {tilt: slow ? Math.sin(t / 60) * .3 : y > 0 ? -.15 : 0});
    hud.textContent = `⭐ ${score}`; prog(x / END);
    if (x >= END || timeUp()) { over = true; removeEventListener("pointerdown", onTap); removeEventListener("keydown", key); const fin = x >= END, add = fin ? 100 : Math.round(x / END * 80);
      ui.innerHTML = `<div class="pop good">${fin ? "🏁 골인! +100" : "⏰ 시간 끝! 달린 거리 +" + add}</div>`; sfx("win"); setTimeout(() => { ui.innerHTML = ""; done(score + add); }, 1200); return; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// 🎯 2. 네온 사격장
function shootRange({g, W, H, hud, ui, prog, timeUp, done}) {
  const bg = loadImg("shoot"), rounds = shuffle(SHOOT, S.no || 3), RT = 15, TOTAL = RT * rounds.length;
  let t0 = performance.now(), last = t0, score = 0, tg = [], spawn = 0, aim = {x: W() / 2, y: H() / 2}, fx = [], over = false;
  const move = e => { aim = {x: e.clientX, y: e.clientY}; };
  const shoot = e => { if (e.target.closest("button")) return; move(e); const R = Math.min(W(), H()) * .1;
    const hit = tg.find(o => !o.dead && Math.hypot(o.x - aim.x, o.y - aim.y) < R * 1.15);
    if (!hit) { fx.push({x: aim.x, y: aim.y, t: 0, txt: "·"}); return; }
    hit.dead = true; if (hit.good) { score += 50; sfx("ok"); fx.push({x: hit.x, y: hit.y, t: 0, txt: "+50", c: "#5cffb0"}); } else { score = Math.max(0, score - 30); sfx("bad"); fx.push({x: hit.x, y: hit.y, t: 0, txt: "−30", c: "#ff6b6b"}); } };
  addEventListener("pointermove", move); addEventListener("pointerdown", shoot);
  function frame(t) {
    if (over) return; const dt = Math.min(.05, (t - last) / 1000); last = t; const el = Math.max(0, (t - t0) / 1000), r = Math.min(rounds.length - 1, Math.floor(el / RT)), w = W(), h = H(), R = Math.min(w, h) * .1;
    spawn -= dt; if (spawn <= 0 && el < TOTAL) { spawn = .75; const Rq = rounds[r], good = Math.random() < .55, pool = good ? Rq.good : Rq.bad;
      let px = 0, py = 0; for (let a = 0; a < 12; a++) { px = R + Math.random() * (w - 2 * R); py = h * .26 + Math.random() * (h * .58 - R); if (tg.every(o => Math.hypot(o.x - px, o.y - py) > R * 2.6)) break; }
      tg.push({x: px, y: py, good, txt: pool[Math.floor(Math.random() * pool.length)], life: 2.6, r, born: t}); }
    tg.forEach(o => o.life -= dt); tg = tg.filter(o => o.life > 0 && !o.dead && o.r === r);
    cover(g, bg, w, h); g.fillStyle = "#0006"; g.fillRect(0, 0, w, h);
    for (const o of tg) { const k = Math.min(1, (t - o.born) / 160), rr = R * k;
      g.fillStyle = "#fff"; g.beginPath(); g.arc(o.x, o.y, rr, 0, 7); g.fill(); g.fillStyle = "#ff4655"; g.beginPath(); g.arc(o.x, o.y, rr * .78, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(o.x, o.y, rr * .56, 0, 7); g.fill();
      g.font = `bold ${Math.max(15, R * .3)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; const tw = Math.min(w * .5, g.measureText(o.txt).width + 18); g.fillStyle = "#0f1923ee"; roundRect(g, o.x - tw / 2, o.y + rr * .55, tw, R * .5, 10); g.fill(); g.fillStyle = "#fff"; g.fillText(o.txt, o.x, o.y + rr * .55 + R * .25, tw - 8);
      g.strokeStyle = "#ffffff88"; g.lineWidth = 3; g.beginPath(); g.arc(o.x, o.y, rr + 4, -Math.PI / 2, -Math.PI / 2 + o.life / 2.6 * 6.283); g.stroke(); }
    fx.forEach(f => f.t += dt); fx = fx.filter(f => f.t < .7);
    for (const f of fx) { g.globalAlpha = 1 - f.t / .7; g.fillStyle = f.c || "#fff"; g.font = "bold 28px sans-serif"; g.fillText(f.txt, f.x, f.y - f.t * 50); g.globalAlpha = 1; }
    g.strokeStyle = "#5cffd5"; g.lineWidth = 2; g.beginPath(); g.arc(aim.x, aim.y, 16, 0, 7); g.moveTo(aim.x - 26, aim.y); g.lineTo(aim.x - 8, aim.y); g.moveTo(aim.x + 8, aim.y); g.lineTo(aim.x + 26, aim.y); g.moveTo(aim.x, aim.y - 26); g.lineTo(aim.x, aim.y - 8); g.moveTo(aim.x, aim.y + 8); g.lineTo(aim.x, aim.y + 26); g.stroke();
    banner(g, w, `${rounds[r].q}  (${r + 1}/${rounds.length})`, 58, "#ff4655dd");
    hud.textContent = `⭐ ${score} · ⏱ ${Math.max(0, Math.ceil(TOTAL - el))}`; prog(el / TOTAL);
    if (el >= TOTAL || timeUp()) { over = true; removeEventListener("pointermove", move); removeEventListener("pointerdown", shoot); ui.innerHTML = `<div class="pop good">🎯 사격 끝! ⭐ ${score}</div>`; sfx("win"); setTimeout(() => { ui.innerHTML = ""; done(score); }, 1300); return; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// 🏎️ 3. 카트 레이스
function kartRace({g, W, H, hud, ui, prog, timeUp, done}) {
  const bg = loadImg("kart"), list = shuffle(KART, S.no || 5).slice(0, 8), GAP = 9, END = GAP * (list.length + 1);
  let d = 0, lane = 1, lx = 1, spin = 0, boost = 0, score = 0, last = performance.now(), over = false, passed = -1, flash = null;
  const steer = v => { if (!spin) { lane = Math.max(0, Math.min(2, lane + v)); sfx("tap"); } };
  ui.innerHTML = `<div class="kbtns"><button type="button" data-k="-1">◀</button><button type="button" data-k="1">▶</button></div>`;
  ui.querySelectorAll("[data-k]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); steer(+b.dataset.k); });
  const tap = e => { if (e.target.closest("button")) return; steer(e.clientX < W() / 2 ? -1 : 1); }, key = e => { if (e.key === "ArrowLeft") steer(-1); if (e.key === "ArrowRight") steer(1); };
  addEventListener("pointerdown", tap); addEventListener("keydown", key);
  const pads = []; for (let i = 4; i < END; i += 6.5) pads.push({d: i + 2, l: Math.floor((i * 13) % 3), got: false});
  function frame(t) {
    if (over) return; const dt = Math.min(.05, (t - last) / 1000); last = t; const w = W(), h = H();
    spin = Math.max(0, spin - dt); boost = Math.max(0, boost - dt);
    const sp = spin ? 2 : boost ? 9 : 5.5; d += sp * dt; lx += (lane - lx) * Math.min(1, dt * 12);
    const roadW = Math.min(w * .9, h * .75), x0 = (w - roadW) / 2, LW = roadW / 3, ky = h * .82, u = h / 14, Y = D => ky - (D - d) * u;
    const gi = Math.floor(d / GAP) - 1; if (gi > passed && gi < list.length) { passed = gi; const q = list[gi];
      if (Math.round(lx) === q.ans) { boost = 1.4; score += 100; sfx("ok"); flash = {txt: `🚀 부스터! ${q.e} ${q.n} = ${q.lanes[q.ans]}`, c: "#5cffb0", t: 1.3}; }
      else { spin = 1.1; sfx("bad"); flash = {txt: `💫 앗! ${q.e} ${q.n}은(는) ${q.lanes[q.ans]}`, c: "#ff8a8a", t: 1.6}; } }
    for (const p of pads) if (!p.got && Math.abs(p.d - d) < .5 && Math.round(lx) === p.l) { p.got = true; boost = Math.max(boost, .7); score += 20; sfx("take"); }
    cover(g, bg, w, h); g.fillStyle = "#0004"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#3b3f4a"; g.fillRect(x0, 0, roadW, h); g.fillStyle = "#fff"; for (let i = 1; i < 3; i++) for (let s = -1; s < h / u + 2; s++) { const yy = ((s * u * 2 + d * u) % (u * 2 * (h / u + 3))) - u; g.fillRect(x0 + LW * i - 3, h - yy, 6, u); }
    g.fillStyle = "#e33"; g.fillRect(x0 - 8, 0, 8, h); g.fillRect(x0 + roadW, 0, 8, h);
    for (const p of pads) { const yy = Y(p.d); if (yy < -40 || yy > h + 40 || p.got) continue; g.fillStyle = "#7cf0ff"; g.font = `${u * .9}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("⚡", x0 + LW * (p.l + .5), yy); }
    list.forEach((q, i) => { const yy = Y(GAP * (i + 1)); if (yy < -u * 2 || yy > h + u) return;
      q.lanes.forEach((nm, j) => { g.fillStyle = ["#ff5b8a", "#5b8dff", "#ffb23d"][j]; roundRect(g, x0 + LW * j + 6, yy - u * .55, LW - 12, u * 1.1, 10); g.fill(); g.fillStyle = "#fff"; g.font = `bold ${Math.min(u * .6, LW / 4)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(nm, x0 + LW * (j + .5), yy, LW - 20); }); });
    const kx = x0 + LW * (lx + .5); g.save(); g.translate(kx, ky); if (spin) g.rotate(t / 80);
    g.fillStyle = "#222"; g.fillRect(-u * .55, -u * .2, u * .22, u * .55); g.fillRect(u * .33, -u * .2, u * .22, u * .55); g.fillStyle = COLORS[S.ava.c] || "#f55"; roundRect(g, -u * .42, -u * .5, u * .84, u * 1.1, 12); g.fill();
    if (boost) { g.fillStyle = "#ffb23d"; g.beginPath(); g.moveTo(-u * .2, u * .6); g.lineTo(0, u * (1 + Math.random() * .5)); g.lineTo(u * .2, u * .6); g.fill(); }
    g.restore(); avatar(g, kx, ky - u * .45, u * .8, S.ava);
    const nq = list[Math.min(list.length - 1, passed + 1)]; if (passed + 1 < list.length) banner(g, w, `다음 관문: ${nq.e} ${nq.n} → 어느 차선?`, 58, "#5b3bffdd");
    if (flash) { flash.t -= dt; banner(g, w, flash.txt, 112, flash.c === "#5cffb0" ? "#0a7a4add" : "#a11d2bdd"); if (flash.t <= 0) flash = null; }
    hud.textContent = `⭐ ${score}`; prog(d / END);
    if (d >= END || timeUp()) { over = true; removeEventListener("pointerdown", tap); removeEventListener("keydown", key); const fin = d >= END, add = fin ? 100 : Math.round(d / END * 80);
      ui.innerHTML = `<div class="pop good">${fin ? "🏁 카트 골인! +100" : "⏰ 시간 끝! 달린 거리 +" + add}</div>`; sfx("win"); setTimeout(() => { ui.innerHTML = ""; done(score + add); }, 1300); return; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// ───── 젤리 서바이벌 결승 (선생님 화면이 문제를 내고, 살아남은 사람만 계속) ─────
let finalTimer = 0;
function finalRound() {
  if (!host || host.phase !== "final" || running) return;
  show("final"); badge(); const q = OX[host.fq] || null; clearInterval(finalTimer);
  if (!q) { $("fn-q").textContent = "곧 첫 문제가 나와요!"; $("fn-btns").hidden = true; $("fn-res").textContent = ""; return; }
  $("fn-no").textContent = `결승 ${host.fq + 1} / ${OX.length}`; $("fn-q").textContent = q.q; $("fn-btns").hidden = false;
  const mine = S.fq === host.fq ? S.fa : "";
  document.querySelectorAll("[data-ox]").forEach(b => { b.classList.toggle("on", b.dataset.ox === mine); b.disabled = !!host.fshow;
    b.onclick = () => { if (host.fshow || (net && net.now() > host.fdl)) return; S.fq = host.fq; S.fa = b.dataset.ox; sfx("tap"); save(); put(true); finalRound(); }; });
  if (host.fshow) { const ok = mine === q.a; if (ok && S.fokq !== host.fq) { S.fokq = host.fq; S.fok = (S.fok || 0) + 1; S.score = (S.score || 0) + 100; save(); put(true); }
    $("fn-res").innerHTML = !alive() && !mine ? `👻 관전 중 · 정답은 ${q.a}<br><small>${q.why}</small>` : mine ? (ok ? `🎉 정답! ${q.a}<br><small>${q.why}</small>` : `💦 발판이 떨어졌다… 정답은 ${q.a}<br><small>${q.why}</small>`) : `⌛ 시간 초과! 정답은 ${q.a}<br><small>${q.why}</small>`;
    $("fn-res").className = ok ? "good" : "bad"; $("fn-time").textContent = ""; }
  else { $("fn-res").textContent = mine ? `‘${mine}’ 발판 선택! 바꿔도 돼요.` : "O 또는 X 발판을 골라요!"; $("fn-res").className = "";
    const tick = () => { const left = net ? Math.ceil((host.fdl - net.now()) / 1000) : 0; $("fn-time").textContent = left > 0 ? `⏱ ${left}` : "⏱ 마감!"; }; tick(); finalTimer = setInterval(tick, 300); }
}
function endScreen() { show("end"); $("en-score").textContent = S.score || 0; $("en-ok").textContent = S.fok || 0; const win = host && net && host.winner === net.uid; $("en-title").textContent = win ? "👑 최후의 1인! 우승!" : "🏁 배틀로얄 끝!"; if (win) sfx("win"); }

// 시작
$("net").textContent = room ? "연결 중…" : "혼자 하기(연습)";
if (!S.name) joinScreen(); else { startNet(); lobby(); }
$("again").onclick = () => { if (confirm("처음부터 다시 할까요? (점수가 0이 돼요)")) { const {no, name, ava} = S; S = {no, name, ava}; save(); location.reload(); } };
