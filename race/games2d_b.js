// 기술 파티 2D 미니게임 2차
import {roundRect, avatar, sfx, splash, COLORS, zap, TOP} from "./core.js";
import {scene2, topCar, img, quizPop, pic, kid} from "./games2d.js";
import {pick, shuffle, VEH, VCAT, COMM, DATA, HIST, OX, FLOW, MCQ, allowed, topic} from "./qs.js";

const text = (g, t, x, y, size, col = "#fff", w) => { g.fillStyle = col; g.font = `bold ${size}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y, w); };
// 팀 게임 문제 패널: 가로 화면은 보기를 옆으로, 세로 화면은 아래로 쌓고 문제는 두 줄까지. 보기 단추 자리 [x, y, w, h]를 돌려준다
const qpanel = (g, w, h, title, col, tcol, opts, btn) => { const py = h * .64, ph = h * .32, tall = h > w * 1.15, fs = Math.max(15, Math.min(tall ? 26 : 30, w / (tall ? 19 : 30))), mw = w * .86;
  g.fillStyle = "#0b1230ee"; roundRect(g, w * .04, py, w * .92, ph, 18); g.fill(); g.strokeStyle = col; g.lineWidth = 3; g.stroke(); g.font = `bold ${fs}px sans-serif`;
  let lines = [title]; if (g.measureText(title).width > mw) { const ws = title.split(" "); let a = ""; while (ws.length > 1 && g.measureText(a + ws[0]).width < mw) a += ws.shift() + " "; lines = [a.trim(), ws.join(" ")]; }
  lines.forEach((l, i) => text(g, l, w / 2, py + 12 + fs * (.6 + i * 1.2), fs, tcol, mw)); const qh = 12 + fs * 1.2 * lines.length + 8;
  const n = opts.length, rects = tall ? opts.map((o, k) => { const bh = (ph - qh - 8) / n - 6; return [w * .09, py + qh + k * (bh + 6), w * .82, bh]; }) : opts.map((o, k) => { const bw = w * .27, gap = (w * .92 - bw * n) / (n + 1), bh = Math.min(h * .15, ph - qh - 14); return [w * .04 + gap + k * (bw + gap), py + qh + (ph - qh - bh) / 2 - 3, bw, bh]; });
  opts.forEach((o, k) => { const [x, y, bw, bh] = rects[k], [alpha, fill, fg, label] = btn(o, k); g.globalAlpha = alpha; g.fillStyle = fill; roundRect(g, x, y, bw, bh, 14); g.fill(); g.strokeStyle = "#ffd93d"; g.lineWidth = 3; g.stroke(); text(g, label, x + bw / 2, y + bh / 2, Math.max(15, Math.min(32, bh * .46, bw / 6.5)), fg, bw - 12); g.globalAlpha = 1; });
  return rects; };
const R = n => Math.floor(Math.random() * n);

// 무작위 팀 나누기: 번호 1~인원수를 판마다 다르게(seed) 섞어 차례로 팀에 넣는다 → 모든 기기가 같은 답을 내고, 팀 인원이 고르게 나뉜다
const TEAMS = [["#ff5b6b", "🔴 빨강"], ["#4d8dff", "🔵 파랑"], ["#ffc93d", "🟡 노랑"], ["#51cf66", "🟢 초록"]];
const teamOf = (no, seed, n, total) => { const m = Math.max(n, total || 0), a = Array.from({length: m}, (_, i) => i + 1); let s = (Math.abs(seed) % 2147483646) + 1; for (let i = m - 1; i > 0; i--) { s = s * 48271 % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } const k = a.indexOf(no); return (k < 0 ? Math.abs(no || 0) : k) % n; };

// 땅따먹기: 개인전(TEAM 0) / 4팀전(TEAM 1). 팀전은 칸이 팀 색이 되고, 우리 팀 칸은 다시 못 먹는다
const landGame = TEAM => ({name: TEAM ? "팀 땅따먹기" : "땅따먹기", icon: TEAM ? "🚩" : "🗺️", view: "2D", bg: "city", how: TEAM ? "반이 <b>무작위 4팀</b>(🔴🔵🟡🟢)으로 나뉘어 <b>한 지도</b>에서 땅을 차지해요! <b>칸을 탭</b>하면 문제가 나오고, 맞히면 그 칸이 <b>우리 팀 색</b>이 돼요. 다른 팀 땅도 문제를 맞히면 <b>빼앗을 수</b> 있어요. 끝났을 때 <b>팀 땅이 많을수록</b> 팀원 모두 점수가 커요!" : "반 친구들과 <b>한 지도</b>에서 땅을 차지해요! <b>칸을 탭</b>하면 문제가 나오고, 맞히면 그 칸이 <b>내 색</b>이 돼요. 친구 땅도 문제를 맞히면 <b>빼앗을 수</b> 있어요. 틀리면 잠깐 쉬어요. 끝났을 때 땅이 많을수록, 오래 지킬수록 점수가 커요!", start(c) {
    const tmOf = no => TEAM ? teamOf(no, c.seed, 4, c.total) : -1, myTm = tmOf(c.no);
    // 각자 "내가 차지한 칸 → 차지한 시각"만 보낸다. 같은 칸은 가장 나중에 차지한 사람 것(모두 같은 규칙으로 계산)
    // 지도 크기는 인원에 맞춘다(선생님이 시작할 때 센 학생 수라 모든 기기가 같다): 6명까지 6×4, 16명까지 8×6, 그 이상 10×7
    const [CW, CH] = !c.live ? [8, 6] : c.total <= 6 ? [6, 4] : c.total <= 16 ? [8, 6] : [10, 7], mine = {}, BOTS = ["번개봇", "질주봇", "터보봇", "로켓봇"].map((n, k) => ({uid: "bot" + k, name: n, no: k + 2, tm: k % 4, ava: {c: [0, 3, 6, 7][k]}, rp: {l: {}}, next: 2 + k}));
    let quiz = null, sel = -1, lock = 0, holdT = 0, owner = [], streak = 0;
    // 세로 화면에서는 지도를 눕혀(가로·세로 바꿔) 그린다. 칸 번호는 그대로라 기기마다 같은 칸을 가리킨다
    const geo = () => { const w = c.W(), h = c.H(), tall = h > w, nx = tall ? CH : CW, ny = tall ? CW : CH, s = Math.min(w * .94 / nx, (h * .8) / ny); return {w, h, s, tall, nx, ny, x0: (w - s * nx) / 2, y0: h * .14 + (h * .82 - s * ny) / 2}; };
    const close = () => { quiz?.remove(); quiz = null; sel = -1; };
    const ask = i => { close(); sel = i; const q = pick(MCQ), opts = shuffle([q.opts[0], ...shuffle(q.opts.slice(1)).slice(0, 2)]), o = owner[i], el = document.createElement("div"); el.className = "tyquiz landq";
      el.innerHTML = `<p>${o ? `⚔️ ${TEAM ? TEAMS[o.tm][1] + " 팀" : o.name}의 땅 빼앗기` : "🚩 빈 땅 차지하기"}</p><b>${q.q}</b>` + opts.map((t, k) => `<button type="button" data-qa="${k}">${t}</button>`).join(""); c.ui.appendChild(el); quiz = el;
      el.querySelectorAll("[data-qa]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); if (opts[+b.dataset.qa] === q.opts[0]) { streak++; mine["c" + i] = Math.round(c.now() / 100); c.add(30 + (o ? 15 : 0) + Math.min(streak, 5) * 5); c.toast(o ? `⚔️ ${TEAM ? TEAMS[o.tm][1] + " 팀" : o.name}의 땅을 빼앗았다!` : TEAM ? "🚩 우리 팀 땅!" : "🚩 내 땅!", true); sfx("take"); c.send({l: {...mine}}); } else { streak = 0; lock = 2; c.toast(`정답: ${q.opts[0]} — 2초 쉬어요`, false); } close(); }); };
    c.on(window, "pointerdown", e => { if (e.target.closest?.("button, .tyquiz")) return; if (lock > 0) return; const {s, x0, y0, tall, nx, ny} = geo(), gx = Math.floor((e.clientX - x0) / s), gy = Math.floor((e.clientY - y0) / s); if (gy < 0 || gy >= ny || gx < 0 || gx >= nx) return close(); const k = tall ? gx * CW + gy : gy * CW + gx; if (TEAM ? owner[k] && owner[k].tm === myTm : owner[k]?.me) return c.toast(TEAM ? "이미 우리 팀 땅이에요" : "이미 내 땅이에요", true); sfx("tap"); ask(k); });
    return {update(dt, t) {
      lock = Math.max(0, lock - dt); const g = c.g, {w, h, s, x0, y0, tall, nx, ny} = geo();
      // 연습·미리 해보기에서는 봇이 가끔 땅을 차지한다(진짜 파티에서는 친구들만)
      let ps = c.peers ? c.peers() : []; if (!c.live) { for (const b of BOTS) if ((b.next -= dt) <= 0) { b.next = 2.5 + Math.random() * 3; b.rp.l["c" + R(CW * CH)] = Math.round(c.now() / 100); } ps = BOTS; }
      owner = []; const put = (p, me) => { for (const k in (p.rp?.l || {})) { const i = +k.slice(1), tm = p.rp.l[k]; if (i >= 0 && i < CW * CH && (!owner[i] || tm > owner[i].t || (tm === owner[i].t && p.uid > owner[i].uid))) owner[i] = {t: tm, uid: p.uid, name: p.name, ava: p.ava || {}, me, tm: me ? myTm : p.tm ?? tmOf(p.no)}; } };
      ps.forEach(p => put(p, false)); put({uid: "~me", name: "나", ava: c.ava, rp: {l: mine}}, true);
      for (const k in mine) if (!owner[+k.slice(1)]?.me) delete mine[k]; // 빼앗긴 칸은 내 목록에서 지운다
      const cnt = {}; owner.forEach(o => { if (o) (cnt[TEAM ? "t" + o.tm : o.uid] ||= {n: 0, name: TEAM ? TEAMS[o.tm][1] : o.name}).n++; }); const myN = cnt[TEAM ? "t" + myTm : "~me"]?.n || 0, top = Object.values(cnt).sort((a, b) => b.n - a.n)[0];
      holdT += dt; if (holdT >= 3) { holdT = 0; if (myN) c.add(TEAM ? Math.min(30, myN) : myN * 2); c.send({l: {...mine}}); } // 지키고 있는 땅 보너스
      scene2(g, "aerial", w, h, .35);
      for (let i = 0; i < CH; i++) for (let j = 0; j < CW; j++) { const k = i * CW + j, o = owner[k], x = x0 + (tall ? i : j) * s, y = y0 + (tall ? j : i) * s;
        g.fillStyle = o ? (TEAM ? TEAMS[o.tm][0] : COLORS[(o.ava.c || 0) % COLORS.length]) + (o.me || (TEAM && o.tm === myTm) ? "ee" : "b0") : "#ffffff38"; roundRect(g, x + 2, y + 2, s - 4, s - 4, 8); g.fill();
        g.strokeStyle = o?.me || (TEAM && o?.tm === myTm) ? "#ffd93d" : k === sel ? "#fff" : "#ffffff66"; g.lineWidth = o?.me || k === sel ? 4 : 1.5; g.stroke();
        if (k === sel) { g.fillStyle = `rgba(255,255,255,${.25 + Math.sin(t / 120) * .2})`; g.fill(); }
        if (o) { if (!o.me || s < 46) text(g, o.me ? "나" : o.name.slice(0, 3), x + s / 2, y + s / 2, Math.min(15, s / 4), "#111", s - 8); else { kid(g, x + s / 2, y + s * .46, s * .62, c.ava); } } }
      if (lock > 0) { g.fillStyle = "#000a"; g.fillRect(x0, y0, s * nx, s * ny); text(g, `⏳ ${lock.toFixed(1)}초`, w / 2, y0 + s * ny / 2, 40, "#fff"); }
      g.fillStyle = "#000b"; roundRect(g, 10, TOP.y, 260, 36, 12); g.fill(); text(g, (TEAM ? `우리 팀 ${TEAMS[myTm][1]} ${myN}칸` : `🚩 내 땅 ${myN}칸`) + (top ? ` · 👑 ${top.name} ${top.n}칸` : ""), 140, TOP.y + 18, 15, "#ffd93d", 244); c.banner?.(quiz ? "문제를 맞혀 땅을 차지해요!" : TEAM ? `우리 팀은 ${TEAMS[myTm][1]}! 칸을 탭 — 다른 팀 땅도 빼앗아요` : "칸을 탭! 친구 땅도 빼앗을 수 있어요");
    }};
  }});

// 팀 경주(공통): 팀원들이 맞힌 수의 합으로 겨룬다. 각자 "내가 맞힌 수"만 보내고, 모든 기기가 같은 식으로 팀 합을 낸다
//  · 팀 다리 놓기(RELAY 0): 누구든 맞히면 우리 팀 다리에 판자 하나. 다 놓이면 탈것이 건너가고 다음 다리
//  · 이어달리기 퀴즈(RELAY 1): 지금 주자만 풀 수 있고, 맞히면 다음 번호 친구에게 바통이 넘어간다(주자가 8초 넘게 멈추면 다음 두 사람도 풀 수 있다)
const teamRace = RELAY => ({name: RELAY ? "이어달리기 퀴즈" : "팀 다리 놓기", icon: RELAY ? "🏃" : "🌁", view: "2D", bg: RELAY ? "run" : "city",
  how: RELAY ? "반이 <b>무작위 팀</b>으로 나뉘어 이어달리기를 해요! <b>바통을 든 주자만</b> 문제를 풀 수 있어요. 맞히면 한 구간을 달리고 <b>다음 친구에게 바통</b>이 넘어가요. 내 차례가 아닐 때는 우리 팀 주자를 응원해요 — 팀이 한 구간 갈 때마다 <b>팀원 모두 점수</b>를 받아요!" : "반이 <b>무작위 팀</b>으로 나뉘어 강에 다리를 놓아요! 누구든 문제를 맞히면 <b>우리 팀 다리에 판자가 하나</b> 놓여요. 다리가 다 놓이면 탈것이 건너가고 <b>팀원 모두 큰 점수</b>! 다리는 길과 길을 이어 <b>수송 시간을 줄여 줘요</b>.", start(c) {
    const NT = c.live && c.total >= 12 ? 4 : 2, myT = c.live ? teamOf(c.no, c.seed, NT, c.total) : 0, NEED = RELAY ? Math.max(3, Math.ceil((c.live ? c.total : 6) / NT)) : 3 + 2 * Math.ceil((c.live ? c.total : 6) / NT);
    let mine = 0, streak = 0, lock = 0, q, opts, btns = [], holdT = 0, seenSum = -1, seenDone = 0, stall = 0; const cross = Array(NT).fill(0), RIDE = ["🚗", "🚌", "🚚", "🚲"];
    const bots = [1, 2, 3, 4, 5].map(k => ({uid: "bot" + k, name: ["번개봇", "질주봇", "터보봇", "로켓봇", "바람봇"][k - 1], no: 90 + k, tm: k % NT, ava: {c: k}, rp: {p: 0}, next: 2 + Math.random() * 3}));
    const next = () => { q = pick(MCQ); opts = shuffle([q.opts[0], ...shuffle(q.opts.slice(1)).slice(0, 2)]); }; let can = true;
    const answer = k => { if (lock > 0 || !opts[k] || !can) return; if (opts[k] === q.opts[0]) { streak++; mine++; c.add(40 + Math.min(streak, 5) * 5); c.toast(RELAY ? "🏃 달렸다! 바통 넘기기" : "🔨 판자 하나 놓았다!", true); sfx("take"); c.send({p: mine}); next(); } else { streak = 0; lock = 1.6; c.toast(`정답: ${q.opts[0]}`, false); sfx("bad"); } };
    c.on(window, "pointerdown", e => { const k = btns.findIndex(b => e.clientX > b[0] && e.clientX < b[0] + b[2] && e.clientY > b[1] && e.clientY < b[1] + b[3]); if (k >= 0) answer(k); });
    c.on(window, "keydown", e => { const k = "123".indexOf(e.key); if (k >= 0) answer(k); });
    next();
    return {update(dt, t) {
      const g = c.g, w = c.W(), h = c.H(); if (lock > 0) { lock -= dt; if (lock <= 0) next(); }
      let ps = c.peers ? c.peers() : []; if (!c.live || ps.length < 2) { const bs = bots.slice(0, c.live ? 3 : 5); for (const b of bs) if ((b.next -= dt) <= 0) { b.next = 2.5 + Math.random() * 4; if (Math.random() < .7) b.rp.p++; } ps = [...ps, ...bs]; }
      const team = Array.from({length: NT}, () => []); team[myT].push({uid: "~me", name: "나", no: c.no || 0, ava: c.ava, p: mine, me: true});
      for (const p of ps) team[String(p.uid).startsWith("bot") ? p.tm : teamOf(p.no, c.seed, NT, c.total)].push({uid: p.uid, name: p.name, no: p.no || 0, ava: p.ava || {}, p: p.rp?.p || 0});
      team.forEach(a => a.sort((x, y) => x.no - y.no || (x.uid > y.uid ? 1 : -1)));
      const sum = team.map(a => a.reduce((s, p) => s + p.p, 0)), done = sum.map(s => Math.floor(s / NEED)), best = Math.max(...sum), my = team[myT], runner = my[sum[myT] % my.length], myIdx = my.findIndex(p => p.me), wait = (myIdx - sum[myT] % my.length + my.length) % my.length;
      // 우리 팀이 한 칸 나아갈 때마다 팀원 모두 조금, 다리·바퀴를 끝내면 크게
      if (seenSum < 0) { seenSum = sum[myT]; seenDone = done[myT]; } if (sum[myT] > seenSum) { c.add((sum[myT] - seenSum) * 12); seenSum = sum[myT]; stall = 0; } else stall += dt;
      if (done[myT] > seenDone) { seenDone = done[myT]; c.add(60); c.toast(RELAY ? `🏁 우리 팀 ${done[myT]}바퀴 완주! +60` : `🌉 우리 팀 다리 ${done[myT]}개 완성! +60`, true); zap(true); }
      done.forEach((n, k) => { if (n > (cross[k + "n"] || 0)) { cross[k + "n"] = n; cross[k] = 1; } cross[k] = Math.max(0, cross[k] - dt * .8); });
      holdT += dt; if (holdT >= 3) { holdT = 0; if (sum[myT] === best && best > 0) c.add(6); c.send({p: mine}); }
      can = !RELAY || wait === 0 || (stall > 8 && wait <= 2);
      // 그리기: 팀마다 한 줄
      scene2(g, RELAY ? "pano-fairy" : "pano-sky", w, h, RELAY ? .12 : 0); const y0 = 100, lh = (h * .62 - y0) / NT, xL = w * .19 + Math.min(lh * .55, w * .08), xR = w * .88;
      team.forEach((arr, k) => { const y = y0 + k * lh, cy = y + lh * .56, pr = (sum[k] % NEED) / NEED, col = TEAMS[k][0];
        g.fillStyle = k === myT ? "#ffffff30" : "#00000030"; roundRect(g, 6, y + 2, w - 12, lh - 4, 12); g.fill(); if (k === myT) { g.strokeStyle = "#ffd93d"; g.lineWidth = 3; g.stroke(); }
        if (RELAY) { g.fillStyle = "#c8643c"; roundRect(g, xL, cy - lh * .16, xR - xL, lh * .32, 8); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.setLineDash([10, 8]); g.beginPath(); g.moveTo(xL + 6, cy); g.lineTo(xR - 6, cy); g.stroke(); g.setLineDash([]);
          for (let s = 1; s < NEED; s++) { g.fillStyle = "#ffffff99"; g.fillRect(xL + (xR - xL) * s / NEED - 1, cy - lh * .16, 2, lh * .32); } text(g, "🏁", xR + lh * .18, cy, lh * .34);
          if (arr.length) { /* 아직 아무도 안 보이는 팀(게임이 막 시작됐거나 그 팀 번호가 빈 반)은 주자를 그리지 않는다. 그냥 그리면 모든 기기가 멈춘다(12/31) */ const rn = arr[sum[k] % arr.length], rx = xL + (xR - xL) * pr, bob = Math.sin(t / 90 + k) * 2; kid(g, rx, cy - lh * .1 + bob, lh * .5, rn.ava, {tilt: .15}); g.save(); g.translate(rx + lh * .17, cy - lh * .12 + bob); g.rotate(-.5); g.fillStyle = "#ffd93d"; g.fillRect(-2.5, -lh * .1, 5, lh * .2); g.strokeStyle = "#7a5a00"; g.lineWidth = 1; g.strokeRect(-2.5, -lh * .1, 5, lh * .2); g.restore(); /* 바통 */ text(g, rn.me ? "▲ 나" : rn.name.slice(0, 4), rx, cy + lh * .34, Math.min(13, lh * .16), rn.me ? "#ffd93d" : "#fff"); } }
        else { const wg = g.createLinearGradient(0, cy, 0, cy + lh * .3); wg.addColorStop(0, "#3d94e6"); wg.addColorStop(1, "#174f9c"); g.fillStyle = wg; g.fillRect(xL, cy, xR - xL, lh * .3); g.fillStyle = "#ffffff33"; for (let x = xL; x < xR; x += 46) { g.beginPath(); g.ellipse(x + (t / 40 + k * 13) % 46, cy + lh * .14, 14, 3, 0, 0, 7); g.fill(); }
          g.fillStyle = "#6b6f7a"; roundRect(g, xL - lh * .5, cy - 4, lh * .5, lh * .34, 6); g.fill(); roundRect(g, xR, cy - 4, lh * .5, lh * .34, 6); g.fill(); g.fillStyle = "#7ac36a"; g.fillRect(xL - lh * .5, cy - 7, lh * .5, 6); g.fillRect(xR, cy - 7, lh * .5, 6);
          const pw = (xR - xL) / NEED, n = cross[k] > 0 ? NEED : sum[k] % NEED; for (let s = 0; s < NEED; s++) { if (s < n) { g.fillStyle = "#b9824a"; g.fillRect(xL + s * pw + 1, cy - 6, pw - 2, 8); g.fillStyle = "#7a4a22"; g.fillRect(xL + s * pw + 1, cy + 1, pw - 2, 2); } else { g.strokeStyle = "#ffffff55"; g.lineWidth = 1; g.setLineDash([4, 4]); g.strokeRect(xL + s * pw + 2, cy - 6, pw - 4, 8); g.setLineDash([]); } }
          if (n > 0) { g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.moveTo(xL, cy - lh * .16); g.lineTo(xL + n * pw, cy - lh * .16); g.stroke(); } /* 난간 */
          const vx = cross[k] > 0 ? xL - lh * .25 + (1 - cross[k]) * (xR - xL + lh * .5) : xL - lh * .25; g.save(); g.translate(vx, cy - lh * .17); g.scale(-1, 1); text(g, RIDE[done[k] % 4], 0, 0, lh * .3); g.restore(); }
        g.fillStyle = col; roundRect(g, 12, y + lh * .16, w * .15, lh * .68, 10); g.fill(); text(g, TEAMS[k][1], 12 + w * .075, y + lh * .36, Math.min(16, lh * .2), "#111", w * .14); text(g, RELAY ? `${done[k]}바퀴 · ${arr.length}명` : `다리 ${done[k]}개 · ${arr.length}명`, 12 + w * .075, y + lh * .66, Math.min(13, lh * .17), "#111", w * .14); });
      // 문제 + 답 단추 3개(이어달리기에서 내 차례가 아니면 흐리게)
      btns = qpanel(g, w, h, can ? `우리 팀: ${TEAMS[myT][1]} · ❓ ${q.q}` : `🏃 지금 주자: ${runner.name} — 내 차례까지 ${wait}명 · 📣 응원해요!`, TEAMS[myT][0], can ? "#fff" : "#ffe066", opts, o => { const show = lock > 0 && o === q.opts[0]; return [!can ? .25 : lock > 0 && !show ? .35 : 1, show ? "#2e9b4f" : "#fff", show ? "#fff" : "#1a2040", can ? o : "…"]; });
      c.banner?.(RELAY ? (can ? "🏃 내가 주자! 문제를 맞혀 바통을 넘겨요" : `우리 팀은 ${TEAMS[myT][1]} — 내 차례를 기다려요`) : sum[myT] === best && best > 0 ? "🎉 우리 팀이 앞서고 있어요!" : `우리 팀은 ${TEAMS[myT][1]} — 문제를 맞혀 판자를 놓아요`);
    }};
  }});

export const G2B = {
  // 🚦 교통 타이쿤: 교차로 3곳의 신호를 관리하고, 번 돈으로 센서 신호·ITS를 사서 자동화

  // 💡 광케이블 잇기: 조각을 돌려 빛을 집까지
  fiber: {topic: "c", name: "광케이블 깔기", icon: "💡", view: "2D", bg: "key", how: "통신국에서 나온 <b>빛</b>을 광케이블로 <b>모든 집</b>까지 보내요! 케이블 조각을 <b>탭해서 돌려</b> 길을 이어요. 갈림(분배기) 조각은 빛을 여러 집으로 나눠 줘요. 집에 불이 다 켜지면 다음 동네! 광케이블은 <b>전기 대신 빛</b>으로 정보를 보내서 빠르고 멀리 가요.", start(c) {
    // 조각 = 열린 방향 4비트(0 위·1 오른쪽·2 아래·3 왼쪽). 돌리면 비트가 한 칸씩 돈다
    const D = [[-1, 0], [0, 1], [1, 0], [0, -1]], rotm = (m, k) => { let o = 0; for (let d = 0; d < 4; d++) if (m >> d & 1) o |= 1 << ((d + k) % 4); return o; };
    let N = 4, lvl = 0, mask, rot, sr, homes, flash = 0, done0 = 0, speedUp = 1;
    const gen = () => { const want = Math.min(3, 1 + Math.floor((lvl + 1) / 2)), conn = Array.from({length: N}, () => Array(N).fill(0)), link = (r, cc, d) => { conn[r][cc] |= 1 << d; const nr = r + D[d][0], nc = cc + D[d][1]; if (nr >= 0 && nr < N && nc >= 0 && nc < N) conn[nr][nc] |= 1 << ((d + 2) % 4); };
      // 첫 길: 왼쪽 통신국에서 오른쪽 끝까지 오르내리며 간다
      sr = R(N); let r = sr; conn[r][0] |= 8; for (let cc = 0; cc < N; cc++) { if (cc < N - 1 || Math.random() < .5) { const to = R(N), s = Math.sign(to - r); while (r !== to) { link(r, cc, s > 0 ? 2 : 0); r += s; } } if (cc < N - 1) link(r, cc, 1); }
      conn[r][N - 1] |= 2; homes = [r];
      // 나머지 집: 이미 깔린 길에서 갈라져 나와(너비 우선 탐색) 오른쪽 끝의 다른 줄까지
      for (let h = 1; h < want; h++) { const free = [...Array(N).keys()].filter(i => !homes.includes(i) && !conn[i][N - 1]); if (!free.length) break; const tr = pick(free), prev = new Map(), q = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (conn[i][j]) { q.push([i, j]); prev.set(i + "," + j, null); }
        let hit = null; while (q.length && !hit) { const [i, j] = q.shift(); for (let d = 0; d < 4; d++) { const ni = i + D[d][0], nj = j + D[d][1], k = ni + "," + nj; if (ni < 0 || ni >= N || nj < 0 || nj >= N || prev.has(k)) continue; prev.set(k, [i, j, d]); if (ni === tr && nj === N - 1) { hit = k; break; } q.push([ni, nj]); } }
        if (!hit) break; let k = hit; while (prev.get(k)) { const [i, j, d] = prev.get(k); link(i, j, d); k = i + "," + j; } conn[tr][N - 1] |= 2; homes.push(tr); }
      mask = conn.map(row => row.map(m => m || pick([5, 10, 3, 6, 12, 9]))); rot = mask.map(row => row.map(() => R(4))); mask = mask.map((row, i) => row.map((m, j) => rotm(m, (4 - rot[i][j]) % 4))); // 섞기: 지금 모습 = rotm(mask, rot)
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) rot[i][j] = (rot[i][j] + 1 + R(3)) % 4; };
    const cur = (i, j) => rotm(mask[i][j], rot[i][j]);
    const lit = () => { const seen = new Set(), st = []; if (cur(sr, 0) & 8) st.push([sr, 0]); while (st.length) { const [i, j] = st.pop(), k = i + "," + j; if (seen.has(k)) continue; seen.add(k); const m = cur(i, j); for (let d = 0; d < 4; d++) if (m >> d & 1) { const ni = i + D[d][0], nj = j + D[d][1]; if (ni >= 0 && ni < N && nj >= 0 && nj < N && (cur(ni, nj) >> ((d + 2) % 4) & 1)) st.push([ni, nj]); } }
      const on = homes.map(h => seen.has(h + "," + (N - 1)) && !!(cur(h, N - 1) & 2)); return {seen, on}; };
    gen();
    const geo = () => { const w = c.W(), h = c.H(), s = Math.min(w / (N + 3.2), h * .66 / N); return {w, h, s, x0: (w - s * N) / 2, y0: Math.max(h * .2, TOP.y > 54 ? TOP.y + 50 : 0) /* 상태 표시가 띠 아래로 내려온 화면에서는 판도 그 아래로 */}; };
    c.on(window, "pointerdown", e => { if (e.target.closest("button") || flash) return; const {s, x0, y0} = geo(), j = Math.floor((e.clientX - x0) / s), i = Math.floor((e.clientY - y0) / s); if (i < 0 || i >= N || j < 0 || j >= N) return; rot[i][j] = (rot[i][j] + 1) % 4; sfx("tap");
      const {on} = lit(), n = on.filter(Boolean).length; if (n > done0) { c.add(40); sfx("take"); c.toast(`🏠 ${n}/${homes.length}집 연결!`, true); } done0 = n;
      if (n === homes.length) { lvl++; speedUp = Math.min(10, speedUp * 2); c.add(100 + N * 15 + homes.length * 20); c.toast(`💡 동네 전체 개통! 인터넷 ${speedUp >= 10 ? "10Gbps" : speedUp + "00Mbps"}`, true); sfx("win"); flash = 1.2; } });
    const quiz = quizPop(c, 16); return {update(dt, t) { quiz(dt);
      const g = c.g, {w, h, s, x0, y0} = geo(), {seen, on} = lit();
      if (flash) { flash -= dt; if (flash <= 0) { flash = 0; N = Math.min(6, 4 + Math.floor(lvl / 2)); done0 = 0; gen(); } }
      scene2(g, "city", w, h, .72); c.banner?.("케이블을 돌려 통신국의 빛을 모든 집에!");
      g.fillStyle = "#0b1226cc"; roundRect(g, x0 - 8, y0 - 8, s * N + 16, s * N + 16, 16); g.fill();
      // 통신국(왼쪽)과 집(오른쪽): 선이 닿으면 집에 불이 켜진다
      const arm = (x1, y1, x2, y2, live) => { g.lineCap = "round"; g.strokeStyle = "#0a0f1e"; g.lineWidth = s * .26; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.strokeStyle = live ? "#1d6f8f" : "#2c3550"; g.lineWidth = s * .18; g.stroke(); g.shadowColor = "#7cf0ff"; g.shadowBlur = live ? 16 : 0; g.strokeStyle = live ? "#aef6ff" : "#4a5570"; g.lineWidth = s * .07; g.stroke(); g.shadowBlur = 0; };
      const pad = (cx, cy) => { g.fillStyle = "#0b1226cc"; roundRect(g, cx - s * .62, cy - s * .62, s * 1.24, s * 1.24, 14); g.fill(); };
      const sy = y0 + (sr + .5) * s; pad(x0 - s * .95, sy); arm(x0 - s * .55, sy, x0, sy, true); pic(g, "telco", x0 - s * .95, sy - s * .1, s * 1.15) || text(g, "🏢", x0 - s * .8, sy, s * .6);
      homes.forEach((hr, k) => { const hy = y0 + (hr + .5) * s; pad(x0 + N * s + s * .95, hy); arm(x0 + N * s, hy, x0 + N * s + s * .5, hy, on[k]); pic(g, on[k] ? "house1" : "house0", x0 + N * s + s * .95, hy - s * .05, s * .9) || text(g, "🏠", x0 + N * s + s * .8, hy, s * .6); if (on[k]) text(g, "📶", x0 + N * s + s * .95, hy - s * .55, s * .26); });
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = x0 + j * s, y = y0 + i * s, cx = x + s / 2, cy = y + s / 2, live = seen.has(i + "," + j), m = cur(i, j), n = [0, 1, 2, 3].filter(d => m >> d & 1);
        g.fillStyle = live ? "#14304a" : "#16203a"; roundRect(g, x + 2, y + 2, s - 4, s - 4, 10); g.fill(); g.strokeStyle = live ? "#2ee6ff66" : "#ffffff14"; g.lineWidth = 2; g.stroke();
        for (const d of n) arm(cx, cy, cx + D[d][1] * s / 2, cy + D[d][0] * s / 2, live);
        if (n.length > 2) { if (!pic(g, "cabinet", cx, cy, s * .46)) { g.fillStyle = "#9aa4b8"; g.fillRect(cx - s * .14, cy - s * .14, s * .28, s * .28); } } // 갈림 = 분배기
        if (live) for (const d of n) { const k = (t / 500 + (i + j) * .3) % 1; g.fillStyle = "#fff"; g.beginPath(); g.arc(cx + D[d][1] * s / 2 * k, cy + D[d][0] * s / 2 * k, s * .035, 0, 7); g.fill(); } } // 빛 알갱이가 흐른다
      const nOn = on.filter(Boolean).length; g.fillStyle = "#000b"; roundRect(g, 10, TOP.y, 250, 36, 12); g.fill(); text(g, `🏠 ${nOn}/${homes.length}집 · 동네 ${lvl + 1} · ⚡ ${speedUp >= 10 ? "10Gbps" : speedUp + "00Mbps"}`, 135, TOP.y + 18, 15, "#7cf0ff");
      if (flash) { g.fillStyle = `rgba(124,240,255,${Math.min(.35, flash * .3)})`; g.fillRect(0, 0, w, h); }
    }};
  }},
  tower: {topic: "c", name: "통신탑 쌓기", icon: "🗼", view: "2D", bg: "city", how: "크레인에 매달린 <b>철탑 조각</b>이 좌우로 흔들려요. 탑 바로 위에 왔을 때 <b>화면을 탭</b>해서 떨어뜨려요! 딱 맞게 쌓을수록 점수가 커요. 통신탑은 <b>높을수록 전파가 멀리</b> 가요. 중간에 나오는 퀴즈도 맞혀 보세요.", start(c) {
    let stack = [0], sw = 0, dir = 1, drop = null, streak = 0, camY = 0, miss = 0, fx = [];
    const fire = () => { if (!drop) { drop = {x: sw, y: 0, vy: 0}; sfx("tap"); } }; c.on(window, "pointerdown", e => { if (!e.target.closest("button")) fire(); }); c.on(window, "keydown", e => { if (e.code === "Space") fire(); });
    const quiz = quizPop(c, 15, true);
    return {update(dt, t) { quiz(dt);
      const g = c.g, w = c.W(), h = c.H(), sh = h * .15, sW = sh * .44, top = stack[stack.length - 1], n = stack.length - 1, amp = Math.min(w * .36, sW * 3.4), spd = 1.1 + Math.min(n, 12) * .12;
      if (!drop) { sw += dir * spd * dt; if (Math.abs(sw) > 1) { sw = Math.sign(sw); dir = -dir; } }
      const baseY = h * .9, topY = baseY - n * sh; camY += ((Math.max(0, n - 2) * sh) - camY) * Math.min(1, dt * 4); const hookY = topY - sh * 2.3 + camY;
      scene2(g, "pano-sky", w, h, 0); g.fillStyle = "#4f9a46"; g.fillRect(0, baseY + camY, w, h); g.fillStyle = "#3d7a38"; g.fillRect(0, baseY + camY, w, 8);
      // 전파가 닿는 범위: 탑이 높을수록 넓어진다
      const cx = w / 2 + top * sW; for (let k = 1; k <= 3; k++) { g.strokeStyle = `rgba(120,220,255,${.5 - k * .12})`; g.lineWidth = 3; g.beginPath(); g.arc(cx, topY + camY, (n * 14 + 20) * k * (1 + Math.sin(t / 300) * .04), Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
      pic(g, "telco", w / 2 - sW * 2.6, baseY + camY - sh * .5, sh * 1.05);
      stack.forEach((x, i) => { if (i) pic(g, "towerseg", w / 2 + x * sW, baseY - (i - .5) * sh + camY, sh * 1.04); });
      if (n) pic(g, "towertop", cx, topY - sh * .45 + camY, sh * .9);
      // 크레인 줄 + 매달린 조각
      const hx = w / 2 + (drop ? drop.x : sw) * amp, hy = drop ? hookY + drop.y : hookY; g.strokeStyle = "#333"; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2 + sw * amp * .2, 0); g.lineTo(drop ? w / 2 + drop.x * amp : hx, drop ? hookY - sh * .5 : hy - sh * .5); g.stroke();
      if (!pic(g, "towerseg", hx, hy, sh * 1.04)) { g.fillStyle = "#d33"; g.fillRect(hx - sW / 2, hy - sh / 2, sW, sh); }
      if (!drop) { g.setLineDash([6, 8]); g.strokeStyle = "#ffffff88"; g.lineWidth = 2; g.beginPath(); g.moveTo(hx, hy + sh / 2); g.lineTo(hx, topY + camY); g.stroke(); g.setLineDash([]); }
      if (drop) { drop.vy += h * 3.2 * dt; drop.y += drop.vy * dt; const land = topY - sh / 2 + camY;
        if (hy >= land) { const off = (drop.x * amp) / sW - top; if (Math.abs(off) < .62) { const perfect = Math.abs(off) < .12; streak = perfect ? streak + 1 : 0; stack.push(perfect ? top : top + off); c.add(perfect ? 60 + streak * 15 : 30); c.toast(perfect ? (streak > 1 ? `✨ 딱! ${streak}연속` : "✨ 딱 맞아요!") : `🗼 ${n + 1}층 · 전파 ${(n + 1) * 2}km`, true); sfx(perfect ? "ok" : "take"); fx.push({x: hx, y: land, k: 0}); }
          else { miss++; streak = 0; c.add(-15); c.toast("앗! 빗나갔어요", false); sfx("bad"); if (stack.length > 3 && miss % 2 === 0) stack.pop(); }
          drop = null; sw = dir > 0 ? -1 : 1; } }
      fx = fx.filter(f => (f.k += dt * 3) < 1); for (const f of fx) { g.strokeStyle = `rgba(255,230,120,${1 - f.k})`; g.lineWidth = 5; g.beginPath(); g.arc(f.x, f.y, sW * (.5 + f.k * 1.6), 0, 7); g.stroke(); }
      g.fillStyle = "#000b"; roundRect(g, 10, TOP.y, 190, 36, 12); g.fill(); text(g, `🗼 ${n}층 · 📶 전파 ${n * 2}km`, 105, TOP.y + 18, 17, "#ffd93d"); c.banner?.("탑 바로 위에서 탭! 높을수록 전파가 멀리 가요");
    }};
  }},
  land: landGame(0), landteam: landGame(1),
  bridgeteam: teamRace(0), relay: teamRace(1),
  tug: {name: "줄다리기 팀전", icon: "🪢", view: "2D", bg: "final", how: "반이 <b>무작위로 🔴 빨강 팀</b>과 <b>🔵 파랑 팀</b>으로 나뉘어 줄다리기를 해요! 문제를 <b>맞힐 때마다 우리 팀이 줄을 당겨요</b>. 연속으로 맞히면 더 세게 영차영차! 틀리면 잠깐 <b>헤롱헤롱</b> 💫 비틀거려요. 깃발을 우리 쪽으로 끌어오면 점수가 계속 쌓여요.", start(c) {
    // 각자 "내가 당긴 횟수"만 보낸다. 줄 위치 = (빨강 합 − 파랑 합) ÷ 인원에 맞춘 값 — 모든 기기가 같은 식으로 계산
    const tOf = no => c.live ? teamOf(no, c.seed, 2, c.total) : (no || 0) % 2 ? 0 : 1, myT = tOf(c.no), TC = ["#ff5b6b", "#4d8dff"], TN = ["🔴 빨강 팀", "🔵 파랑 팀"]; let pulls = 0, streak = 0, lock = 0, q, opts, btns = [], pos = 0, holdT = 0, tug = 0, shake = 0; const fx = new Map(); /* fx: 사람마다 방금 당긴 힘(당기는 동작용) */
    const bots = [1, 2, 3, 4, 5, 6, 7].map(k => ({uid: "bot" + k, name: ["번개봇", "질주봇", "터보봇", "로켓봇", "바람봇", "구름봇", "별똥봇"][k - 1], no: k, ava: {c: k}, rp: {p: 0}, next: 2 + Math.random() * 3}));
    const next = () => { q = pick(MCQ); opts = shuffle([q.opts[0], ...shuffle(q.opts.slice(1)).slice(0, 2)]); };
    const answer = k => { if (lock > 0 || !opts[k]) return; if (opts[k] === q.opts[0]) { streak++; const n = streak >= 3 ? 2 : 1; pulls += n; tug = 1; c.add(40 + Math.min(streak, 5) * 6); c.toast(n > 1 ? `💪 ${streak}연속! 두 배로 당겼다` : "💪 영차!", true); sfx("take"); c.send({p: pulls, st: streak, z: 0}); next(); } else { streak = 0; lock = 1.6; c.send({p: pulls, st: 0, z: 1}); c.toast(`정답: ${q.opts[0]}`, false); sfx("bad"); } };
    c.on(window, "pointerdown", e => { const k = btns.findIndex(b => e.clientX > b[0] && e.clientX < b[0] + b[2] && e.clientY > b[1] && e.clientY < b[1] + b[3]); if (k >= 0) answer(k); });
    c.on(window, "keydown", e => { const k = "123".indexOf(e.key); if (k >= 0) answer(k); });
    next();
    return {update(dt, t) {
      const g = c.g, w = c.W(), h = c.H(); if (lock > 0) { lock -= dt; if (lock <= 0) { next(); c.send({p: pulls, st: 0, z: 0}); } } shake = Math.max(0, shake - dt * 3); tug = Math.max(0, tug - dt * 3);
      let ps = c.peers ? c.peers() : []; if (!c.live || ps.length < 2) { const bs = bots.slice(0, c.live ? 3 : 7); for (const b of bs) if ((b.next -= dt) <= 0) { b.next = 2.2 + Math.random() * 3.5; if (Math.random() < .7) { b.rp.st = (b.rp.st || 0) + 1; b.rp.p += b.rp.st >= 3 ? 2 : 1; b.rp.z = 0; } else { b.rp.st = 0; b.rp.z = 1; b.next = 1.6; } } ps = [...ps, ...bs]; }
      const team = [[], []]; team[myT].push({uid: "me", name: "나", ava: c.ava, p: pulls, st: streak, z: lock > 0, me: true}); for (const p of ps) team[String(p.uid).startsWith("bot") ? (p.no || 0) % 2 ? 0 : 1 : tOf(p.no)].push({uid: p.uid, name: p.name, ava: p.ava || {}, p: p.rp?.p || 0, st: p.rp?.st || 0, z: !!p.rp?.z});
      for (const p of [...team[0], ...team[1]]) { let f = fx.get(p.uid); if (!f) fx.set(p.uid, f = {p: p.p, tug: 0}); if (p.p > f.p) { f.tug = 1; shake = 1; } f.p = p.p; f.tug = Math.max(0, f.tug - dt * 2.5); p.f = f; }
      const sum = team.map(a => a.reduce((s, p) => s + p.p, 0)), total = team[0].length + team[1].length, want = Math.max(-1, Math.min(1, (sum[0] - sum[1]) / (5 + total * 1.5))); pos += (want - pos) * Math.min(1, dt * 3); // pos: −1(파랑 쪽) ~ +1(빨강 쪽으로 끌려옴). 빨강이 왼쪽
      const lead = pos > .05 ? 0 : pos < -.05 ? 1 : -1; holdT += dt; if (holdT >= 3) { holdT = 0; if (lead === myT) c.add(6 + Math.round(Math.abs(pos) * 10)); c.send({p: pulls}); }
      scene2(g, "pano-sky", w, h, 0); g.fillStyle = "#5c9a4c"; g.fillRect(0, h * .5, w, h * .5); g.fillStyle = "#4a8540"; g.fillRect(0, h * .5, w, 6);
      // 가운데 선·이기는 선, 줄과 깃발
      const cy = h * .44 + Math.sin(t / 28) * shake * 4, flagX = w / 2 - pos * w * .3; g.strokeStyle = "#fff"; g.lineWidth = 4; g.setLineDash([8, 8]); g.beginPath(); g.moveTo(w / 2, h * .3); g.lineTo(w / 2, h * .56); g.stroke(); g.setLineDash([]);
      [[w / 2 - w * .3, 0], [w / 2 + w * .3, 1]].forEach(([x, k]) => { g.fillStyle = TC[k] + "55"; g.fillRect(k ? x : 0, h * .5, k ? w - x : x, 8); });
      g.strokeStyle = "#8a5a2b"; g.lineWidth = 8; g.beginPath(); g.moveTo(w * .02, cy); g.lineTo(w * .98, cy); g.stroke(); g.strokeStyle = "#c9995a"; g.lineWidth = 2; g.setLineDash([6, 6]); g.stroke(); g.setLineDash([]);
      g.fillStyle = "#fff"; g.fillRect(flagX - 3, cy - 44, 6, 60); g.fillStyle = lead < 0 ? "#ffd93d" : TC[lead]; g.beginPath(); g.moveTo(flagX + 3, cy - 44); g.lineTo(flagX + 40, cy - 30); g.lineTo(flagX + 3, cy - 16); g.fill();
      // 팀원들: 줄을 잡고 뒤로 기울어 당긴다(많으면 앞쪽 6명만)
      team.forEach((arr, k) => { const dir = k ? 1 : -1, show = [...arr].sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0)).slice(0, 5), sz = Math.min(h * .17, w * .1);
        show.forEach((p, i) => { const pw = Math.min(5, p.st), tg = p.f.tug, heave = Math.sin(t / (190 - pw * 22) + i * 1.3), x0 = flagX + dir * (w * .09 + i * sz * 1.02);
          /* 열심히 맞히는 사람: 몸을 뒤로 확 젖히고 영차영차(연속일수록 빠르고 크게) · 틀린 사람: 줄에 끌려 비틀비틀 + 머리 위 별 */
          const x = x0 + (p.z ? -dir * sz * .16 + Math.sin(t / 140 + i) * sz * .08 : dir * (tg * sz * .22 + heave * pw * sz * .012)), lean = p.z ? dir * .12 + Math.sin(t / 110 + i) * .32 : -dir * (.12 + pw * .045 + tg * .3 + heave * (.03 + pw * .015));
          if (tg > .15) { g.fillStyle = `rgba(255,255,255,${tg * .6})`; for (let q = 0; q < 3; q++) { g.beginPath(); g.arc(x - dir * sz * (.25 + q * .16) * (1.2 - tg), cy + sz * .68 - q * 3, sz * (.07 + (1 - tg) * .07), 0, 7); g.fill(); } } /* 발밑 흙먼지 */
          /* 줄을 잡고 뒤로 버티는 옆모습 그림(틀리면 눈이 뱅글뱅글 도는 그림). 주먹이 줄 높이에 오게 놓는다 */
          const im = img(p.z ? "tugd" + ((p.ava.c || 0) + i) % 2 : "tugk" + ((p.ava.c || 0) + i) % 4), hh = sz * 1.4, rot = p.z ? Math.sin(t / 110 + i) * .2 : dir * (pw * .02 + tg * .2 + heave * (.02 + pw * .012));
          if (im.complete && im.naturalWidth) { const ww = hh * im.naturalWidth / im.naturalHeight; g.save(); g.translate(x, cy + hh * .7); g.rotate(rot); g.scale(dir < 0 ? 1 : -1, 1); g.drawImage(im, -ww / 2, -hh, ww, hh); g.restore(); } else kid(g, x, cy + sz * .1, sz, p.ava, {tilt: lean});
          if (p.z) { for (let q = 0; q < 3; q++) text(g, "💫", x + Math.cos(t / 160 + q * 2.1) * sz * .36, cy - sz * .5 + Math.sin(t / 160 + q * 2.1) * sz * .1, sz * .26); }
          else if (tg > .3) text(g, pw >= 3 ? "🔥" : "💪", x, cy - sz * .72 - (1 - tg) * sz * .3, sz * (.3 + pw * .03)); else if (pw >= 3) text(g, "🔥", x, cy - sz * .7 + heave * 2, sz * .3); if (!p.z && pw >= 2 && heave > .6) text(g, "💦", x + dir * sz * .32, cy - sz * .35, sz * .2); text(g, p.me ? "▲ 나" : p.name.slice(0, 4), x, cy + sz * 1.12, p.me ? 15 : 12, p.me ? "#ffd93d" : "#fff"); });
        if (arr.length > 5) text(g, `+${arr.length - 5}명`, flagX + dir * (w * .09 + 5 * sz * 1.02), cy - 20, 16, "#fff");
        const bx = k ? w - 150 : 10; g.fillStyle = "#000b"; roundRect(g, bx, TOP.y, 140, 40, 12); g.fill(); g.strokeStyle = TC[k]; g.lineWidth = k === myT ? 4 : 1.5; g.stroke(); text(g, `${TN[k]} ${sum[k]}`, bx + 70, TOP.y + 20, 15, "#fff", 130); });
      // 문제 + 답 버튼 3개
      btns = qpanel(g, w, h, `우리 팀: ${TN[myT]} · ❓ ${q.q}`, TC[myT], "#fff", opts, o => { const show = lock > 0 && o === q.opts[0]; return [lock > 0 && !show ? .35 : 1, show ? "#2e9b4f" : "#fff", show ? "#fff" : "#1a2040", o]; });
      c.banner?.(lead < 0 ? "팽팽해요! 문제를 맞혀 줄을 당겨요" : lead === myT ? "🎉 우리 팀이 이기고 있어요!" : "😤 밀리고 있어요 — 힘내요!");
    }};
  }},
  bridge: {name: "다리 놓기", icon: "🌉", view: "2D", bg: "city", how: "강 건너편까지 <b>다리</b>를 놓아요! <b>화면을 누르고 있으면</b> 다리가 길어지고, <b>손을 떼면</b> 건너편으로 넘어가요. 길이가 딱 맞으면 탈것이 건너가요 — 너무 짧거나 길면 풍덩! 기둥 한가운데에 닿으면 보너스. 다리는 길과 길을 이어 <b>수송 시간을 줄여 줘요</b>.", start(c) {
    const RIDES = [["sidecar", "🚗"], ["sidebus", "🚌"], ["sidetruck", "🚚"], ["biker", "🚲"]]; let gap, pw, len = 0, hold = false, st = 0, k = 0, ride = 0, streak = 0, n = 0, curW = 90; // st: 0 기다림 · 1 늘이는 중 · 2 넘어가는 중 · 3 건너는 중 · 4 빠짐
    const mk = () => { const w = c.W(); gap = w * (.12 + Math.random() * Math.min(.34, .16 + n * .02)); pw = Math.max(34, w * (.11 - Math.min(.06, n * .006)) * (.7 + Math.random() * .6)); len = 0; st = 0; k = 0; }; mk();
    const down = e => { if (e?.target?.closest?.("button, .tyquiz")) return; if (st === 0) { st = 1; hold = true; len = 0; } }, up = () => { if (st === 1) { st = 2; k = 0; hold = false; sfx("tap"); } };
    c.on(window, "pointerdown", down); c.on(window, "pointerup", up); c.on(window, "keydown", e => { if (e.code === "Space") down(); }); c.on(window, "keyup", e => { if (e.code === "Space") up(); });
    const quiz = quizPop(c, 16);
    return {update(dt, t) { quiz(dt);
      const g = c.g, w = c.W(), h = c.H(), gy = h * .62, x0 = w * .16, ok = len >= gap && len <= gap + pw, perfect = Math.abs(len - (gap + pw / 2)) < pw * .14;
      if (st === 1) { len += dt * w * .42; if (len > w * .8) up(); }
      if (st === 2) { k += dt * 3; if (k >= 1) { k = 0; st = ok ? 3 : 4; if (!ok) { streak = 0; c.add(-15); c.toast(len < gap ? "다리가 짧아요! 풍덩 💦" : "다리가 너무 길어요! 풍덩 💦", false); sfx("bad"); splash(); } } }
      else if (st === 3) { k += dt * 1.6; if (k >= 1) { n++; streak = perfect ? streak + 1 : 0; const pts = 50 + (perfect ? 40 + streak * 10 : 0); c.add(pts); c.toast(perfect ? `🎯 한가운데! +${pts}` : `🌉 ${n}번째 다리 완성 +${pts}`, true); sfx(perfect ? "win" : "ok"); ride = (ride + 1) % RIDES.length; curW = pw; mk(); } }
      else if (st === 4) { k += dt * 1.4; if (k >= 1) { len = 0; st = 0; k = 0; } }
      const kind = gap < w * .2 ? "짧은 다리 · 거더교" : gap < w * .3 ? "중간 다리 · 아치교" : "긴 다리 · 현수교";
      // 건널 때는 화면이 옆으로 밀려 다음 기둥이 제자리로 온다
      const ox = st === 3 ? -Math.max(0, (k - .55) / .45) * (gap + pw) : 0;
      scene2(g, "pano-sky", w, h, 0); const wg = g.createLinearGradient(0, gy + 30, 0, h); wg.addColorStop(0, "#3d94e6"); wg.addColorStop(1, "#174f9c"); g.fillStyle = wg; g.fillRect(0, gy + 30, w, h); g.fillStyle = "#4f9a46"; for (let x = -60; x < w + 60; x += 180) { g.beginPath(); g.ellipse(x + 60, gy + 32, 130, 26, 0, Math.PI, 0); g.fill(); } /* 강 건너 언덕 */ for (let x = 0; x <= w; x += 60) { g.fillStyle = "#ffffff33"; g.beginPath(); g.ellipse(x + (t / 40) % 60, gy + 46 + Math.sin(x + t / 500) * 4, 22, 4, 0, 0, 7); g.fill(); }
      const pillar = (x, ww) => { const im = img("rockwall"); g.save(); g.beginPath(); roundRect(g, x, gy, ww, h, 8); g.clip(); if (im.complete && im.naturalWidth) g.drawImage(im, x - 40, gy, Math.max(ww + 80, 260), h - gy + 40); else { g.fillStyle = "#6b6f7a"; g.fillRect(x, gy, ww, h); } g.restore(); g.fillStyle = "#7ac36a"; roundRect(g, x - 3, gy - 6, ww + 6, 12, 5); g.fill(); };
      g.save(); g.translate(ox, 0); pillar(x0 - curW, curW); pillar(x0 + gap, pw); g.fillStyle = "#ffd93d"; g.fillRect(x0 + gap + pw / 2 - pw * .14, gy - 6, pw * .28, 5);
      // 다리(늘이는 동안은 서 있고, 떼면 쓰러진다. 실패하면 더 돌아 물에 빠진다)
      const ang = st === 1 || st === 0 ? -Math.PI / 2 : st === 2 ? -Math.PI / 2 + k * Math.PI / 2 : st === 4 ? k * Math.PI / 2.2 : 0;
      if (len > 0) { g.save(); g.translate(x0, gy); g.rotate(ang); g.fillStyle = "#7a4a22"; g.fillRect(0, -8, len, 11); g.fillStyle = "#c9995a"; for (let x = 3; x < len - 6; x += 14) g.fillRect(x, -8, 10, 11); g.strokeStyle = "#4a2d14"; g.lineWidth = 2; g.strokeRect(0, -8, len, 11);
        g.strokeStyle = "#e8d5b0"; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -26); g.lineTo(len, -26); g.stroke(); g.lineWidth = 2; for (let x = 0; x <= len; x += 22) { g.beginPath(); g.moveTo(x, -26); g.lineTo(x, -8); g.stroke(); } g.restore(); } // 난간까지 그린 나무 다리
      const rx = st === 3 ? x0 - 30 + Math.min(1, k / .55) * (gap + pw / 2 + 30) : st === 4 ? x0 - 30 + Math.min(1, k * 2) * Math.min(len + 20, gap * .6) : x0 - 30, ry = st === 4 && k > .5 ? gy + (k - .5) * h * .9 : gy;
      const rh = Math.min(h * .09, 60), bob = st === 3 && k < .55 ? Math.sin(t / 40) * 1.5 : 0; g.save(); g.translate(rx, ry - rh / 2 - 6 + bob); if (st === 4 && k > .5) g.rotate((k - .5) * 2.4); if (!pic(g, RIDES[ride][0], 0, 0, rh)) { g.scale(-1, 1); text(g, RIDES[ride][1], 0, 0, 40); } g.restore(); g.restore();
      if (st <= 1) { g.fillStyle = "#000a"; roundRect(g, w / 2 - 130, h * .86, 260, 40, 12); g.fill(); text(g, st ? "손을 떼면 다리가 놓여요!" : "👆 꾹 누르고 있기", w / 2, h * .86 + 20, 18, "#fff"); }
      g.fillStyle = "#000b"; roundRect(g, 10, TOP.y, 190, 36, 12); g.fill(); text(g, `🌉 놓은 다리 ${n}개` + (streak > 1 ? ` · 🎯×${streak}` : ""), 105, TOP.y + 18, 15, "#ffd93d"); c.banner?.(`${kind} — 건너편 기둥에 딱 닿게!`);
    }};
  }},
  cross: {name: "개구리 길 건너기", icon: "🐸", view: "2D", bg: "city", how: "개구리가 되어 <b>찻길과 강</b>을 건너 <b>정답 연잎</b>까지 가요! <b>▲</b>(또는 화면 탭)으로 앞으로, <b>◀ ▶ ▼</b>나 밀기로 옆·뒤로 폴짝. 찻길에서는 <b>차를 피하고</b>, 강에서는 <b>통나무를 타야</b> 해요 — 물에 빠지면 처음부터! 연속으로 맞히면 차와 통나무가 빨라져요.", start(c) {
    // 줄(아래→위): 0 출발 풀밭 · 1~2 찻길 · 3 쉬는 풀밭 · 4~5 강(통나무) · 6 정답 연잎
    const sheet = img("cars"), COLS = 9, ROWS = 7, ROAD = [1, 2], RIVER = [4, 5]; let q, opts, fx = 4, row = 0, vx = 4, vy = 0, face = 0, hop = 0, dead = 0, deadKind = "", streak = 0, ripples = [], best = 0;
    const cars = [], logs = []; ROAD.forEach((r, i) => { for (let k = 0; k < 3; k++) cars.push({r, x: k * 3.4 + i * 1.3, v: (i ? -1 : 1) * (1.5 + i * .5), k: R(6)}); }); RIVER.forEach((r, i) => { for (let k = 0; k < 3; k++) logs.push({r, x: k * 3.6 + i * 1.8, v: (i ? 1 : -1) * (.9 + i * .35), len: i ? 2.2 : 2.8}); });
    const next = () => { q = pick(MCQ); opts = shuffle([q.opts[0], ...shuffle(q.opts.slice(1)).slice(0, 2)]); fx = 4; row = 0; best = 0; c.banner?.(`❓ ${q.q}`); };
    const zone = x => x < 3 ? 0 : x < 6 ? 1 : 2, die = (kind, msg) => { if (dead > 0) return; dead = .9; deadKind = kind; streak = 0; c.add(-10); c.toast(msg, false); kind === "water" ? splash() : sfx("bad"); };
    const move = (dx, dy) => { if (dead > 0 || hop > .3) return; const nr = Math.max(0, Math.min(ROWS - 1, row + dy)), nx = Math.max(0, Math.min(COLS - 1, fx + dx)); if (nr === row && nx === fx) return; face = dx ? (dx > 0 ? Math.PI / 2 : -Math.PI / 2) : dy > 0 ? 0 : Math.PI; if (dy && !RIVER.includes(nr)) fx = Math.round(fx); else fx = nx; if (dy) fx = Math.max(0, Math.min(COLS - 1, fx)); row = nr; hop = 1; sfx("tap");
      if (row > best) { best = row; c.add(5); } // 처음 올라선 줄마다 조금씩
      if (row === ROWS - 1) { const ok = opts[zone(fx)] === q.opts[0]; streak = ok ? streak + 1 : 0; c.add(ok ? 120 + streak * 20 : -20); c.toast(ok ? (streak > 1 ? `🎉 ${streak}연속 정답 연잎!` : "🎉 정답 연잎!") : `❌ 정답: ${q.opts[0]}`, ok); sfx(ok ? "win" : "bad"); dead = .6; deadKind = ok ? "ok" : "no"; } };
    c.ui.innerHTML = `<div class="pad3"><button type="button" data-d="-1,0">◀</button><button type="button" data-d="0,1">▲</button><button type="button" data-d="0,-1">▼</button><button type="button" data-d="1,0">▶</button></div>`;
    c.ui.querySelectorAll("[data-d]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); const [dx, dy] = b.dataset.d.split(",").map(Number); move(dx, dy); });
    let s0 = null; c.on(window, "pointerdown", e => { if (!e.target.closest?.("button")) s0 = [e.clientX, e.clientY]; });
    c.on(window, "pointerup", e => { if (!s0) return; const dx = e.clientX - s0[0], dy = e.clientY - s0[1]; s0 = null; if (Math.hypot(dx, dy) < 24) return move(0, 1); Math.abs(dx) > Math.abs(dy) ? move(Math.sign(dx), 0) : move(0, dy < 0 ? 1 : -1); });
    c.on(window, "keydown", e => { const m = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}[e.key]; if (m) move(...m); });
    next();
    return {update(dt, t) {
      const g = c.g, w = c.W(), h = c.H(), y0 = Math.max(h * .13, TOP.b + 4) /* 맨 윗줄(정답 연잎)이 안내 띠에 가리지 않게 */, rh = (h * .87 - y0) / ROWS, cw = w / COLS, Y = r => y0 + (ROWS - 1 - r + .5) * rh, X = x => (x + .5) * cw, sp = 1 + Math.min(streak, 6) * .13, wrap = COLS + 3;
      hop = Math.max(0, hop - dt * 5.5); if (dead > 0) { dead -= dt; if (dead <= 0) { if (deadKind === "ok" || deadKind === "no") next(); else { fx = 4; row = 0; } deadKind = ""; } }
      for (const k of cars) { k.x += k.v * sp * dt; if (k.x > COLS + 1.5) k.x -= wrap; if (k.x < -1.5) k.x += wrap; } for (const l of logs) { l.x += l.v * sp * dt; if (l.x > COLS + 1.5) l.x -= wrap; if (l.x < -1.5 - l.len) l.x += wrap; }
      // 강에서는 통나무 위에 있어야 하고, 통나무와 함께 떠내려간다
      if (dead <= 0 && RIVER.includes(row)) { const on = logs.find(l => l.r === row && fx > l.x - .15 && fx < l.x + l.len - .85 + .15); if (on && hop < .35) { fx += on.v * sp * dt; if (fx < -.4 || fx > COLS - .6) die("water", "🌊 화면 밖으로 떠내려갔어요!"); } else if (!on && hop < .2) { ripples.push({x: X(fx), y: Y(row), k: 0}); die("water", "💦 풍덩! 통나무를 타야 해요"); } }
      if (dead <= 0 && ROAD.includes(row)) { const hit = cars.find(k => k.r === row && Math.abs(k.x - fx) < .78); if (hit && hop < .5) die("car", "🚗 빵! 차 조심"); }
      vx += (fx - vx) * Math.min(1, dt * 16); vy += (row - vy) * Math.min(1, dt * 16);
      // 바탕: 풀밭 · 찻길 · 강
      g.fillStyle = "#63b455"; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const gx = (i * 137.5) % w, gy = y0 + ((i * 71.3) % (h * .82 - y0)); g.fillStyle = i % 3 ? "#57a549" : "#7fca6c"; g.fillRect(gx, gy, 5, 3); }
      g.fillStyle = "#3b3f4a"; g.fillRect(0, Y(2) - rh / 2, w, rh * 2); g.fillStyle = "#e9e9ef"; g.fillRect(0, Y(2) - rh / 2, w, 3); g.fillRect(0, Y(1) + rh / 2 - 3, w, 3); g.fillStyle = "#ffd93d"; for (let x = 0; x < w; x += 46) g.fillRect(x, Y(1) - rh / 2 - 2, 26, 4);
      const wy = Y(5) - rh / 2; g.fillStyle = "#2f86d8"; g.fillRect(0, wy, w, rh * 2); for (let i = 0; i < 16; i++) { const x = ((i * 97 + t / 30 * (i % 2 ? 1 : -1)) % (w + 80) + w + 80) % (w + 80) - 40, y = wy + ((i * 53) % (rh * 2 - 10)) + 5; g.strokeStyle = "#ffffff55"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 4, x + 20, y); g.stroke(); }
      g.fillStyle = "#c9a45c"; g.fillRect(0, wy - 5, w, 5); g.fillRect(0, wy + rh * 2, w, 5); // 강둑
      g.fillStyle = "#3b8fd9"; g.fillRect(0, Y(6) - rh / 2 - rh * .2, w, rh * 1.2);
      // 쉬는 풀밭의 꽃
      for (let i = 0; i < 7; i++) text(g, i % 2 ? "🌼" : "🌷", (i + .5) * w / 7 + Math.sin(i * 9) * 12, Y(3) + Math.cos(i * 5) * rh * .22, rh * .22);
      // 정답 연잎 3장
      [[0, 3], [3, 3], [6, 3]].forEach(([c0, n], j) => { const cx = (c0 + n / 2) * cw, cy = Y(6), pr = Math.min(n * cw * .46, rh * .95); if (!pic(g, "lilypad", cx, cy, pr * 1.5)) { g.fillStyle = "#2e9b4f"; g.beginPath(); g.ellipse(cx, cy, pr, pr * .62, 0, 0, 7); g.fill(); } g.fillStyle = "#0b1230dd"; const tw = n * cw - 14; roundRect(g, cx - tw / 2, cy - rh * .2, tw, rh * .4, 10); g.fill(); g.strokeStyle = ["#ff7ab0", "#7cc4ff", "#ffd27a"][j]; g.lineWidth = 3; g.stroke(); text(g, opts[j], cx, cy, Math.min(22, tw / 6.5), "#fff", tw - 10); });
      // 통나무
      for (const l of logs) { const lx = X(l.x) - cw / 2, lw = l.len * cw, ly = Y(l.r); if (!(() => { const im = img("log"); if (!im.complete || !im.naturalWidth) return false; g.drawImage(im, lx, ly - rh * .36, lw, rh * .72); return true; })()) { g.fillStyle = "#8a5a2b"; roundRect(g, lx, ly - rh * .3, lw, rh * .6, rh * .28); g.fill(); g.strokeStyle = "#5a3a1b"; g.lineWidth = 3; g.stroke(); g.strokeStyle = "#a9733a"; g.lineWidth = 2; for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(lx + lw * k / 4, ly - rh * .2); g.lineTo(lx + lw * k / 4 + 8, ly + rh * .2); g.stroke(); } } }
      ripples = ripples.filter(r => (r.k += dt * 1.6) < 1); for (const r of ripples) { g.strokeStyle = `rgba(255,255,255,${1 - r.k})`; g.lineWidth = 3; for (const m of [1, 1.7]) { g.beginPath(); g.ellipse(r.x, r.y, cw * .3 * m * (.4 + r.k), rh * .16 * m * (.4 + r.k), 0, 0, 7); g.stroke(); } }
      // 개구리(폴짝 뛸 때 커졌다 작아지고, 간 방향을 본다)
      const sz = Math.min(rh * .82, cw * .82) * (1 + Math.sin(hop * Math.PI) * .28), fxp = X(vx), fyp = Y(vy) - Math.sin(hop * Math.PI) * rh * .22, sunk = deadKind === "water";
      if (!sunk) { g.fillStyle = "#0004"; g.beginPath(); g.ellipse(X(vx), Y(vy) + sz * .34, sz * .32, sz * .1, 0, 0, 7); g.fill(); g.save(); g.translate(fxp, fyp); g.rotate(face); if (deadKind === "car") g.scale(1.25, .5); g.globalAlpha = dead > 0 && deadKind !== "ok" && Math.floor(t / 80) % 2 ? .45 : 1; if (!pic(g, "frog", 0, 0, sz)) text(g, "🐸", 0, 0, sz * .8); g.restore(); g.globalAlpha = 1; }
      // 차(개구리 위로 지나가게 나중에 그린다)
      const cl = Math.min(rh * 1.5, cw * 1.7); for (const k of cars) { const cx = X(k.x), cy = Y(k.r); if (sheet.complete && sheet.naturalWidth) { g.save(); g.translate(cx, cy); if (k.v < 0) g.scale(-1, 1); g.drawImage(sheet, k.k * 200, 0, 200, 125, -cl / 2, -cl * .31, cl, cl * .62); g.restore(); } else topCar(g, cx, cy, k.v < 0 ? Math.PI : 0, "#ff5b5b", cl / 44); }
    }};
  }},

  // ⭕ O/X 점프: 문장을 보고 O 발판이나 X 발판으로
  oxjump: {name: "O/X 점프 서바이벌", icon: "⭕", view: "2D", bg: "final", how: "모두 <b>같은 문제</b>를 동시에 풀어요! <b>O 섬이나 X 섬</b>을 탭하면 내 캐릭터가 폴짝 뛰어가요. 친구들이 어느 섬에 모이는지도 보여요. 시간이 끝나면 <b>틀린 섬이 물에 빠져요!</b>", start(c) {
    // 문제와 시간은 서버 시각으로 맞춰서 모든 학생이 같은 문제를 같은 때 본다
    const RT = 6400, FALL = 1400, qOf = r => OX[((r * 7919) % OX.length + OX.length) % OX.length], BOTS = ["번개봇", "질주봇", "터보봇", "로켓봇", "바람봇", "별똥봇", "구름봇", "파도봇"];
    let side = 0, round = -1, judged = false, bots = [], streak = 0; const pos = new Map();
    c.on(window, "pointerdown", e => { if ((c.now() % RT) < RT - FALL) { const s = e.clientX < c.W() / 2 ? "O" : "X"; if (s !== side) sfxHop(); side = s; } });
    const sfxHop = () => sfx("tap"); let tick = -1;
    const island = (g, cx, cy, rx, ry, col, dark, ch, glow) => { if (pic(g, "island", cx, cy + rx * .42, rx * 1.12)) { g.globalAlpha = .55; g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, rx * .86, ry * .72, 0, 0, 7); g.fill(); g.globalAlpha = 1; if (glow) { g.strokeStyle = "#fff"; g.lineWidth = 8; g.stroke(); } text(g, ch, cx, cy, ry * 1.5, "#fffc"); return; } g.fillStyle = "#0003"; g.beginPath(); g.ellipse(cx, cy + ry * 1.5, rx * .95, ry * .7, 0, 0, 7); g.fill();
      g.fillStyle = dark; g.beginPath(); g.ellipse(cx, cy + ry * .55, rx, ry, 0, 0, Math.PI); g.lineTo(cx - rx, cy); g.lineTo(cx + rx, cy); g.fill(); g.fillRect(cx - rx, cy, rx * 2, ry * .55);
      g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill(); if (glow) { g.strokeStyle = "#fff"; g.lineWidth = 8; g.stroke(); }
      g.save(); g.globalAlpha = .35; text(g, ch, cx, cy + ry * .05, ry * 1.7, "#fff"); g.restore(); };
    return {update(dt, t) {
      const g = c.g, w = c.W(), h = c.H(), now = c.now(), r = Math.floor(now / RT), ph = now % RT, q = qOf(r), falling = ph >= RT - FALL, k = falling ? (ph - (RT - FALL)) / FALL : 0;
      if (r !== round) { round = r; side = 0; judged = false; c.banner?.(`⭕❌ ${q.q}`); bots = BOTS.map((n, i) => ({key: "b" + i, name: n, ava: {c: (i * 3 + 1) % 12, h: i % 4}, at: .4 + Math.random() * 3.6, s: Math.random() < .65 ? q.a : q.a === "O" ? "X" : "O"})); }
      if (falling && !judged) { judged = true; const ok = side === q.a; streak = ok ? streak + 1 : 0; c.add(ok ? 70 + streak * 10 : 0); c.toast(ok ? (streak > 1 ? `🎉 ${streak}연속 생존!` : "🎉 정답 섬!") : side ? `💦 풍덩! 정답은 ${q.a}` : `⏰ 못 골랐어요! 정답은 ${q.a}`, ok); sfx(ok ? "ok" : "bad"); splash(); }
      const sec = Math.ceil((RT - FALL - ph) / 1000); if (!falling && sec <= 3 && sec !== tick) { tick = sec; sfx("take"); } // 마지막 3초 똑딱
      c.send && c.send({side, r, t: now});
      // 참가자: 나 + 친구들(없으면 연습 봇)
      let ps = c.peers ? c.peers().filter(p => p.rp && p.rp.r === r).map(p => ({key: p.uid, name: p.name, ava: p.ava || {}, side: p.rp.side || 0})) : [];
      if (!c.live || ps.length < 2) ps = [...ps, ...bots.slice(0, c.live ? 3 : bots.length).map(b => ({key: b.key, name: b.name, ava: b.ava, side: ph / 1000 > b.at ? b.s : 0}))]; // 연습이거나 친구가 1명뿐이면 봇이 같이 뛴다
      ps.push({key: "me", name: "나", ava: c.ava, side, me: true});
      // 배경 · 물 · 섬
      scene2(g, "oxsea", w, h, 0);
      const rx = Math.min(w * .21, 230), ry = rx * .3, iy = h * .62, IX = {O: w * .27, X: w * .73}, drop = s => falling && q.a !== s ? k * k * h * .5 : 0, sz = Math.max(40, Math.min(70, h * .095));
      island(g, IX.O, iy + drop("O"), rx, ry, "#ff5b8a", "#b9305a", "O", falling && q.a === "O"); island(g, IX.X, iy + drop("X"), rx, ry, "#4d8dff", "#2a56b9", "X", falling && q.a === "X");
      // 자리: 섬 위에 줄 맞춰 모이고, 아직 안 고른 친구는 가운데 무대에
      const G = {O: [], X: [], 0: []}; ps.forEach(p => G[p.side || 0].push(p)); const draw = [];
      for (const s of ["O", "X", 0]) G[s].forEach((p, j) => { const per = s ? 5 : 4, row = Math.floor(j / per), n = Math.min(per, G[s].length - row * per), col = j % per, bx = s ? IX[s] : w * .5, by = s ? iy - ry * .15 : h * .46, sc = Math.pow(.9, row);
        const tx = bx + (col - (n - 1) / 2) * sz * .95 * sc, ty = by - row * sz * .5; let st = pos.get(p.key); if (!st) pos.set(p.key, st = {x: tx, y: ty, hop: 0, s});
        if (st.s !== s) { st.s = s; st.hop = 1; } st.x += (tx - st.x) * Math.min(1, dt * 7); st.y += (ty - st.y) * Math.min(1, dt * 7); st.hop = Math.max(0, st.hop - dt * 2.2);
        draw.push({p, st, sc, fall: s && drop(s), spin: s && falling && q.a !== s ? k * 2 : 0}); });
      draw.sort((a, b) => a.st.y - b.st.y).forEach(({p, st, sc, fall, spin}) => { const y = st.y - Math.sin(st.hop * Math.PI) * sz * 1.1 + (fall || 0), s2 = sz * sc * (p.me ? 1.75 : 1.45);
        g.fillStyle = "#0003"; g.beginPath(); g.ellipse(st.x, st.y + (fall || 0) + s2 * .1, s2 * .35 * (1 - Math.sin(st.hop * Math.PI) * .4), s2 * .1, 0, 0, 7); g.fill();
        kid(g, st.x, y - s2 * .45, s2, p.ava, {tilt: spin + (st.hop ? Math.sin(st.hop * 6) * .2 : 0)}); if (p.me) { g.fillStyle = "#ffd93d"; roundRect(g, st.x - 22, y - s2 * 1.25, 44, 22, 8); g.fill(); text(g, "나", st.x, y - s2 * 1.25 + 11, 15, "#222"); } else text(g, p.name, st.x, y + s2 * .2, 12, "#fff"); });
      // 인원 배지 · 남은 시간
      [["O", "#ff5b8a"], ["X", "#4d8dff"]].forEach(([s, col]) => { g.fillStyle = "#000a"; roundRect(g, IX[s] - 50, iy + ry + 18 + drop(s), 100, 32, 16); g.fill(); text(g, `${s} · ${G[s].length}명`, IX[s], iy + ry + 34 + drop(s), 18, "#fff"); });
      const left = Math.max(0, (RT - FALL - ph) / (RT - FALL)), cx = w / 2, cy = h * .24; g.fillStyle = "#0b0d2acc"; g.beginPath(); g.arc(cx, cy, 34, 0, 7); g.fill();
      if (!falling) { g.strokeStyle = left < .3 ? "#ff4655" : "#ffd93d"; g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); g.stroke(); text(g, Math.ceil(left * (RT - FALL) / 1000), cx, cy, 28, "#fff"); } else text(g, q.a, cx, cy, 34, q.a === "O" ? "#ff8ab0" : "#8ab8ff");
    }};
  }},

  // 🧺 바구니 받기: 떨어지는 것 중 미션에 맞는 것만
  catch: {name: "미션 바구니 받기", icon: "🧺", view: "2D", bg: "run", how: "풍선을 타고 물건이 내려와요! <b>좌우로 끌어서</b> 미션에 맞는 것만 바구니로 받아요. <b>5연속</b>이면 🌈 <b>피버 타임</b>(정답만 우수수, 점수 2배)! ⭐는 보너스, ⛈️ 먹구름은 피해요. 틀린 걸 받으면 헤롱헤롱 💫", start(c) {
    const ms = shuffle([{q: "🛳️ 해상 수송만!", f: v => v.c === "해상", pool: VEH}, {q: "📶 무선만!", f: v => v.c === "무선", pool: COMM}, {q: "🚗 육상 수송만!", f: v => v.c === "육상", pool: VEH}, {q: "📥 수신 장치만!", f: v => v.c === "수신", pool: FLOW}, {q: "✈️ 항공 수송만!", f: v => v.c === "항공", pool: VEH}, {q: "🔌 유선만!", f: v => v.c === "유선", pool: COMM}].filter(m => allowed(m.pool)));
    let el = 0, bx = .5, px = .5, items = [], sp = 0, lastM = null, combo = 0, bounce = 0, dizzy = 0, face = 1, fever = 0, shake = 0, wind = 0; const parts = [], BAL = ["#ff6b8a", "#4dabff", "#ffd43b", "#63e6be", "#c77dff"];
    c.on(window, "pointermove", e => { if (e.buttons || e.pointerType === "touch") bx = e.clientX / c.W(); }); c.on(window, "pointerdown", e => { bx = e.clientX / c.W(); });
    c.on(window, "keydown", e => { if (e.key === "ArrowLeft") bx -= .08; if (e.key === "ArrowRight") bx += .08; });
    const burst = (x, y, good) => { for (let i = 0; i < (good ? 12 : 6); i++) parts.push({x, y, vx: (Math.random() - .5) * 320, vy: -80 - Math.random() * 260, t: .7, e: good ? pick(["⭐", "✨", "💛"]) : "💢"}); };
    return {update(dt, t) {
      el += dt; const g = c.g, w = c.W(), h = c.H(), M = ms[Math.floor(el / 15) % ms.length], gy = h * .86; if (M !== lastM) { lastM = M; items = []; c.banner?.(M.q); } /* 미션이 바뀌면 떨어지던 것은 치운다 */
      bx = Math.max(.06, Math.min(.94, bx)); const pv = px; px += (bx - px) * Math.min(1, dt * 12); if (Math.abs(px - pv) > .0008) face = px > pv ? 1 : -1; bounce = Math.max(0, bounce - dt * 4); dizzy = Math.max(0, dizzy - dt); fever = Math.max(0, fever - dt); shake = Math.max(0, shake - dt * 3); wind = Math.sin(el * .5) * .05 * Math.min(1, el / 40); /* 시간이 갈수록 바람이 세져 풍선이 옆으로 밀린다 */
      const ks = Math.min(h * .2, w * .16), by = gy - ks * 1.32; /* by: 머리 위 바구니 높이 */
      // 풍선에 매달려 내려오는 물건들(좌우로 살랑살랑). 가끔 ⭐ 보너스
      sp -= dt; if (sp <= 0) { const fast = 1 + Math.min(.8, el / 90); sp = (fever ? .32 : .75) / fast; const r = Math.random(), star = !fever && r < .08, bomb = !fever && r > .9, good = fever > 0 || Math.random() < .5, it = star ? {e: "⭐", n: "보너스!"} : bomb ? {e: "⛈️", n: "먹구름 — 피해요!"} : pick(M.pool.filter(v => M.f(v) === good)); items.push({x: .1 + Math.random() * .8, y: -.12, it, good: !bomb && (star || good), star, bomb, ph: Math.random() * 7, v: (.2 + Math.random() * .1) * fast * (bomb ? 1.5 : 1), col: bomb ? "#495057" : pick(BAL)}); } /* 피버(5연속) 동안은 정답만 우수수 */
      const R = Math.min(w, h) * .062;
      items = items.filter(o => { o.y += dt * o.v; o.x = Math.max(.05, Math.min(.95, o.x + wind * dt)); const ox = o.x + Math.sin(el * 1.6 + o.ph) * .025;
        if (Math.abs(o.y * h - by) < R * 1.3 && Math.abs(ox - px) * w < R + ks * .3) { if (o.good) { combo++; const pt = (o.star ? 100 : 40 + Math.min(combo, 5) * 4) * (fever ? 2 : 1); c.add(pt); bounce = 1; if (combo === 5 && !fever) { fever = 7; c.toast("🌈 피버 타임! 정답만 쏟아져요 ×2", true); zap(true); } else c.toast(o.star ? `⭐ 보너스 +${pt}` : combo > 1 ? `+${pt} · ${combo}연속!` : `+${pt}`, true); }
          else { combo = 0; fever = 0; dizzy = 1; shake = 1; c.add(o.bomb ? -40 : -25); c.toast(o.bomb ? "⛈️ 번개 맞았다!" : `✖ ${o.it.n}`, false); } burst(ox * w, by, o.good); return false; }
        if (o.y * h > gy) { if (o.good && !o.star && !fever) combo = 0; if (!o.bomb) parts.push({x: ox * w, y: gy, vx: 0, vy: -60, t: .5, e: "💨"}); return false; } return true; });
      // 배경: 동화 풍경 + 풀밭
      g.save(); if (shake) g.translate((Math.random() - .5) * shake * 14, (Math.random() - .5) * shake * 10); scene2(g, "pano-fairy", w, h, .08); if (fever) { g.fillStyle = `hsla(${t / 6 % 360},90%,60%,.16)`; g.fillRect(0, 0, w, h); } g.fillStyle = "#6cc35a"; g.fillRect(0, gy, w, h - gy); g.fillStyle = "#58a84a"; g.fillRect(0, gy, w, 6); for (let i = 0; i < 14; i++) text(g, i % 3 ? "🌼" : "🌷", (i * 83 % 100) / 100 * w, gy + 14 + (i * 37 % (h - gy - 20)), 16);
      for (const o of items) { const x = (o.x + Math.sin(el * 1.6 + o.ph) * .025) * w, y = o.y * h, sway = Math.sin(el * 1.6 + o.ph) * .12;
        g.save(); g.translate(x, y); g.rotate(sway); g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -R); g.lineTo(0, -R * 2.1); g.stroke(); g.fillStyle = o.star ? "#ffd43b" : o.col; g.beginPath(); g.ellipse(0, -R * 2.9, R * .72, R * .88, 0, 0, 7); g.fill(); g.fillStyle = "#fff8"; g.beginPath(); g.ellipse(-R * .25, -R * 3.2, R * .16, R * .26, -.5, 0, 7); g.fill();
        g.fillStyle = "#0003"; g.beginPath(); g.arc(3, 5, R, 0, 7); g.fill(); g.fillStyle = o.star ? "#fff3bf" : "#fff"; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); g.strokeStyle = o.star ? "#f59f00" : o.col; g.lineWidth = 4; g.stroke(); text(g, o.it.e, 0, 2, R * 1.15); g.restore();
        const tw = Math.max(R * 2, g.measureText(o.it.n).width * 1.15 + 16); g.fillStyle = "#0b1230dd"; roundRect(g, x - tw / 2, y + R + 4, tw, 24, 12); g.fill(); text(g, o.it.n, x, y + R + 16, 14, "#fff", tw - 8); }
      // 바구니를 든 아이: 받으면 폴짝, 틀리면 비틀비틀
      const kx = px * w, jump = Math.sin(bounce * Math.PI) * ks * .18; g.fillStyle = "#0003"; g.beginPath(); g.ellipse(kx, gy + 4, ks * .42, ks * .1, 0, 0, 7); g.fill();
      kid(g, kx, gy - ks * .55 - jump, ks, c.ava, {tilt: dizzy ? Math.sin(t / 70) * .25 : (bx - px) * 2.2}); if (!pic(g, "basket", kx + face * ks * .04, by - jump + bounce * 5, ks * .6)) text(g, "🧺", kx, gy - ks * 1.1 - jump, ks * .5);
      if (dizzy) for (let q = 0; q < 3; q++) text(g, "💫", kx + Math.cos(t / 150 + q * 2.1) * ks * .4, gy - ks * 1.5 + Math.sin(t / 150 + q * 2.1) * 6, ks * .22); if (fever) text(g, `🌈 피버 ×2 · ${Math.ceil(fever)}초`, kx, gy + 24, 18, "#fff"); else if (combo >= 2) text(g, `🔥 ${combo}연속 (5연속이면 피버!)`, kx, gy + 24, 15, "#fff");
      for (const p of parts) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 600 * dt; g.globalAlpha = Math.max(0, p.t / .7); text(g, p.e, p.x, p.y, 20); } g.globalAlpha = 1; for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t <= 0) parts.splice(i, 1); g.restore();
    }};
  }},
  // 📦 화물 10톤 묶기: 숫자(톤)가 적힌 화물을 네모로 묶어 합이 딱 10이면 트럭이 싣고 떠난다. 넘으면 과적이라 못 떠난다
  cargo10: {topic: "t", name: "화물 10톤 묶기", icon: "📦", view: "2D", bg: "city", how: "화물차 한 대에는 <b>딱 10톤</b>만 실어요(더 실으면 <b>과적</b> — 위험해서 못 떠나요). 화물 위를 <b>손가락으로 끌어 네모로 묶어</b> 숫자의 합이 <b>10</b>이 되면 🚚 출발! 화물을 많이 묶을수록 점수가 커요. 가끔 나오는 <b>보너스 퀴즈</b>도 맞혀요.", start(c) {
    const tall = c.H() > c.W() * 1.15, COLS = tall ? 6 : 10, ROWS = tall ? 10 : 6 /* 세로 휴대폰은 판을 세워 칸을 키운다 */, quiz = quizPop(c, 20); let grid = [], sel = null, trucks = 0, el = 0; const pops = [];
    const fill = () => { grid = Array.from({length: ROWS}, () => Array.from({length: COLS}, () => 1 + R(9))); };
    const lay = () => { const w = c.W(), h = c.H(), top = Math.max(104, TOP.b + 30), cs = Math.floor(Math.min((w - 16) / COLS, (h - top - 14) / ROWS)); return {cs, x0: (w - cs * COLS) / 2, y0: top + (h - top - 14 - cs * ROWS) / 2}; };
    const cellAt = e => { const {cs, x0, y0} = lay(); return [Math.max(0, Math.min(ROWS - 1, Math.floor((e.clientY - y0) / cs))), Math.max(0, Math.min(COLS - 1, Math.floor((e.clientX - x0) / cs)))]; };
    const boxOf = s => ({r0: Math.min(s.a[0], s.b[0]), r1: Math.max(s.a[0], s.b[0]), c0: Math.min(s.a[1], s.b[1]), c1: Math.max(s.a[1], s.b[1])});
    const sumOf = b => { let s = 0, n = 0; for (let r = b.r0; r <= b.r1; r++) for (let q = b.c0; q <= b.c1; q++) if (grid[r][q]) { s += grid[r][q]; n++; } return [s, n]; };
    // 묶을 수 있는 네모가 하나라도 남았나(없으면 새 화물을 받는다)
    const anyMove = () => { for (let r0 = 0; r0 < ROWS; r0++) for (let c0 = 0; c0 < COLS; c0++) for (let r1 = r0; r1 < ROWS; r1++) for (let c1 = c0; c1 < COLS; c1++) { const [s] = sumOf({r0, r1, c0, c1}); if (s === 10) return true; if (s > 10) break; } return false; };
    fill(); c.banner("🚚 화물을 끌어서 묶어요 — 합이 딱 10톤!");
    c.on(window, "pointerdown", e => { if (e.target.closest?.("button")) return; const a = cellAt(e); sel = {a, b: a}; });
    c.on(window, "pointermove", e => { if (sel) sel.b = cellAt(e); });
    const up = () => { if (!sel) return; const b = boxOf(sel), [s, n] = sumOf(b); sel = null; if (!n) return;
      if (s === 10) { const {cs, x0, y0} = lay(); for (let r = b.r0; r <= b.r1; r++) for (let q = b.c0; q <= b.c1; q++) if (grid[r][q]) { pops.push({x: x0 + (q + .5) * cs, y: y0 + (r + .5) * cs, t: .5}); grid[r][q] = 0; }
        trucks++; const pt = n * 15 + (n >= 3 ? 20 : 0) + (n >= 4 ? 30 : 0); c.add(pt); c.toast(`🚚 딱 10톤! ${trucks}대째 출발 +${pt}`, true);
        if (!anyMove()) { fill(); c.toast("📦 새 화물이 도착했어요!", true); zap(true); } }
      else if (s > 10) { c.toast(`⚠️ ${s}톤 — 과적! 10톤을 넘으면 못 떠나요`, false); sfx("bad"); }
      else if (n > 1) c.toast(`${s}톤 — ${10 - s}톤 더 실을 수 있어요`, false); };
    c.on(window, "pointerup", up); c.on(window, "pointercancel", () => { sel = null; });
    return {update(dt, t) { quiz(dt); el += dt; const g = c.g, w = c.W(), h = c.H(), {cs, x0, y0} = lay();
      scene2(g, "pano-sunset", w, h, .08); g.fillStyle = "#101a3acc"; g.fillRect(0, 0, w, h);
      g.fillStyle = "#0b1230cc"; roundRect(g, x0 - 8, y0 - 8, cs * COLS + 16, cs * ROWS + 16, 16); g.fill();
      const b = sel && boxOf(sel);
      for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) { const v = grid[r][q]; if (!v) continue; const x = x0 + q * cs, y = y0 + r * cs, on = b && r >= b.r0 && r <= b.r1 && q >= b.c0 && q <= b.c1;
        g.fillStyle = on ? "#ffd43b" : "#c98a4b"; roundRect(g, x + 3, y + 3, cs - 6, cs - 6, cs * .16); g.fill(); g.fillStyle = on ? "#e8a800" : "#a86c34"; g.fillRect(x + 3, y + cs * .46, cs - 6, cs * .08); g.fillRect(x + cs * .46, y + 3, cs * .08, cs - 6); /* 상자 끈 */
        g.fillStyle = "#fff"; g.beginPath(); g.arc(x + cs / 2, y + cs / 2, cs * .3, 0, 7); g.fill(); text(g, String(v), x + cs / 2, y + cs / 2 + 1, cs * .42, "#3a2208"); }
      if (b) { const [s] = sumOf(b), bx = x0 + b.c0 * cs, by = y0 + b.r0 * cs, bw = (b.c1 - b.c0 + 1) * cs, bh = (b.r1 - b.r0 + 1) * cs, col = s === 10 ? "#5cff8a" : s > 10 ? "#ff5b6b" : "#fff";
        g.strokeStyle = col; g.lineWidth = 5; roundRect(g, bx + 1, by + 1, bw - 2, bh - 2, 10); g.stroke(); g.fillStyle = col + "33"; g.fill();
        const ly = Math.max(88, by - 22); g.fillStyle = "#0b1230ee"; roundRect(g, bx + bw / 2 - 62, ly - 18, 124, 36, 18); g.fill(); text(g, s === 10 ? "✔ 10톤!" : s > 10 ? `${s}톤 과적` : `${s} / 10톤`, bx + bw / 2, ly + 1, 20, col); }
      for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t -= dt; if (p.t <= 0) { pops.splice(i, 1); continue; } g.globalAlpha = p.t * 2; text(g, "🚚", p.x + (.5 - p.t) * cs * 2.4, p.y, cs * .6); } g.globalAlpha = 1;
      text(g, `🚚 보낸 트럭 ${trucks}대`, w / 2, Math.max(84, TOP.b + 14), 18, "#ffe066");
    }};
  }},

  // 🧩 분류 팡팡: 같은 갈래(육상·해상·항공·우주 / 유선·무선 …) 3개를 한 줄로 맞추는 퍼즐. 그림은 달라도 갈래가 같으면 터진다
  match3: {name: "분류 팡팡", icon: "🧩", view: "2D", bg: "final", how: "옆 칸과 <b>자리를 바꿔</b>(끌거나, 두 칸을 차례로 탭) <b>같은 갈래 3개</b>를 한 줄로 맞추면 팡! 🚗 버스·기차·자전거는 그림이 달라도 모두 <b>육상</b>이에요. 칸 아래 <b>갈래 이름</b>을 보고 맞춰요. <b>미션 갈래</b>를 터뜨리면 점수 2배, 연달아 터지면 콤보!", start(c) {
    const CATS = [...(allowed(VEH) ? VCAT.map(k => ({k, pool: VEH.filter(v => v.c === k)})) : []), ...(allowed(COMM) ? ["유선", "무선"].map(k => ({k, pool: COMM.filter(v => v.c === k)})) : []), ...(allowed(VEH) ? [] : ["송신", "전송", "수신"].map(k => ({k, pool: FLOW.filter(v => v.c === k)})))];
    const COL = {육상: "#ff8a5b", 해상: "#4dabf7", 항공: "#b197fc", 우주: "#495fd0", 유선: "#f7b731", 무선: "#38d9a9", 송신: "#ff6b8a", 전송: "#845ef7", 수신: "#69db7c"}, NC = CATS.length, COLS = NC >= 6 ? 7 : 6, ROWS = 6;
    let grid = [], sel = null, down = null, wait = 0, combo = 0, busy = false, el = 0, mi = -1; const pops = [];
    const mk = k => ({k, it: pick(CATS[k].pool), oy: 0}), at = (r, q) => grid[r] && grid[r][q];
    const matches = () => { const hit = new Set(); for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) { const k = grid[r][q].k; if (q + 2 < COLS && grid[r][q + 1].k === k && grid[r][q + 2].k === k) [0, 1, 2].forEach(d => hit.add(r * 10 + q + d)); if (r + 2 < ROWS && grid[r + 1][q].k === k && grid[r + 2][q].k === k) [0, 1, 2].forEach(d => hit.add((r + d) * 10 + q)); } return hit; };
    const swap = (a, b) => { const x = grid[a[0]][a[1]]; grid[a[0]][a[1]] = grid[b[0]][b[1]]; grid[b[0]][b[1]] = x; };
    const hasMove = () => { for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) for (const [dr, dq] of [[0, 1], [1, 0]]) { if (r + dr >= ROWS || q + dq >= COLS) continue; swap([r, q], [r + dr, q + dq]); const ok = matches().size > 0; swap([r, q], [r + dr, q + dq]); if (ok) return true; } return false; };
    const fill = () => { do { grid = Array.from({length: ROWS}, () => Array.from({length: COLS}, () => mk(R(NC)))); for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) while ((q >= 2 && grid[r][q - 1].k === grid[r][q].k && grid[r][q - 2].k === grid[r][q].k) || (r >= 2 && grid[r - 1][q].k === grid[r][q].k && grid[r - 2][q].k === grid[r][q].k)) grid[r][q] = mk(R(NC)); } while (!hasMove()); };
    const lay = () => { const w = c.W(), h = c.H(), top = Math.max(104, TOP.b + 30), cs = Math.floor(Math.min((w - 16) / COLS, (h - top - 14) / ROWS)); return {cs, x0: (w - cs * COLS) / 2, y0: top + (h - top - 14 - cs * ROWS) / 2}; };
    const cellAt = e => { const {cs, x0, y0} = lay(), r = Math.floor((e.clientY - y0) / cs), q = Math.floor((e.clientX - x0) / cs); return r >= 0 && r < ROWS && q >= 0 && q < COLS ? [r, q] : null; };
    const trySwap = (a, b) => { if (busy || !a || !b || !at(b[0], b[1]) || !at(a[0], a[1]) || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return; /* 판 밖으로 끌면 무시 */ swap(a, b); if (!matches().size) { swap(a, b); c.toast("3개가 한 줄로 안 맞아요", false); sfx("bad"); return; } busy = true; combo = 0; wait = .12; sfx("tap"); };
    fill();
    c.on(window, "pointerdown", e => { if (e.target.closest?.("button")) return; const p = cellAt(e); if (!p) { sel = null; return; } down = {p, x: e.clientX, y: e.clientY}; });
    c.on(window, "pointerup", e => { if (!down) return; const {cs} = lay(), dx = e.clientX - down.x, dy = e.clientY - down.y, p = down.p; down = null;
      if (Math.hypot(dx, dy) > cs * .3) { sel = null; return trySwap(p, Math.abs(dx) > Math.abs(dy) ? [p[0], p[1] + Math.sign(dx)] : [p[0] + Math.sign(dy), p[1]]); } /* 끌어서 바꾸기 */
      if (sel && Math.abs(sel[0] - p[0]) + Math.abs(sel[1] - p[1]) === 1) { const a = sel; sel = null; return trySwap(a, p); } sel = sel && sel[0] === p[0] && sel[1] === p[1] ? null : p; }); /* 두 칸을 차례로 탭 */
    return {update(dt, t) { el += dt; const g = c.g, w = c.W(), h = c.H(), {cs, x0, y0} = lay(), m = Math.floor(el / 15) % NC; if (m !== mi) { mi = m; c.banner(`⭐ 미션: ${CATS[m].k} 3개를 맞추면 점수 2배!`); }
      // 터뜨리기 → 떨어뜨리기 → 채우기를 0.3초 간격으로 되풀이(연쇄 = 콤보)
      if (busy) { wait -= dt; if (wait <= 0) { const hit = matches(); if (!hit.size) { busy = false; if (!hasMove()) { fill(); c.toast("🔀 맞출 곳이 없어 새로 섞었어요", true); } }
        else { combo++; const ks = new Map(); for (const id of hit) { const r = Math.floor(id / 10), q = id % 10, tl = grid[r][q]; ks.set(tl.k, [...(ks.get(tl.k) || []), tl.it]); pops.push({x: x0 + (q + .5) * cs, y: y0 + (r + .5) * cs, t: .45, e: tl.it.e}); grid[r][q] = null; }
          let pt = 0; const said = []; for (const [k, its] of ks) { const mul = (k === mi ? 2 : 1) * combo; pt += its.length * 20 * mul; said.push(`${[...new Set(its.map(v => v.e))].slice(0, 3).join("")} ${CATS[k].k}${k === mi ? " ⭐×2" : ""}`); }
          c.add(pt); c.toast(`${said.join(" · ")} 팡! +${pt}${combo > 1 ? ` (${combo}콤보)` : ""}`, true);
          for (let q = 0; q < COLS; q++) { let wr = ROWS - 1; for (let r = ROWS - 1; r >= 0; r--) if (grid[r][q]) { const tl = grid[r][q]; if (wr !== r) { tl.oy -= (wr - r); grid[wr][q] = tl; grid[r][q] = null; } wr--; } for (let r = wr, n = 1; r >= 0; r--, n++) { grid[r][q] = mk(R(NC)); grid[r][q].oy = -(wr + 1); } }
          wait = .34; } } }
      scene2(g, "pano-sky", w, h, .08); g.fillStyle = "#0b1230b0"; g.fillRect(0, 0, w, h); g.fillStyle = "#0b1230cc"; roundRect(g, x0 - 8, y0 - 8, cs * COLS + 16, cs * ROWS + 16, 18); g.fill();
      g.save(); g.beginPath(); g.rect(x0 - 8, y0 - 8, cs * COLS + 16, cs * ROWS + 16); g.clip();
      for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) { const tl = grid[r][q]; if (!tl) continue; if (tl.oy) tl.oy = Math.min(0, tl.oy + dt * 9); const x = x0 + q * cs, y = y0 + (r + tl.oy) * cs, on = sel && sel[0] === r && sel[1] === q, k = CATS[tl.k].k;
        g.fillStyle = COL[k]; roundRect(g, x + 3, y + 3, cs - 6, cs - 6, cs * .2); g.fill(); g.fillStyle = "#ffffff38"; roundRect(g, x + 3, y + 3, cs - 6, (cs - 6) * .45, cs * .2); g.fill();
        if (tl.k === mi) { g.strokeStyle = "#ffe066"; g.lineWidth = 3; roundRect(g, x + 4, y + 4, cs - 8, cs - 8, cs * .2); g.stroke(); }
        if (on) { g.strokeStyle = "#fff"; g.lineWidth = 5; roundRect(g, x + 2, y + 2, cs - 4, cs - 4, cs * .2); g.stroke(); }
        text(g, tl.it.e, x + cs / 2, y + cs * .43, cs * .46); g.fillStyle = "#0b1230cc"; roundRect(g, x + cs * .14, y + cs * .7, cs * .72, cs * .22, cs * .11); g.fill(); text(g, k, x + cs / 2, y + cs * .82, cs * .16, "#fff"); }
      g.restore();
      for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t -= dt; if (p.t <= 0) { pops.splice(i, 1); continue; } g.globalAlpha = p.t * 2.2; text(g, "💥", p.x, p.y, cs * (1.1 - p.t)); } g.globalAlpha = 1;
      text(g, "같은 갈래 3개를 한 줄로!", w / 2, Math.max(84, TOP.b + 14), 17, "#ffe066");
    }};
  }},
};
