// 기술 파티 — 선생님(프로젝터) 화면. 미니게임 5개를 무작위로 뽑아 같은 시간표로 진행하고, 게임마다 순위 점수를 매겨 1등을 정한다.
import {avatarURL, connect, sfx, music as playMusic, musicMute, musicIsOff} from "./core.js";
let trying = false; const music = n => playMusic(trying ? "" : n);
import {GAMES, TL, CYCLE, makePlan, fits, slot} from "./party.js";

const $ = id => document.getElementById(id);
const PTS = [10, 8, 6, 5, 4, 3, 2];          // 게임 순위 점수(8등부터 2점, 참여 0점이면 1점)
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
// 반별 방: 반 이름마다 수업 코드를 따로 기억한다(이 컴퓨터의 localStorage). 예전에 쓰던 코드 하나는 "우리 반"이 된다
let CLS = {}, clsName = ""; try { CLS = JSON.parse(localStorage.getItem("party-classes")) || {}; clsName = localStorage.getItem("party-class") || ""; } catch {}
if (!CLS[clsName]) { clsName = Object.keys(CLS)[0] || "우리 반"; let c0 = ""; try { c0 = localStorage.getItem("party-code") || ""; } catch {} CLS[clsName] ||= /^[a-z0-9]{6}$/.test(c0) ? c0 : newCode(); }
const saveCls = () => { try { localStorage.setItem("party-classes", JSON.stringify(CLS)); localStorage.setItem("party-class", clsName); } catch {} }; saveCls();
const code = CLS[clsName];
// 선생님 번호: 반 목록을 서버에도 두어, 다른 컴퓨터에서 같은 번호를 넣으면 그대로 불러온다.
// DB 규칙을 안 바꾸려고 방 기록과 같은 자리(escape/<6글자>/<uid>)에 둔다. 6글자는 번호의 해시이고 "0"으로 시작해 수업 코드(0을 안 씀)와 겹치지 않는다.
// 번호를 아는 사람은 반 목록(이름·수업 코드)을 보고 바꿀 수 있다 — 비밀번호처럼 남이 짐작 못 할 번호를 쓴다(6자 이상).
let TNO = ""; try { TNO = localStorage.getItem("party-teacher") || ""; } catch {}
const tKey = async () => "0" + Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("party-teacher:" + TNO))).slice(0, 5), b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const pullCls = async () => { const s = await net.db.get(net.db.ref(net.d, `escape/${await tKey()}`)), v = Object.values(s.val() || {}).filter(x => x && x.cls).sort((a, b) => (b.seen || 0) - (a.seen || 0))[0]; try { const c = v && JSON.parse(v.cls); return c && Object.keys(c).length ? c : null; } catch { return null; } }; // 여러 컴퓨터가 저마다 기록을 남긴다 → 가장 나중 것
const pushCls = async () => { if (TNO && net) await net.db.set(net.db.ref(net.d, `escape/${await tKey()}/${net.uid}`), {name: "선생님", no: 0, cls: JSON.stringify(CLS), seen: net.db.serverTimestamp()}).catch(() => {}); };
let net, H = {phase: "lobby", plan: [], t0: 0, tot: {}, done: [], ctl: {}, all: {}}, P = {}; // all: 반 전체에게 보내는 지시(k: 모두 내보낸 시각, r: 모두 새로고침 시각)
const imgs = {}, face = a => imgs[(a?.c || 0) + "-" + (a?.h || 0)] ||= avatarURL(a || {}, 96);
const kicked = (uid, v) => { const k = Math.max(H.ctl[uid]?.k || 0, H.all?.k || 0); return k && (v.rj || 0) < k; };
const players = () => Object.entries(P).filter(([uid, v]) => v && v.party && !v.host && v.name && !kicked(uid, v)).map(([uid, v]) => ({uid, ...v, name: H.ctl[uid]?.n || v.name}));
const mine = p => !p.pt || p.pt === H.t0; // 학생이 올린 게임별 점수(gs)가 지금 판의 것인지(pt = 그 학생이 보고 있는 판의 시작 시각; 옛 코드인 학생은 pt가 없다)
const flag = p => p.on === false ? `<i class="st off">연결 끊김</i>` : p.away ? `<i class="st away">👀 다른 화면</i>` : p.awayN ? `<i class="st warn">이탈 ${p.awayN}번</i>` : "";
const push = () => net && net.db.update(net.me, {no: 0, name: "선생님", host: true, party: 1, ...H, on: true, seen: net.db.serverTimestamp()}).then(() => net.db.onDisconnect(net.me).update({on: false})).catch(() => {}); // on: 선생님 화면이 켜져 있는지(학생 탭이 쉬는 연결을 끊을 때 본다)
const show = id => document.querySelectorAll(".view").forEach(v => v.hidden = v.id !== id);
const bg = n => $("bg").style.backgroundImage = `url(img/${n}.webp)`;
const setHTML = (el, html) => { if (el.__h !== html) { el.__h = html; el.innerHTML = html; } }; // 바뀔 때만 다시 그려 애니메이션이 끊기지 않게
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c]);

