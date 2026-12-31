// 기술 파티 — 학생 화면. 선생님 화면이 정한 5게임을 같은 시간표로 진행한다(준비 3초 · 설명 8초 · 게임 45초 · 결과 5초).
// 선생님은 자기 기록의 ctl[uid]로 이름 바꾸기(n)·내보내기(k: 시각)를 보낸다. 학생은 다른 화면으로 가면 away를 올린다.
import {COLORS, HATS, avatar, avatarURL, connect, sfx, music, TOP} from "./core.js";
import {setTopic} from "./qs.js";
import {GAMES, TL, CYCLE, makePlan, slot, playLen, fits} from "./party.js";
const $ = id => document.getElementById(id);
const room = typeof ROOM === "string" ? ROOM : "";
const KEY = "party-" + (room || "solo");
let S = {}; try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const save = () => { if (new URLSearchParams(location.search).get("try")) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} put(); };
const show = id => document.querySelectorAll(".scr").forEach(e => e.hidden = e.id !== id);

// ── 연결 ──
let net = null, base = null, host = null, roomV = {}, lastRp = 0, lastKey = "", lastPut = 0, putT = 0, cur = 0;
const now = () => net ? net.now() : Date.now();
function put(force) {
  if (!net || !S.name) return;
  const go = () => { lastPut = Date.now(); net.db.update(net.me, {no: S.no, name: S.name, ava: S.ava || {}, party: 1, gs: S.gs || {}, pt: S.pt || 0, cur, gi: S.gi ?? -1, on: true, away: !!document.hidden, awayN: S.awayN || 0, rj: S.rj || 0, seen: net.db.serverTimestamp()}).then(() => net.db.onDisconnect(net.me).update({on: false})).catch(() => {}); };
  clearTimeout(putT); if (force || Date.now() - lastPut > 1000) go(); else putT = setTimeout(go, 1000);
}
// ── 진단 코드 ── 화면 캡처 없이도 무슨 일이었는지 가리려고, 학생 기기에서 생긴 일을 짧은 코드로 남긴다(escape/0errlg, tests/errlog.mjs 로 읽는다).
// 이 자리는 누구나 읽을 수 있으므로 이름·번호·수업 코드는 넣지 않는다. 같은 코드는 화면 문구 끝에도 붙여 선생님이 말로 전할 수 있게 한다.
// C1 보던 탭이 게임 도중 꺼짐(브라우저가 죽였거나 닫음) · C2 뒤에 있던 탭이 꺼짐 · N1 서버 연결이 끊겼다 다시 붙음 · N0 처음부터 연결 실패(기록 못 남김, 화면에만)
// K1 선생님이 한 명 내보냄 · K2 모두 내보냄 · R1 모두 새로고침 · S1 오래 안 눌러 쉬다가 깸 · E1 게임 오류로 다시 띄움 · E2 3D 화면 꺼짐 · E3 다시 띄워도 안 돼 멈춤 · E4 3D를 못 써 다른 게임으로 바꿈
const UA = navigator.userAgent.replace(/Mozilla\/5\.0 |AppleWebKit\/[\d.]+ |\(KHTML, like Gecko\) |Safari\/[\d.]+/g, "").slice(0, 90); let marks = 0; const markT = {};
const mark = (code, m = "", g = "-") => { if (!net || solo || Date.now() - (markT[code] || 0) < 30000 || marks++ >= 12) return; markT[code] = Date.now(); /* 같은 코드는 30초에 한 번, 한 번 연 화면에서 12번까지 */ net.db.update(net.db.ref(net.d, `escape/0errlg/${net.uid}`), {name: "log", no: 0, [`e/${Date.now()}`]: {g, m: `[${code}] ${m}`.slice(0, 140), n: 0, t: net.db.serverTimestamp(), ua: UA, mem: navigator.deviceMemory || 0, px: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, q: Q, gi: S.gi ?? -1}}).catch(() => {}); };
// 게임 중이라는 표시를 기기에 남겨 둔다. 정상으로 끝나거나 페이지를 떠나면 지우므로, 다음에 열었을 때 남아 있으면 그 탭은 도중에 꺼진 것이다
const ALIVE = "party-alive", alive = g => { try { g ? localStorage.setItem(ALIVE, JSON.stringify({g, t: Date.now(), h: document.hidden})) : localStorage.removeItem(ALIVE); } catch {} }, beat = () => { try { const a = JSON.parse(localStorage.getItem(ALIVE) || "null"); if (a) alive(a.g); } catch {} };
addEventListener("pagehide", () => alive(null)); document.addEventListener("visibilitychange", beat); setInterval(beat, 5000);
async function startNet() {
  if (!room || typeof fb !== "function") return;
  try { net = await connect(room); put(true); $("net").textContent = "📡 연결됨";
    try { const a = JSON.parse(localStorage.getItem(ALIVE) || "null"); if (a) { alive(null); mark(a.h ? "C2" : "C1", `앞 탭이 게임 도중 꺼짐(${a.h ? "뒤에 있을 때" : "보고 있을 때"}), 마지막 신호 ${Math.round((Date.now() - a.t) / 1000)}초 전`, a.g); } } catch {}
    { let downAt = 0, first = true; net.db.onValue(net.db.ref(net.d, ".info/connected"), sn => { if (sn.val()) { if (downAt && !asleep && Date.now() - downAt > 8000) mark("N1", `서버 연결이 ${Math.round((Date.now() - downAt) / 1000)}초 끊겼다 다시 붙음`, running >= 0 ? "게임 중" : "-"); downAt = 0; first = false; if (!asleep) $("net").textContent = "📡 연결됨"; } else if (!first && !asleep) { downAt ||= Date.now(); $("net").textContent = "⚠ 연결 끊김 (N1)"; } }); }
    net.db.onValue(net.all, s => { const n0 = performance.now(); queueMicrotask(() => { netMs += performance.now() - n0; netN++; }); const v = s.val() || {}; roomV = v; host = Object.values(v).filter(x => x && x.host && x.party).sort((a, b) => (b.seen || 0) - (a.seen || 0))[0] || null; control(); });
  } catch { $("net").textContent = "⚠ 연결 안 됨 (N0)"; }
}

