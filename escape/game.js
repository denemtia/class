// 방탈출 게임 엔진: 입장 → 테마 고르기 → 3D 방 → 퍼즐 → 엔딩. 내용은 themes.js에 있다.
import * as THREE from "./vendor/three.module.min.js";
import {THEMES} from "./themes.js";

const $ = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const LIMIT = 20 * 60e3, PEN = 30e3, KEY = "escape-v1";
const room = typeof ROOM === "string" ? ROOM : "";   // 주소의 ?room=코드 (common.js)

// 진행 상황: 이 기기에만 저장. 다른 반(코드)으로 들어오면 새로 시작
let S = {};
try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
if (S.room !== room) S = {room};
const net = {put() {}};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} net.put(); };
const elapsed = () => S.done || (S.t0 ? Date.now() - S.t0 + (S.pen || 0) : 0);
const mmss = ms => `${String(Math.floor(ms / 60e3)).padStart(2, "0")}:${String(Math.floor(ms / 1e3) % 60).padStart(2, "0")}`;
let T = null;   // 지금 하는 테마

// ───────── 정투상: 높이 지도 → 정면도(f)·평면도(t)·우측면도(r) ─────────
export const N = 4;
const blank = () => Array.from({length: N}, () => Array(N).fill(0));
export function views(h) {
  const f = blank(), t = blank(), r = blank();
  h.forEach((row, z) => row.forEach((n, x) => {   // z: 0 = 맨 뒤, x: 0 = 맨 왼쪽
    if (n) t[z][x] = 1;                            // 평면도: 위가 뒤, 아래가 앞
    for (let y = 0; y < n; y++) { f[N - 1 - y][x] = 1; r[N - 1 - y][N - 1 - z] = 1; }   // 우측면도: 왼쪽이 앞
  }));
  return {f, t, r};
}
// 칸을 한두 줄 밀려 그려도 같은 모양이면 정답으로 본다
export function trim(g) {
  const rs = g.map((r, i) => r.some(Boolean) ? i : -1).filter(i => i >= 0);
  if (!rs.length) return "";
  const cs = g[0].map((_, c) => g.some(r => r[c]) ? c : -1).filter(c => c >= 0);
  return g.slice(rs[0], rs.at(-1) + 1).map(r => r.slice(cs[0], cs.at(-1) + 1).join("")).join("/");
}
const VIEW_NAME = {f: "정면도", t: "평면도", r: "우측면도"};
const sameViews = (a, b) => Object.keys(VIEW_NAME).filter(k => trim(a[k]) !== trim(b[k])).map(k => VIEW_NAME[k]);

