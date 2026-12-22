// 테크 파티 2D 미니게임 2차
import {roundRect, avatar} from "./core.js";
import {scene2, topCar} from "./games2d.js";
import {pick, shuffle, VEH, VCAT, COMM, DATA, HIST, OX, FLOW} from "./qs.js";

const text = (g, t, x, y, size, col = "#fff", w) => { g.fillStyle = col; g.font = `bold ${size}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y, w); };
const R = n => Math.floor(Math.random() * n);

export const G2B = {
  // 🚦 교차로 신호: 신호등을 눌러 차들이 부딪히지 않게
  traffic: {name: "교차로 신호 정리", icon: "🚦", view: "2D", bg: "city", how: "가운데 <b>신호등을 탭</b>하면 가로·세로 신호가 바뀌어요. 차가 부딪히지 않게 번갈아 보내 주세요!", start(c) {
    let green = "h", cars = [], spawn = 0, cool = 0;
    c.on(window, "pointerdown", () => { if (cool <= 0) { green = green === "h" ? "v" : "h"; cool = .3; } });
    return {update(dt) {
      const g = c.g, w = c.W(), h = c.H(), cx = w / 2, cy = h / 2, L = 44; cool -= dt;
      spawn -= dt; if (spawn <= 0) { spawn = .9 + Math.random() * .6; const d = pick(["h", "v"]); cars.push({d, p: -.1, col: pick(["#ff5b5b", "#4d8dff", "#ffd93d", "#6bdc5a", "#ffffff", "#ff8a1f"]), stop: false}); }
      for (const car of cars) { const atLine = car.p > .36 && car.p < .42, can = green === car.d, ahead = cars.some(k => k !== car && k.d === car.d && k.p > car.p && k.p - car.p < .07);
        if ((atLine && !can) || ahead) continue; car.p += dt * .18; }
      // 충돌: 교차로 안에 가로·세로 차가 동시에
      const inH = cars.filter(k => k.d === "h" && k.p > .42 && k.p < .58), inV = cars.filter(k => k.d === "v" && k.p > .42 && k.p < .58);
      if (inH.length && inV.length) { c.add(-40); c.toast("💥 쾅! 신호를 바꿔 주세요", false); cars = cars.filter(k => !inH.includes(k) && !inV.includes(k)); }
      cars = cars.filter(k => { if (k.p > 1.05) { c.add(20); return false; } return true; });
      scene2(g, "city", w, h); g.fillStyle = "#3b3f4a"; g.fillRect(0, cy - L, w, 2 * L); g.fillRect(cx - L, 0, 2 * L, h);
      g.fillStyle = "#fff"; for (let x = 0; x < w; x += 40) g.fillRect(x, cy - 2, 20, 4); for (let y = 0; y < h; y += 40) g.fillRect(cx - 2, y, 4, 20);
      g.fillStyle = "#fff"; for (let i = 0; i < 6; i++) { g.fillRect(cx - L - 34, cy - L + 6 + i * 14, 26, 7); g.fillRect(cx - L + 6 + i * 14, cy - L - 34, 7, 26); }
      for (const k of cars) { const x = k.d === "h" ? k.p * w : cx + L * .45, y = k.d === "h" ? cy - L * .45 : k.p * h; topCar(g, x, y, k.d === "h" ? 0 : Math.PI / 2, k.col, 1.3); }
      g.fillStyle = "#222"; roundRect(g, cx + L + 8, cy - L - 70, 60, 64, 12); g.fill();
      text(g, green === "h" ? "➡🟢" : "➡🔴", cx + L + 38, cy - L - 52, 18); text(g, green === "v" ? "⬇🟢" : "⬇🔴", cx + L + 38, cy - L - 24, 18);
      c.banner?.(green === "h" ? "가로 차 출발! (탭하면 세로로)" : "세로 차 출발! (탭하면 가로로)");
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
    return {update(dt) {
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

  // 📨 패킷 배달: 라우터를 눌러 길을 이어 목적지까지
  packet: {name: "패킷 배달", icon: "📨", view: "2D", bg: "key", how: "편지(📨)가 있는 곳에서 시작해 <b>선으로 이어진 라우터를 차례로 탭</b>해서 목적지(🖥️)까지 배달해요. 짧은 길일수록 점수가 커요!", start(c) {
    let nodes, edges, cur, goal, path, trail = [];
    const gen = () => { const n = 9; nodes = Array.from({length: n}, (_, i) => ({x: .12 + (i % 3) * .38 + (Math.random() - .5) * .1, y: .3 + Math.floor(i / 3) * .22 + (Math.random() - .5) * .06}));
      edges = []; for (let i = 0; i < n; i++) { if (i % 3 < 2) edges.push([i, i + 1]); if (i < 6) edges.push([i, i + 3]); if (i % 3 < 2 && i < 6 && Math.random() < .4) edges.push([i, i + 4]); }
      cur = R(n); const d = bfsAll(cur); goal = +Object.keys(d).sort((a, b) => d[b] - d[a])[0]; path = 0; trail = [cur];
      c.banner?.("📨 → 🖥️ 라우터를 따라 배달!"); };
    const bfsAll = a => { const dist = {[a]: 0}, q = [a]; while (q.length) { const u = q.shift(); for (const [x, y] of edges) { const v = x === u ? y : y === u ? x : -1; if (v >= 0 && !(v in dist)) { dist[v] = dist[u] + 1; q.push(v); } } } return dist; };
    const bfs = (a, b) => bfsAll(a)[b] ?? 99;
    gen();
    c.on(window, "pointerdown", e => { const w = c.W(), h = c.H(), i = nodes.findIndex(p => Math.hypot(p.x * w - e.clientX, p.y * h - e.clientY) < 40); if (i < 0) return;
      if (!edges.some(([a, b]) => (a === cur && b === i) || (b === cur && a === i))) return c.toast("선이 이어진 라우터만!", false);
      cur = i; path++; trail.push(i); if (cur === goal) { const best = bfs(trail[0], goal), pts = Math.max(30, 120 - (path - best) * 30); c.add(pts); c.toast(path === best ? "📬 최단 배달!" : "📬 배달 완료", true); setTimeout(gen, 400); } });
    return {update() {
      const g = c.g, w = c.W(), h = c.H(); scene2(g, "key", w, h, .45);
      g.lineWidth = 6; for (const [a, b] of edges) { const on = trail.includes(a) && trail.includes(b) && Math.abs(trail.indexOf(a) - trail.indexOf(b)) === 1; g.strokeStyle = on ? "#ffd93d" : "#33507a"; g.beginPath(); g.moveTo(nodes[a].x * w, nodes[a].y * h); g.lineTo(nodes[b].x * w, nodes[b].y * h); g.stroke(); }
      nodes.forEach((p, i) => { g.fillStyle = i === goal ? "#5cffb0" : i === cur ? "#ffd93d" : "#2b4a7a"; g.beginPath(); g.arc(p.x * w, p.y * h, 30, 0, 7); g.fill(); text(g, i === goal ? "🖥️" : i === cur ? "📨" : "📶", p.x * w, p.y * h, 26); });
    }};
  }},

  // ⚙️ 기어 연결: 출력 바퀴를 표시된 방향으로
  gear: {name: "기어 방향 맞추기", icon: "⚙️", view: "2D", bg: "key", how: "맞물린 기어는 <b>반대로</b> 돌아요. 기어 개수를 <b>＋ / －</b>로 바꿔 마지막 바퀴가 <b>화살표 방향</b>으로 돌게 한 뒤 ✅를 눌러요!", start(c) {
    let n = 2, want = 1, spin = 0;
    const next = () => { want = Math.random() < .5 ? 1 : -1; n = 2 + R(3); };
    c.ui.innerHTML = `<div class="kbtns"><button type="button" data-k="-1">－</button><button type="button" data-k="ok" style="background:#2d8a4d">✅</button><button type="button" data-k="1">＋</button></div>`;
    c.ui.querySelectorAll("[data-k]").forEach(b => b.onpointerdown = e => { e.stopPropagation(); const k = b.dataset.k;
      if (k === "ok") { const dir = n % 2 ? 1 : -1; if (dir === want) { c.add(60); c.toast("⚙️ 딱 맞아!", true); next(); } else { c.add(-20); c.toast("반대로 돈다! 기어 하나를 더하거나 빼 봐", false); } }
      else n = Math.max(2, Math.min(7, n + +k)); });
    next();
    return {update(dt) {
      const g = c.g, w = c.W(), h = c.H(); spin += dt * 2; scene2(g, "run", w, h, .55);
      const r = Math.min(w / (n * 2.2), 60), y = h * .45, x0 = w / 2 - (n - 1) * r * 1.9 / 2;
      for (let i = 0; i < n; i++) { const x = x0 + i * r * 1.9, a = spin * (i % 2 ? -1 : 1); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = i === 0 ? "#ffb23d" : i === n - 1 ? "#5cd5ff" : "#aab"; g.beginPath();
        for (let k = 0; k < 16; k++) { const t = k / 16 * Math.PI * 2, rr = k % 2 ? r : r * .82; g.lineTo(Math.cos(t) * rr, Math.sin(t) * rr); } g.fill(); g.fillStyle = "#1a2230"; g.beginPath(); g.arc(0, 0, r * .25, 0, 7); g.fill(); g.restore(); }
      text(g, "🦶 페달 ↻", x0, y + r + 24, 16); text(g, `바퀴가 돌아야 할 방향: ${want > 0 ? "↻ 시계" : "↺ 반시계"}`, w / 2, h * .2, 24, "#ffd93d");
      c.banner?.(`기어 ${n}개`);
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
  oxjump: {name: "O/X 점프 서바이벌", icon: "⭕", view: "2D", bg: "final", how: "문장이 나오면 <b>O 발판이나 X 발판</b>을 탭해서 뛰어요. 시간이 끝나면 틀린 발판이 떨어져요!", start(c) {
    let q, side = 0, t = 0, fall = 0, x = .5;
    const next = () => { q = pick(OX); side = 0; t = 5; fall = 0; c.banner?.(q.q); };
    c.on(window, "pointerdown", e => { if (!fall) side = e.clientX < c.W() / 2 ? "O" : "X"; });
    next();
    return {update(dt) {
      const g = c.g, w = c.W(), h = c.H(); t -= dt; x += ((side === "O" ? .27 : side === "X" ? .73 : .5) - x) * Math.min(1, dt * 8);
      if (t <= 0 && !fall) { fall = 1.4; const ok = side === q.a; c.add(ok ? 80 : 0); c.toast(ok ? "🎉 정답 발판!" : `💦 정답은 ${q.a}`, ok); }
      if (fall) { fall -= dt; if (fall <= 0) next(); }
      scene2(g, "final", w, h); g.fillStyle = "#3ccfff"; g.fillRect(0, h * .82, w, h);
      [["O", .27, "#ff5b8a"], ["X", .73, "#4d8dff"]].forEach(([k, px, col]) => { const drop = fall && q.a !== k ? (1.4 - fall) * h * .6 : 0;
        g.fillStyle = col; roundRect(g, px * w - w * .2, h * .58 + drop, w * .4, h * .22, 24); g.fill(); text(g, k, px * w, h * .69 + drop, h * .14); });
      avatar(g, x * w, h * .5 + (fall && side !== q.a ? (1.4 - fall) * h * .6 : 0), Math.min(90, h * .13), c.ava);
      text(g, t > 0 ? `⏱ ${Math.ceil(t)}` : "", w / 2, h * .3, 40, "#5b3bff");
    }};
  }},

  // 🧺 바구니 받기: 떨어지는 것 중 미션에 맞는 것만
  catch: {name: "미션 바구니 받기", icon: "🧺", view: "2D", bg: "run", how: "바구니를 <b>좌우로 끌어서</b> 미션에 맞는 것만 받아요. 틀린 걸 받으면 점수가 깎여요!", start(c) {
    const ms = shuffle([{q: "🛳️ 해상 수송만!", f: v => v.c === "해상", pool: VEH}, {q: "📶 무선만!", f: v => v.c === "무선", pool: COMM}, {q: "🚗 육상 수송만!", f: v => v.c === "육상", pool: VEH}, {q: "📥 수신 장치만!", f: v => v.c === "수신", pool: FLOW}]);
    let el = 0, bx = .5, items = [], sp = 0;
    c.on(window, "pointermove", e => { if (e.buttons || e.pointerType === "touch") bx = e.clientX / c.W(); }); c.on(window, "pointerdown", e => { bx = e.clientX / c.W(); });
    c.on(window, "keydown", e => { if (e.key === "ArrowLeft") bx -= .08; if (e.key === "ArrowRight") bx += .08; });
    return {update(dt) {
      el += dt; const g = c.g, w = c.W(), h = c.H(), M = ms[Math.floor(el / 22) % ms.length]; c.banner?.(M.q);
      sp -= dt; if (sp <= 0) { sp = .7; const good = Math.random() < .5, it = pick(M.pool.filter(v => M.f(v) === good)); items.push({x: .08 + Math.random() * .84, y: -.05, it, good}); }
      for (const o of items) o.y += dt * .28;
      items = items.filter(o => { if (o.y > .86 && o.y < .95 && Math.abs(o.x - bx) < .1) { c.add(o.good ? 40 : -25); c.toast(o.good ? "+40" : `✖ ${o.it.n}`, o.good); return false; } return o.y < 1.05; });
      scene2(g, "run", w, h);
      for (const o of items) { text(g, o.it.e, o.x * w, o.y * h, 40); text(g, o.it.n, o.x * w, o.y * h + 28, 14, "#123"); }
      text(g, "🧺", bx * w, h * .9, 64);
    }};
  }},
};
