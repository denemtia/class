// 테크 배틀로얄 — 선생님(프로젝터) 화면. 라운드를 열고, 끝나면 하위권 탈락 + 탈락자 상위 2명 부활, 결승 O/X 서바이벌로 최후의 1인
import {STAGES, avatarURL, connect, sfx} from "./core.js";
import {OX} from "./qs.js";

const $ = id => document.getElementById(id);
const DUR = location.hash === "#test" ? [24, 24, 24] : [80, 60, 72];               // 라운드 시간(초) — 안내 6초 + 카운트다운 포함
const KEEP = [.7, .6, .5];                // 라운드마다 살아남는 비율
const BG = ["key", "run", "shoot", "kart", "final"];
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
let code = ""; try { code = localStorage.getItem("race-code") || ""; } catch {}
if (!/^[a-z0-9]{6}$/.test(code)) { code = newCode(); try { localStorage.setItem("race-code", code); } catch {} }

let net, H = {phase: "lobby", round: 0, alive: null}, P = {}, tick = 0;
const imgs = {}, face = a => imgs[(a?.c || 0) + "-" + (a?.h || 0)] ||= avatarURL(a || {}, 96);
const players = () => Object.entries(P).filter(([, v]) => v && v.race && !v.host && v.name).map(([uid, v]) => ({uid, ...v}));
const isAlive = uid => !H.alive || H.alive.includes(uid);
const push = () => net && net.db.update(net.me, {no: 0, name: "선생님", host: true, ...H, alive: H.alive || null, revived: H.revived || null, seen: net.db.serverTimestamp()});
const show = id => { document.querySelectorAll(".view").forEach(v => v.hidden = v.id !== id); };
const bg = n => $("bg").style.backgroundImage = `url(img/${n}.webp)`;

async function start() {
  const url = new URL("./?room=" + code, location.href).href;
  const q = qrcode(0, "M"); q.addData(url); q.make(); $("qr").innerHTML = q.createSvgTag({cellSize: 6, margin: 0, scalable: true});
  $("code").textContent = code; bg("key"); show("lobby");
  try { net = await connect(code); } catch { $("info").textContent = "⚠ 연결 실패 — 인터넷과 Firebase 규칙을 확인하세요"; return; }
  push(); net.db.onDisconnect(net.me).update({on: false});
  let first = true;
  net.db.onValue(net.all, s => { P = s.val() || {}; const mine = P[net.uid]; if (first && mine && mine.host && mine.phase && mine.phase !== "end") { const {no, name, host, seen, on, ...rest} = mine; H = {...H, ...rest}; } first = false; render(); });
  setInterval(render, 500);
}
$("b-new").onclick = () => { if (H.phase !== "lobby" && !confirm("진행 중인 게임을 버리고 새 코드로 시작할까요?")) return; try { localStorage.setItem("race-code", newCode()); } catch {} location.reload(); };

// ── 진행 버튼 ──
$("b-next").onclick = () => {
  const ps = players(); if (!ps.length) return alert("아직 들어온 학생이 없어요.");
  if (H.phase === "lobby" || H.phase === "result") {
    const k = H.phase === "lobby" ? 0 : H.round + 1;
    if (k < 3) { H = {...H, phase: "play", round: k, t0: net.now(), dur: DUR[k], revived: null}; sfx("unlock"); push(); return render(); }
    H = {...H, phase: "final", fq: -1, fshow: false}; push(); return render();
  }
  if (H.phase === "final") { if (H.fq < 0 || H.fshow) return nextQ(); return reveal(); }
};
$("b-end").onclick = () => { if (H.phase === "play") cut(); };