function textTexture(text, w = 512, h = 128, font = 56, color = "#fff", bg = "#000a") {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d");
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 26); g.fill(); }
  g.fillStyle = color; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `bold ${font}px Gaegu, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;
  g.fillText(text, w / 2, h / 2 + 4, w - 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// 블록 입체를 돌려 보거나 앞·위·오른쪽에서 똑바로(직교 투영) 보는 작은 3D 창
class VoxelView {
  constructor(cv) {
    this.cv = cv; this.yaw = 0.65; this.pitch = 0.55;
    this.r = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true});
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.s = new THREE.Scene();
    this.c = new THREE.OrthographicCamera(-3.3, 3.3, 3.3, -3.3, -50, 50);
    this.s.add(new THREE.AmbientLight(0xffffff, 1.3));
    const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(2, 5, 3); this.s.add(sun);   // 앞·위·옆면의 밝기가 서로 다르게
    this.g = new THREE.Group(); this.s.add(this.g);
    const mark = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.7), new THREE.MeshBasicMaterial({map: textTexture("▼ 앞 (정면)", 384, 120, 60, "#333", "#fffbe6"), transparent: true}));
    mark.rotation.x = -Math.PI / 2; mark.position.set(0, -1.99, N / 2 + 0.55); this.s.add(mark);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(N + 0.3, N + 0.3), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.18}));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -2.01; this.s.add(floor);
    let p = null;
    cv.onpointerdown = e => { p = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { if (!p) return; this.yaw -= (e.clientX - p[0]) * 0.012; this.pitch = Math.min(1.45, Math.max(0.05, this.pitch + (e.clientY - p[1]) * 0.012)); p = [e.clientX, e.clientY]; this.draw(); };
    cv.onpointerup = cv.onpointercancel = () => p = null;
  }
  set(h) {
    this.g.clear();
    const box = new THREE.BoxGeometry(1, 1, 1), edge = new THREE.EdgesGeometry(box);
    const mat = new THREE.MeshLambertMaterial({color: 0xe8b877}), line = new THREE.LineBasicMaterial({color: 0x4a2d12});
    h.forEach((row, z) => row.forEach((n, x) => { for (let y = 0; y < n; y++) {
      const m = new THREE.Mesh(box, mat); m.position.set(x - (N - 1) / 2, y - 1.5, z - (N - 1) / 2);
      m.add(new THREE.LineSegments(edge, line)); this.g.add(m);
    } }));
    this.draw();
  }
  look(v) { [this.yaw, this.pitch] = {f: [0, 0], t: [0, Math.PI / 2], r: [Math.PI / 2, 0], iso: [0.65, 0.55]}[v]; this.draw(); }
  draw() {
    const w = this.cv.clientWidth || 280;
    if (this.cv.width !== Math.round(w * this.r.getPixelRatio())) this.r.setSize(w, w, false);
    const cp = Math.cos(this.pitch);
    this.c.position.set(Math.sin(this.yaw) * cp * 20, Math.sin(this.pitch) * 20, Math.cos(this.yaw) * cp * 20);
    this.c.up.set(0, this.pitch > 1.5 ? 0 : 1, this.pitch > 1.5 ? -1 : 0);   // 위에서 볼 때는 화면 위쪽이 뒤
    this.c.lookAt(0, 0, 0);
    this.r.render(this.s, this.c);
  }
  dispose() { this.r.dispose(); this.r.forceContextLoss(); }
}

// 4×4 칸 그림. paint를 주면 눌러서 칠할 수 있다
function gridEl(g, key, paint) {
  const d = el("div", "vg"); if (key) d.dataset.v = key;
  g.forEach((row, r) => row.forEach((v, c) => {
    const b = el(paint ? "button" : "i", v ? "on" : "");
    if (paint) { b.type = "button"; b.onclick = () => { g[r][c] ^= 1; b.classList.toggle("on"); }; }
    d.append(b);
  }));
  return d;
}
// 제3각법 자리: 평면도는 정면도 위, 우측면도는 정면도 오른쪽
function third(v, paint) {
  const d = el("div", "tri");
  for (const [k, cls] of [["t", "tt"], ["f", "tf"], ["r", "tr"]]) { const c = el("div", cls, `<small>${VIEW_NAME[k]}</small>`); c.append(gridEl(v[k], k, paint)); d.append(c); }
  return d;
}
const viewer = box => { const cv = el("canvas", "vox"); box.append(cv); const v = new VoxelView(cv); cleanup.push(() => v.dispose()); return v; };

// ───────── 퍼즐 종류. 각 함수는 화면을 만들고 "확인" 때 부를 함수를 돌려준다 (true 또는 안내 문장) ─────────
let cleanup = [];
const chip = (it, i) => { const b = el("button", "chip" + (it.img ? " pic" : ""), (it.img ? `<img src="${it.img}" alt="">` : "") + (it.t ? `<span>${it.t}</span>` : "")); b.type = "button"; b.dataset.i = i; return b; };
const W = {
  // 카드를 누르고 → 놓을 칸을 누른다. 틀린 카드는 확인 때 되돌아온다
  classify(s, box) {
    const at = s.items.map(() => -1); let sel = -1;
    const tray = el("div", "tray2"), bins = el("div", "bins" + (s.bins.length > 3 ? " many" : ""));
    box.append(tray, bins);
    const draw = () => {
      tray.innerHTML = ""; bins.innerHTML = "";
      const slots = s.bins.map((n, b) => { const d = el("button", "bin", `<b>${n}</b>`); d.type = "button"; d.dataset.b = b; d.onclick = e => { if (e.target.closest(".chip") || sel < 0) return; at[sel] = b; sel = -1; draw(); }; bins.append(d); return d; });
      s.items.forEach((it, i) => {
        const c = chip(it, i); if (i === sel) c.classList.add("sel");
        c.onclick = () => { if (at[i] >= 0) { at[i] = -1; sel = i; } else sel = sel === i ? -1 : i; draw(); };
        (at[i] < 0 ? tray : slots[at[i]]).append(c);
      });
      if (!tray.children.length) tray.append(el("small", "", "모두 놓았어요. 확인을 눌러 보세요. (카드를 누르면 다시 꺼낼 수 있어요)"));
    };
    draw();
    return () => {
      if (at.includes(-1)) return "아직 놓지 않은 카드가 있어요. 카드를 누르고, 놓을 칸을 누르세요.";
      const bad = at.filter((b, i) => b !== s.ans[i]).length;
      if (!bad) return true;
      at.forEach((b, i) => { if (b !== s.ans[i]) at[i] = -1; }); sel = -1; draw();
      return `${bad}장이 제자리가 아니라서 다시 꺼내 놨어요. ${s.why || ""}`;
    };
  },
  // ▲▼로 순서를 바꾼다. items는 정답 순서로 적혀 있고, 화면에는 섞어서 보여 준다
  order(s, box) {
    let arr = s.items.map((_, i) => i);
    do arr.sort(() => Math.random() - 0.5); while (arr.every((v, i) => v === i));
    const list = el("div", "olist"); box.append(list);
    const draw = () => {
      list.innerHTML = "";
      arr.forEach((v, p) => {
        const row = el("div", "orow"); row.dataset.i = v;
        const mv = (d, t) => { const b = el("button", "mv", t); b.type = "button"; b.dataset.mv = d; b.disabled = p + d < 0 || p + d >= arr.length; b.onclick = () => { [arr[p], arr[p + d]] = [arr[p + d], arr[p]]; draw(); }; return b; };
        row.append(el("b", "", p + 1), chip(s.items[v], v), mv(-1, "▲"), mv(1, "▼")); list.append(row);
      });
    };
    draw();
    return () => { const ok = arr.filter((v, i) => v === i).length; return ok === arr.length || `${ok}개만 제자리예요. ${s.why || ""}`; };
  },
  // 다이얼 자물쇠: 숫자·방향·글자
  lock(s, box) {
    const set = s.set === "digit" ? [..."0123456789"] : s.set === "arrow" ? ["↑", "→", "↓", "←"] : s.set;
    const v = s.ans.map(() => 0), d = el("div", "lock"); box.append(d);
    s.ans.forEach((_, i) => {
      const col = el("div", "dial"), val = el("b", "", set[0]); col.dataset.d = i;
      const turn = (n, t) => { const b = el("button", "", t); b.type = "button"; b.dataset.turn = n; b.onclick = () => { v[i] = (v[i] + n + set.length) % set.length; val.textContent = set[v[i]]; }; return b; };
      col.append(turn(1, "▲"), val, turn(-1, "▼")); d.append(col);
    });
    return () => v.every((x, i) => set[x] === s.ans[i]) || `철컥… 열리지 않아요. ${s.why || ""}`;
  },
  // 문제마다 하나씩 고른다 (O/X 포함)
  choice(s, box) {
    const pick = s.qs.map(() => -1);
    s.qs.forEach((q, i) => {
      const d = el("div", "q", `<p>${s.qs.length > 1 ? i + 1 + ". " : ""}${q.q}</p>`), row = el("div", "opts");
      q.opts.forEach((o, k) => { const b = el("button", "opt", o); b.type = "button"; b.dataset.q = i; b.dataset.o = k; b.onclick = () => { pick[i] = k; [...row.children].forEach((c, j) => c.classList.toggle("sel", j === k)); }; row.append(b); });
      d.append(row); box.append(d);
    });
    return () => {
      if (pick.includes(-1)) return "아직 고르지 않은 문제가 있어요.";
      const i = pick.findIndex((p, k) => p !== s.qs[k].a);
      return i < 0 || (s.qs.length > 1 ? `${i + 1}번을 다시 생각해 보세요. ` : "") + s.qs[i].why;
    };
  },
  // 두 조각을 가열해 본 뒤 질문에 답한다
  heat(s, box) {
    const lab = el("div", "labx"), done = [false, false]; box.append(lab);
    [["A", "soft", "말랑말랑해졌다! 손으로 눌러 모양을 바꿀 수 있다."], ["B", "", "뜨거워지기만 하고 그대로다. 전혀 물러지지 않는다."]].forEach(([n, cls, say], i) => {
      const d = el("div", "piece", `<div class="blk">${n}</div><p>조각 ${n}</p>`), b = el("button", "opt", "🔥 가열하기"); b.type = "button"; b.dataset.h = i;
      b.onclick = () => { done[i] = true; d.querySelector(".blk").className = "blk hot " + cls; d.querySelector("p").textContent = say; b.disabled = true; };
      d.append(b); lab.append(d);
    });
    const qa = el("div"); box.append(qa); const check = W.choice(s, qa);
    return () => done.every(Boolean) ? check() : "먼저 두 조각을 모두 가열해 보세요.";
  },
  // 입체를 돌려 보며 세 도면을 칠한다
  draw(s, box) {
    const wrap = el("div", "two"), left = el("div"), mine = {f: blank(), t: blank(), r: blank()};
    box.append(wrap); wrap.append(left, third(mine, true));
    viewer(left).set(s.model); left.append(el("small", "", "손가락으로 끌어서 돌려 보세요"));
    return () => { const bad = sameViews(mine, views(s.model)); return !bad.length || `${bad.join(", ")}가 작품과 달라요. 그 방향에서 똑바로 본 모양을 다시 떠올려 보세요.`; };
  },
  // 세 방향에서 찍은 사진을 제3각법 자리에 놓는다
  place(s, box, pen) {
    const wrap = el("div", "two"), left = el("div"), right = el("div"), v = views(s.model), at = {}, got = {}; let sel = "";
    box.append(wrap); wrap.append(left, right);
    const vv = viewer(left); vv.set(s.model);
    const snaps = el("div", "opts"), cards = el("div", "tray2"), board = el("div", "cross");
    [["f", "📷 앞"], ["t", "📷 위"], ["r", "📷 오른쪽"], ["iso", "입체"]].forEach(([k, t]) => { const b = el("button", "opt", t); b.type = "button"; b.dataset.snap = k; b.onclick = () => { vv.look(k); if (k !== "iso") { got[k] = 1; draw(); } }; snaps.append(b); });
    left.append(snaps); right.append(cards, board);
    const NAMES = {f: "앞에서 본 모양", t: "위에서 본 모양", r: "오른쪽에서 본 모양"};
    const card = k => { const c = el("button", "card2" + (sel === k ? " sel" : ""), `<small>${NAMES[k]}</small>`); c.type = "button"; c.dataset.card = k; c.append(gridEl(v[k])); c.onclick = e => { e.stopPropagation(); for (const p in at) if (at[p] === k) delete at[p]; sel = sel === k ? "" : k; draw(); }; return c; };
    const draw = () => {
      cards.innerHTML = ""; board.innerHTML = "";
      const used = Object.values(at);
      for (const k of ["r", "f", "t"]) if (got[k] && !used.includes(k)) cards.append(card(k));
      if (!Object.keys(got).length) cards.append(el("small", "", "먼저 📷 버튼으로 세 방향에서 찍어 보세요."));
      for (const p of ["u", "l", "c", "r", "d"]) {
        const d = el("button", "slot s" + p, at[p] ? "" : p === "c" ? "가운데" : "?"); d.type = "button"; d.dataset.slot = p;
        if (at[p]) d.append(card(at[p]));
        d.onclick = () => { if (!sel) return; at[p] = sel; sel = ""; draw(); };
        board.append(d);
      }
    };
    draw();
    return () => {
      if (Object.values(at).length < 3) return "사진 세 장을 모두 도면 판에 놓아 주세요. 사진을 누르고, 놓을 칸을 누르세요.";
      if (at.c === "f" && at.u === "t" && at.r === "r") return true;
      if (at.c === "f" && at.d === "t" && s.alt) { pen(); return s.alt + " (+30초)"; }
      return s.why;
    };
  },
  // 도면을 보고 바닥 칸을 눌러 블록을 쌓는다
  build(s, box) {
    const h = blank(), goal = views(s.model), wrap = el("div", "two"), left = el("div"), right = el("div"), pad = el("div", "pad"), mine = el("div");
    box.append(wrap); wrap.append(left, right);
    left.append(el("b", "", "도면 (제3각법)"), third(goal), el("b", "", "내가 쌓은 블록의 투상도"), mine);
    const vv = viewer(right), snaps = el("div", "opts");
    [["iso", "입체"], ["f", "앞"], ["t", "위"], ["r", "오른쪽"]].forEach(([k, t]) => { const b = el("button", "opt", t); b.type = "button"; b.onclick = () => vv.look(k); snaps.append(b); });
    right.append(snaps, el("small", "", "↑ 뒤 · 바닥 칸을 누르면 한 층씩 쌓여요 (3층 다음은 0층) · 앞 ↓"), pad);
    const draw = () => { vv.set(h); mine.innerHTML = ""; mine.append(third(views(h))); };
    h.forEach((row, z) => row.forEach((_, x) => { const b = el("button", "", "0"); b.type = "button"; b.dataset.c = `${z},${x}`; b.onclick = () => { h[z][x] = (h[z][x] + 1) % 4; b.textContent = h[z][x]; b.classList.toggle("on", h[z][x] > 0); draw(); }; pad.append(b); }));
    draw();
    return () => { const bad = sameViews(views(h), goal); return !bad.length || `${bad.join(", ")}가 도면과 달라요. 내 블록의 투상도와 도면을 나란히 비교해 보세요.`; };
  },
};

// ───────── 이야기 창 · 퍼즐 창 ─────────
function story(lines, then, last = "계속", cancel = false) {
  let i = 0; $("st-close").hidden = !cancel;
  const show = () => { $("st-text").innerHTML = lines[i]; $("st-next").textContent = i < lines.length - 1 ? "다음 ▶" : last; };
  $("st-next").onclick = () => { if (++i < lines.length) show(); else { $("story").hidden = true; then && then(); } };
  show(); $("story").hidden = false;
}
const notebook = () => { const got = T.stations.slice(0, S.step).map(s => `<li>${s.reward}</li>`).join(""); return `<div class="notes"><b>📒 수첩</b>${got ? `<ul>${got}</ul>` : "<p>아직 얻은 단서가 없어요.</p>"}</div>`; };
const say = (t, ok) => { const m = $("ov-msg"); m.innerHTML = t; m.className = ok ? "ok" : "no"; if (!ok && t) { m.style.animation = "none"; m.offsetWidth; m.style.animation = ""; } };
const closeOv = () => { cleanup.forEach(f => f()); cleanup = []; $("ov").hidden = true; $("ov-box").innerHTML = ""; };

function openStation(i) {
  const st = T.stations[i];
  if (i < S.step) return story([`<b>${st.name}</b> — 이미 해결했어요.<br>${st.reward}`], null, "닫기");
  if (i > S.step) return story([`🔒 <b>${st.name}</b>은(는) 아직 잠겨 있어요.<br>먼저 <b>${T.stations[S.step].name}</b>부터 해결하세요.`], null, "닫기");
  let k = 0, hint = 0, check;
  const show = () => {
    cleanup.forEach(f => f()); cleanup = [];
    const s = st.steps[k];
    $("ov-title").textContent = `${st.name} — ${s.title}` + (st.steps.length > 1 ? ` (${k + 1}/${st.steps.length})` : "");
    $("ov-clue").innerHTML = (s.clue || "") + (st.final ? notebook() : ""); $("ov-clue").hidden = !$("ov-clue").innerHTML;
    $("ov-box").innerHTML = ""; $("ov").hidden = false; $("ov-main").scrollTop = 0;
    check = W[s.type](s, $("ov-box"), () => { S.pen = (S.pen || 0) + PEN; save(); });
  };
  say(""); show();
  $("ov-ok").onclick = () => {
    const r = check();
    if (r !== true) return say(r);
    if (++k < st.steps.length) { show(); say("정답! 다음 문제예요.", true); return; }
    closeOv(); S.step = i + 1; save(); labels();
    story([`✨ ${st.reward}`], () => st.final ? finish() : face(T.stations[S.step].wall));
  };
  $("ov-hint").onclick = () => {
    if (hint >= st.hints.length) return say(`힌트를 모두 봤어요. 마지막 힌트: ${st.hints.at(-1)}`, true);
    S.hints = (S.hints || 0) + 1; S.pen = (S.pen || 0) + PEN; save();
    say(`💡 힌트 ${hint + 1}/${st.hints.length} (+30초): ${st.hints[hint++]}`, true);
  };
  $("ov-close").onclick = closeOv;
}

function finish() {
  S.done = elapsed(); save();
  story(T.late && S.done > LIMIT ? T.late : T.outro, () => {
    $("end-title").textContent = `${T.emoji} ${T.title} — 탈출 성공!`;
    $("end-time").innerHTML = `걸린 시간 <b>${mmss(S.done)}</b>${S.done > LIMIT ? " (20분 초과)" : ""} · 힌트 ${S.hints || 0}번`;
    $("end-list").innerHTML = T.summary.map(t => `<li>${t}</li>`).join("");
    screen("end");
  }, "끝");
}

// ───────── 3D 방 ─────────
let R3 = null, labels = () => {}, face = () => {};
const HALF = Math.PI / 2;
const B = (w, h, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({color})); m.position.set(x, y, z); return m; };
const PROPS = {   // 벽에 붙여 놓는 물건. 원점은 바닥, +z가 방 안쪽
  shelf: g => { g.add(B(1.6, 1.9, 0.1, 0x6b4a2e, 0, 0.95, 0.05)); [0.45, 1, 1.55].forEach((y, i) => { g.add(B(1.6, 0.06, 0.45, 0x8a623c, 0, y, 0.28)); [-0.5, 0, 0.5].forEach((x, j) => g.add(B(0.3, 0.22, 0.25, [0xd9b382, 0xc49a6c, 0xe6cfa3][(i + j) % 3], x, y + 0.14, 0.3))); }); },
  drawer: g => { g.add(B(1.3, 1.1, 0.6, 0x5c6b73, 0, 0.55, 0.3)); [0.24, 0.56, 0.88].forEach(y => { g.add(B(1.14, 0.27, 0.04, 0x7d8d96, 0, y, 0.62)); g.add(B(0.3, 0.05, 0.05, 0xd8dde0, 0, y, 0.66)); }); },
  table: g => { g.add(B(1.7, 0.08, 0.85, 0x9a7048, 0, 0.82, 0.5)); [[-0.75, 0.15], [0.75, 0.15], [-0.75, 0.85], [0.75, 0.85]].forEach(([x, z]) => g.add(B(0.08, 0.8, 0.08, 0x5a4028, x, 0.4, z))); g.add(B(0.3, 0.3, 0.3, 0x4fb3a5, -0.35, 1.01, 0.5), B(0.25, 0.2, 0.25, 0xe07a5f, 0.3, 0.96, 0.5)); },
  box: g => { g.add(B(1.15, 1.8, 0.6, 0x4a5a6a, 0, 0.9, 0.3)); [-0.29, 0.29].forEach(x => g.add(B(0.54, 1.66, 0.04, 0x64788c, x, 0.9, 0.62), B(0.05, 0.25, 0.05, 0xf2cc8f, x * 0.25, 0.95, 0.66))); },
  board: g => { g.add(B(2.4, 1.4, 0.08, 0x7a5a3a, 0, 1.45, 0.05), B(2.2, 1.2, 0.04, 0xf4efdc, 0, 1.45, 0.1), B(2.4, 0.08, 0.25, 0x7a5a3a, 0, 0.72, 0.14)); [-0.5, 0.3].forEach(x => g.add(B(0.5, 0.5, 0.02, 0x9db4c0, x, 1.5, 0.13))); },
  panel: g => { g.add(B(1.6, 1.2, 0.12, 0x39424a, 0, 1.35, 0.06)); [0xe63946, 0xf4a261, 0x2a9d8f, 0x457b9d, 0xe9c46a, 0x8ecae6].forEach((c, i) => g.add(B(0.22, 0.22, 0.06, c, -0.45 + (i % 3) * 0.45, 1.6 - Math.floor(i / 3) * 0.5, 0.15))); },
  map: g => { g.add(B(1.8, 0.75, 1, 0x5a4028, 0, 0.375, 0.55), B(1.7, 0.04, 0.9, 0x3d85c6, 0, 0.77, 0.55), B(1.1, 0.06, 0.6, 0x7fb069, 0, 0.8, 0.55)); [[-0.3, 0.35, 0x6a994e], [0.2, 0.22, 0x8d6e4a]].forEach(([x, h, c]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.22, h, 6), new THREE.MeshLambertMaterial({color: c})); m.position.set(x, 0.83 + h / 2, 0.55); g.add(m); }); },
  door: g => { g.add(B(1.5, 2.4, 0.1, 0x3b2a1c, 0, 1.2, 0.05), B(1.24, 2.2, 0.08, 0x8a5a36, 0, 1.12, 0.1)); const k = new THREE.Mesh(new THREE.SphereGeometry(0.07), new THREE.MeshLambertMaterial({color: 0xf2cc8f})); k.position.set(0.45, 1.1, 0.2); g.add(k, B(0.3, 0.4, 0.06, 0x222a30, 0, 1.45, 0.16)); },
};

function buildRoom() {
  if (R3) { R3.stop(); R3 = null; }
  const cv = $("room"), L = T.look;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({canvas: cv, antialias: true}); } catch { cv.hidden = true; $("turn").hidden = true; return; }   // 3D가 안 되는 기기: 아래 목록 버튼만으로 진행
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(L.wall).multiplyScalar(0.4);
  const cam = new THREE.PerspectiveCamera(72, 1, 0.1, 40); cam.position.set(0, 1.5, 0); cam.rotation.order = "YXZ";
  const shell = new THREE.Mesh(new THREE.BoxGeometry(9, 3.4, 9), new THREE.MeshLambertMaterial({color: L.wall, side: THREE.BackSide})); shell.position.y = 1.7;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshLambertMaterial({color: L.floor})); floor.rotation.x = -HALF; floor.position.y = 0.01;
  const amb = new THREE.AmbientLight(L.light, 2.8 * L.dim), lamp = new THREE.PointLight(L.light, 90 * L.dim, 16); lamp.position.set(0, 3, 0);
  scene.add(shell, floor, amb, lamp);
  const groups = T.stations.map((st, i) => {
    const g = new THREE.Group(), a = st.wall * HALF; PROPS[st.prop](g);
    g.position.set(Math.sin(a) * 4.4 + Math.cos(a) * st.x, 0, -Math.cos(a) * 4.4 + Math.sin(a) * st.x); g.rotation.y = -a;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({transparent: true})); tag.scale.set(2, 0.5, 1); tag.position.set(0, st.prop === "door" ? 2.75 : 2.45, 0.4); g.add(tag);
    g.userData = {i, tag}; g.traverse(o => o.userData.i = i); scene.add(g); return g;
  });
  labels = () => { groups.forEach((g, i) => { const m = g.userData.tag.material; m.map?.dispose(); m.map = textTexture(`${i < S.step ? "✔" : i > S.step ? "🔒" : "▶"} ${T.stations[i].name}`, 512, 128, 54, i === S.step ? "#ffe66d" : "#fff", i < S.step ? "#1d6b3acc" : "#000a"); m.needsUpdate = true; }); chips(); };
  // 분위기 효과
  const fx = new THREE.Group(); scene.add(fx);
  if (L.fx === "ghost" && !S.calm) { const m = new THREE.MeshBasicMaterial({color: 0xdfefff, transparent: true, opacity: 0.35}); const body = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.1, 12), m), head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), m); head.position.y = 0.6; fx.add(body, head); }
  if (L.fx === "hearts") for (let i = 0; i < 26; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshBasicMaterial({color: i % 2 ? 0xff8fab : 0xffc2d1})); h.position.set(Math.random() * 8 - 4, Math.random() * 3, Math.random() * 8 - 4); fx.add(h); }
  // 시선: 끌면 돌고, 놓으면 가까운 벽을 바라본다
  let yaw = T.stations[Math.min(S.step || 0, T.stations.length - 1)].wall * HALF, goal = yaw, down = null, moved = 0;
  face = w => { goal = yaw + Math.atan2(Math.sin(w * HALF - yaw), Math.cos(w * HALF - yaw)); };
  $("turn-l").onclick = () => goal = Math.round(goal / HALF - 1) * HALF; $("turn-r").onclick = () => goal = Math.round(goal / HALF + 1) * HALF;
  const ray = new THREE.Raycaster();
  cv.onpointerdown = e => { down = e.clientX; moved = 0; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (down == null) return; const dx = e.clientX - down; moved += Math.abs(dx); yaw -= dx * 0.005; goal = yaw; down = e.clientX; };
  cv.onpointerup = e => {
    if (down == null) return; down = null; goal = Math.round(yaw / HALF) * HALF;
    if (moved > 8) return;
    const b = cv.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1), cam);
    const hit = ray.intersectObjects(groups, true)[0];
    if (hit) openStation(hit.object.userData.i);
  };
  cv.onpointercancel = () => down = null;
  let live = true, t0 = performance.now();
  const frame = now => {
    if (!live) return; requestAnimationFrame(frame);
    if (document.hidden || !$("ov").hidden) return;
    const w = cv.clientWidth, h = cv.clientHeight, t = (now - t0) / 1e3;
    if (cv.width !== Math.round(w * renderer.getPixelRatio()) || cv.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 95 : 72; cam.updateProjectionMatrix(); }
    yaw += (goal - yaw) * 0.12; cam.rotation.y = -yaw;
    const cur = groups[S.step]; if (cur) cur.userData.tag.position.y = (T.stations[S.step].prop === "door" ? 2.75 : 2.45) + Math.sin(t * 3) * 0.06;
    if (L.fx === "ghost" && !S.calm) { lamp.intensity = 90 * L.dim * (Math.sin(t * 13) > 0.96 || Math.sin(t * 2.3) > 0.985 ? 0.25 : 1); fx.position.set(Math.sin(t * 0.25) * 3.4, 1.3 + Math.sin(t * 1.1) * 0.15, Math.cos(t * 0.25) * 3.4); }
    if (L.fx === "hearts") fx.children.forEach((h, i) => { h.position.y = (h.position.y + 0.004 + (i % 5) * 0.001) % 3.2; });
    if (L.fx === "power") { const p = Math.min(S.step || 0, 5) / 5; lamp.color.set(0xff5544).lerp(new THREE.Color(L.light), p); lamp.intensity = 70 * (0.35 + p * 0.9) * (p < 1 ? 0.85 + Math.sin(t * 4) * 0.15 : 1); amb.intensity = 1.1 + p * 1.6; }
    renderer.render(scene, cam);
  };
  requestAnimationFrame(frame);
  R3 = {stop() { live = false; renderer.dispose(); }};
  labels();
}

// 3D 방 아래의 목록 버튼 (3D를 누르기 어려울 때도 쓸 수 있게)
function chips() {
  $("chips").innerHTML = "";
  T.stations.forEach((st, i) => { const b = el("button", i < S.step ? "done" : i === S.step ? "now" : "", `${i < S.step ? "✔" : i > S.step ? "🔒" : "▶"} ${st.name}`); b.type = "button"; b.dataset.st = i; b.onclick = () => { face(st.wall); openStation(i); }; $("chips").append(b); });
}

// ───────── 화면 전환 ─────────
function screen(name) { for (const s of ["join", "pick", "game", "end"]) $(s).hidden = s !== name; }
function play() {
  T = THEMES[S.theme]; screen("game");
  if (S.step >= T.stations.length) return finish();   // 마지막 문을 열고 엔딩 전에 창을 닫았던 경우
  $("hud-title").textContent = `${T.emoji} ${T.title}`;
  buildRoom(); if (!R3) chips();
}
function pick() {
  if (R3) { R3.stop(); R3 = null; }
  screen("pick"); $("who").textContent = `${S.no}번 ${S.name}`;
  $("cards").innerHTML = "";
  for (const [key, t] of Object.entries(THEMES)) {
    const b = el("button", "tcard", `<span>${t.emoji}</span><b>${t.title}</b><small>${t.tag}</small><em>${t.unit}</em>`); b.type = "button"; b.dataset.theme = key;
    b.onclick = () => { Object.assign(S, {theme: key, step: 0, t0: 0, pen: 0, hints: 0, done: 0, calm: $("calm").checked}); T = THEMES[key]; save(); story(T.intro, () => { S.t0 = Date.now(); save(); play(); }, "시작!"); };
    $("cards").append(b);
  }
}
$("join-form").onsubmit = e => {
  e.preventDefault();
  const no = Math.round(+$("j-no").value), name = $("j-name").value.trim().slice(0, 12);
  if (!(no >= 1 && no <= 99) || !name) return void ($("j-msg").textContent = "번호(1~99)와 이름을 적어 주세요.");
  S.no = no; S.name = name; save(); netStart(); pick();
};
$("again").onclick = () => { S = {room, no: S.no, name: S.name}; save(); pick(); };
$("quit").onclick = () => story(["테마 고르기 화면으로 나갈까요?<br>지금 테마의 진행 상황은 사라져요."], () => { S = {room, no: S.no, name: S.name}; save(); pick(); }, "나가기", true);
$("st-close").onclick = () => $("story").hidden = true;
$("note").onclick = () => story([notebook()], null, "닫기");
setInterval(() => {
  if (!T || !S.t0) return;
  const left = LIMIT - elapsed(), c = $("clock");
  c.textContent = left >= 0 ? `⏱ ${mmss(left)}` : `⏱ +${mmss(-left)} 초과`; c.classList.toggle("late", left < 0); c.classList.toggle("soon", left >= 0 && left < 3 * 60e3);
  $("dots").textContent = T.stations.map((_, i) => i < S.step ? "●" : "○").join("");
}, 500);

// ───────── 접속 알림: 선생님 화면에 "지금 접속 중인지·어디까지 했는지"만 보낸다 ─────────
// escape/<교실 코드>/<기기 익명 uid> = {no, name, theme, step, hints, on, away, done, seen, left}
let netOn = false;
async function netStart() {
  if (netOn || !room || !S.name || typeof fb !== "function") return void ($("net").textContent = room ? "" : "연습 모드");
  netOn = true;
  try {
    const {db, au, auth, d} = await fb();
    const uid = (auth.currentUser || (await au.signInAnonymously(auth)).user).uid;
    const me = db.ref(d, `escape/${room}/${uid}`), quiet = p => p.catch(() => { $("net").textContent = "⚠ 연결 안 됨"; });
    net.put = () => {
      if (!S.name) return;
      // 내 기록을 먼저 쓰고(규칙이 이름·번호를 확인함), 그다음 "창을 닫거나 인터넷이 끊기면 서버가 대신 기록"을 걸어 둔다
      quiet(db.update(me, {no: S.no, name: S.name, theme: S.theme || "", step: S.step || 0, hints: S.hints || 0, done: S.done || 0, on: true, away: document.hidden, seen: db.serverTimestamp()})
        .then(() => db.onDisconnect(me).update({on: false, left: db.serverTimestamp()})).then(() => { $("net").textContent = "📡 연결됨"; }));
    };
    db.onValue(db.ref(d, ".info/connected"), s => { $("net").textContent = s.val() ? "📡 연결됨" : "⚠ 연결 끊김"; s.val() && net.put(); });
    addEventListener("visibilitychange", () => net.put());   // 다른 앱·탭으로 가면 away
    addEventListener("pagehide", () => quiet(db.update(me, {on: false, left: db.serverTimestamp()})));
    addEventListener("pageshow", e => e.persisted && net.put());
  } catch { $("net").textContent = "⚠ 연결 안 됨"; }
}

// 시작: 하던 게임이 있으면 이어서
if (!S.name) screen("join");
else { netStart(); if (S.theme && THEMES[S.theme] && S.t0 && !S.done) play(); else pick(); }
