// 기술 파티 2D 미니게임 2차
import {roundRect, avatar, sfx, splash, COLORS, zap} from "./core.js";
import {scene2, topCar, img, quizPop, pic, kid} from "./games2d.js";
import {pick, shuffle, VEH, VCAT, COMM, DATA, HIST, OX, FLOW, MCQ, allowed, topic} from "./qs.js";

const text = (g, t, x, y, size, col = "#fff", w) => { g.fillStyle = col; g.font = `bold ${size}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y, w); };
const R = n => Math.floor(Math.random() * n);

export const G2B = {
  // 🚦 교통 타이쿤: 교차로 3곳의 신호를 관리하고, 번 돈으로 센서 신호·ITS를 사서 자동화
  traffic: {topic: "t", name: "교통 타이쿤", icon: "🚦", view: "2D", bg: "city", how: "교차로 <b>3곳</b>의 신호등을 <b>탭</b>해서 가로·세로 차를 번갈아 보내요. 차가 지나가면 💰! 부딪히거나 오래 기다리면 손해. 💰로 <b>📡 센서 신호</b>(감지→판단→작동 자동 제어)와 <b>🧠 ITS 교통 센터</b>를 사서 도시를 자동으로! 🚨경찰차는 먼저 보내 주세요.", start(c) {
    const sheet = img("cars"), Q = [
      {q: "신호등이 차를 감지해 스스로 바뀌는 것은 어떤 원리?", o: ["감지 → 판단 → 작동", "송신 → 전송 → 수신", "자료 → 정보"]},
      {q: "정보 통신으로 교통을 관리하는 시스템은?", o: ["지능형 교통 시스템(ITS)", "증기 기관", "자기 부상"]},
      {q: "긴급 차량(경찰차·구급차)이 오면?", o: ["먼저 지나가게 한다", "끝까지 기다리게 한다", "경적을 울린다"]},
      {q: "버스 도착 시간 안내판은 무엇을 보여 주나?", o: ["정보", "자료", "소음"]},
      {q: "차 위치를 알려 주는 위성 신호는?", o: ["GPS", "블루투스", "적외선"]},
      {q: "교통 카메라가 찍은 차량 수는 정리 전엔?", o: ["자료", "정보", "지식"]},
      {q: "자동차는 어떤 수송 수단?", o: ["육상", "해상", "항공"]},
      {q: "하이패스 단말기는 어떤 통신?", o: ["무선", "유선", "우편"]}].filter(q => topic() !== "t" || !/정보|자료|통신|GPS|무선/.test(q.q + q.o[0]));
    if (topic() === "t") Q.push(...MCQ.map(q => ({q: q.q, o: q.opts}))); /* 수송만 하는 학년: 통신 문제는 빼고 수송 문제로 채운다 */
    const X = [.2, .5, .8], sig = X.map(() => ({g: "h", cool: 0, auto: false})); let cars = [], sh = .5, sv = X.map(() => 1 + Math.random()), money = 0, happy = 100, its = false, qT = 12, quiz = null, el = 0, shopCan = -1;
    const geo = () => { const w = c.W(), h = c.H(), L = Math.max(26, Math.min(40, h * .05)); return {w, h, L, cy: h * .5, xs: X.map(x => x * w), v: Math.max(80, w * .11), cw: L * 1.5}; };
    const earn = n => { money += n; if (n > 0) c.add(n); };
    const shop = () => { const auto = sig.filter(s => s.auto).length; shopCan = -1; c.ui.innerHTML = `<div class="tyshop"><span>💰으로 사기 ▶</span><button type="button" data-buy="s" ${auto >= 3 || its ? "disabled" : ""}>📡 ${Math.min(3, auto + 1)}번 교차로 자동화 <b>💰150</b><small>${auto >= 3 || its ? "모두 자동" : "센서가 알아서 신호를 바꿔요"}</small></button><button type="button" data-buy="i" ${its ? "disabled" : ""}>🧠 ITS 교통 센터 <b>💰400</b><small>${its ? "운영 중 · 수입 ×2" : "3곳 전부 자동 + 수입 2배"}</small></button></div>${quiz ? `<div class="tyquiz"><p>📋 보너스 문제 — 맞히면 💰+80</p><b>${quiz.q}</b>${quiz.opts.map((o, i) => `<button type="button" data-qa="${i}">${o}</button>`).join("")}</div>` : ""}`;
      c.ui.querySelectorAll("[data-buy]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); const k = b.dataset.buy;
        if (k === "s") { if (money < 150) return c.toast("💰이 모자라요 (150)", false); const s = sig.find(s => !s.auto); if (!s) return; money -= 150; s.auto = true; c.toast("📡 센서가 차를 감지 → 판단 → 신호 작동! (자동 제어)", true); }
        if (k === "i") { if (money < 400) return c.toast("💰이 모자라요 (400)", false); money -= 400; its = true; sig.forEach(s => s.auto = true); c.toast("🧠 ITS: 정보 통신으로 도시 교통을 한 번에 관리!", true); }
        shop(); });
      c.ui.querySelectorAll("[data-qa]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); const ok = quiz.opts[+b.dataset.qa] === quiz.a; if (ok) { earn(80); c.toast("📋 정답! 💰+80", true); } else c.toast(`정답: ${quiz.a}`, false); quiz = null; qT = 14; shop(); }); };
    shop();
    c.on(window, "pointerdown", e => { if (e.target.closest("button")) return; const G = geo(); let k = 0; G.xs.forEach((x, i) => { if (Math.abs(e.clientX - x) < Math.abs(e.clientX - G.xs[k])) k = i; }); const s = sig[k]; if (s.cool > 0) return; s.g = s.g === "h" ? "v" : "h"; s.cool = .25; });
    const drawCar = (g, x, y, ang, k, cw) => { if (sheet.complete && sheet.naturalWidth) { g.save(); g.translate(x, y); g.rotate(ang); g.drawImage(sheet, k * 200, 0, 200, 125, -cw / 2, -cw * .31, cw, cw * .62); g.restore(); } else topCar(g, x, y, ang, ["#ff5b5b", "#4d8dff", "#ffd93d", "#6bdc5a", "#fff", "#ff8a1f"][k], cw / 44); };
    return {update(dt, t) {
      const G = geo(), g = c.g, {w, h, L, cy, xs, v, cw} = G; el += dt;
      // 차 만들기 (가로 큰길 1줄 + 교차로마다 세로 1줄)
      sh -= dt; if (sh <= 0) { sh = .9 + Math.random() * .7; if (!cars.some(k => k.d === "h" && k.p < cw * 1.2)) cars.push({d: "h", p: -cw, k: Math.random() < .12 ? 4 : Math.random() < .15 ? 5 : R(4), wait: 0}); }
      sv.forEach((s, i) => { sv[i] -= dt; if (sv[i] <= 0) { sv[i] = 1.8 + Math.random() * 1.6; if (!cars.some(k => k.d === "v" && k.i === i && k.p < cw * 1.2)) cars.push({d: "v", i, p: -cw, k: Math.random() < .12 ? 4 : Math.random() < .15 ? 5 : R(4), wait: 0}); } });
      // 센서 자동 신호: 기다리는 차가 많은 쪽으로
      sig.forEach((s, i) => { s.cool -= dt; if (!s.auto || s.cool > 0) return; const near = d => cars.filter(k => k.d === d && (d === "h" ? k.p < xs[i] - L && k.p > xs[i] - L - cw * 4 : k.i === i && k.p < cy - L && k.p > cy - L - cw * 4));
        const inside = cars.some(k => (k.d === "h" && Math.abs(k.p - xs[i]) < L + cw / 2) || (k.d === "v" && k.i === i && Math.abs(k.p - cy) < L + cw / 2)); if (inside) return;
        const nh = near("h"), nv = near("v"), em = d => (d === "h" ? nh : nv).some(k => k.k === 4); const want = em("h") ? "h" : em("v") ? "v" : nh.length > nv.length + 1 ? "h" : nv.length > nh.length + 1 ? "v" : s.g; if (want !== s.g) { s.g = want; s.cool = 1.2; } });
      // 움직이기
      for (const k of cars) { const head = k.p + cw / 2; let stop = false;
        if (k.d === "h") { for (let i = 0; i < 3; i++) if (sig[i].g === "v" && head > xs[i] - L - 14 && head < xs[i] - L + 2) stop = true; if (cars.some(o => o !== k && o.d === "h" && o.p > k.p && o.p - k.p < cw * 1.25)) stop = true; }
        else { if (sig[k.i].g === "h" && head > cy - L - 14 && head < cy - L + 2) stop = true; if (cars.some(o => o !== k && o.d === "v" && o.i === k.i && o.p > k.p && o.p - k.p < cw * 1.25)) stop = true; }
        if (stop) { k.wait += dt; if (k.wait > 7 && !k.honk) { k.honk = 1; happy = Math.max(0, happy - 6); earn(-10); c.toast(k.k === 4 ? "🚨 경찰차가 막혔어요! 먼저 보내 주세요" : "빵빵! 너무 오래 기다려요 😠", false); } }
        else k.p += v * dt * (k.k === 5 ? .8 : 1); }
      // 부딪힘
      for (let i = 0; i < 3; i++) { const a = cars.filter(k => k.d === "h" && Math.abs(k.p - xs[i]) < L * .8), b = cars.filter(k => k.d === "v" && k.i === i && Math.abs(k.p - cy) < L * .8);
        if (a.length && b.length) { earn(-40); happy = Math.max(0, happy - 12); c.toast(`💥 ${i + 1}번 교차로 사고! 신호를 바꿔요`, false); cars = cars.filter(k => !a.includes(k) && !b.includes(k)); } }
      cars = cars.filter(k => { const end = k.d === "h" ? w + cw : h + cw; if (k.p > end) { const base = k.k === 5 ? 25 : k.k === 4 ? (k.wait < 1 ? 30 : 5) : 10; earn(Math.round(base * (its ? 2 : 1))); happy = Math.min(100, happy + .6); return false; } return true; });
      qT -= dt; if (qT <= 0 && !quiz) { const q = pick(Q); quiz = {q: q.q, a: q.o[0], opts: shuffle(q.o)}; shop(); }
      // 그리기
      scene2(g, "city", w, h); g.fillStyle = "#3b3f4a"; g.fillRect(0, cy - L, w, 2 * L); for (const x of xs) g.fillRect(x - L, 0, 2 * L, h);
      g.fillStyle = "#ffd93d"; for (let x = 0; x < w; x += 36) if (!xs.some(ix => Math.abs(x + 9 - ix) < L + 10)) g.fillRect(x, cy - 1.5, 18, 3);
      g.fillStyle = "#fff"; xs.forEach(x => { for (let j = 0; j < 5; j++) { g.fillRect(x - L - 16, cy - L + 6 + j * (2 * L - 8) / 5, 10, (2 * L - 8) / 5 - 4); g.fillRect(x - L + 6 + j * (2 * L - 8) / 5, cy - L - 16, (2 * L - 8) / 5 - 4, 10); } });
      // 신호: 교차로 한가운데 큰 버튼(지금 가는 방향 화살표) + 멈춤선 색(초록 = 가는 쪽, 빨강 = 멈추는 쪽)
      sig.forEach((s, i) => { const x = xs[i], hgo = s.g === "h", r = L * .78, pulse = s.auto ? 0 : (Math.sin(t / 220) + 1) / 2;
        g.fillStyle = hgo ? "#4fe36b" : "#ff4655"; g.fillRect(x - L - 7, cy, 6, L); g.fillStyle = hgo ? "#ff4655" : "#4fe36b"; g.fillRect(x - L, cy - L - 7, L, 6);
        if (!s.auto) { g.strokeStyle = `rgba(255,255,255,${.25 + pulse * .5})`; g.lineWidth = 4; g.beginPath(); g.arc(x, cy, r + 5 + pulse * 6, 0, 7); g.stroke(); }
        g.fillStyle = s.auto ? "#2a6fd6ee" : "#12a150ee"; g.beginPath(); g.arc(x, cy, r, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke();
        g.save(); g.translate(x, cy); if (!hgo) g.rotate(Math.PI / 2); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(-r * .6, -r * .16); g.lineTo(r * .1, -r * .16); g.lineTo(r * .1, -r * .46); g.lineTo(r * .66, 0); g.lineTo(r * .1, r * .46); g.lineTo(r * .1, r * .16); g.lineTo(-r * .6, r * .16); g.closePath(); g.fill(); g.restore();
        const tw = Math.min(150, w * .26); g.fillStyle = "#000c"; roundRect(g, x + L + 6, cy - L - 34, tw, 28, 10); g.fill(); text(g, s.auto ? `📡 ${i + 1}번 자동` : `👆 ${i + 1}번 · ${hgo ? "가로 ➡" : "세로 ⬇"} 통행`, x + L + 6 + tw / 2, cy - L - 20, 13, "#fff", tw - 8); });
      for (const k of cars) { if (k.d === "h") drawCar(g, k.p, cy + L * .45, 0, k.k, cw); else drawCar(g, xs[k.i] - L * .45, k.p, Math.PI / 2, k.k, cw); if (k.k === 4 && Math.floor(t / 200) % 2) { g.fillStyle = "#ff2a2a88"; g.beginPath(); g.arc(k.d === "h" ? k.p : xs[k.i] - L * .45, k.d === "h" ? cy + L * .45 : k.p, cw * .45, 0, 7); g.fill(); } }
      g.fillStyle = "#000b"; roundRect(g, 10, 54, 230, 64, 14); g.fill(); g.textAlign = "left"; g.font = "bold 22px sans-serif"; g.fillStyle = "#ffd93d"; g.fillText(`💰 ${money}`, 24, 76); g.fillStyle = happy > 60 ? "#5cffb0" : happy > 30 ? "#ffd93d" : "#ff6b6b"; g.fillText(`${happy > 60 ? "😊" : happy > 30 ? "😐" : "😠"} 만족도 ${Math.round(happy)}%`, 24, 104);
      c.banner?.(its ? "🧠 ITS 운영 중 — 수입 2배!" : "👆 교차로 버튼을 눌러 가로·세로 차를 번갈아!");
      const can = (money >= 150) + 2 * (money >= 400); if (can !== shopCan) { shopCan = can; c.ui.querySelectorAll("[data-buy]").forEach(b => b.classList.toggle("can", money >= (b.dataset.buy === "s" ? 150 : 400))); }
    }};
  }},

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
    const geo = () => { const w = c.W(), h = c.H(), s = Math.min(w * .62, h * .66) / N; return {w, h, s, x0: (w - s * N) / 2, y0: h * .2}; };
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
      const sy = y0 + (sr + .5) * s; arm(x0 - s * .55, sy, x0, sy, true); pic(g, "telco", x0 - s * .95, sy - s * .1, s * 1.15) || text(g, "🏢", x0 - s * .8, sy, s * .6);
      homes.forEach((hr, k) => { const hy = y0 + (hr + .5) * s; arm(x0 + N * s, hy, x0 + N * s + s * .5, hy, on[k]); pic(g, on[k] ? "house1" : "house0", x0 + N * s + s * .95, hy - s * .05, s * .9) || text(g, "🏠", x0 + N * s + s * .8, hy, s * .6); if (on[k]) text(g, "📶", x0 + N * s + s * .95, hy - s * .55, s * .26); });
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = x0 + j * s, y = y0 + i * s, cx = x + s / 2, cy = y + s / 2, live = seen.has(i + "," + j), m = cur(i, j), n = [0, 1, 2, 3].filter(d => m >> d & 1);
        g.fillStyle = live ? "#14304a" : "#16203a"; roundRect(g, x + 2, y + 2, s - 4, s - 4, 10); g.fill(); g.strokeStyle = live ? "#2ee6ff66" : "#ffffff14"; g.lineWidth = 2; g.stroke();
        for (const d of n) arm(cx, cy, cx + D[d][1] * s / 2, cy + D[d][0] * s / 2, live);
        if (n.length > 2) { if (!pic(g, "cabinet", cx, cy, s * .46)) { g.fillStyle = "#9aa4b8"; g.fillRect(cx - s * .14, cy - s * .14, s * .28, s * .28); } } // 갈림 = 분배기
        if (live) for (const d of n) { const k = (t / 500 + (i + j) * .3) % 1; g.fillStyle = "#fff"; g.beginPath(); g.arc(cx + D[d][1] * s / 2 * k, cy + D[d][0] * s / 2 * k, s * .035, 0, 7); g.fill(); } } // 빛 알갱이가 흐른다
      const nOn = on.filter(Boolean).length; g.fillStyle = "#000b"; roundRect(g, 10, 54, 250, 36, 12); g.fill(); text(g, `🏠 ${nOn}/${homes.length}집 · 동네 ${lvl + 1} · ⚡ ${speedUp >= 10 ? "10Gbps" : speedUp + "00Mbps"}`, 135, 72, 15, "#7cf0ff");
      if (flash) { g.fillStyle = `rgba(124,240,255,${Math.min(.35, flash * .3)})`; g.fillRect(0, 0, w, h); }
    }};
  }},

  // 📨 패킷 배달: 넓은 인터넷 망에서 라우터마다 문제의 정답 쪽 길로 패킷을 보낸다
  packet: {topic: "c", name: "패킷 배달 대작전", icon: "📨", view: "2D", bg: "key", how: "편지(📨)는 <b>패킷</b>이 되어 라우터를 거쳐 목적지 컴퓨터(🖥️)로 가요. 라우터마다 <b>문제</b>가 나오면 길 위의 <b>정답 쪽 라우터를 탭</b>! 정답 길은 목적지로 가까워지고, 틀리면 패킷이 헤매요.", start(c) {
    const BANK = [
      {q: "정보를 작게 나눈 조각은?", o: ["패킷", "택배", "엽서"]}, {q: "패킷이 갈 길을 골라 주는 장치는?", o: ["라우터", "스피커", "프린터"]},
      {q: "인터넷에서 컴퓨터의 주소는?", o: ["IP 주소", "우편 번호", "전화번호부"]}, {q: "정보를 보내는 단계는?", o: ["송신", "수신", "저장"]},
      {q: "정보를 받는 단계는?", o: ["수신", "송신", "전송"]}, {q: "송신과 수신 사이 단계는?", o: ["전송", "저장", "출력"]},
      {q: "빛으로 패킷을 보내는 선은?", o: ["광케이블", "고무줄", "전깃줄 장식"]}, {q: "선 없이 패킷을 보내는 것은?", o: ["와이파이", "랜선", "광케이블"]},
      {q: "전 세계 컴퓨터를 잇는 망은?", o: ["인터넷", "도서관", "지하철"]}, {q: "나라 사이 바다 밑으로 잇는 선은?", o: ["해저 케이블", "빨랫줄", "전화 코드"]},
      {q: "패킷이 목적지에 모이면?", o: ["다시 합쳐 원래 정보", "모두 버린다", "소리로 바뀐다"]}, {q: "길이 막히면 라우터는?", o: ["다른 길로 보낸다", "멈춘다", "패킷을 지운다"]},
      {q: "멀리 떨어진 곳에 정보를 보내는 기술은?", o: ["통신", "조리", "재봉"]}, {q: "목적에 맞게 정리된 것은?", o: ["정보", "자료", "잡음"]},
      {q: "무선 통신에 쓰이는 것은?", o: ["전파", "랜선", "동축 케이블"]}, {q: "통신 위성은 어디에?", o: ["우주(지구 둘레)", "바닷속", "땅속"]},
      {q: "이메일을 보내는 쪽은?", o: ["송신자", "수신자", "라우터"]}, {q: "휴대폰으로 사진을 받는 것은?", o: ["수신", "송신", "전송"]}];
    const C = 6, Rn = 3; let nodes, edges, adj, cur, goal, trail, q, choices, flash = 0, hops = 0;
    const gen = () => { nodes = []; for (let r = 0; r < Rn; r++) for (let col = 0; col < C; col++) nodes.push({x: .08 + col * .168 + (Math.random() - .5) * .04, y: .32 + r * .2 + (Math.random() - .5) * .05, col, r});
      edges = []; const id = (col, r) => r * C + col; for (let r = 0; r < Rn; r++) for (let col = 0; col < C; col++) { if (col < C - 1) edges.push([id(col, r), id(col + 1, r)]); if (r < Rn - 1 && Math.random() < .6) edges.push([id(col, r), id(col, r + 1)]); if (col < C - 1 && r < Rn - 1 && Math.random() < .45) edges.push([id(col, r), id(col + 1, r + 1)]); if (col < C - 1 && r > 0 && Math.random() < .45) edges.push([id(col, r), id(col + 1, r - 1)]); }
      adj = nodes.map((_, i) => edges.filter(e => e.includes(i)).map(e => e[0] === i ? e[1] : e[0])); cur = id(0, R(Rn)); goal = id(C - 1, R(Rn)); trail = [cur]; hops = 0; ask(); };
    const dist = () => { const d = nodes.map(() => 99); d[goal] = 0; const qq = [goal]; while (qq.length) { const u = qq.shift(); for (const v of adj[u]) if (d[v] > d[u] + 1) { d[v] = d[u] + 1; qq.push(v); } } return d; };
    const ask = () => { const d = dist(), nb = shuffle(adj[cur].filter(v => !trail.includes(v) || v === goal)); if (!nb.length) { trail = [cur]; return ask(); }
      const best = nb.reduce((a, v) => d[v] < d[a] ? v : a, nb[0]), others = nb.filter(v => v !== best).slice(0, 2); const Q = pick(BANK); q = Q.q; const wrong = shuffle(Q.o.slice(1));
      choices = [{v: best, t: Q.o[0], ok: true}, ...others.map((v, k) => ({v, t: wrong[k % wrong.length], ok: false}))]; c.banner?.(`📨 ${q}`); };
    gen();
    const P = (i, w, h) => [nodes[i].x * w, nodes[i].y * h];
    c.on(window, "pointerdown", e => { if (flash) return; const w = c.W(), h = c.H(); let hit = null;
      for (const ch of choices) { const [x1, y1] = P(cur, w, h), [x2, y2] = P(ch.v, w, h); if (Math.hypot(x2 - e.clientX, y2 - e.clientY) < 42 || Math.hypot((x1 + x2) / 2 - e.clientX, (y1 + y2) / 2 - e.clientY) < 50) hit = ch; }
      if (!hit) return; hops++; cur = hit.v; trail.push(cur);
      if (hit.ok) { c.add(30); c.toast("✅ 정답 길! 목적지에 가까워졌어요", true); } else { c.add(-10); c.toast(`❌ 정답은 「${choices.find(x => x.ok).t}」 — 패킷이 헤매요`, false); }
      if (cur === goal) { c.add(80); c.toast(`📬 배달 완료! (${hops}번 만에)`, true); flash = .9; } else ask(); });
    return {update(dt, t) {
      const g = c.g, w = c.W(), h = c.H(); if (flash) { flash -= dt; if (flash <= 0) { flash = 0; gen(); } }
      scene2(g, "key", w, h, .5);
      g.lineCap = "round"; for (const [a, b] of edges) { const on = trail.includes(a) && trail.includes(b) && Math.abs(trail.indexOf(a) - trail.indexOf(b)) === 1, [x1, y1] = P(a, w, h), [x2, y2] = P(b, w, h); g.strokeStyle = on ? "#ffd93d" : "#2f5a9a"; g.lineWidth = on ? 8 : 5; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
      // 데이터 흐름 점
      g.fillStyle = "#7cf0ff"; for (let k = 0; k < edges.length; k += 2) { const [a, b] = edges[k], f = ((t / 1600) + k * .37) % 1, [x1, y1] = P(a, w, h), [x2, y2] = P(b, w, h); g.beginPath(); g.arc(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, 3, 0, 7); g.fill(); }
      nodes.forEach((p, i) => { const [x, y] = P(i, w, h); g.fillStyle = i === goal ? "#5cffb0" : i === cur ? "#ffd93d" : "#cfe0ff"; g.strokeStyle = "#7cf0ff"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 26, 0, 7); g.fill(); g.stroke(); if (i === goal || i === cur || !pic(g, "router", x, y - 2, 32)) text(g, i === goal ? "🖥️" : i === cur ? "📨" : "📶", x, y, 20); });
      if (!flash) for (const ch of choices) { const [x1, y1] = P(cur, w, h), [x2, y2] = P(ch.v, w, h), mx = (x1 + x2) / 2, my = (y1 + y2) / 2, tw = Math.min(170, w * .17);
        g.fillStyle = "#fffbe6"; roundRect(g, mx - tw / 2, my - 17, tw, 34, 12); g.fill(); g.strokeStyle = "#ff9f1c"; g.lineWidth = 3; g.stroke(); text(g, ch.t, mx, my, 15, "#222", tw - 10);
        g.strokeStyle = `rgba(255,217,61,${.5 + Math.sin(t / 200) * .4})`; g.lineWidth = 4; g.beginPath(); g.arc(x2, y2, 30, 0, 7); g.stroke(); }
      text(g, `홉 ${hops} · 🖥️ 목적지까지 ${dist()[cur]}칸`, w / 2, h * .92, 18, "#bff1ff");
    }};
  }},

  // 🚲 자전거 변속 언덕 레이스: 길에 맞는 기어를 골라 멀리 가기

  // 📜 연표 쌓기: 떨어지는 발명 카드를 연표 칸에
  tower: {topic: "c", name: "통신탑 쌓기", icon: "🗼", view: "2D", bg: "city", how: "크레인에 매달린 <b>철탑 조각</b>이 좌우로 흔들려요. 탑 바로 위에 왔을 때 <b>화면을 탭</b>해서 떨어뜨려요! 딱 맞게 쌓을수록 점수가 커요. 통신탑은 <b>높을수록 전파가 멀리</b> 가요. 중간에 나오는 퀴즈도 맞혀 보세요.", start(c) {
    let stack = [0], sw = 0, dir = 1, drop = null, streak = 0, camY = 0, miss = 0, fx = [];
    const fire = () => { if (!drop) { drop = {x: sw, y: 0, vy: 0}; sfx("tap"); } }; c.on(window, "pointerdown", e => { if (!e.target.closest("button")) fire(); }); c.on(window, "keydown", e => { if (e.code === "Space") fire(); });
    const quiz = quizPop(c, 15);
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
      g.fillStyle = "#000b"; roundRect(g, 10, 54, 190, 36, 12); g.fill(); text(g, `🗼 ${n}층 · 📶 전파 ${n * 2}km`, 105, 72, 17, "#ffd93d"); c.banner?.("탑 바로 위에서 탭! 높을수록 전파가 멀리 가요");
    }};
  }},
  land: {name: "땅따먹기", icon: "🗺️", view: "2D", bg: "city", how: "반 친구들과 <b>한 지도</b>에서 땅을 차지해요! <b>칸을 탭</b>하면 문제가 나오고, 맞히면 그 칸이 <b>내 색</b>이 돼요. 친구 땅도 문제를 맞히면 <b>빼앗을 수</b> 있어요. 틀리면 잠깐 쉬어요. 끝났을 때 땅이 많을수록, 오래 지킬수록 점수가 커요!", start(c) {
    // 각자 "내가 차지한 칸 → 차지한 시각"만 보낸다. 같은 칸은 가장 나중에 차지한 사람 것(모두 같은 규칙으로 계산)
    // 지도 크기는 인원에 맞춘다(선생님이 시작할 때 센 학생 수라 모든 기기가 같다): 6명까지 6×4, 16명까지 8×6, 그 이상 10×7
    const [CW, CH] = !c.live ? [8, 6] : c.total <= 6 ? [6, 4] : c.total <= 16 ? [8, 6] : [10, 7], mine = {}, BOTS = ["번개봇", "질주봇", "터보봇", "로켓봇"].map((n, k) => ({uid: "bot" + k, name: n, ava: {c: [0, 3, 6, 7][k]}, rp: {l: {}}, next: 2 + k}));
    let quiz = null, sel = -1, lock = 0, holdT = 0, owner = [], streak = 0;
    // 세로 화면에서는 지도를 눕혀(가로·세로 바꿔) 그린다. 칸 번호는 그대로라 기기마다 같은 칸을 가리킨다
    const geo = () => { const w = c.W(), h = c.H(), tall = h > w, nx = tall ? CH : CW, ny = tall ? CW : CH, s = Math.min(w * .94 / nx, (h * .8) / ny); return {w, h, s, tall, nx, ny, x0: (w - s * nx) / 2, y0: h * .14 + (h * .82 - s * ny) / 2}; };
    const close = () => { quiz?.remove(); quiz = null; sel = -1; };
    const ask = i => { close(); sel = i; const q = pick(MCQ), opts = shuffle([q.opts[0], ...shuffle(q.opts.slice(1)).slice(0, 2)]), o = owner[i], el = document.createElement("div"); el.className = "tyquiz landq";
      el.innerHTML = `<p>${o ? `⚔️ ${o.name}의 땅 빼앗기` : "🚩 빈 땅 차지하기"}</p><b>${q.q}</b>` + opts.map((t, k) => `<button type="button" data-qa="${k}">${t}</button>`).join(""); c.ui.appendChild(el); quiz = el;
      el.querySelectorAll("[data-qa]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); if (opts[+b.dataset.qa] === q.opts[0]) { streak++; mine["c" + i] = Math.round(c.now() / 100); c.add(30 + (o ? 15 : 0) + Math.min(streak, 5) * 5); c.toast(o ? `⚔️ ${o.name}의 땅을 빼앗았다!` : "🚩 내 땅!", true); sfx("take"); c.send({l: {...mine}}); } else { streak = 0; lock = 2; c.toast(`정답: ${q.opts[0]} — 2초 쉬어요`, false); } close(); }); };
    c.on(window, "pointerdown", e => { if (e.target.closest?.("button, .tyquiz")) return; if (lock > 0) return; const {s, x0, y0, tall, nx, ny} = geo(), gx = Math.floor((e.clientX - x0) / s), gy = Math.floor((e.clientY - y0) / s); if (gy < 0 || gy >= ny || gx < 0 || gx >= nx) return close(); const k = tall ? gx * CW + gy : gy * CW + gx; if (owner[k]?.me) return c.toast("이미 내 땅이에요", true); sfx("tap"); ask(k); });
    return {update(dt, t) {
      lock = Math.max(0, lock - dt); const g = c.g, {w, h, s, x0, y0, tall, nx, ny} = geo();
      // 연습·미리 해보기에서는 봇이 가끔 땅을 차지한다(진짜 파티에서는 친구들만)
      let ps = c.peers ? c.peers() : []; if (!c.live) { for (const b of BOTS) if ((b.next -= dt) <= 0) { b.next = 2.5 + Math.random() * 3; b.rp.l["c" + R(CW * CH)] = Math.round(c.now() / 100); } ps = BOTS; }
      owner = []; const put = (p, me) => { for (const k in (p.rp?.l || {})) { const i = +k.slice(1), tm = p.rp.l[k]; if (i >= 0 && i < CW * CH && (!owner[i] || tm > owner[i].t || (tm === owner[i].t && p.uid > owner[i].uid))) owner[i] = {t: tm, uid: p.uid, name: p.name, ava: p.ava || {}, me}; } };
      ps.forEach(p => put(p, false)); put({uid: "~me", name: "나", ava: c.ava, rp: {l: mine}}, true);
      for (const k in mine) if (!owner[+k.slice(1)]?.me) delete mine[k]; // 빼앗긴 칸은 내 목록에서 지운다
      const cnt = {}; owner.forEach(o => { if (o) (cnt[o.uid] ||= {n: 0, name: o.name}).n++; }); const myN = cnt["~me"]?.n || 0, top = Object.values(cnt).sort((a, b) => b.n - a.n)[0];
      holdT += dt; if (holdT >= 3) { holdT = 0; if (myN) c.add(myN * 2); c.send({l: {...mine}}); } // 지키고 있는 땅 보너스
      scene2(g, "aerial", w, h, .35);
      for (let i = 0; i < CH; i++) for (let j = 0; j < CW; j++) { const k = i * CW + j, o = owner[k], x = x0 + (tall ? i : j) * s, y = y0 + (tall ? j : i) * s;
        g.fillStyle = o ? COLORS[(o.ava.c || 0) % COLORS.length] + (o.me ? "ee" : "b0") : "#ffffff38"; roundRect(g, x + 2, y + 2, s - 4, s - 4, 8); g.fill();
        g.strokeStyle = o?.me ? "#ffd93d" : k === sel ? "#fff" : "#ffffff66"; g.lineWidth = o?.me || k === sel ? 4 : 1.5; g.stroke();
        if (k === sel) { g.fillStyle = `rgba(255,255,255,${.25 + Math.sin(t / 120) * .2})`; g.fill(); }
        if (o) { if (!o.me || s < 46) text(g, o.me ? "나" : o.name.slice(0, 3), x + s / 2, y + s / 2, Math.min(15, s / 4), "#111", s - 8); else { kid(g, x + s / 2, y + s * .46, s * .62, c.ava); } } }
      if (lock > 0) { g.fillStyle = "#000a"; g.fillRect(x0, y0, s * nx, s * ny); text(g, `⏳ ${lock.toFixed(1)}초`, w / 2, y0 + s * ny / 2, 40, "#fff"); }
      g.fillStyle = "#000b"; roundRect(g, 10, 54, 260, 36, 12); g.fill(); text(g, `🚩 내 땅 ${myN}칸` + (top ? ` · 👑 ${top.name} ${top.n}칸` : ""), 140, 72, 15, "#ffd93d", 244); c.banner?.(quiz ? "문제를 맞혀 땅을 차지해요!" : "칸을 탭! 친구 땅도 빼앗을 수 있어요");
    }};
  }},
  orbit: {topic: "c", name: "인공위성 발사 센터", icon: "🛰️", view: "2D", bg: "space", how: "임무에 맞는 <b>궤도</b>에 위성을 올려요! <b>발사 버튼을 누르고 있으면</b> 출력이 오르내려요. 임무 카드의 <b>색 칸</b>에 왔을 때 손을 떼면 발사! 낮은 궤도는 지구 사진, 중간 궤도는 GPS, 높은 정지 궤도는 방송·기상 위성이 써요. <b>우주 쓰레기</b>가 지나갈 때는 기다려요.", start(c) {
    const ORB = [{n: "낮은 궤도", col: "#5cffb0", z: [.14, .36], fact: "낮은 궤도는 지구와 가까워 사진이 또렷해요"}, {n: "중간 궤도", col: "#ffd93d", z: [.42, .64], fact: "GPS 위성 여러 대가 중간 궤도에서 위치를 알려 줘요"}, {n: "정지 궤도", col: "#ff7ad9", z: [.7, .92], fact: "정지 궤도 위성은 지구와 같이 돌아 늘 같은 하늘에 있어요"}];
    const JOBS = shuffle([{t: "🗺 지도 사진 위성", o: 0}, {t: "🌐 저궤도 인터넷 위성", o: 0}, {t: "🧭 GPS 위치 위성", o: 1}, {t: "🚗 내비게이션 위성", o: 1}, {t: "📺 방송 위성", o: 2}, {t: "🌦 기상 위성", o: 2}, {t: "📞 통신 위성", o: 2}]);
    let ji = 0, hold = false, pw = 0, dir = 1, rk = null, sats = [], streak = 0, boom = 0; const junk = [0, 1, 2].map(o => ({o, a: Math.random() * 2 - 1, v: (.25 + Math.random() * .2) * (o % 2 ? -1 : 1)}));
    const fire = () => { if (!hold || rk) return; hold = false; const o = ORB.findIndex(b => pw >= b.z[0] && pw <= b.z[1]); if (o < 0) { streak = 0; c.add(-10); c.toast(pw < ORB[0].z[0] ? "출력 부족! 궤도에 못 올라갔어요" : "색 칸 밖이에요 — 다시!", false); pw = 0; return; } rk = {o, k: 0}; zap(true); };
    c.ui.innerHTML = `<button type="button" class="mbtn" data-fire>🚀 누르고 있기</button>`; const btn = c.ui.firstChild; btn.style.cssText = "left:auto;right:18px;transform:none"; // 발사대를 가리지 않게 오른쪽 아래로
    btn.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); if (!rk) { hold = true; pw = 0; dir = 1; btn.classList.add("on"); } }); c.on(window, "pointerup", () => { btn.classList.remove("on"); fire(); });
    c.on(window, "keydown", e => { if (e.code === "Space" && !hold && !rk) { hold = true; pw = 0; dir = 1; } }); c.on(window, "keyup", e => { if (e.code === "Space") fire(); });
    return {update(dt, t) {
      const g = c.g, w = c.W(), h = c.H(), job = JOBS[ji % JOBS.length], ER = Math.max(w, h) * .55, ex = w / 2, ey = h * .78 + ER, top = h * .78, R3 = [.16, .32, .48].map(k => ER + h * k), sp = .9 + Math.min(streak, 5) * .12;
      if (hold) { pw += dir * dt * sp; if (pw >= 1) { pw = 1; dir = -1; } if (pw <= 0) { pw = 0; dir = 1; } }
      scene2(g, "nebula", w, h, .25);
      // 궤도 3개(지구 둘레의 원호) + 이름
      R3.forEach((r, i) => { g.strokeStyle = ORB[i].col + (job.o === i ? "ff" : "66"); g.lineWidth = job.o === i ? 5 : 2; g.setLineDash(job.o === i ? [] : [10, 10]); g.beginPath(); g.arc(ex, ey, r, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); g.setLineDash([]); text(g, ORB[i].n, Math.min(w - 60, ex + w * .36), ey - Math.sqrt(Math.max(0, r * r - (w * .36) ** 2)) - 14, 14, ORB[i].col); });
      const at = (r, a) => [ex + Math.sin(a * .5) * r, ey - Math.cos(a * .5) * r]; // a: -1(왼쪽)~1(오른쪽)
      sats.forEach(s => { s.a += s.v * dt; if (s.a > 1.2) s.a = -1.2; const [x, y] = at(R3[s.o], s.a); pic(g, "satellite", x, y, h * .06) || text(g, "🛰️", x, y, 26); });
      junk.forEach(j => { j.a += j.v * dt; if (Math.abs(j.a) > 1.2) j.a = -Math.sign(j.a) * 1.2; const [x, y] = at(R3[j.o], j.a); g.save(); g.translate(x, y); g.rotate(t / 400); pic(g, "asteroid", 0, 0, h * .06) || text(g, "🪨", 0, 0, 26); g.restore(); if (Math.abs(j.a) < .16) { g.strokeStyle = "#ff5b5b"; g.lineWidth = 2; g.beginPath(); g.arc(x, y, h * .045, 0, 7); g.stroke(); } });
      const eim = img("earth"); if (eim.complete && eim.naturalWidth) g.drawImage(eim, ex - ER, ey - ER, ER * 2, ER * 2); else { g.fillStyle = "#2a6fd6"; g.beginPath(); g.arc(ex, ey, ER, 0, 7); g.fill(); }
      // 로켓: 발사대에서 곧장 위로. 지나가는 궤도에 쓰레기가 바로 위에 있으면 충돌
      if (rk) { const targetY = top - (R3[rk.o] - ER), y0 = top, prev = y0 + (targetY - y0) * rk.k; rk.k = Math.min(1, rk.k + dt * 1.5); const y = y0 + (targetY - y0) * rk.k;
        for (const j of junk) { const jy = top - (R3[j.o] - ER); if (j.o <= rk.o && prev > jy && y <= jy + 1 && Math.abs(j.a) < .16 && !(j.o === rk.o && false)) { boom = .6; rk = null; streak = 0; c.add(-25); c.toast("💥 우주 쓰레기와 충돌! 지나간 뒤에 쏴요", false); sfx("bad"); pw = 0; break; } }
        if (rk) { g.save(); g.translate(ex, y); g.rotate(-Math.PI / 2); pic(g, "rocket", 0, 0, h * .035) || text(g, "🚀", 0, 0, 30); g.restore();
          if (rk.k >= 1) { const ok = rk.o === job.o; if (ok) { streak++; sats.push({o: rk.o, a: 0, v: .2 + rk.o * .05}); if (sats.length > 9) sats.shift(); c.add(110 + streak * 15); c.toast(`🛰️ ${ORB[rk.o].n} 안착! ${ORB[rk.o].fact}`, true); sfx("win"); ji++; } else { streak = 0; c.add(-20); c.toast(`❌ ${job.t.slice(2)}은 ${ORB[job.o].n}에 올려야 해요`, false); } rk = null; pw = 0; } } }
      else { g.save(); g.translate(ex, top - h * .03); g.rotate(-Math.PI / 2); pic(g, "rocket", 0, 0, h * .035); g.restore(); }
      if (boom > 0) { boom -= dt; g.fillStyle = `rgba(255,160,60,${boom})`; g.beginPath(); g.arc(ex, top - h * .2, 60 * (1 - boom), 0, 7); g.fill(); }
      // 출력 막대: 궤도 색 칸 3개 + 바늘
      const gx = Math.max(16, w * .06), gy = h * .2, gh = h * .52, gw = 34; g.fillStyle = "#000c"; roundRect(g, gx - 6, gy - 6, gw + 12, gh + 12, 10); g.fill(); ORB.forEach((b, i) => { g.globalAlpha = job.o === i ? 1 : .35; g.fillStyle = b.col; g.fillRect(gx, gy + gh * (1 - b.z[1]), gw, gh * (b.z[1] - b.z[0])); g.globalAlpha = 1; });
      const ny = gy + gh * (1 - pw); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(gx + gw + 16, ny - 9); g.lineTo(gx + gw, ny); g.lineTo(gx + gw + 16, ny + 9); g.fill(); g.fillRect(gx, ny - 2, gw, 4); text(g, "출력", gx + gw / 2, gy - 18, 14, "#fff");
      g.fillStyle = "#0b1230ee"; roundRect(g, w / 2 - Math.min(w * .42, 250), 96, Math.min(w * .84, 500), 46, 14); g.fill(); g.strokeStyle = ORB[job.o].col; g.lineWidth = 3; g.stroke(); text(g, `${job.t} → ${ORB[job.o].n}`, w / 2, 119, 19, ORB[job.o].col, Math.min(w * .8, 480));
      c.banner?.(rk ? "발사!" : hold ? "색 칸에서 손을 떼요!" : "🚀 버튼을 누르고 있으면 출력이 올라가요");
    }};
  }},
  cross: {name: "길 건너 퀴즈", icon: "🚸", view: "2D", bg: "city", how: "차를 피해 <b>길을 건너</b> 맞은편 <b>정답 건물</b>로 들어가요! <b>◀ ▲ ▼ ▶</b> 버튼(또는 방향키·화면 밀기)으로 한 칸씩 움직여요. 차에 부딪히면 처음으로! 연속으로 맞히면 차가 빨라져요.", start(c) {
    const sheet = img("cars"), COLS = 7, LANES = 4, ROWS = LANES + 2; let q, opts, col = 3, row = 0, px = 3, py = 0, cars = [], streak = 0, stun = 0, hop = 0;
    const next = () => { q = pick(MCQ); opts = shuffle([q.opts[0], ...shuffle(q.opts.slice(1)).slice(0, 2)]); col = 3; row = 0; c.banner?.(`❓ ${q.q}`); };
    for (let l = 0; l < LANES; l++) for (let k = 0; k < 3; k++) cars.push({l, x: Math.random() * 1.4 - .2, k: R(6), v: (l % 2 ? -1 : 1) * (.16 + l * .035 + Math.random() * .05)});
    const zone = cc => cc <= 1 ? 0 : cc <= 4 ? 1 : 2; // 맨 윗줄: 왼쪽 2칸·가운데 3칸·오른쪽 2칸이 건물 3채
    const move = (dx, dy) => { if (stun > 0) return; const nc = Math.max(0, Math.min(COLS - 1, col + dx)), nr = Math.max(0, Math.min(ROWS - 1, row + dy)); if (nc === col && nr === row) return; col = nc; row = nr; hop = 1; sfx("tap");
      if (row === ROWS - 1) { const ok = opts[zone(col)] === q.opts[0]; streak = ok ? streak + 1 : 0; c.add(ok ? 120 + streak * 20 : -20); c.toast(ok ? (streak > 1 ? `🎉 ${streak}연속 정답!` : "🎉 정답 건물!") : `❌ 정답: ${q.opts[0]}`, ok); sfx(ok ? "ok" : "bad"); stun = .5; setTimeout(next, 450); } };
    c.ui.innerHTML = `<div class="pad3"><button type="button" data-d="-1,0">◀</button><button type="button" data-d="0,1">▲</button><button type="button" data-d="0,-1">▼</button><button type="button" data-d="1,0">▶</button></div>`;
    c.ui.querySelectorAll("[data-d]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); const [dx, dy] = b.dataset.d.split(",").map(Number); move(dx, dy); });
    let s0 = null; c.on(window, "pointerdown", e => { if (!e.target.closest("button")) s0 = [e.clientX, e.clientY]; });
    c.on(window, "pointerup", e => { if (!s0) return; const dx = e.clientX - s0[0], dy = e.clientY - s0[1]; s0 = null; if (Math.hypot(dx, dy) < 24) return move(0, 1); Math.abs(dx) > Math.abs(dy) ? move(Math.sign(dx), 0) : move(0, dy < 0 ? 1 : -1); });
    c.on(window, "keydown", e => { const m = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}[e.key]; if (m) move(...m); });
    next();
    return {update(dt, t) {
      const g = c.g, w = c.W(), h = c.H(), y0 = h * .14, rh = (h * .8 - y0) / ROWS, cw = w / COLS, Y = r => y0 + (ROWS - 1 - r + .5) * rh, X = cc => (cc + .5) * cw, sp = 1 + Math.min(streak, 6) * .14;
      stun = Math.max(0, stun - dt); hop = Math.max(0, hop - dt * 5); px += (col - px) * Math.min(1, dt * 14); py += (row - py) * Math.min(1, dt * 14);
      scene2(g, "city", w, h, .25);
      g.fillStyle = "#7ac36a"; g.fillRect(0, Y(0) - rh / 2, w, rh); g.fillStyle = "#3b3f4a"; g.fillRect(0, Y(LANES) - rh / 2, w, rh * LANES); g.fillStyle = "#c9ced8"; g.fillRect(0, Y(ROWS - 1) - rh / 2, w, rh);
      g.fillStyle = "#ffd93d"; for (let l = 1; l < LANES; l++) for (let x = 0; x < w; x += 44) g.fillRect(x, Y(l) + rh / 2 - 2, 24, 4);
      g.fillStyle = "#fff"; for (let k = 0; k < 6; k++) g.fillRect(X(3) - cw * .45 + k * cw * .16, Y(LANES) - rh / 2, cw * .09, rh * LANES); // 횡단보도 무늬
      // 정답 건물 3채
      [[0, 2], [2, 3], [5, 2]].forEach(([c0, n], j) => { const bx = c0 * cw + 5, bw = n * cw - 10, by = Y(ROWS - 1) - rh / 2; g.fillStyle = ["#ff5b8a", "#4d8dff", "#ffb23d"][j]; roundRect(g, bx, by - rh * .25, bw, rh * 1.2, 14); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke(); text(g, opts[j], bx + bw / 2, by + rh * .32, Math.min(24, bw / 6), "#fff", bw - 12); text(g, "🚪", bx + bw / 2, by + rh * .78, rh * .28); });
      // 차
      const cl = Math.min(rh * 1.25, cw * 1.5); for (const k of cars) { k.x += k.v * sp * dt; if (k.x > 1.25) k.x = -.25; if (k.x < -.25) k.x = 1.25; const cx = k.x * w, cy = Y(k.l + 1);
        if (sheet.complete && sheet.naturalWidth) { g.save(); g.translate(cx, cy); if (k.v < 0) g.scale(-1, 1); g.drawImage(sheet, k.k * 200, 0, 200, 125, -cl / 2, -cl * .31, cl, cl * .62); g.restore(); } else topCar(g, cx, cy, k.v < 0 ? Math.PI : 0, "#ff5b5b", cl / 44);
        if (!stun && row === k.l + 1 && Math.abs(cx - X(px)) < cl * .42 + cw * .12) { stun = .7; c.add(-10); c.toast("🚗 빵! 처음부터 다시", false); sfx("bad"); col = 3; row = 0; streak = 0; } }
      const sz = Math.min(rh * 1.05, cw * .9), ky = Y(py) - Math.sin(hop * Math.PI) * rh * .25; g.fillStyle = "#0004"; g.beginPath(); g.ellipse(X(px), Y(py) + sz * .42, sz * .3, sz * .09, 0, 0, 7); g.fill();
      g.globalAlpha = stun && Math.floor(t / 80) % 2 ? .4 : 1; kid(g, X(px), ky, sz, c.ava); g.globalAlpha = 1;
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
  catch: {name: "미션 바구니 받기", icon: "🧺", view: "2D", bg: "run", how: "바구니를 <b>좌우로 끌어서</b> 미션에 맞는 것만 받아요. 틀린 걸 받으면 점수가 깎여요!", start(c) {
    const ms = shuffle([{q: "🛳️ 해상 수송만!", f: v => v.c === "해상", pool: VEH}, {q: "📶 무선만!", f: v => v.c === "무선", pool: COMM}, {q: "🚗 육상 수송만!", f: v => v.c === "육상", pool: VEH}, {q: "📥 수신 장치만!", f: v => v.c === "수신", pool: FLOW}, {q: "✈️ 항공 수송만!", f: v => v.c === "항공", pool: VEH}, {q: "🔌 유선만!", f: v => v.c === "유선", pool: COMM}].filter(m => allowed(m.pool)));
    let el = 0, bx = .5, items = [], sp = 0, lastM = null;
    c.on(window, "pointermove", e => { if (e.buttons || e.pointerType === "touch") bx = e.clientX / c.W(); }); c.on(window, "pointerdown", e => { bx = e.clientX / c.W(); });
    c.on(window, "keydown", e => { if (e.key === "ArrowLeft") bx -= .08; if (e.key === "ArrowRight") bx += .08; });
    return {update(dt) {
      el += dt; const g = c.g, w = c.W(), h = c.H(), M = ms[Math.floor(el / 15) % ms.length]; if (M !== lastM) { lastM = M; items = []; c.banner?.(M.q); } // 미션이 바뀌면 떨어지던 것은 치운다
      sp -= dt; if (sp <= 0) { sp = .7; const good = Math.random() < .5, it = pick(M.pool.filter(v => M.f(v) === good)); items.push({x: .08 + Math.random() * .84, y: -.05, it, good}); }
      for (const o of items) o.y += dt * .28;
      items = items.filter(o => { if (o.y > .86 && o.y < .95 && Math.abs(o.x - bx) < .1) { c.add(o.good ? 40 : -25); c.toast(o.good ? "+40" : `✖ ${o.it.n}`, o.good); return false; } return o.y < 1.05; });
      scene2(g, "run", w, h);
      for (const o of items) { text(g, o.it.e, o.x * w, o.y * h, 40); text(g, o.it.n, o.x * w, o.y * h + 28, 14, "#123"); }
      if (!pic(g, "basket", bx * w, h * .9, 96)) text(g, "🧺", bx * w, h * .9, 64);
    }};
  }},
};