function cut() {
  const k = H.round, ps = players(), sc = p => (p.rd && p.rd[k]) || 0;
  const pool = ps.filter(p => isAlive(p.uid)), out = ps.filter(p => !isAlive(p.uid));
  const keepN = Math.min(pool.length, Math.max(k === 2 ? 2 : 1, Math.ceil(pool.length * KEEP[k])));
  const keep = pool.sort((a, b) => sc(b) - sc(a) || (b.score || 0) - (a.score || 0)).slice(0, keepN).map(p => p.uid);
  const back = k < 2 ? out.filter(p => sc(p) > 0).sort((a, b) => sc(b) - sc(a)).slice(0, 2).map(p => p.uid) : [];
  H = {...H, phase: "result", alive: [...keep, ...back], revived: back, lastPool: pool.map(p => p.uid)}; sfx("win"); push(); render();
}
function nextQ() {
  const i = H.fq + 1; if (i >= OX.length) return finish();
  H = {...H, fq: i, fdl: net.now() + 12000, fshow: false}; sfx("tap"); push(); render();
}
function reveal() {
  const q = OX[H.fq], al = players().filter(p => isAlive(p.uid)), ok = al.filter(p => p.fq === H.fq && p.fa === q.a).map(p => p.uid);
  H = {...H, fshow: true, alive: ok.length ? ok : H.alive, allWrong: !ok.length}; sfx(ok.length ? "ok" : "bad"); push(); render();
  if ((H.alive || []).length === 1) setTimeout(finish, 3500);
}
function finish() {
  const al = players().filter(p => isAlive(p.uid)).sort((a, b) => (b.score || 0) - (a.score || 0));
  H = {...H, phase: "end", winner: al[0]?.uid || ""}; sfx("win"); push(); render();
}