// 선생님 지시 따르기
function control() {
  if (!host || !net) return;
  const out = (k, msg) => { if (stopGame) stopGame(); S.rj = k; S.name = ""; S.gs = {}; solo = null; save(); net.db.update(net.me, {name: "", party: 0, rj: k}).catch(() => {}); joinScreen(); $("j-msg").textContent = msg; };
  // 반 전체 지시: 새로고침(r) · 모두 내보내기(k). 페이지를 열었을 때 이미 있던 지시(base)는 지난 일이라 따르지 않는다(시계가 틀린 패드에서도 새로고침이 되풀이되지 않게 시각 대신 이렇게 가린다)
  const a = host.all || {}; base ||= {r: a.r || 0, k: a.k || 0};
  if (a.r > base.r) { base.r = a.r; mark("R1", "선생님이 모두 새로고침"); return setTimeout(() => location.reload(), 300); }
  if (a.k > (S.rj || 0)) { if (a.k <= base.k || !S.name) { S.rj = a.k; save(); } else { mark("K2", "선생님이 모두 내보냄"); return out(a.k, "선생님이 모두 내보냈어요. 다시 하려면 번호와 이름을 넣어요. (K2)"); } }
  const c = host.ctl && host.ctl[net.uid]; if (!c || !S.name) return;
  if (c.k && c.k > (S.rj || 0)) { mark("K1", "선생님이 이 학생을 내보냄"); return out(c.k, "선생님이 내보냈어요. 다시 들어오려면 선생님께 말씀드려요. (K1)"); }
  if (c.n && c.n !== S.name) { S.name = c.n.slice(0, 12); save(); put(true); if (!$("lobby").hidden) $("lb-name").textContent = `${S.no}번 ${S.name}`; }
}
// ── 쉬는 탭은 서버 연결을 끊는다(무료 한도: 동시 접속 100개) ──
// 파티·게임·연습 중이 아니고 10분 동안 화면을 누르지도 않았으면 끊고, 화면을 누르거나 탭으로 돌아오면 다시 붙는다.
// 선생님 화면이 켜져 있는 동안(수업 중)은 30분까지 기다린다: 대기실에서 설명을 듣느라 안 누르고 있는 학생이 끊기지 않게.
let lastAct = Date.now(), asleep = false;
const wake = () => { lastAct = Date.now(); if (!asleep) return; asleep = false; net.db.goOnline(net.d); mark("S1", "오래 안 눌러 연결을 쉬다가 다시 붙음"); $("sleep").hidden = true; $("net").textContent = "📡 연결됨"; put(true); };
["pointerdown", "keydown"].forEach(e => addEventListener(e, wake, true)); document.addEventListener("visibilitychange", () => document.hidden || wake());
setInterval(() => { if (!net || asleep || solo) return; const P = plan(), going = running >= 0 || prac || !!(P && host.phase !== "end" && slot((now() - P.t0) / 1000, P.plan).i < P.plan.length);
  if (going) { lastAct = Date.now(); return; }
  if (Date.now() - lastAct > (host && host.on ? 30 : 10) * (location.hash === "#test" ? 1e3 : 60e3)) /* 시험(#test)에서는 분 대신 초 */ { asleep = true; net.db.goOffline(net.d); $("net").textContent = "💤 쉬는 중"; $("sleep").hidden = false; } }, 5000);
