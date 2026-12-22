// 테크 파티 — 선생님(프로젝터) 화면. 미니게임 5개를 무작위로 뽑아 같은 시간표로 진행하고, 게임마다 순위 점수를 매겨 1등을 정한다.
import {avatarURL, connect, sfx} from "./core.js";
import {GAMES, TL, CYCLE} from "./party.js";

const $ = id => document.getElementById(id);
const PTS = [10, 8, 6, 5, 4, 3, 2];          // 게임 순위 점수(8등부터 2점, 참여 0점이면 1점)
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
let code = ""; try { code = localStorage.getItem("party-code") || ""; } catch {}
if (!/^[a-z0-9]{6}$/.test(code)) { code = newCode(); try { localStorage.setItem("party-code", code); } catch {} }
let net, H = {phase: "lobby", plan: [], t0: 0, tot: {}, done: []}, P = {};
const imgs = {}, face = a => imgs[(a?.c || 0) + "-" + (a?.h || 0)] ||= avatarURL(a || {}, 96);
const players = () => Object.entries(P).filter(([, v]) => v && v.party && !v.host && v.name).map(([uid, v]) => ({uid, ...v}));
const push = () => net && net.db.update(net.me, {no: 0, name: "선생님", host: true, party: 1, ...H, seen: net.db.serverTimestamp()});
const show = id => document.querySelectorAll(".view").forEach(v => v.hidden = v.id !== id);
const bg = n => $("bg").style.backgroundImage = `url(img/${n}.webp)`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"})[c]);

async function start() {
  const url = new URL("./?room=" + code + (location.hash === "#test" ? "#test" : ""), location.href).href;
  const q = qrcode(0, "M"); q.addData(url); q.make(); $("qr").innerHTML = q.createSvgTag({cellSize: 6, margin: 0, scalable: true});
  $("code").textContent = code; bg("key"); show("lobby");
  try { net = await connect(code); } catch { $("info").textContent = "⚠ 연결 실패"; return; }
  let first = true;
  net.db.onValue(net.all, s => { P = s.val() || {}; const m = P[net.uid]; if (first && m && m.host && m.party && m.phase === "party") { H = {...H, plan: m.plan || [], t0: m.t0, tot: m.tot || {}, done: m.done || [], phase: "party"}; } first = false; });
  push(); setInterval(tick, 300);
}
$("b-new").onclick = () => { if (H.phase === "party" && !confirm("진행 중인 파티를 버리고 새 코드로 시작할까요?")) return; try { localStorage.setItem("party-code", newCode()); } catch {} location.reload(); };
$("b-start").onclick = () => { if (!players().length) return alert("아직 들어온 학생이 없어요.");
  H = {phase: "party", plan: Object.keys(GAMES).sort(() => Math.random() - .5).slice(0, 5), t0: net.now() + 3000, tot: {}, done: [], winner: ""}; sfx("unlock"); push(); };
$("b-skip").onclick = () => { const el = (net.now() - H.t0) / 1000, i = Math.floor(el / CYCLE), sub = el - i * CYCLE, marks = [TL.ready, TL.ready + TL.how, TL.ready + TL.how + TL.play, CYCLE], nx = marks.find(m => m > sub + .5);
  H.t0 -= (nx - sub) * 1000; push(); };

function award(i) {
  if (H.done.includes(i)) return; const ps = players().map(p => ({uid: p.uid, s: (p.gs && p.gs[i]) || 0})).sort((a, b) => b.s - a.s);
  ps.forEach((p, r) => { H.tot[p.uid] = (H.tot[p.uid] || 0) + (p.s > 0 ? PTS[r] ?? 2 : 1); }); H.done = [...H.done, i]; push();
}
function tick() {
  const ps = players(); $("info").textContent = `코드 ${code} · 입장 ${ps.length}명`;
  $("b-start").hidden = H.phase === "party"; $("b-skip").hidden = H.phase !== "party";
  if (H.phase === "lobby" || H.phase === "end" && false) { show("lobby"); bg("key"); $("cnt").textContent = ps.length;
    $("crowd").innerHTML = ps.sort((a, b) => a.no - b.no).map(p => `<div class="who"><img src="${face(p.ava)}" alt=""><span>${p.no}. ${esc(p.name)}</span></div>`).join(""); return; }
  if (H.phase === "end") return endView(ps);
  const el = (net.now() - H.t0) / 1000;
  if (el < 0) { stage("🎉 파티 시작!", "", "", "", Math.ceil(-el)); return; }
  const i = Math.floor(el / CYCLE), sub = el - i * CYCLE;
  if (i >= H.plan.length) { H.phase = "end"; const best = ps.sort((a, b) => (H.tot[b.uid] || 0) - (H.tot[a.uid] || 0))[0]; H.winner = best ? best.uid : ""; push(); sfx("win"); return; }
  const G = GAMES[H.plan[i]];
  if (sub < TL.ready) { stage(`GAME ${i + 1} / ${H.plan.length}`, "🎲", "", "룰렛이 돌아가요…", Math.ceil(TL.ready - sub), true, i); bg("key"); return; }
  if (sub < TL.ready + TL.how) { stage(`GAME ${i + 1} / ${H.plan.length}`, G.icon, G.name, `${G.view === "3D" ? "🕶️ 1인칭 3D" : "🖼️ 2D"} · ${G.how}`, Math.ceil(TL.ready + TL.how - sub)); bg(G.bg || "key"); return; }
  if (sub < TL.ready + TL.how + TL.play) return board(ps, i, G, Math.ceil(TL.ready + TL.how + TL.play - sub), false);
  if (sub > TL.ready + TL.how + TL.play + 1.5) award(i);
  board(ps, i, G, Math.ceil(CYCLE - sub), true);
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
  const sc = p => res ? (p.gs && p.gs[i]) ?? p.cur ?? 0 : p.gi === i ? p.cur || 0 : 0;
  const list = ps.sort((a, b) => res ? (H.tot[b.uid] || 0) - (H.tot[a.uid] || 0) : sc(b) - sc(a)).slice(0, 14), max = Math.max(1, ...list.map(p => res ? H.tot[p.uid] || 0 : sc(p)));
  $("lb").innerHTML = list.map((p, r) => { const v = res ? H.tot[p.uid] || 0 : sc(p); return `<div class="row"><b>${["🥇", "🥈", "🥉"][r] || r + 1}</b><img src="${face(p.ava)}" alt=""><span>${esc(p.name)}</span><div><div class="barx" style="width:${v / max * 100}%"></div></div><span>${res ? `🏆 ${v}` : `⭐ ${v}`}</span></div>`; }).join("")
    + (res ? `<p style="text-align:center;font-size:20px;margin-top:8px;opacity:.85">누적 순위 (이번 게임 점수: 1등 10 · 2등 8 · 3등 6 …)</p>` : "");
}
function endView(ps) {
  show("end"); bg("final"); const list = ps.sort((a, b) => (H.tot[b.uid] || 0) - (H.tot[a.uid] || 0)), top = [list[1], list[0], list[2]];
  $("podium").innerHTML = top.map((p, k) => p ? `<div class="pod"><img src="${face(p.ava)}" alt=""><span>${esc(p.name)}</span><div style="height:${[150, 220, 110][k]}px">${["🥈", "👑", "🥉"][k]}<br><small>${H.tot[p.uid] || 0}점</small></div></div>` : "").join("");
  $("rest").textContent = list.slice(3, 20).map((p, r) => `${r + 4}. ${p.name} ${H.tot[p.uid] || 0}`).join(" · ");
  $("b-start").hidden = false; $("b-start").textContent = "▶ 한 번 더 (5게임)";
}
start();
