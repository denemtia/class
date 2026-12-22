// 테크 파티 — 학생 화면. 선생님 화면이 정한 5게임을 같은 시간표로 진행한다(준비 5초 · 설명 15초 · 게임 90초 · 결과 10초).
import {COLORS, HATS, avatar, avatarURL, connect, sfx} from "./core.js";
import {GAMES, TL, CYCLE} from "./party.js";
const $ = id => document.getElementById(id);
const room = typeof ROOM === "string" ? ROOM : "";
const KEY = "party-" + (room || "solo");
let S = {}; try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} put(); };
const show = id => document.querySelectorAll(".scr").forEach(e => e.hidden = e.id !== id);

// ── 연결 ──
let net = null, host = null, lastPut = 0, putT = 0, cur = 0;
const now = () => net ? net.now() : Date.now();
function put(force) {
  if (!net || !S.name) return;
  const go = () => { lastPut = Date.now(); net.db.update(net.me, {no: S.no, name: S.name, ava: S.ava || {}, party: 1, gs: S.gs || {}, cur, gi: S.gi ?? -1, on: true, seen: net.db.serverTimestamp()}).then(() => net.db.onDisconnect(net.me).update({on: false})).catch(() => {}); };
  clearTimeout(putT); if (force || Date.now() - lastPut > 1000) go(); else putT = setTimeout(go, 1000);
}
async function startNet() {
  if (!room || typeof fb !== "function") return;
  try { net = await connect(room); put(true); $("net").textContent = "📡 연결됨";
    net.db.onValue(net.all, s => { const v = s.val() || {}; host = Object.values(v).filter(x => x && x.host && x.party).sort((a, b) => (b.seen || 0) - (a.seen || 0))[0] || null; });
  } catch { $("net").textContent = "⚠ 연결 안 됨"; }
}

// ── 가입 ──
function joinScreen() {
  show("join"); S.ava ||= {c: Math.floor(Math.random() * COLORS.length), h: 0};
  const pv = $("ava-pv"), draw = () => { const g = pv.getContext("2d"); g.clearRect(0, 0, 160, 160); avatar(g, 80, 92, 110, S.ava); };
  $("colors").innerHTML = COLORS.map((c, i) => `<button type="button" style="background:${c}" data-c="${i}"></button>`).join("");
  $("hats").innerHTML = HATS.map((h, i) => `<button type="button" data-h="${i}">${h || "✖"}</button>`).join("");
  $("colors").onclick = e => { const b = e.target.closest("[data-c]"); if (b) { S.ava.c = +b.dataset.c; draw(); } };
  $("hats").onclick = e => { const b = e.target.closest("[data-h]"); if (b) { S.ava.h = +b.dataset.h; draw(); } };
  $("j-no").value = S.no || ""; $("j-name").value = S.name || ""; draw();
  $("join-form").onsubmit = e => { e.preventDefault(); const no = +$("j-no").value, name = $("j-name").value.trim().slice(0, 12);
    if (!no || !name) return void ($("j-msg").textContent = "번호와 이름을 적어 주세요."); S.no = no; S.name = name; save(); startNet(); lobby(); };
}
function lobby() {
  show("lobby"); $("lb-ava").src = avatarURL(S.ava, 128); $("lb-name").textContent = `${S.no}번 ${S.name}`;
  $("lb-solo").hidden = !!room; $("lb-wait").hidden = !room;
  $("lb-solo").onclick = () => { const f = new URLSearchParams(location.search).get("g"); solo = {plan: f && GAMES[f] ? [f] : Object.keys(GAMES).sort(() => Math.random() - .5).slice(0, 5), t0: Date.now() + 500}; S.gs = {}; save(); };
}

// ── 시간표 따라가기 ──
let solo = null, running = -1, stopGame = null;
const plan = () => solo || (host && host.phase === "party" ? host : null);
setInterval(tick, 200);
function tick() {
  if (!S.name || !$("join").hidden) return;
  if (host && host.phase === "lobby" && running < 0 && $("lobby").hidden && !solo) { S.gs = {}; save(); lobby(); }
  const P = plan(); if (!P) return;
  const el = (now() - P.t0) / 1000, i = Math.floor(el / CYCLE), sub = el - i * CYCLE;
  if (el < 0) return countdown(-el);
  if (i >= P.plan.length || (host && host.phase === "end")) return end(P);
  const gid = P.plan[i], G = GAMES[gid]; if (!G) return;
  S.gi = i;
  if (sub < TL.ready) return ready(i, G, TL.ready - sub);
  if (sub < TL.ready + TL.how) return how(i, G, TL.ready + TL.how - sub);
  if (sub < TL.ready + TL.how + TL.play) { if (running !== i && !(i in (S.gs || {}))) play(i, gid, P.t0 + (i * CYCLE + TL.ready + TL.how + TL.play) * 1000); return; }
  if (running === i && stopGame) stopGame();
  result(i, G, CYCLE - sub);
}
function countdown(s) { show("card"); $("cd-big").textContent = Math.ceil(s); $("cd-title").textContent = "곧 시작!"; $("cd-how").textContent = ""; $("cd-badge").textContent = ""; $("cd-icon").textContent = "🎉"; }
function ready(i, G, left) { if (!$("card").hidden && $("card").dataset.k === "r" + i) return void ($("cd-big").textContent = Math.ceil(left)); show("card"); $("card").dataset.k = "r" + i;
  $("cd-icon").textContent = "🎲"; $("cd-title").textContent = `GAME ${i + 1} / 5`; $("cd-badge").textContent = ""; $("cd-how").textContent = "다음 게임을 뽑는 중…"; $("cd-big").textContent = Math.ceil(left); $("card").style.backgroundImage = ""; sfx("tap"); }