async function start() {
  const url = new URL("./?room=" + code + (location.hash === "#test" ? "#test" : ""), location.href).href;
  const q = qrcode(0, "M"); q.addData(url); q.make(); $("qr").innerHTML = q.createSvgTag({cellSize: 6, margin: 0, scalable: true});
  $("code").textContent = code; bg("key"); show("lobby");
  try { net = await connect(code); } catch { $("info").textContent = "⚠ 연결 실패"; return; }
  if (TNO) try { const r = await pullCls(); if (!r) await pushCls(); else if (JSON.stringify(r) !== JSON.stringify(CLS)) { CLS = r; if (!CLS[clsName]) clsName = Object.keys(CLS)[0]; saveCls(); if (CLS[clsName] !== code) return location.reload(); fillCls(); } } catch {} // 다른 컴퓨터에서 바꾼 반 목록 따라가기
  let first = true;
  net.db.onValue(net.all, s => { P = s.val() || {}; const m = P[net.uid]; if (first && m && m.host && m.party && m.phase === "party") { H = {...H, plan: m.plan || [], t0: m.t0, tot: m.tot || {}, done: m.done || [], phase: "party"}; }
    if (first && m && m.ctl) H.ctl = m.ctl; if (first && m && m.all) H.all = m.all; first = false; });
  push(); setInterval(tick, 300);
}
$("b-new").onclick = () => { if (!confirm(`「${clsName}」의 수업 코드를 새로 만들까요?\n지금 QR로 들어와 있는 학생은 모두 빠지고, 새 QR로 다시 들어와야 해요.`)) return; CLS[clsName] = newCode(); saveCls(); pushCls().then(() => location.reload()); };
const fillCls = () => { const sel = $("b-class"); sel.innerHTML = Object.keys(CLS).map(n => `<option${n === clsName ? " selected" : ""}>${esc(n)}</option>`).join("") + `<option value="\u0001add">＋ 반 추가…</option>` + (Object.keys(CLS).length > 1 ? `<option value="\u0001del">－ 이 반 지우기…</option>` : "") + `<option value="\u0001tno">🔑 선생님 번호${TNO ? " (설정됨)" : " 넣기…"}</option>`; };
{ const sel = $("b-class"); fillCls();
  sel.onchange = async () => { const v = sel.value; sel.value = clsName;
    if (v === "\u0001tno") { if (!net) return; const n = prompt("선생님 번호를 넣으면 반 목록이 서버에 저장돼서, 다른 컴퓨터에서도 같은 번호로 불러올 수 있어요.\n남이 짐작 못 할 번호로 6자 이상 (비우면 이 컴퓨터에만 저장)", TNO); if (n === null) return; const t = n.trim();
      if (t && t.length < 6) { alert("선생님 번호는 6자 이상이어야 해요."); return; }
      TNO = t; try { localStorage.setItem("party-teacher", TNO); } catch {}
      if (TNO) { const r = await pullCls().catch(() => null); if (r) { CLS = r; if (!CLS[clsName]) clsName = Object.keys(CLS)[0]; saveCls(); } else await pushCls(); } /* 서버에 있으면 그걸 쓰고, 없으면 지금 목록을 올린다 */
      return location.reload(); }
    if (v === "\u0001add") { const n = (prompt("새 반 이름 (예: 3학년 2반)") || "").trim().slice(0, 16); if (!n) return; if (!CLS[n]) CLS[n] = newCode(); clsName = n; }
    else if (v === "\u0001del") { if (!confirm(`「${clsName}」 방을 지울까요? (학생 기록은 그대로 두고 목록에서만 빠져요)`)) return; delete CLS[clsName]; clsName = Object.keys(CLS)[0]; }
    else { if (H.phase === "party" && !confirm("진행 중인 파티를 두고 다른 반으로 바꿀까요?")) return; clsName = v; }
    saveCls(); await pushCls(); location.reload(); }; }