// 다른 화면으로 가면 선생님 화면에 알림
let awayAt = 0;
document.addEventListener("visibilitychange", () => { if (!S.name) return; if (document.hidden) { awayAt = Date.now(); S.awayN = (S.awayN || 0) + 1; } save(); put(true); });

// ── 가입 ──
function joinScreen() {
  show("join"); S.ava ||= {c: Math.floor(Math.random() * COLORS.length), h: 0};
  const pv = $("ava-pv"), draw = () => { const g = pv.getContext("2d"); g.clearRect(0, 0, 160, 160); avatar(g, 80, 92, 110, S.ava); };
  $("colors").innerHTML = COLORS.map((c, i) => `<button type="button" style="background:${c}" data-c="${i}"></button>`).join("");
  $("hats").innerHTML = HATS.map((h, i) => `<button type="button" data-h="${i}">${h || "✖"}</button>`).join("");
  const mark = () => { $("colors").querySelectorAll("[data-c]").forEach(b => b.classList.toggle("on", +b.dataset.c === S.ava.c)); $("hats").querySelectorAll("[data-h]").forEach(b => b.classList.toggle("on", +b.dataset.h === (S.ava.h || 0))); };
  $("colors").onclick = e => { const b = e.target.closest("[data-c]"); if (b) { S.ava.c = +b.dataset.c; draw(); mark(); } };
  $("hats").onclick = e => { const b = e.target.closest("[data-h]"); if (b) { S.ava.h = +b.dataset.h; draw(); mark(); } };
  $("j-no").value = S.no || ""; $("j-name").value = S.name || ""; draw(); mark();
  $("join-form").onsubmit = e => { e.preventDefault(); const no = +$("j-no").value, name = $("j-name").value.trim().slice(0, 12);
    if (!no || !name) return void ($("j-msg").textContent = "번호와 이름을 적어 주세요."); S.no = no; S.name = name; save(); if (net) put(true); else startNet(); lobby(); };
}
function lobby() {
  show("lobby"); $("lb-ava").src = avatarURL(S.ava, 128); $("lb-name").textContent = `${S.no}번 ${S.name}`;
  $("lb-solo").hidden = !!room; $("lb-wait").hidden = !room; $("lb-prac").hidden = $("lb-prac-note").hidden = !room; $("lb-games").hidden = true;
  // 연습: 버튼을 누르면 게임 목록이 펼쳐지고, 고른 게임을 바로 해 본다(점수는 순위에 안 들어감)
  const list = $("lb-games"), topic = host && host.topic; list.innerHTML = `<button type="button" data-g="">🎲<span>아무거나</span></button>` + Object.entries(GAMES).filter(([, G]) => fits(G, topic)).map(([k, G]) => `<button type="button" data-g="${k}">${G.icon}<span>${G.name}</span></button>`).join("");
  $("lb-prac").onclick = () => { list.hidden = !list.hidden; };
  list.onclick = e => { const b = e.target.closest("[data-g]"); if (!b || prac || plan()) return; const ids = [...list.querySelectorAll("[data-g]")].map(x => x.dataset.g).filter(Boolean), g = b.dataset.g || ids[Math.floor(Math.random() * ids.length)]; if (stopGame) stopGame(); prac = true; list.hidden = true;
    // 연습도 조작 설명을 먼저 보여 준다(6초, 누르면 바로 시작). 그사이 선생님이 시작하면 연습을 접고 파티로 넘어간다
    const G = GAMES[g]; let n = 6; $("card").dataset.k = ""; how(-1, G, n); $("cd-title").textContent = "연습 · " + G.name; $("cd-how").insertAdjacentHTML("beforeend", '<br><small style="opacity:.7">화면을 누르면 바로 시작해요</small>');
    const go = () => { clearInterval(iv); $("card").onclick = null; if (plan()) { prac = false; return; } play(-1, g, now() + playLen(g) * 1000); };
    const iv = setInterval(() => { if (plan() || --n <= 0) go(); else $("cd-big").textContent = n; }, 1000); $("card").onclick = go; };
  $("lb-solo").onclick = () => { const f = new URLSearchParams(location.search).get("g"); solo = {plan: f && GAMES[f] ? [f] : makePlan(new URLSearchParams(location.search).get("topic")), t0: Date.now() + 500}; S.gs = {}; save(); };
}