// ── 그리기 ──
function render() {
  const ps = players(), al = ps.filter(p => isAlive(p.uid));
  $("info").textContent = `코드 ${code} · 입장 ${ps.length}명 · 생존 ${al.length}명` + (H.phase === "play" ? ` · ${STAGES[H.round]}` : "");
  $("b-end").hidden = H.phase !== "play";
  const nb = $("b-next"); nb.disabled = false;
  if (H.phase === "lobby") { nb.textContent = "▶ 라운드 1 시작"; show("lobby"); bg("key"); lobby(ps); return; }
  if (H.phase === "play") {
    const left = Math.ceil((H.t0 + H.dur * 1000 - net.now()) / 1000);
    nb.textContent = "진행 중…"; nb.disabled = true; show("play"); bg(BG[H.round + 1]);
    $("ptitle").textContent = `ROUND ${H.round + 1} · ${STAGES[H.round]}`; $("ptimer").textContent = left > 0 ? `⏱ ${left}` : "⏱ 0";
    track(ps); if (left <= -2 && H.phase === "play") cut(); return;
  }
  if (H.phase === "result") { nb.textContent = H.round < 2 ? `▶ 라운드 ${H.round + 2} 시작` : "👑 결승 시작"; show("result"); result(ps); return; }
  if (H.phase === "final") { show("final"); bg("final"); nb.textContent = H.fq < 0 ? "▶ 첫 문제" : H.fshow ? (H.fq + 1 >= OX.length ? "🏁 결과" : "▶ 다음 문제") : "정답 공개"; final(ps); return; }
  if (H.phase === "end") { nb.textContent = "끝"; nb.disabled = true; show("end"); end(ps); }
}
function lobby(ps) {
  $("cnt").textContent = ps.length;
  $("crowd").innerHTML = ps.sort((a, b) => a.no - b.no).map(p => `<div class="who"><img src="${face(p.ava)}" alt=""><span>${p.no}. ${esc(p.name)}</span></div>`).join("");
}
function track(ps) {
  const tr = $("track"), W = tr.clientWidth, Ht = tr.clientHeight, al = ps.filter(p => isAlive(p.uid)), gh = ps.filter(p => !isAlive(p.uid));
  const rows = Math.max(1, al.length), rowH = Math.min(80, (Ht * .8) / rows);
  const seen = new Set();
  const place = (p, i, ghost) => {
    let e = tr.querySelector(`[data-u="${p.uid}"]`); if (!e) { e = document.createElement("div"); e.className = "runner"; e.dataset.u = p.uid; e.innerHTML = `<img alt=""><span></span>`; tr.append(e); }
    seen.add(p.uid); e.classList.toggle("ghost", ghost); const fin = p.rd && H.round in p.rd; e.classList.toggle("done", fin);
    e.querySelector("img").src = face(p.ava); e.querySelector("span").textContent = (fin ? "🏁 " : "") + p.name;
    const d = fin ? 100 : Math.min(100, p.stage === H.round ? p.dist || 0 : 0);
    e.style.left = (4 + d * .9) + "%"; e.style.top = ghost ? (Ht - 4) + "px" : (24 + i * rowH + rowH) + "px";
  };
  al.sort((a, b) => a.no - b.no).forEach((p, i) => place(p, i, false));
  gh.forEach((p, i) => place(p, i, true));
  tr.querySelectorAll(".runner").forEach(e => seen.has(e.dataset.u) || e.remove());
}
function result(ps) {
  const k = H.round, sc = p => (p.rd && p.rd[k]) || 0, pool = ps.filter(p => (H.lastPool || []).includes(p.uid)), back = H.revived || [];
  $("rtitle").textContent = `ROUND ${k + 1} 결과 — 생존 ${(H.alive || []).length}명`;
  $("rsub").textContent = back.length ? `✨ 부활: ${ps.filter(p => back.includes(p.uid)).map(p => p.name).join(", ")}` : (k < 2 ? "탈락자도 다음 라운드에서 상위 2명이면 부활!" : "이제 결승 O/X 서바이벌!");
  const list = [...pool.sort((a, b) => sc(b) - sc(a)), ...ps.filter(p => back.includes(p.uid))];
  $("rlist").innerHTML = list.map((p, i) => `<div class="rk ${back.includes(p.uid) ? "back" : isAlive(p.uid) ? "keep" : "out"}"><img src="${face(p.ava)}" alt=""><b>${back.includes(p.uid) ? "✨" : i + 1}</b><span>${esc(p.name)}<br><small>⭐ ${sc(p)}</small></span></div>`).join("");
}
function final(ps) {
  const q = OX[H.fq], al = ps.filter(p => isAlive(p.uid)), gh = ps.filter(p => !isAlive(p.uid));
  $("fq").textContent = q ? `Q${H.fq + 1}. ${q.q}` : `결승 진출 ${al.length}명! 발판 위에서 살아남아라!`;
  const left = q ? Math.max(0, (H.fdl - net.now()) / 12000) : 0; $("fbar").firstElementChild.style.width = (left * 100) + "%";
  if (q && !H.fshow && net.now() > H.fdl + 800) reveal();
  const on = s => al.filter(p => q && p.fq === H.fq && p.fa === s);
  // 정답 공개 뒤에는 공개 직전 생존자(문제를 푼 사람)를 발판에 그대로 보여 준다
  const shown = q && H.fshow ? ps.filter(p => p.fq === H.fq && p.fa) : null;
  for (const s of ["O", "X"]) { const t = $("t" + s), arr = shown ? shown.filter(p => p.fa === s) : on(s);
    t.innerHTML = arr.map(p => `<img src="${face(p.ava)}" title="${esc(p.name)}" alt="">`).join("");
    t.classList.toggle("drop", !!(q && H.fshow && q.a !== s && !H.allWrong)); t.classList.toggle("win", !!(q && H.fshow && q.a === s)); }
  $("why").textContent = q && H.fshow ? (H.allWrong ? "😮 모두 틀려서 이번엔 전원 생존! " : "") + `정답 ${q.a} — ${q.why}` : q ? `답한 사람 ${on("O").length + on("X").length} / ${al.length}` : "";
  $("ghosts").innerHTML = gh.map(p => `<img src="${face(p.ava)}" alt="">`).join("");
}
function end(ps) {
  const w = ps.find(p => p.uid === H.winner); $("crown").src = w ? face(w.ava) : ""; $("wname").textContent = w ? `👑 ${w.no}번 ${w.name}` : "";
  $("top5").innerHTML = ps.sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 5).map((p, i) => `<div class="who"><img src="${face(p.ava)}" alt=""><span>${["🥇", "🥈", "🥉", "4", "5"][i]} ${esc(p.name)} ⭐${p.score || 0}</span></div>`).join("");
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c]);
start();