// 할 게임 고르기: 파티(무작위 4게임 + 카트) 또는 게임 하나만. 문제 범위를 바꾸면 목록도 그 범위에 맞춘다
let again = false, endT = 0; const label = () => { const g = GAMES[$("b-one").value]; $("b-start").textContent = (again ? "▶ 한 번 더" : "▶ 시작") + (g ? ` (${g.icon} 1게임)` : ` (${$("b-count").value}게임)`); $("b-count").hidden = !!g; };
const fillOne = () => { const cur = $("b-one").value; $("b-one").innerHTML = `<option value="">🎉 파티</option>` + Object.entries(GAMES).filter(([, g]) => fits(g, $("b-topic").value)).map(([id, g]) => `<option value="${id}">${g.icon} ${g.name}만</option>`).join(""); $("b-one").value = [...$("b-one").options].some(o => o.value === cur) ? cur : ""; label(); };
fillOne(); $("b-one").onchange = label; $("b-count").onchange = label; $("b-topic").addEventListener("change", fillOne);
$("b-start").onclick = () => { if (!players().length) return alert("아직 들어온 학생이 없어요.");
  H = {phase: "party", topic: $("b-topic").value, plan: $("b-one").value ? [$("b-one").value] : makePlan($("b-topic").value, +$("b-count").value), /* 한 게임만 고르면 그 게임 하나로 끝난다 */ t0: net.now() + 3000, tot: {}, done: [], winner: "", ctl: H.ctl, all: H.all, n: Object.values(P).filter(v => v && v.party && !v.host && v.name).length}; /* n: 시작할 때 학생 수(게임이 인원에 맞춰 크기를 정한다) */ sfx("unlock"); push(); };
$("b-skip").onclick = () => { const el = (net.now() - H.t0) / 1000, {sub, len, cyc} = slot(el, H.plan), marks = [TL.ready, TL.ready + TL.how, TL.ready + TL.how + len, cyc], nx = marks.find(m => m > sub + .5);
  H.t0 -= (nx - sub) * 1000; push(); };