// ── 시간표 따라가기 ──
const FPS = new URLSearchParams(location.search).get("fps"); const NODRAW = new URLSearchParams(location.search).get("nodraw"); let fpsN = 0, fpsT = 0, upMs = 0, drMs = 0, netMs = 0, netN = 0, nd = 0;
let solo = null, running = -1, stopGame = null, prac = false, Q = 1; try { Q = +sessionStorage.partyQ || 1; } catch {} // Q: 그리기 해상도 배율(느린 기기는 게임 중에 저절로 낮아진다)
const plan = () => solo || (host && host.phase === "party" ? host : null);
setInterval(tick, 200);
function tick() {
  if (!S.name || !$("join").hidden) return;
  if (host && host.phase === "lobby" && running < 0 && !prac && $("lobby").hidden && !solo) { /* !prac: 연습 중에는 대기실로 되돌리지 않는다(연습이 바로 꺼지던 버그) */ S.gs = {}; save(); lobby(); }
  const P = plan(); if (prac) { if (P && stopGame) stopGame(); else return; } if (!P) return;
  // 새 판(시작 시각 t0가 바뀜)이면 지난 판의 게임별 점수를 비운다. 예전엔 대기실을 거칠 때만 비워서, 끝난 화면에서 바로 "한 판 더"를 하면
  // 학생 기기가 "이 게임은 이미 했다"고 여겨 게임을 아예 시작하지 않았다(새로고침해도 그대로, 방을 새로 만들어야 풀림)
  if (S.pt !== P.t0) { S.pt = P.t0; S.gs = {}; save(); put(true); }
  const el = (now() - P.t0) / 1000, {i, sub, len, cyc, start} = slot(el, P.plan);
  if (el < 0) return countdown(-el);
  if (i >= P.plan.length || (host && host.phase === "end")) return end(P);
  const gid = P.plan[i], G = GAMES[gid] || GAMES.catch; // 모르는 게임 이름(옛 판)이면 기본 게임으로
  if (S.gi !== i && net && !prac && !solo) net.db.update(net.me, {rp: null}).catch(() => {}); S.gi = i; /* 게임이 바뀌는 순간 한 번, 앞 게임에서 보낸 위치(rp)를 지운다. 남아 있으면 새 게임 번호와 함께 다른 기기에 보여, 모양이 다른 값을 읽은 게임이 멈춘다(12/31 카트) */
  if (sub < TL.ready) return ready(i, G, TL.ready - sub);
  if (sub < TL.ready + TL.how) return how(i, G, TL.ready + TL.how - sub);
  if (sub < TL.ready + TL.how + len) { if (running !== i && !(i in (S.gs || {}))) play(i, gid, P.t0 + (start + TL.ready + TL.how + len) * 1000); return; }
  if (running === i && stopGame) stopGame();
  result(i, G, cyc - sub);
}
function countdown(s) { show("card"); $("cd-big").textContent = Math.ceil(s); $("cd-title").textContent = "곧 시작!"; $("cd-how").textContent = ""; $("cd-badge").textContent = ""; $("cd-icon").textContent = "🎉"; }
function ready(i, G, left) { if (!$("card").hidden && $("card").dataset.k === "r" + i) return void ($("cd-big").textContent = Math.ceil(left)); show("card"); $("card").dataset.k = "r" + i;
  $("cd-icon").textContent = "🎲"; $("cd-title").textContent = `GAME ${i + 1} / ${host?.plan?.length || 5}`; $("cd-badge").textContent = ""; $("cd-how").textContent = "다음 게임을 뽑는 중…"; $("cd-big").textContent = Math.ceil(left); $("card").style.backgroundImage = ""; sfx("tap"); }
function how(i, G, left) { if ($("card").dataset.k === "h" + i) return void ($("cd-big").textContent = Math.ceil(left)); show("card"); $("card").dataset.k = "h" + i;
  $("cd-icon").textContent = G.icon; $("cd-title").textContent = G.name; $("cd-badge").textContent = G.view === "3D" ? "🕶️ 3D" : "🖼️ 2D"; $("cd-how").innerHTML = G.how; $("cd-big").textContent = Math.ceil(left);
  $("card").style.backgroundImage = `linear-gradient(#0b1020cc,#0b1020ee),url(img/${G.bg || "key"}.webp)`; sfx("unlock"); }