function how(i, G, left) { if ($("card").dataset.k === "h" + i) return void ($("cd-big").textContent = Math.ceil(left)); show("card"); $("card").dataset.k = "h" + i;
  $("cd-icon").textContent = G.icon; $("cd-title").textContent = G.name; $("cd-badge").textContent = G.view === "3D" ? "🕶️ 1인칭 3D" : "🖼️ 2D"; $("cd-how").innerHTML = G.how; $("cd-big").textContent = Math.ceil(left);
  $("card").style.backgroundImage = `linear-gradient(#0b1020cc,#0b1020ee),url(img/${G.bg || "key"}.webp)`; sfx("unlock"); }
function result(i, G, left) { const k = "x" + i; if ($("res").dataset.k === k) return void ($("rs-left").textContent = Math.ceil(left)); show("res"); $("res").dataset.k = k;
  $("rs-icon").textContent = G.icon; $("rs-score").textContent = (S.gs || {})[i] ?? 0; const tot = host && host.tot && net ? host.tot[net.uid] || 0 : null; $("rs-tot").textContent = tot == null ? "" : `누적 ⭐ ${tot}점`; $("rs-left").textContent = Math.ceil(left); sfx("win"); }
function end(P) { if (!$("end").hidden) return; show("end"); const tot = host && host.tot && net ? host.tot[net.uid] || 0 : Object.values(S.gs || {}).reduce((a, b) => a + b, 0);
  $("en-score").textContent = tot; const win = host && net && host.winner === net.uid; $("en-title").textContent = win ? "👑 우승! 오늘의 1등!" : "🎉 테크 파티 끝!"; if (win) sfx("win"); solo = null; }

// ── 미니게임 실행기 ──
let three = null;
async function getThree() {
  if (three) return three;
  const T = await import("../escape/vendor/three.module.min.js");
  const renderer = new T.WebGLRenderer({canvas: $("cv3"), antialias: true}); renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  return three = {T, renderer};
}
async function play(i, gid, endAt) {
  running = i; cur = 0; const G = GAMES[gid]; show("game");
  const ui = $("gui"), cv = $("cv"), cv3 = $("cv3"), g = cv.getContext("2d"); ui.innerHTML = ""; $("banner").textContent = ""; $("toast").textContent = "";
  const offs = []; let toastT = 0;
  const ctx = {g, ui, ava: S.ava, W: () => innerWidth, H: () => innerHeight,
    add: n => { cur = Math.max(0, cur + n); $("hud").textContent = `⭐ ${cur}`; put(); if (n >= 40) sfx("ok"); else if (n < 0) sfx("bad"); },
    toast: (t, good) => { const e = $("toast"); e.textContent = t; e.className = good ? "good" : "bad"; clearTimeout(toastT); toastT = setTimeout(() => e.textContent = "", 1300); },
    banner: t => $("banner").textContent = t,
    on: (o, ev, fn) => { o.addEventListener(ev, fn); offs.push(() => o.removeEventListener(ev, fn)); }};
  const is3 = G.view === "3D"; cv.hidden = is3; cv3.hidden = !is3;
  const fit = () => { const r = Math.min(1.5, devicePixelRatio || 1); cv.width = innerWidth * r; cv.height = innerHeight * r; g.setTransform(r, 0, 0, r, 0, 0); if (three) { three.renderer.setSize(innerWidth, innerHeight, false); if (ctx.camera) { ctx.camera.aspect = innerWidth / innerHeight; ctx.camera.updateProjectionMatrix(); } } };
  if (is3) { const {T, renderer} = await getThree(); Object.assign(ctx, {T, renderer, scene: new T.Scene(), camera: new T.PerspectiveCamera(70, innerWidth / innerHeight, .1, 300)}); }
  fit(); ctx.on(window, "resize", fit);
  let game; try { game = G.start(ctx); } catch (e) { console.error(e); }
  let last = performance.now(), done = false, raf = 0;
  const frame = t => { if (done) return; const dt = Math.max(0, Math.min(.05, (t - last) / 1000)); last = Math.max(last, t);
    try { game && game.update(dt, t); } catch (e) { console.error(e.stack || e); game = null; }
    if (is3) ctx.renderer.render(ctx.scene, ctx.camera);
    const left = Math.max(0, Math.ceil((endAt - now()) / 1000)); $("timer").textContent = `⏱ ${left}`; $("bar").style.width = Math.min(100, (1 - (endAt - now()) / (TL.play * 1000)) * 100) + "%";
    if (now() >= endAt) return stopGame(); raf = requestAnimationFrame(frame); };
  stopGame = () => { if (done) return; done = true; cancelAnimationFrame(raf); offs.forEach(f => f()); try { game && game.stop && game.stop(); } catch {} ui.innerHTML = "";
    if (is3) { ctx.scene.traverse(o => { o.geometry && o.geometry.dispose(); if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } }); }
    S.gs = {...(S.gs || {}), [i]: cur}; save(); put(true); running = -1; stopGame = null; };
  $("hud").textContent = "⭐ 0"; raf = requestAnimationFrame(frame);
}

// 시작
$("net").textContent = room ? "연결 중…" : "혼자 연습";
if (!S.name) joinScreen(); else { startNet(); lobby(); }
$("again").onclick = () => { if (confirm("이름·캐릭터를 다시 정할까요?")) { S = {}; save(); location.reload(); } };