function award(i) {
  if (H.done.includes(i)) return; const ps = players().map(p => ({uid: p.uid, s: (mine(p) && p.gs && p.gs[i]) || 0})).sort((a, b) => b.s - a.s);
  ps.forEach((p, r) => { H.tot[p.uid] = (H.tot[p.uid] || 0) + (p.s > 0 ? PTS[r] ?? 2 : 1); }); H.done = [...H.done, i]; push();
}
const bgmOf = G => G.live ? "live" : G.view === "3D" ? "play3d" : "play2d";
$("b-snd").textContent = musicIsOff() ? "🔇" : "🔊"; $("b-snd").onclick = () => { $("b-snd").textContent = musicMute(!musicIsOff()) ? "🔇" : "🔊"; };
function tick() {
  const ps = players(), aw = ps.filter(p => p.away).length; $("info").textContent = `코드 ${code} · 입장 ${ps.length}명` + (aw ? ` · 👀 다른 화면 ${aw}명` : "");
  $("b-mng").textContent = aw ? `👥 학생 관리 (👀${aw})` : "👥 학생 관리"; $("b-mng").classList.toggle("alert", !!aw); if (!$("mng").hidden) mngList(ps);
  $("b-topic").disabled = $("b-one").disabled = H.phase === "party"; $("b-start").hidden = H.phase === "party"; $("b-skip").hidden = H.phase !== "party";
  if (H.phase === "lobby" || H.phase === "end" && false) { music("lobby"); show("lobby"); bg("key"); $("cnt").textContent = ps.length;
    setHTML($("crowd"), ps.sort((a, b) => a.no - b.no).map(p => `<div class="who"><img src="${face(p.ava)}" alt=""><span>${p.no}. ${esc(p.name)}</span>${flag(p)}</div>`).join("")); return; }
  if (H.phase === "end") { music("win"); endT ||= Date.now(); const left = (location.hash === "#test" ? 4 : 12) - (Date.now() - endT) / 1000; if (left <= 0) { /* 순위를 보여 준 뒤 바로 대기 화면으로. 지난 판 1~3등은 대기 화면 위에 남긴다 */ const top = [...ps].sort((a, b) => (H.tot[b.uid] || 0) - (H.tot[a.uid] || 0)).slice(0, 3); $("last").innerHTML = top.length ? "지난 판 " + top.map((p, k) => `${["🥇", "🥈", "🥉"][k]} ${esc(p.name)} <b>${H.tot[p.uid] || 0}</b>`).join(" · ") : ""; endT = 0; H.phase = "lobby"; again = true; label(); push(); return; } endView(ps); $("end-left").textContent = `${Math.ceil(left)}초 뒤 대기 화면으로 돌아가요`; return; }
  const el = (net.now() - H.t0) / 1000;
  if (el < 0) { stage("🎉 파티 시작!", "", "", "", Math.ceil(-el)); return; }
  const {i, sub, len, cyc} = slot(el, H.plan);
  if (i >= H.plan.length) { H.phase = "end"; const best = ps.sort((a, b) => (H.tot[b.uid] || 0) - (H.tot[a.uid] || 0))[0]; H.winner = best ? best.uid : ""; push(); sfx("win"); return; }
  const G = GAMES[H.plan[i]] || GAMES.catch;
  if (sub < TL.ready) { stage(`GAME ${i + 1} / ${H.plan.length}`, "🎲", "", "룰렛이 돌아가요…", Math.ceil(TL.ready - sub), true, i); bg("key"); return; }
  if (sub < TL.ready + TL.how) { stage(`GAME ${i + 1} / ${H.plan.length}`, G.icon, G.name, `${G.view === "3D" ? "🕶️ 3D" : "🖼️ 2D"} · ${G.how}`, Math.ceil(TL.ready + TL.how - sub)); bg(G.bg || "key"); return; }
  music(sub < TL.ready + TL.how + len ? bgmOf(G) : "lobby");
  if (sub < TL.ready + TL.how + len) return board(ps, i, G, Math.ceil(TL.ready + TL.how + len - sub), false);
  if (sub > TL.ready + TL.how + len + 1.5) award(i);
  board(ps, i, G, Math.ceil(cyc - sub), true);
}
let roulT = 0;
function stage(top, icon, name, sub, big, roul, gi) {
  show("stage"); $("st-top").textContent = top; $("st-icon").textContent = icon; $("st-name").textContent = name; $("st-sub").innerHTML = sub; $("st-big").textContent = big || "";
  const R = $("roul"); if (!roul) { R.innerHTML = ""; return; }
  if (!R.children.length || R.dataset.gi != gi) { R.dataset.gi = gi; R.innerHTML = Object.values(GAMES).map(g => `<span>${g.icon} ${g.name}</span>`).join(""); }
  const ids = Object.keys(GAMES), target = ids.indexOf(H.plan[gi]), sp = [...R.children]; if (Date.now() - roulT > 120) { roulT = Date.now(); const k = big <= 1 ? target : Math.floor(Math.random() * sp.length); sp.forEach((s, j) => s.classList.toggle("on", j === k)); if (big > 1) sfx("tap"); }
}
function board(ps, i, G, left, res) {
  show("board"); bg(G.bg || "key"); $("ptitle").textContent = `${G.icon} ${G.name}` + (res ? " — 결과!" : ""); $("ptimer").textContent = `⏱ ${left}`;
  const sc = p => res ? (mine(p) && p.gs && p.gs[i]) ?? p.cur ?? 0 : p.gi === i ? p.cur || 0 : 0;
  const list = ps.sort((a, b) => res ? (H.tot[b.uid] || 0) - (H.tot[a.uid] || 0) : sc(b) - sc(a)).slice(0, 14), max = Math.max(1, ...list.map(p => res ? H.tot[p.uid] || 0 : sc(p)));
  setHTML($("lb"), list.map((p, r) => { const v = res ? H.tot[p.uid] || 0 : sc(p); return `<div class="row"><b>${["🥇", "🥈", "🥉"][r] || r + 1}</b><img src="${face(p.ava)}" alt=""><span>${esc(p.name)} ${flag(p)}</span><div><div class="barx" style="width:${v / max * 100}%"></div></div><span>${res ? `🏆 ${v}` : `⭐ ${v}`}</span></div>`; }).join("")
    + (res ? `<p style="text-align:center;font-size:20px;margin-top:8px;opacity:.85">누적 순위 (이번 게임 점수: 1등 10 · 2등 8 · 3등 6 …)</p>` : ""));
}
function endView(ps) {
  show("end"); bg("final"); const list = ps.sort((a, b) => (H.tot[b.uid] || 0) - (H.tot[a.uid] || 0)), top = [list[1], list[0], list[2]];
  $("podium").innerHTML = top.map((p, k) => p ? `<div class="pod"><img src="${face(p.ava)}" alt=""><span>${esc(p.name)}</span><div style="height:${[150, 220, 110][k]}px">${["🥈", "👑", "🥉"][k]}<br><small>${H.tot[p.uid] || 0}점</small></div></div>` : "").join("");
  $("rest").textContent = list.slice(3, 20).map((p, r) => `${r + 4}. ${p.name} ${H.tot[p.uid] || 0}`).join(" · ");
  $("b-start").hidden = false; again = true; label();
}
// ── 학생 관리: 이름 바꾸기 · 내보내기 · 딴짓 감시 ──
function mngList(ps) {
  const sig = JSON.stringify(ps.map(p => [p.uid, p.name, p.no, p.on, p.away, p.awayN, p.err && p.err.t]));
  if ($("mng-list").dataset.sig === sig) return; $("mng-list").dataset.sig = sig;
  $("mng-list").innerHTML = ps.length ? ps.sort((a, b) => (b.away - a.away) || a.no - b.no).map(p => `<div class="mrow${p.away ? " away" : ""}"><img src="${face(p.ava)}" alt=""><b>${p.no}번</b><span>${esc(p.name)}${p.err ? `<small style="display:block;font-size:12px;color:#ffcf7a;white-space:normal" title="${esc(p.err.ua || "")}">⚠ ${esc(p.err.g || "")}: ${esc(p.err.m || "")}${p.err.n ? ` · 다시 띄움 ${p.err.n}번` : ""}</small>` : ""}</span>${flag(p) || `<i class="st ok">✅ 참여 중</i>`}
    <button type="button" class="btn ghost" data-ren="${p.uid}">✏️ 이름</button><button type="button" class="btn ghost kick" data-kick="${p.uid}">🚪 내보내기</button></div>`).join("") : `<p>아직 들어온 학생이 없어요.</p>`;
}
$("b-mng").onclick = () => { $("mng").hidden = false; $("mng-list").dataset.sig = ""; mngList(players()); };
$("mng-x").onclick = () => $("mng").hidden = true;
// 반 전체: 모두 내보내기(다음 반을 받기 전에 명단 비우기) · 모두 새로고침(화면이 멈춘 패드 되살리기)
$("mng-kickall").onclick = () => { if (!net || !confirm(`지금 들어와 있는 학생 ${players().length}명을 모두 내보낼까요?\n학생 화면이 입장 화면으로 돌아가요. 같은 QR로 다시 들어올 수 있어요.`)) return; H.all = {...H.all, k: net.now()}; H.tot = {}; push(); $("mng-list").dataset.sig = ""; mngList(players()); };
$("mng-reload").onclick = () => { if (!net || !confirm("학생 화면을 모두 새로고침할까요?\n이름과 점수는 그대로이고, 하던 게임은 처음부터 다시 그려져요.")) return; H.all = {...H.all, r: net.now()}; push(); };
$("mng-list").onclick = e => { const r = e.target.closest("[data-ren]"), k = e.target.closest("[data-kick]");
  if (r) { const p = players().find(x => x.uid === r.dataset.ren); if (!p) return; const n = (prompt(`${p.no}번 ${p.name}의 새 이름 (12자까지)`, p.name) || "").trim().slice(0, 12); if (!n || n === p.name) return;
    H.ctl = {...H.ctl, [p.uid]: {...H.ctl[p.uid], n}}; push(); $("mng-list").dataset.sig = ""; mngList(players()); }
  if (k) { const p = players().find(x => x.uid === k.dataset.kick); if (!p || !confirm(`${p.no}번 ${p.name}을(를) 내보낼까요?\n(학생 화면이 입장 화면으로 돌아가요. 다시 들어올 수는 있어요.)`)) return;
    H.ctl = {...H.ctl, [p.uid]: {k: net.now()}}; delete H.tot[p.uid]; push(); $("mng-list").dataset.sig = ""; mngList(players()); } };