function result(i, G, left) { const k = "x" + i; if ($("res").dataset.k === k) return void ($("rs-left").textContent = Math.ceil(left)); show("res"); $("res").dataset.k = k;
  $("rs-icon").textContent = G.icon; $("rs-score").textContent = (S.gs || {})[i] ?? 0; const tot = host && host.tot && net ? host.tot[net.uid] || 0 : null; $("rs-tot").textContent = tot == null ? "" : `누적 ⭐ ${tot}점`; $("rs-left").textContent = Math.ceil(left); sfx("win"); }
let endedT0 = null;
function end(P) { if (endedT0 === P.t0) return; endedT0 = P.t0; show("end"); setTimeout(() => { if (!$("end").hidden && !plan()) lobby(); }, 12000); /* 등수를 보여 준 뒤 바로 대기 화면으로(선생님 화면도 같은 때 대기로 돌아간다) */ const tot = host && host.tot && net ? host.tot[net.uid] || 0 : Object.values(S.gs || {}).reduce((a, b) => a + b, 0);
  $("en-score").textContent = tot; const win = host && net && host.winner === net.uid; const rk = host && net && host.tot ? Object.values(host.tot).filter(v => v > (host.tot[net.uid] || 0)).length + 1 : 0; $("en-title").textContent = win ? "👑 우승! 오늘의 1등!" : rk ? `🎉 기술 파티 끝! ${rk}등` : "🎉 기술 파티 끝!"; if (win) sfx("win"); solo = null; }

