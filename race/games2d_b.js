// 기술 파티 2D 미니게임 2차
import {roundRect, avatar} from "./core.js";
import {scene2, topCar, img, quizPop, pic} from "./games2d.js";
import {pick, shuffle, VEH, VCAT, COMM, DATA, HIST, OX, FLOW} from "./qs.js";

const text = (g, t, x, y, size, col = "#fff", w) => { g.fillStyle = col; g.font = `bold ${size}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y, w); };
const R = n => Math.floor(Math.random() * n);

export const G2B = {
  // 🚦 교통 타이쿤: 교차로 3곳의 신호를 관리하고, 번 돈으로 센서 신호·ITS를 사서 자동화
  traffic: {name: "교통 타이쿤", icon: "🚦", view: "2D", bg: "city", how: "교차로 <b>3곳</b>의 신호등을 <b>탭</b>해서 가로·세로 차를 번갈아 보내요. 차가 지나가면 💰! 부딪히거나 오래 기다리면 손해. 💰로 <b>📡 센서 신호</b>(감지→판단→작동 자동 제어)와 <b>🧠 ITS 교통 센터</b>를 사서 도시를 자동으로! 🚨경찰차는 먼저 보내 주세요.", start(c) {
    const sheet = img("cars"), Q = [
      {q: "신호등이 차를 감지해 스스로 바뀌는 것은 어떤 원리?", o: ["감지 → 판단 → 작동", "송신 → 전송 → 수신", "자료 → 정보"]},
      {q: "정보 통신으로 교통을 관리하는 시스템은?", o: ["지능형 교통 시스템(ITS)", "증기 기관", "자기 부상"]},
      {q: "긴급 차량(경찰차·구급차)이 오면?", o: ["먼저 지나가게 한다", "끝까지 기다리게 한다", "경적을 울린다"]},
      {q: "버스 도착 시간 안내판은 무엇을 보여 주나?", o: ["정보", "자료", "소음"]},
      {q: "차 위치를 알려 주는 위성 신호는?", o: ["GPS", "블루투스", "적외선"]},
      {q: "교통 카메라가 찍은 차량 수는 정리 전엔?", o: ["자료", "정보", "지식"]},
      {q: "자동차는 어떤 수송 수단?", o: ["육상", "해상", "항공"]},
      {q: "하이패스 단말기는 어떤 통신?", o: ["무선", "유선", "우편"]}];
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
  fiber: {name: "광케이블 잇기", icon: "💡", view: "2D", bg: "key", how: "케이블 조각을 <b>탭해서 돌려</b> 왼쪽 빛(💡)이 오른쪽 집(🏠)까지 가게 이어요. 이으면 다음 판!", start(c) {
    const O = {"-": [1, 3], L: [0, 1]}, D = [[-1, 0], [0, 1], [1, 0], [0, -1]];
    let N = 4, tiles, rot, sr, er;
    const gen = () => { // 왼→오 무작위 경로를 만들고 섞는다
      tiles = Array.from({length: N}, () => Array(N).fill(null)); rot = Array.from({length: N}, () => Array(N).fill(0)); sr = R(N); let r = sr, cc = 0, prev = 3; const path = [];
      while (cc < N) { const opts = [[r, cc + 1, 1]]; if (r > 0 && !path.some(p => p[0] === r - 1 && p[1] === cc)) opts.push([r - 1, cc, 0]); if (r < N - 1 && !path.some(p => p[0] === r + 1 && p[1] === cc)) opts.push([r + 1, cc, 2]);
        const [nr, nc, dir] = cc === N - 1 && Math.random() < .5 ? [r, N, 1] : pick(opts); path.push([r, cc, prev, dir]); prev = (dir + 2) % 4; r = nr; cc = nc; if (cc >= N) break; }
      er = path[path.length - 1][0];
      for (const [pr, pc, a, b] of path) { const straight = (a + 2) % 4 === b; tiles[pr][pc] = straight ? "-" : "L"; const want = straight ? (a % 2 === 1 ? 0 : 1) : [0, 1, 2, 3].find(k => { const s = O.L.map(d => (d + k) % 4); return s.includes(a) && s.includes(b); }); rot[pr][pc] = (want + 1 + R(3)) % 4; }
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (!tiles[i][j]) { tiles[i][j] = pick(["-", "L"]); rot[i][j] = R(4); }
    };
    const lit = () => { const seen = new Set(), st = [[sr, 0, 3]]; let done = false;
      while (st.length) { const [r, cc, from] = st.pop(), k = r + "," + cc; if (r < 0 || r >= N || cc < 0) continue; if (cc >= N) { if (r === er) done = true; continue; }
        const op = O[tiles[r][cc]].map(d => (d + rot[r][cc]) % 4); if (!op.includes(from) || seen.has(k)) continue; seen.add(k);
        for (const d of op) if (d !== from) st.push([r + D[d][0], cc + D[d][1], (d + 2) % 4]); }
      return {seen, done}; };
    gen(); let flash = 0;
    c.on(window, "pointerdown", e => { const w = c.W(), h = c.H(), s = Math.min(w * .8, h * .62) / N, x0 = (w - s * N) / 2, y0 = h * .25, j = Math.floor((e.clientX - x0) / s), i = Math.floor((e.clientY - y0) / s);
      if (i >= 0 && i < N && j >= 0 && j < N && !flash) { rot[i][j] = (rot[i][j] + 1) % 4; if (lit().done) { c.add(100 + N * 10); c.toast("💡 빛이 집까지!", true); flash = .8; } } });
    const quiz = quizPop(c, 14); return {update(dt) { quiz(dt);
      const g = c.g, w = c.W(), h = c.H(), s = Math.min(w * .8, h * .62) / N, x0 = (w - s * N) / 2, y0 = h * .25, {seen} = lit();
      if (flash) { flash -= dt; if (flash <= 0) { flash = 0; N = Math.min(6, N + (Math.random() < .5 ? 1 : 0)); gen(); } }
      scene2(g, "key", w, h, .5); c.banner?.("빛을 집까지 이어라!");
      text(g, "💡", x0 - s * .45, y0 + (sr + .5) * s, s * .5); text(g, "🏠", x0 + N * s + s * .45, y0 + (er + .5) * s, s * .5);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = x0 + j * s, y = y0 + i * s, on = seen.has(i + "," + j);
        g.fillStyle = "#16233f"; roundRect(g, x + 2, y + 2, s - 4, s - 4, 8); g.fill();
        g.save(); g.translate(x + s / 2, y + s / 2); g.rotate(rot[i][j] * Math.PI / 2); g.strokeStyle = on ? "#7cf0ff" : "#56617a"; g.lineWidth = s * .16; g.lineCap = "round"; g.shadowColor = on ? "#7cf0ff" : "transparent"; g.shadowBlur = on ? 14 : 0; g.beginPath();
        for (const d of O[tiles[i][j]]) { g.moveTo(0, 0); g.lineTo([0, s / 2, 0, -s / 2][d], [-s / 2, 0, s / 2, 0][d]); } g.stroke(); g.restore(); }
    }};
  }},

  // 📨 패킷 배달: 넓은 인터넷 망에서 라우터마다 문제의 정답 쪽 길로 패킷을 보낸다
  packet: {name: "패킷 배달 대작전", icon: "📨", view: "2D", bg: "key", how: "편지(📨)는 <b>패킷</b>이 되어 라우터를 거쳐 목적지 컴퓨터(🖥️)로 가요. 라우터마다 <b>문제</b>가 나오면 길 위의 <b>정답 쪽 라우터를 탭</b>! 정답 길은 목적지로 가까워지고, 틀리면 패킷이 헤매요.", start(c) {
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
  gear: {name: "자전거 기어 레이스", icon: "🚲", view: "2D", bg: "run", how: "친구들과 자전거 경주! <b>길이 바뀔 때마다 맞는 기어</b>를 눌러요 — <b>⛰️ 주황 오르막 = 1단</b>(가벼운 기어, 힘↑), <b>➖ 초록 평지 = 2단</b>, <b>⬇ 파란 내리막 = 3단</b>(무거운 기어, 속도↑). 표지판이 다음 길을 미리 알려 줘요. 기어가 맞으면 쌩쌩 달려 추월!", start(c) {
    // 길: 구간마다 오르막/평지/내리막
    const segs = []; let gx = 0, gy = 0; const addSeg = () => { const k = pick(["up", "flat", "down", "up", "flat", "down"]), len = 380 + Math.random() * 260, sl = k === "up" ? -.32 : k === "down" ? .3 : 0; segs.push({k, x0: gx, x1: gx + len, y0: gy, sl}); gx += len; gy += sl * len; };
    for (let i = 0; i < 6; i++) addSeg(); segs[0].k = "flat"; segs[0].sl = 0; { let y = 0; for (const sg of segs) { sg.y0 = y; y += sg.sl * (sg.x1 - sg.x0); } gy = y; }
    const at = x => { while (gx < x + 2000) addSeg(); const sg = segs.find(sg => x >= sg.x0 && x < sg.x1) || segs[segs.length - 1]; return {sg, y: sg.y0 + sg.sl * (x - sg.x0)}; };
    const IDEAL = {up: 1, flat: 2, down: 3}, NAME = {up: "⛰️ 오르막", flat: "➖ 평지", down: "⛷️ 내리막"};
    let gear = 2, x = 0, v = 120, crank = 0, gave = 0, lastK = "", hintT = 0;
    const KCOL = {up: "#ff8a3d", flat: "#5bbf4f", down: "#4db8ff"}, KICON = {up: "⛰️", flat: "➖", down: "⬇"}, bots = ["번개봇", "질주봇", "터보봇"].map((n, i) => ({n, x: 40 + i * 50, v: 150 + i * 14, ava: {c: i * 4 + 1, h: i + 1}})), mates = new Map(); let rivals = bots;
    c.ui.innerHTML = `<div class="gearbar">${[1, 2, 3].map(n => `<button type="button" data-g="${n}">${n}단<small>${["⛰️ 오르막", "➖ 평지", "⬇ 내리막"][n - 1]}</small></button>`).join("")}</div>`;
    const mark = () => c.ui.querySelectorAll("[data-g]").forEach(b => b.classList.toggle("on", +b.dataset.g === gear));
    c.ui.querySelectorAll("[data-g]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); gear = +b.dataset.g; mark(); }); mark();
    c.on(window, "keydown", e => { if ("123".includes(e.key)) { gear = +e.key; mark(); } });
    const quiz = quizPop(c, 14); return {update(dt, t) { quiz(dt);
      const g = c.g, w = c.W(), h = c.H(), {sg} = at(x), off = Math.abs(gear - IDEAL[sg.k]);
      if (sg.k !== lastK) { lastK = sg.k; c.banner?.(`지금 길: ${NAME[sg.k]} → ${IDEAL[sg.k]}단!`); }
      if (c.live) { c.send({d: Math.round(x), s: Math.round(v), t: c.now()}); // 파티에서는 봇 대신 같은 게임을 하는 친구들
        rivals = c.peers().filter(p => p.rp && p.rp.d != null).map(p => { let r = mates.get(p.uid); if (!r) mates.set(p.uid, r = {n: p.name, ava: p.ava || {}, x: p.rp.d}); const want = p.rp.d + (p.rp.s || 0) * Math.max(0, Math.min(2, (c.now() - (p.rp.t || c.now())) / 1000)); r.x += (want - r.x) * Math.min(1, dt * 4); return r; }); }
      else rivals.forEach(r => { r.x += (r.v + Math.sin(t / 900 + r.v) * 25) * dt; });
      const target = (off === 0 ? 230 : off === 1 ? 130 : 60) + (sg.k === "down" ? 40 : sg.k === "up" ? -30 : 0);
      v += (target - v) * Math.min(1, dt * 1.5); x += v * dt; crank += v * dt / (14 * gear);
      hintT -= dt; if (off === 2 && hintT <= 0) { hintT = 3; c.toast(sg.k === "up" ? "헉헉… 오르막엔 가벼운 1단!" : "다리가 헛돌아요! 3단으로!", false); }
      gave += v * dt; if (gave > 60) { c.add(off === 0 ? 12 : off === 1 ? 6 : 2); gave = 0; }
      // 그리기: 배경 → 언덕 → 자전거
      scene2(g, "run", w, h, .1, (x * .1) % w);
      const sx = w * .3, base = h * .66, Y = xx => base + (at(xx).y - at(x).y);
      g.fillStyle = "#6b4a2e"; g.beginPath(); g.moveTo(0, h); for (let px = 0; px <= w + 20; px += 16) g.lineTo(px, Y(x + px - sx)); g.lineTo(w, h); g.fill();
      for (const s2 of segs) { const a = s2.x0 - x + sx, e2 = s2.x1 - x + sx; if (e2 < -20 || a > w + 20) continue; g.strokeStyle = KCOL[s2.k]; g.lineWidth = 14; g.lineCap = "round"; g.beginPath(); g.moveTo(a, Y(s2.x0) + 4); g.lineTo(e2, Y(s2.x1 - 1) + 4); g.stroke();
        for (let ix = s2.x0 + 60; ix < s2.x1 - 30; ix += 110) { const px = ix - x + sx; if (px > -20 && px < w + 20) text(g, KICON[s2.k], px, Y(ix) + 34, 22); }
        if (a > -40 && a < w + 40 && s2.x0 > 0) { const py = Y(s2.x0); g.fillStyle = "#555"; g.fillRect(a - 3, py - 96, 6, 96); g.fillStyle = KCOL[s2.k]; roundRect(g, a - 58, py - 150, 116, 58, 12); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 4; g.stroke(); text(g, `${KICON[s2.k]} ${IDEAL[s2.k]}단`, a, py - 121, 26, "#fff"); } }
      for (const r of rivals) { const px = r.x - x + sx; if (px < -40 || px > w + 40) continue; const py = Y(r.x); if (pic(g, "biker", px, py - 34, 72)) { avatar(g, px, py - 86, 26, r.ava); text(g, r.n, px, py - 108, 12, "#fff"); continue; } g.strokeStyle = "#222"; g.lineWidth = 4; for (const wx of [-22, 22]) { g.beginPath(); g.arc(px + wx, py - 16, 16, 0, 7); g.stroke(); } g.strokeStyle = "#4d8dff"; g.beginPath(); g.moveTo(px - 22, py - 16); g.lineTo(px, py - 40); g.lineTo(px + 22, py - 16); g.stroke(); avatar(g, px, py - 60, 36, r.ava); text(g, r.n, px, py - 92, 12, "#fff"); }
      const rank = 1 + rivals.filter(r => r.x > x).length; g.fillStyle = "#000b"; roundRect(g, 10, 54, 150, 36, 14); g.fill(); text(g, `🏁 ${rank}등 / ${rivals.length + 1}명`, 85, 72, 20, rank === 1 ? "#ffd93d" : "#fff");
      for (let k = Math.floor((x - sx) / 300); k < (x - sx + w) / 300 + 1; k++) { const px = k * 300 - x + sx; if (px < -40 || px > w + 40) continue; const ty = Y(k * 300); if (pic(g, "tree", px, ty - 44, 96)) continue; g.fillStyle = "#3fae49"; g.beginPath(); g.moveTo(px - 18, ty - 20); g.lineTo(px + 18, ty - 20); g.lineTo(px, ty - 70); g.fill(); g.fillStyle = "#6b4a2e"; g.fillRect(px - 4, ty - 22, 8, 22); }
      const y0 = Y(x), ang = Math.atan(sg.sl), R = 26;
      g.save(); g.translate(sx, y0); g.rotate(ang);
      const bike = pic(g, "biker", 0, -50 + Math.sin(crank * 2) * 1.5, 104); if (!bike) {
      const wheel = (wx) => { g.save(); g.translate(wx, -R); g.strokeStyle = "#222"; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke(); g.rotate(crank * gear); g.lineWidth = 1.5; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(R, 0); g.stroke(); } g.restore(); };
      wheel(-36); wheel(36);
      const rr = [14, 10, 6][gear - 1]; g.fillStyle = "#ffb23d"; g.beginPath(); g.arc(-36, -R, rr, 0, 7); g.fill(); g.fillStyle = "#ff8a1f"; g.beginPath(); g.arc(-4, -R, 12, 0, 7); g.fill();
      g.strokeStyle = "#555"; g.lineWidth = 2; g.beginPath(); g.moveTo(-36, -R - rr); g.lineTo(-4, -R - 12); g.moveTo(-36, -R + rr); g.lineTo(-4, -R + 12); g.stroke();
      g.strokeStyle = "#ff4655"; g.lineWidth = 5; g.beginPath(); g.moveTo(-36, -R); g.lineTo(-4, -R); g.lineTo(-14, -R - 30); g.closePath(); g.moveTo(-4, -R); g.lineTo(24, -R - 30); g.lineTo(-14, -R - 30); g.moveTo(24, -R - 30); g.lineTo(36, -R); g.moveTo(24, -R - 30); g.lineTo(28, -R - 40); g.stroke();
      g.strokeStyle = "#333"; g.lineWidth = 4; const pa = crank * 2; g.beginPath(); g.moveTo(-4 + Math.cos(pa) * 10, -R + Math.sin(pa) * 10); g.lineTo(-4 - Math.cos(pa) * 10, -R - Math.sin(pa) * 10); g.stroke();
            }
      // 뒤 톱니(기어에 따라 크기가 달라진다)
      if (bike) { const rr = [13, 9, 6][gear - 1]; g.strokeStyle = "#ffd93d"; g.lineWidth = 3; g.beginPath(); g.arc(-34, -24, rr, 0, 7); g.stroke(); }
      g.restore();
      if (bike) avatar(g, sx - 60, y0 - 118, 30, c.ava); else
      avatar(g, sx - 6, y0 - 76 + Math.sin(crank * 2) * 2, 52, c.ava);
      text(g, `🚲 ${Math.round(v / 6)} km/h · ${gear}단`, sx, y0 - 120, 18, off === 0 ? "#5cffb0" : off === 1 ? "#ffd93d" : "#ff6b6b");
      g.fillStyle = "#000a"; roundRect(g, w - 190, h * .2, 176, 70, 14); g.fill(); text(g, "앞 톱니 크기 고정", w - 102, h * .2 + 18, 13, "#ccc"); text(g, gear === 1 ? "뒤 톱니 큼 → 힘↑" : gear === 3 ? "뒤 톱니 작음 → 속도↑" : "뒤 톱니 보통", w - 102, h * .2 + 46, 16, "#ffd93d");
    }};
  }},

  // 📜 연표 쌓기: 떨어지는 발명 카드를 연표 칸에
  timeline: {name: "연표 블록 쌓기", icon: "📜", view: "2D", bg: "museum", how: "발명 카드가 떨어져요! 연표에서 <b>알맞은 자리(앞·사이·뒤)를 탭</b>해 끼워 넣어요. 순서가 맞으면 점수!", start(c) {
    let line, card, y;
    const reset = () => { const all = shuffle(HIST); line = [all[0]]; return all.slice(1); };
    let deck = reset(); line.sort((a, b) => a.y - b.y);
    const draw = () => { card = deck.pop(); y = 0; if (!card) { deck = reset(); card = deck.pop(); } render(); };
    const render = () => { c.ui.innerHTML = `<div class="tlrow">${line.map((h, i) => `<button type="button" class="tlgap" data-tg="${i}">＋</button><span class="tlcard">${h.e}<b>${h.n}</b><small>${h.y < 0 ? "아주 옛날" : h.y}</small></span>`).join("")}<button type="button" class="tlgap" data-tg="${line.length}">＋</button></div>`;
      c.ui.querySelectorAll("[data-tg]").forEach(b => b.onclick = () => { const k = +b.dataset.tg, ok = (k === 0 || line[k - 1].y <= card.y) && (k === line.length || line[k].y >= card.y);
        if (ok) { line.splice(k, 0, card); c.add(50); c.toast(`📜 ${card.n} ${card.y < 0 ? "" : card.y + "년"}`, true); if (line.length >= 6) { c.add(80); deck = reset(); } } else { c.add(-15); c.toast(`${card.n}: ${card.y < 0 ? "아주 옛날" : card.y + "년"}`, false); }
        draw(); }); };
    draw();
    return {update(dt) {
      const g = c.g, w = c.W(), h = c.H(); y += dt * .08; if (y > 1) { c.toast("놓쳤다!", false); draw(); }
      scene2(g, "museum", w, h, .15); if (!card) return;
      g.fillStyle = "#fffbe6"; roundRect(g, w / 2 - 110, 90 + y * h * .4, 220, 64, 14); g.fill(); text(g, `${card.e} ${card.n}`, w / 2, 122 + y * h * .4, 24, "#222", 200);
    }};
  }},

  // ⭕ O/X 점프: 문장을 보고 O 발판이나 X 발판으로
  oxjump: {name: "O/X 점프 서바이벌", icon: "⭕", view: "2D", bg: "final", how: "모두 <b>같은 문제</b>를 동시에 풀어요! <b>O 섬이나 X 섬</b>을 탭하면 내 캐릭터가 폴짝 뛰어가요. 친구들이 어느 섬에 모이는지도 보여요. 시간이 끝나면 <b>틀린 섬이 물에 빠져요!</b>", start(c) {
    // 문제와 시간은 서버 시각으로 맞춰서 모든 학생이 같은 문제를 같은 때 본다
    const RT = 6400, FALL = 1400, qOf = r => OX[((r * 7919) % OX.length + OX.length) % OX.length], BOTS = ["번개봇", "질주봇", "터보봇", "로켓봇", "바람봇", "별똥봇", "구름봇", "파도봇"];
    let side = 0, round = -1, judged = false, bots = [], streak = 0; const pos = new Map();
    c.on(window, "pointerdown", e => { if ((c.now() % RT) < RT - FALL) { const s = e.clientX < c.W() / 2 ? "O" : "X"; if (s !== side) sfxHop(); side = s; } });
    const sfxHop = () => {};
    const island = (g, cx, cy, rx, ry, col, dark, ch, glow) => { if (pic(g, "island", cx, cy + rx * .42, rx * 1.12)) { g.globalAlpha = .55; g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, rx * .86, ry * .72, 0, 0, 7); g.fill(); g.globalAlpha = 1; if (glow) { g.strokeStyle = "#fff"; g.lineWidth = 8; g.stroke(); } text(g, ch, cx, cy, ry * 1.5, "#fffc"); return; } g.fillStyle = "#0003"; g.beginPath(); g.ellipse(cx, cy + ry * 1.5, rx * .95, ry * .7, 0, 0, 7); g.fill();
      g.fillStyle = dark; g.beginPath(); g.ellipse(cx, cy + ry * .55, rx, ry, 0, 0, Math.PI); g.lineTo(cx - rx, cy); g.lineTo(cx + rx, cy); g.fill(); g.fillRect(cx - rx, cy, rx * 2, ry * .55);
      g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill(); if (glow) { g.strokeStyle = "#fff"; g.lineWidth = 8; g.stroke(); }
      g.save(); g.globalAlpha = .35; text(g, ch, cx, cy + ry * .05, ry * 1.7, "#fff"); g.restore(); };
    return {update(dt, t) {
      const g = c.g, w = c.W(), h = c.H(), now = c.now(), r = Math.floor(now / RT), ph = now % RT, q = qOf(r), falling = ph >= RT - FALL, k = falling ? (ph - (RT - FALL)) / FALL : 0;
      if (r !== round) { round = r; side = 0; judged = false; c.banner?.(`⭕❌ ${q.q}`); bots = BOTS.map((n, i) => ({key: "b" + i, name: n, ava: {c: (i * 3 + 1) % 12, h: i % 4}, at: .4 + Math.random() * 3.6, s: Math.random() < .65 ? q.a : q.a === "O" ? "X" : "O"})); }
      if (falling && !judged) { judged = true; const ok = side === q.a; streak = ok ? streak + 1 : 0; c.add(ok ? 70 + streak * 10 : 0); c.toast(ok ? (streak > 1 ? `🎉 ${streak}연속 생존!` : "🎉 정답 섬!") : side ? `💦 풍덩! 정답은 ${q.a}` : `⏰ 못 골랐어요! 정답은 ${q.a}`, ok); }
      c.send && c.send({side, r, t: now});
      // 참가자: 나 + 친구들(없으면 연습 봇)
      let ps = c.peers ? c.peers().filter(p => p.rp && p.rp.r === r).map(p => ({key: p.uid, name: p.name, ava: p.ava || {}, side: p.rp.side || 0})) : [];
      if (!c.live) ps = bots.map(b => ({key: b.key, name: b.name, ava: b.ava, side: ph / 1000 > b.at ? b.s : 0}));
      ps.push({key: "me", name: "나", ava: c.ava, side, me: true});
      // 배경 · 물 · 섬
      scene2(g, "final", w, h, .15); const wy = h * .78; g.fillStyle = "#2bb8f0"; g.fillRect(0, wy, w, h); g.fillStyle = "#7fdcff"; for (let x = -40; x < w + 40; x += 80) { g.beginPath(); g.ellipse(x + (t / 30) % 80, wy + 2, 40, 7, 0, Math.PI, 0); g.fill(); }
      const rx = Math.min(w * .21, 230), ry = rx * .3, iy = h * .62, IX = {O: w * .27, X: w * .73}, drop = s => falling && q.a !== s ? k * k * h * .5 : 0, sz = Math.max(40, Math.min(70, h * .095));
      island(g, IX.O, iy + drop("O"), rx, ry, "#ff5b8a", "#b9305a", "O", falling && q.a === "O"); island(g, IX.X, iy + drop("X"), rx, ry, "#4d8dff", "#2a56b9", "X", falling && q.a === "X");
      // 자리: 섬 위에 줄 맞춰 모이고, 아직 안 고른 친구는 가운데 무대에
      const G = {O: [], X: [], 0: []}; ps.forEach(p => G[p.side || 0].push(p)); const draw = [];
      for (const s of ["O", "X", 0]) G[s].forEach((p, j) => { const per = s ? 5 : 4, row = Math.floor(j / per), n = Math.min(per, G[s].length - row * per), col = j % per, bx = s ? IX[s] : w * .5, by = s ? iy - ry * .15 : h * .46, sc = Math.pow(.9, row);
        const tx = bx + (col - (n - 1) / 2) * sz * .95 * sc, ty = by - row * sz * .5; let st = pos.get(p.key); if (!st) pos.set(p.key, st = {x: tx, y: ty, hop: 0, s});
        if (st.s !== s) { st.s = s; st.hop = 1; } st.x += (tx - st.x) * Math.min(1, dt * 7); st.y += (ty - st.y) * Math.min(1, dt * 7); st.hop = Math.max(0, st.hop - dt * 2.2);
        draw.push({p, st, sc, fall: s && drop(s), spin: s && falling && q.a !== s ? k * 2 : 0}); });
      draw.sort((a, b) => a.st.y - b.st.y).forEach(({p, st, sc, fall, spin}) => { const y = st.y - Math.sin(st.hop * Math.PI) * sz * 1.1 + (fall || 0), s2 = sz * sc * (p.me ? 1.2 : 1);
        g.fillStyle = "#0003"; g.beginPath(); g.ellipse(st.x, st.y + (fall || 0) + s2 * .1, s2 * .35 * (1 - Math.sin(st.hop * Math.PI) * .4), s2 * .1, 0, 0, 7); g.fill();
        avatar(g, st.x, y - s2 * .45, s2, p.ava, {tilt: spin + (st.hop ? Math.sin(st.hop * 6) * .2 : 0)}); if (p.me) { g.fillStyle = "#ffd93d"; roundRect(g, st.x - 22, y - s2 * 1.25, 44, 22, 8); g.fill(); text(g, "나", st.x, y - s2 * 1.25 + 11, 15, "#222"); } else text(g, p.name, st.x, y + s2 * .2, 12, "#fff"); });
      // 인원 배지 · 남은 시간
      [["O", "#ff5b8a"], ["X", "#4d8dff"]].forEach(([s, col]) => { g.fillStyle = "#000a"; roundRect(g, IX[s] - 50, iy + ry + 18 + drop(s), 100, 32, 16); g.fill(); text(g, `${s} · ${G[s].length}명`, IX[s], iy + ry + 34 + drop(s), 18, "#fff"); });
      const left = Math.max(0, (RT - FALL - ph) / (RT - FALL)), cx = w / 2, cy = h * .24; g.fillStyle = "#0b0d2acc"; g.beginPath(); g.arc(cx, cy, 34, 0, 7); g.fill();
      if (!falling) { g.strokeStyle = left < .3 ? "#ff4655" : "#ffd93d"; g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left); g.stroke(); text(g, Math.ceil(left * (RT - FALL) / 1000), cx, cy, 28, "#fff"); } else text(g, q.a, cx, cy, 34, q.a === "O" ? "#ff8ab0" : "#8ab8ff");
    }};
  }},

  // 🧺 바구니 받기: 떨어지는 것 중 미션에 맞는 것만
  catch: {name: "미션 바구니 받기", icon: "🧺", view: "2D", bg: "run", how: "바구니를 <b>좌우로 끌어서</b> 미션에 맞는 것만 받아요. 틀린 걸 받으면 점수가 깎여요!", start(c) {
    const ms = shuffle([{q: "🛳️ 해상 수송만!", f: v => v.c === "해상", pool: VEH}, {q: "📶 무선만!", f: v => v.c === "무선", pool: COMM}, {q: "🚗 육상 수송만!", f: v => v.c === "육상", pool: VEH}, {q: "📥 수신 장치만!", f: v => v.c === "수신", pool: FLOW}]);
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