// ── 게임 미리 해보기(점검용): 선생님 화면 위에 학생 화면을 띄워 한 게임만 혼자 해 본다 ──
$("b-try").onclick = () => { trying = true; music(""); $("try").hidden = false; $("try-list").innerHTML = Object.entries(GAMES).filter(([, g]) => fits(g, $("b-topic").value)).map(([id, g]) => `<button type="button" data-try="${id}" style="background-image:linear-gradient(#0b1020aa,#0b1020ee),url(img/${g.bg || "key"}.webp)"><span>${g.icon}</span><b>${g.name}</b><small>${g.view === "3D" ? "🕶️ 3D" : "🖼️ 2D"}${g.live ? " · 실시간" : ""}</small></button>`).join(""); $("try-frame").hidden = true; $("try-list").hidden = false; };
$("try-list").onclick = e => { const b = e.target.closest("[data-try]"); if (!b) return; const f = $("try-frame"); f.src = "./?try=" + b.dataset.try + "&topic=" + $("b-topic").value + (location.hash === "#test" ? "#test" : ""); f.hidden = false; $("try-list").hidden = true; $("try-back").hidden = false; };
$("try-back").onclick = () => { $("try-frame").src = "about:blank"; $("try-frame").hidden = true; $("try-list").hidden = false; $("try-back").hidden = true; };
$("try-x").onclick = () => { trying = false; $("try-frame").src = "about:blank"; $("try").hidden = true; $("try-back").hidden = true; };
start();