// ── 미니게임 실행기 ──
// 3D 게임마다 새 캔버스·새 렌더러를 만들고, 끝나면 그래픽 문맥째 버린다(stopGame).
// 예전엔 렌더러 하나를 계속 썼는데, 게임 중에 치운 물체의 그림·도형이 그래픽 메모리에 남아 쌓여서
// 여러 판(30분쯤) 하면 패드에서 문맥이 날아가고 그 뒤 3D 게임이 전부 "문제가 생겼어요"가 됐다.
let T3 = null;
async function getThree() {
  const T = T3 ||= await import("../escape/vendor/three.module.min.js");
  const old = $("cv3"), fresh = old.cloneNode(false); old.replaceWith(fresh);
  const renderer = new T.WebGLRenderer({canvas: fresh, antialias: false, powerPreference: "high-performance"}); /* 계단 현상 줄이기(antialias)는 학교 패드에서 느려서 끔 */ renderer.setPixelRatio(Math.min(1.25, devicePixelRatio || 1)); // ponytail: 학교 패드 성능 때문에 해상도를 낮게 고정
  return {T, renderer};
}
async function play(i, gid, endAt) {
  setTopic(solo || prac ? new URLSearchParams(location.search).get("topic") || (host && host.topic) : host && host.topic); // 문제 범위(학년별)
  running = i; cur = !prac && S.live && S.live.pt === S.pt && S.live.i === i ? S.live.c || 0 : 0; /* 튕겨서 다시 들어왔으면 하던 게임의 점수를 이어 간다 */ let liveT = 0; let G = GAMES[gid] || GAMES.catch; if (!prac && !solo) alive(G.name); show("game"); if (prac || solo) music(G.live ? "live" : G.view === "3D" ? "play3d" : "play2d"); $("pexit").hidden = !prac; $("ptag").hidden = !prac; $("ptag").textContent = `🎮 연습 중 · ${G.icon} ${G.name} — 점수는 안 들어가요`;
  const ui = $("gui"), cv = $("cv"), g = cv.getContext("2d"); let cv3 = $("cv3"); ui.innerHTML = ""; $("banner").textContent = ""; $("toast").textContent = "";
  const offs = []; let done = false, toastT = 0, rpT = 0, bannerV = "", timerV = "", barV = -1;
  const ctx = {g, ui, ava: S.ava, no: S.no, W: () => innerWidth, H: () => innerHeight,
    add: n => { fx(n); cur = Math.max(0, cur + n); $("hud").textContent = `⭐ ${cur}`; if (!prac) { put(); if (Date.now() - liveT > 1000) { liveT = Date.now(); S.live = {pt: S.pt, i, c: cur}; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} } } if (n >= 40) sfx("ok"); else if (n < 0) sfx("bad"); },
    toast: (t, good) => { const e = $("toast"); e.textContent = t; e.className = good ? "good" : "bad"; clearTimeout(toastT); toastT = setTimeout(() => e.textContent = "", 1300); },
    banner: t => { if (t !== bannerV) { $("banner").textContent = bannerV = t; top(); } }, /* 같은 글이면 다시 안 쓴다(게임들이 매 프레임 부른다) */ now, seed: Math.floor(endAt / 1000), len: playLen(gid), left: () => (endAt - now()) / 1000, total: net && !prac && !solo ? host?.n || 1 : 1, live: !!(net && !prac && !solo), // live: 진짜 파티 중(친구들과 경쟁). 혼자 연습·미리 해보기만 봇이 나온다
    // 실시간 게임용: 같은 게임 중인 친구들 / 내 위치 보내기(0.4초마다)
    peers: () => net && !prac && !solo ? Object.entries(roomV).filter(([u, v]) => u !== net.uid && v && v.party && !v.host && v.name && v.gi === i).map(([uid, v]) => ({uid, name: v.name, no: v.no, ava: v.ava, rp: v.rp})) : [],
    // 보내는 간격: 사람이 적으면 자주(0.2초), 많으면 드물게(0.7초). 당기기·땅 먹기 같은 '사건'은 0.15초만 지나면 바로 보내고, 막혔으면 조금 뒤에 마지막 것을 꼭 보낸다(친구 화면에 늦게 뜨던 것 줄임)
    send: rp => { if (!net || prac || solo) return; const key = JSON.stringify({...rp, t: 0}), n = Object.keys(roomV).length, gap = rp.d != null ? (n <= 8 ? 200 : n <= 18 ? 400 : 700) : key === lastKey ? 1500 : n <= 18 ? 150 : 350, go = () => { if (done) return; lastRp = Date.now(); lastKey = key; net.db.update(net.me, {rp, gi: i}).catch(() => {}); };
      clearTimeout(rpT); if (Date.now() - lastRp >= gap) go(); else if (key !== lastKey) rpT = setTimeout(go, gap - (Date.now() - lastRp)); },
    on: (o, ev, fn) => { o.addEventListener(ev, fn); offs.push(() => o.removeEventListener(ev, fn)); }};
  // 예외 처리: 3D를 못 쓰는 기기는 2D 게임으로 바꾸고, 게임이 멈추면 안내만 띄우고 점수·시간표는 그대로 간다
  // 게임에 문제가 생기면: ① 무슨 일인지 선생님 화면에 남기고(report) ② 그 자리에서 게임을 다시 띄워 본다(retry, 두 번까지) ③ 그래도 안 되면 안내만 띄운다(oops)
  let boots = 0, busy = false, errN = 0; const said = new Set();
  const report = (why, code = "E1") => { const m = `[${code}] ` + String(why && (why.message || why)).slice(0, 130); console.error(why && (why.stack || why)); if (!net || solo || said.has(m) || said.size >= 3) return; said.add(m);
    const e = {g: G.name, m, n: boots, t: net.db.serverTimestamp(), ua: navigator.userAgent.replace(/Mozilla\/5\.0 |AppleWebKit\/[\d.]+ |\(KHTML, like Gecko\) |Safari\/[\d.]+/g, "").slice(0, 90)};
    net.db.update(net.me, {err: e}).catch(() => {});
    // 모든 반의 오류를 한곳에도 모은다(escape/0errlg): 수업 코드를 몰라도 tests/errlog.mjs 로 읽을 수 있게. 이 자리는 누구나 읽을 수 있으므로 학생 이름·번호·수업 코드는 넣지 않는다
    net.db.update(net.db.ref(net.d, `escape/0errlg/${net.uid}`), {name: "log", no: 0, [`e/${Date.now()}`]: {...e, mem: navigator.deviceMemory || 0, px: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, q: Q, gi: i}}).catch(() => {}); }; /* name·no는 DB 규칙이 요구하는 칸 */
  const retry = async why => { report(why, /webgl/i.test(String(why)) ? "E2" : "E1"); if (done || busy) return; if (++boots > 2) return oops(why); busy = true;
    try { game && game.stop && game.stop(); } catch {} game = null; offs.splice(0).forEach(f => f()); ui.innerHTML = ""; errN = 0;
    if (is3) { try { ctx.renderer.dispose(); } catch {} Q = Math.max(.5, Math.min(Q, .75)); try { sessionStorage.partyQ = Q; } catch {} /* 3D 화면이 꺼졌으면 메모리가 모자란 것 → 해상도를 낮춰 다시 */
      try { three3 = await getThree(); } catch (e) { busy = false; return oops(e); } cv3 = $("cv3"); cv3.hidden = false; }
    busy = false; if (done) return; setup(); ctx.toast("화면을 다시 불러왔어요 — 점수는 그대로예요", false); };
  const oops = why => { report(why, "E3"); if (ui.querySelector(".oops")) return; game = null; ui.insertAdjacentHTML("beforeend", `<div class="oops"><b>😵</b>이 게임에 문제가 생겼어요.<br>지금까지 점수는 그대로예요 — 다음 게임을 기다려요!<br><small>코드 E3</small></div>`); };
  let game = null, three3 = null;
  if (G.view === "3D") { try { three3 = await getThree(); } catch (e) { console.error(e); const alt = ["catch", "tower", "fiber", "cross"]; G = GAMES[alt[Math.abs(i) % alt.length]]; ctx.toast("이 기기는 3D를 쓸 수 없어 다른 게임으로 바꿨어요 (E4)", false); mark("E4", "3D를 쓸 수 없어 다른 게임으로 바꿈: " + String(e && e.message || e).slice(0, 60), gid); } }
  const is3 = G.view === "3D"; cv3 = $("cv3"); cv.hidden = is3; cv3.hidden = !is3;
  // 안내 띠가 양옆 칩 자리(약 276px)를 덮을 만큼 넓으면 칩을 띠 아래로 내린다(휴대폰 세로 화면 등)
  const top = () => { const r = $("banner").getBoundingClientRect(); TOP.b = r.width ? Math.round(r.bottom) : 50; TOP.y = r.width && (r.left < 276 || r.right > innerWidth - 276) ? TOP.b + 6 : 54; $("gui").style.setProperty("--top", TOP.y + "px"); };
  const fit = () => { top(); const r = Math.min(1.25, devicePixelRatio || 1) * Q; cv.width = innerWidth * r; cv.height = innerHeight * r; g.setTransform(r, 0, 0, r, 0, 0); if (ctx.renderer) { ctx.renderer.setPixelRatio(r); ctx.renderer.setSize(innerWidth, innerHeight, false); if (ctx.camera) { ctx.camera.aspect = innerWidth / innerHeight; ctx.camera.zoom = Math.max(.62, Math.min(1, ctx.camera.aspect * 1.3)) /* 세로 화면은 좌우가 너무 좁게 잡혀 물체·이름표가 크게 늘어나므로 시야를 넓힌다 */; ctx.camera.updateProjectionMatrix(); } } };
  const setup = () => { if (is3) { const {T, renderer} = three3; ctx.on(cv3, "webglcontextlost", e => { e.preventDefault(); retry("webgl context lost"); }); Object.assign(ctx, {T, renderer, scene: new T.Scene(), camera: new T.PerspectiveCamera(70, innerWidth / innerHeight, .1, 300)}); }
    fit(); ctx.on(window, "resize", fit);
    try { game = G.start(ctx); } catch (e) { retry(e); } };
  setup();
  let last = performance.now(), raf = 0, slowN = 0, slowT = 0;
  const slowT0 = last; const frame = t => { if (done) return; const dt = Math.max(0, Math.min(.05, (t - last) / 1000)), prev = last; last = Math.max(last, t);
    // 느린 기기: 3초 평균이 초당 24장 아래면 그리는 해상도를 한 단계 낮춘다(최저 절반). 탭을 닫기 전까지 기억한다
    if (!NODRAW && t - prev < 250 && t - slowT0 > 1500) { slowN++; slowT += t - prev; if (slowT > 3000) { if (slowN / slowT * 1000 < 24 && Q > .5) { Q = Math.max(.5, Q * .75); try { sessionStorage.partyQ = Q; } catch {} fit(); } slowN = slowT = 0; } }
    if (NODRAW && (nd = (nd + 1) % 6)) { raf = requestAnimationFrame(frame); return; } /* 부하 시험용 가짜 학생: 6프레임에 한 번만 계산하고 그림은 안 그린다 */
    const p0 = performance.now(); let p1 = p0; try { game && game.update(NODRAW ? Math.min(.1, dt * 6) : dt, t); p1 = performance.now(); if (is3 && game && !NODRAW) ctx.renderer.render(ctx.scene, ctx.camera); errN = 0; } catch (e) { if (!errN++) report(e); if (errN > 30) retry(e); } /* 한두 프레임의 오류는 넘기고, 30프레임 내리 실패하면 다시 띄운다 */ if (FPS) { upMs += p1 - p0; drMs += performance.now() - p1; }
    if (FPS) { fpsN++; if (t - fpsT > 1000) { $("net").textContent = `${fpsN}fps · 계산 ${(upMs / fpsN).toFixed(1)}ms · 그리기 ${(drMs / fpsN).toFixed(1)}ms · 통신 ${netN}번 ${netMs.toFixed(0)}ms/초` + (is3 ? ` · ${ctx.renderer.info.render.calls}번 그림` : ""); console.log("FPS", G.name, Object.keys(roomV).length + "명", $("net").textContent); fpsN = 0; fpsT = t; upMs = drMs = netMs = netN = 0; } } /* 주소에 ?fps=1 을 붙이면 성능 표시 */
    const left = Math.max(0, Math.ceil((endAt - now()) / 1000)); const tv = left >= 60 ? `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : `⏱ ${left}`, bv = Math.round(Math.min(100, (1 - (endAt - now()) / (playLen(gid) * 1000)) * 100)); if (tv !== timerV) $("timer").textContent = timerV = tv; if (bv !== barV) $("bar").style.width = (barV = bv) + "%"; /* 화면 글자는 바뀔 때만 고친다 */
    if (now() >= endAt) return stopGame(); raf = requestAnimationFrame(frame); };
  stopGame = () => { if (done) return; done = true; alive(null); cancelAnimationFrame(raf); offs.forEach(f => f()); try { game && game.stop && game.stop(); } catch {} ui.innerHTML = "";
    if (is3) { ctx.scene.traverse(o => { o.geometry && o.geometry.dispose(); if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } }); try { ctx.renderer.dispose(); ctx.renderer.forceContextLoss(); } catch {} }
    running = -1; stopGame = null; $("pexit").hidden = $("ptag").hidden = true; music("");
    if (prac) { prac = false; const sc = cur; cur = 0; if (!plan()) { lobby(); $("lb-prac-note").textContent = `방금 연습 ⭐ ${sc}점 · 연습 점수는 순위에 안 들어가요 · 선생님이 시작하면 바로 넘어가요`; } return; }
    S.gs = {...(S.gs || {}), [i]: cur}; save(); put(true); };
  $("hud").textContent = `⭐ ${cur}`; if (cur) ctx.toast("다시 들어왔어요 — 점수는 그대로예요", true); raf = requestAnimationFrame(frame);
  const mates = () => { if (done) return; const el = $("mates"); if (prac || solo || !net) { el.innerHTML = ""; return; }
    const all = Object.entries(roomV).filter(([u, v]) => v && v.party && !v.host && v.name && v.gi === i).map(([u, v]) => ({u, n: v.name, s: u === net.uid ? cur : v.cur || 0, away: v.away})).sort((a, b) => b.s - a.s), me = all.findIndex(a => a.u === net.uid);
    el.innerHTML = `<b>${me + 1}등/${all.length}</b>` + all.slice(0, 5).map((a, k) => `<span class="${a.u === net.uid ? "me" : ""}">${k + 1}.${a.n.slice(0, 4)} ${a.s}</span>`).join(""); setTimeout(mates, 1000); };
  mates();
}

// 점수 효과: 크게 얻으면 +N이 떠오르고, 잃으면 화면이 흔들린다
function fx(n) { const g = $("game"); if (n >= 20) { const e = document.createElement("i"); e.className = "pop"; e.textContent = "+" + n; g.appendChild(e); setTimeout(() => e.remove(), 850); } else if (n < 0) { g.classList.remove("shake"); void g.offsetWidth; g.classList.add("shake"); } }
// 화면 확대 막기: 게임 화면(캔버스)은 두 손가락 동작을 받지 않아, 한번 확대되면 다시 줄일 수 없다. 확대 자체를 막는다(뷰포트·touch-action·아래 gesturestart)
addEventListener("gesturestart", e => e.preventDefault()); /* iOS 사파리는 뷰포트 설정을 무시하고 두 손가락 확대를 허용한다 */
addEventListener("unhandledrejection", e => { console.error(e.reason); e.preventDefault(); });
// 시작
$("pexit").onclick = () => stopGame && stopGame();
$("net").textContent = room ? "연결 중…" : "혼자 연습";
// 선생님 미리 해보기: ?try=게임id — 입장 없이 그 게임만 혼자 바로 시작
const TRY = new URLSearchParams(location.search).get("try");
if (TRY && GAMES[TRY] && !room) { S = {no: 0, name: "선생님", ava: {c: 5, h: 1}}; solo = {plan: [TRY], t0: Date.now() + 300}; $("again").hidden = true; $("net").textContent = "🧪 미리 해보기"; }
else if (!S.name) joinScreen(); else { startNet(); lobby(); }
$("again").onclick = () => { if (confirm("이름·캐릭터를 다시 정할까요?")) { S = {}; save(); location.reload(); } };
