// 방탈출 게임 엔진: 입장 → 테마 고르기 → 3D 방 → 퍼즐 → 엔딩. 내용은 themes.js에 있다.
import * as THREE from "./vendor/three.module.min.js";
import {THEMES} from "./themes.js";

const $ = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const LIMIT = 20 * 60e3, PEN = 30e3, KEY = "escape-v2";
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
    const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(0.6, 6, 3); this.s.add(sun);   // 앞·위·옆면의 밝기가 서로 다르게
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
    const mat = new THREE.MeshLambertMaterial({color: 0xffbd61}), line = new THREE.LineBasicMaterial({color: 0x241d32});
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

// ───────── 가방(인벤토리)과 진행 상태 ─────────
const goals = () => T.stations.filter(s => !s.source);
const solvedN = () => goals().filter(s => S.sol[s.id]).length;
const usable = st => !st.needs || ((st.needs.flags || []).every(f => S.sol[f]) && (st.needs.items || []).every(i => S.inv.includes(i)));
const give = ids => (ids || []).forEach(id => S.inv.includes(id) || S.inv.push(id));
// 물건 카드: 그림이나 이모지 + 이름
const itemChip = id => { const it = T.items[id], b = el("button", "chip" + (it.img ? " pic" : ""), (it.img ? `<img src="${it.img}" alt="">` : `<i>${it.e || "📦"}</i> `) + `<span>${it.n}</span>`); b.type = "button"; b.dataset.item = id; return b; };
const bagHtml = () => `<div class="notes"><b>🎒 가방</b>${S.inv.length ? `<ul>${S.inv.map(id => `<li>${T.items[id].e || "🪵"} <b>${T.items[id].n}</b>${T.items[id].d ? " — " + T.items[id].d : ""}</li>`).join("")}</ul>` : "<p>비어 있어요.</p>"}</div>`;

// ───────── 장면 종류. 각 함수는 화면을 만들고 "작동" 때 부를 함수를 돌려준다 (true 또는 실패 장면 문장) ─────────
let cleanup = [];
const chip = (it, i) => { const b = el("button", "chip" + (it.img ? " pic" : ""), (it.img ? `<img src="${it.img}" alt="">` : "") + (it.t ? `<span>${it.t}</span>` : "")); b.type = "button"; b.dataset.i = i; return b; };
const W = {
  // 물건을 살펴보고 가방에 넣거나 돌려놓는다. 확인 버튼 없이 닫으면 된다
  take(s, box) {
    const list = el("div", "takes"); box.append(list);
    const draw = () => {
      list.innerHTML = "";
      s.items.forEach(id => {
        const it = T.items[id], held = S.inv.includes(id);
        const c = el("div", "tcard2" + (held ? " held" : ""), (it.img ? `<img src="${it.img}" alt="">` : `<i>${it.e}</i>`) + `<b>${it.n}</b><p>${it.d || ""}</p>`);
        const b = el("button", "opt", held ? "↩ 돌려놓기" : "🎒 가방에 넣기"); b.type = "button"; b.dataset.take = id;
        b.onclick = () => {
          if (held) S.inv = S.inv.filter(x => x !== id);
          else if (s.hold && s.items.filter(x => S.inv.includes(x)).length >= s.hold) return say(`한 번에 ${s.hold}개만 들 수 있어요. 들고 있는 것을 먼저 돌려놓으세요.`);
          else S.inv.push(id);
          save(); say(held ? "" : `${it.n}을(를) 가방에 넣었다.`, true); draw();
        };
        c.append(b); list.append(c);
      });
    };
    draw();
    return () => true;
  },
  // 자리마다 물건을 놓고 작동시킨다. 물건은 그 자리의 것(tray)과 가방 속의 것을 쓸 수 있다
  rig(s, box) {
    const at = s.slots.map(() => null); let sel = null;
    const pal = el("div", "tray2"), slots = el("div", "rslots"); box.append(pal, slots);
    const draw = () => {
      pal.innerHTML = ""; slots.innerHTML = "";
      const pool = [...(s.tray || []), ...S.inv].filter(id => !at.includes(id));
      pool.forEach(id => { const c = itemChip(id); if (id === sel) c.classList.add("sel"); c.title = T.items[id].d || ""; c.onclick = () => { sel = sel === id ? null : id; draw(); }; pal.append(c); });
      if (!pool.length) pal.append(el("small", "", at.some(Boolean) ? "모두 놓았어요." : "쓸 수 있는 물건이 없어요. 방 안에서 찾아 가방에 넣어 오세요."));
      const info = sel && T.items[sel].d; if (info) pal.append(el("small", "full", `🔍 ${T.items[sel].n}: ${info}`));
      s.slots.forEach((sl, i) => {
        const d = el("button", "rslot" + (at[i] ? " full" : ""), `<b>${sl.label}</b>`); d.type = "button"; d.dataset.slot = i;
        if (at[i]) { const c = itemChip(at[i]); c.onclick = e => { e.stopPropagation(); at[i] = null; draw(); }; d.append(c); } else d.append(el("em", "", sel ? "여기에 놓기" : "비어 있음"));
        d.onclick = () => { if (!sel) return; at[i] = sel; sel = null; draw(); };
        slots.append(d);
      });
    };
    draw();
    return () => {
      if (at.includes(null)) return "아직 비어 있는 자리가 있어요. 물건을 누르고, 놓을 자리를 누르세요.";
      const bad = at.map((id, i) => id !== s.slots[i].want ? id : null).filter(Boolean);
      if (!bad.length) { S.inv = S.inv.filter(id => !at.includes(id)); return true; }
      const told = bad.find(id => s.fail && s.fail[id]);
      at.forEach((id, i) => { if (id !== s.slots[i].want) at[i] = null; }); sel = null; draw();
      return told ? s.fail[told] : s.why || "작동하지 않는다.";
    };
  },
  // 물건들을 여러 칸에 나눠 싣는다. 틀린 것은 되돌아온다
  sort(s, box) {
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
      if (!tray.children.length) tray.append(el("small", "", "모두 실었어요. (다시 누르면 내릴 수 있어요)"));
    };
    draw();
    return () => {
      if (at.includes(-1)) return "아직 싣지 않은 것이 있어요. 하나를 누르고, 실을 칸을 누르세요.";
      const bad = at.filter((b, i) => b !== s.ans[i]).length;
      if (!bad) return true;
      at.forEach((b, i) => { if (b !== s.ans[i]) at[i] = -1; }); sel = -1; draw();
      return `${s.why || ""} (${bad}개)`;
    };
  },
  // 차단기를 골라 올린다
  switches(s, box) {
    const on = s.items.map(() => false), d = el("div", "sws"); box.append(d);
    const btns = s.items.map((t, i) => { const b = el("button", "sw", `<i></i><span>${t}</span>`); b.type = "button"; b.dataset.sw = i; b.onclick = () => { on[i] = !on[i]; b.classList.toggle("on", on[i]); }; d.append(b); return b; });
    return () => {
      const up = on.map((v, i) => v ? i : -1).filter(i => i >= 0);
      if (up.length === s.ans.length && up.every(i => s.ans.includes(i))) return true;
      const n = up.length; on.fill(false); btns.forEach(b => b.classList.remove("on"));
      return n !== s.ans.length ? `${s.why} 차단기는 꼭 ${s.ans.length}개만 올려야 한다.` : `${s.why} 올린 것 중에 재생 에너지 라인이 섞여 있었다.`;
    };
  },
  // 다이얼 자물쇠: 숫자·방향·글자. 단서는 다른 곳(수첩)에 있다
  dial(s, box) {
    const set = s.set === "digit" ? [..."0123456789"] : s.set === "arrow" ? ["↑", "→", "↓", "←"] : s.set;
    const v = s.ans.map(() => 0), d = el("div", "lock"); box.append(d);
    s.ans.forEach((_, i) => {
      const col = el("div", "dial"), val = el("b", "", set[0]); col.dataset.d = i;
      const turn = (n, t) => { const b = el("button", "", t); b.type = "button"; b.dataset.turn = n; b.onclick = () => { v[i] = (v[i] + n + set.length) % set.length; val.textContent = set[v[i]]; }; return b; };
      col.append(turn(1, "▲"), val, turn(-1, "▼")); d.append(col);
    });
    return () => v.every((x, i) => set[x] === s.ans[i]) || `철컥… ${s.why || "열리지 않는다."}`;
  },
  // 조각을 가열하고, 말랑해진 조각을 열쇠 틀에 눌러 열쇠를 만든다
  heat(s, box) {
    const lab = el("div", "labx"), hot = [false, false]; let made = false; box.append(lab);
    [["A", "soft"], ["B", ""]].forEach(([n, cls], i) => {
      const d = el("div", "piece", `<div class="blk">${n}</div><p>조각 ${n}: 딱딱하다.</p>`), blk = d.querySelector(".blk"), p = d.querySelector("p");
      const h = el("button", "opt", "🔥 가열하기"), pr = el("button", "opt", "🗝️ 틀에 누르기"); h.type = pr.type = "button"; h.dataset.h = i; pr.dataset.press = i;
      h.onclick = () => { hot[i] = true; blk.className = "blk hot " + cls; p.textContent = i ? "조각 B: 뜨거워지기만 하고 그대로다. 전혀 물러지지 않는다." : "조각 A: 말랑말랑해졌다!"; };
      pr.onclick = () => {
        if (!hot[i]) return say(`조각 ${n}은(는) 딱딱해서 틀에 눌리지 않는다. 먼저 가열해 보자.`);
        if (i) return say("조각 B는 아무리 가열해도 물러지지 않아 틀에 눌리지 않는다. 한번 굳으면 다시 녹지 않는 <b>열경화성 플라스틱</b>이다. 냄비 손잡이가 열에 녹지 않는 까닭이다.");
        made = true; blk.className = "blk keyed"; blk.textContent = "🔑"; p.textContent = "조각 A가 틀 모양대로 눌렸다!"; say("열쇠 모양이 됐다! 식으면 꺼내자.", true);
      };
      d.append(h, pr); lab.append(d);
    });
    return () => made || "아직 열쇠가 만들어지지 않았다. 조각을 가열해서 열쇠 틀에 눌러 보자.";
  },
  // 손전등으로 비춘 모양을 보고 세 도면을 칠한다
  draw(s, box) {
    const wrap = el("div", "two"), left = el("div"), mine = {f: blank(), t: blank(), r: blank()};
    box.append(wrap); wrap.append(left, third(mine, true));
    const vv = viewer(left); vv.set(s.model);
    const snaps = el("div", "opts");
    [["f", "🔦 앞에서"], ["t", "🔦 위에서"], ["r", "🔦 오른쪽에서"], ["iso", "돌려 보기"]].forEach(([k, t]) => { const b = el("button", "opt", t); b.type = "button"; b.dataset.snap = k; b.onclick = () => vv.look(k); snaps.append(b); });
    left.append(snaps);
    return () => { const bad = sameViews(mine, views(s.model)); return !bad.length || `${bad.join(", ")}가 그림자와 다르다. 그 방향에서 똑바로 비춘 모양을 다시 보자.`; };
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
      if (Object.values(at).length < 3) return "사진 세 장을 모두 도면 판에 놓아야 한다. 사진을 누르고, 놓을 칸을 누르자.";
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
    return () => { const bad = sameViews(views(h), goal); return !bad.length || `프린터가 삐— 소리를 낸다. ${bad.join(", ")}가 도면과 다르다. 내 블록의 투상도와 도면을 나란히 비교해 보자.`; };
  },
};

// ───────── 이야기 창 · 장면 창 ─────────
function story(lines, then, last = "계속", cancel = false) {
  let i = 0; $("st-close").hidden = !cancel;
  const show = () => { cinematic(lines,i); $("st-text").innerHTML = lines[i]; $("st-next").textContent = i < lines.length - 1 ? "다음 ▶" : last; };
  $("st-next").onclick = () => { if (++i < lines.length) show(); else { $("story").hidden = true; then && then(); } };
  show(); $("story").hidden = false;
}
const notebook = () => `<div class="notes"><b>📒 수첩</b>${S.notes.length ? `<ul>${S.notes.map(n => `<li>${n}</li>`).join("")}</ul>` : "<p>아직 적힌 것이 없어요.</p>"}</div>`;
const say = (t, ok) => { const m = $("ov-msg"); m.innerHTML = t; m.className = ok ? "ok" : "no"; if (!ok && t) { m.style.animation = "none"; m.offsetWidth; m.style.animation = ""; } };
const closeOv = () => { cleanup.forEach(f => f()); cleanup = []; $("ov").hidden = true; $("ov-box").innerHTML = ""; };

function openStation(i) {
  const st = T.stations[i];
  if (S.sol[st.id]) return story([`<b>${st.name}</b> — 이미 해결했다.<br>${st.reward}`], null, "닫기");
  if (!usable(st)) return story([`🔒 <b>${st.name}</b><br>${st.needs.msg}`], null, "닫기");
  S.at = st.name; net.put();
  let hint = 0, check;
  const show = () => {
    cleanup.forEach(f => f()); cleanup = [];
    const k = S.prog[st.id] || 0, s = st.steps[k];
    $("ov-title").textContent = `${st.name} — ${s.title}`;
    $("ov-clue").innerHTML = s.clue || ""; $("ov-note").innerHTML = notebook() + bagHtml();
    $("ov-box").innerHTML = ""; $("ov").hidden = false; $("ov-main").scrollTop = 0;
    $("ov-ok").hidden = s.type === "take"; $("ov-ok").textContent = s.go || "작동";
    check = W[s.type](s, $("ov-box"), () => { S.pen = (S.pen || 0) + PEN; save(); });
  };
  say(""); show();
  $("ov-ok").onclick = () => {
    const k = S.prog[st.id] || 0, s = st.steps[k], r = check();
    if (r !== true) return say(r);
    closeOv();
    if (k + 1 < st.steps.length) { S.prog[st.id] = k + 1; save(); labels(); return story([`✨ ${s.ok || "됐다!"}`], () => objective()===i ? openStation(i) : labels()); }
    S.sol[st.id] = true; S.inv = S.inv.filter(id => !(st.needs?.items || []).includes(id)); give(st.gives); if (st.note) S.notes.push(st.note); save(); labels();
    story([`✨ ${st.reward}`, ...(st.gives ? [`🎒 가방에 들어왔다: <b>${st.gives.map(id => T.items[id].n).join(", ")}</b>`] : []), ...(st.note ? [`📒 수첩에 적었다.<br>${st.note}`] : [])], () => st.final && finish());
  };
  $("ov-hint").onclick = () => {
    if (hint >= st.hints.length) return say(`힌트를 모두 봤어요. 마지막 힌트: ${st.hints.at(-1)}`, true);
    S.hints = (S.hints || 0) + 1; S.pen = (S.pen || 0) + PEN; save();
    say(`💡 힌트 ${hint + 1}/${st.hints.length} (+30초): ${st.hints[hint++]}`, true);
  };
  $("ov-close").onclick = () => { closeOv(); labels(); };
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

// Chapter art. Each atlas contains two story frames and four locations.
const atlases = new Map(), reduce = matchMedia("(prefers-reduced-motion: reduce)");
function still(fx, frame, update) {
  let img = atlases.get(fx);
  if (!img) {
    img = new Image(); img.src = "./img/" + fx + ".webp";
    atlases.set(fx,img);
  }
  const canvas = el("canvas","still");
  canvas.width=621; canvas.height=412;
  const paint=()=>{
    canvas.getContext("2d").drawImage(img,frame%2*627+3,Math.floor(frame/2)*418+3,621,412,0,0,621,412);
    update?.();
  };
  if(img.naturalWidth) paint(); else img.addEventListener("load",paint,{once:true});
  return canvas;
}

function cinematic(lines,i){
  const intro=lines===T.intro, ending=lines===T.outro||lines===T.late;
  $("story").classList.toggle("cinema",intro||ending);
  $("story").querySelector(".film")?.remove();
  if(!intro&&!ending)return;
  const fx=T.look.fx;
  const sequence={ghost:[0,5,2,1,2],hearts:[0,2,1,5],power:[0,2,1,3]};
  const film=el("div","film");
  film.append(still(fx,ending?5:sequence[fx][i]??0),el("b","",T.title+"　"+(i+1)+" / "+lines.length));
  $("st-text").before(film);
}

// Compute the next scene from the existing save, including trips back for tools.
function objective(){
  const {sol,inv,prog}=S;
  const next=T.stations.find(st=>!st.source&&!sol[st.id]);
  if(!next)return T.stations.length-1;
  let id=next.id;
  if(id==="bench"){
    if(!prog.bench&&!T.stations[1].steps[0].items.some(x=>inv.includes(x)))id="shelf";
    if(prog.bench&&!sol.lab&&!inv.includes("key"))id="lab";
  }
  if(id==="labx"&&!inv.length)id="store";
  return T.stations.findIndex(s=>s.id===id);
}
function available(i){
  const st=T.stations[i];
  return !!S.sol[st.id]||i===objective()||(st.source&&usable(st));
}
function visit(i){
  if(!available(i)&&!usable(T.stations[i]))return openStation(i);
  if(!available(i))return story(["🔒 먼저 <b>"+T.stations[objective()].name+"</b>에서 단서를 찾아보자."]);
  face(T.stations[i].wall);openStation(i);
}

const missions={
  sw:"끊어진 전선을 이어 불을 켜자",shelf:"정리함에 쓸 판재를 한 장 고르자",bench:"선배의 정리함을 고치자",lab:"실습대에서 열쇠를 만들자",safe:"선배의 노트로 금고를 열자",board:"손전등으로 도면을 완성하자",door:"완성한 작품을 액자에 넣자",
  belt:"하람이의 가방을 찾아 줘",museum:"전시물을 복구하고 쪽지를 읽어 봐",garage:"터널을 통과할 차를 골라 줘",drone:"드론으로 선물을 받아 줘",desk:"선물을 찍어 승강장을 찾아 줘",gate:"안내표를 단말기에 넣어 줘",
  power:"비상 전원 연결",store:"실험에 필요한 부품 수집",labx:"수소 발전 장치 조립",map:"섬 전체에 전력 분배",village:"마을과 통신 연결",printer:"터빈 부품 출력",tower:"풍력 터빈 재가동"
};
function sceneUI(){
  const i=objective(), st=T.stations[i], fx=T.look.fx;
  $("mission").innerHTML="<small>"+({ghost:"수사 수첩",hearts:"하람의 메시지",power:"LUMI  /  "+solvedN()+" 단계 복구"}[fx])+"</small><b>"+missions[st.id]+"</b>";
  $("mission").onclick=()=>visit(i);
  $("stage").replaceChildren();
  if(fx==="ghost")return;
  const btn=el("button","location");
  const art=still(fx,st.wall+2);
  if(st.x){art.style.objectPosition=st.x<0?"left center":"right center";art.style.transformOrigin=art.style.objectPosition;art.classList.add("focusArt")}
  btn.append(art,el("strong","",st.name+"　→"));
  btn.onclick=()=>visit(i);
  $("stage").append(btn);
  if(fx==="power"){
    art.style.filter="brightness(" + (.62+solvedN()*.075) + ")";
    const grid=el("div","circuit");
    grid.append(still("power",0));
    T.stations.forEach((node,j)=>{
      const pin=el("button",j===i?"lit":S.sol[node.id]?"fixed":"",S.sol[node.id]?"✓":String(j+1));
      const [x,y]=[[13,63],[29,40],[38,75],[52,51],[68,68],[78,41],[90,22]][j];
      pin.style.left=x+"%";pin.style.top=y+"%";pin.ariaLabel=node.name;
      pin.onclick=()=>visit(j);grid.append(pin);
    });
    $("stage").append(grid);
  }
}

// Original translucent chalk spirit, with an apron and a little carpenter's pencil.
function spirit(){
  const c=el("canvas");c.width=256;c.height=352;
  const p=c.getContext("2d");
  const shape=(d,color)=>{const a=new Path2D(d);p.fillStyle=color;p.fill(a);p.strokeStyle="#dcffff";p.lineWidth=3;p.stroke(a)};
  const fog=p.createLinearGradient(0,20,0,330);fog.addColorStop(0,"#eeffff");fog.addColorStop(.6,"#97e5fa");fog.addColorStop(1,"#70cdff08");
  p.shadowColor="#80e6ff";p.shadowBlur=15;
  shape("M50 133 Q28 55 98 38 Q176 9 202 92 Q214 134 191 166 C230 274 123 301 210 322 Q137 336 111 282 Q79 316 54 289 C105 260 20 218 50 133",fog);
  p.shadowBlur=0;
  shape("M46 120 Q20 81 64 44 L50 28 L93 33 Q150 0 197 63 L213 121 Q185 92 167 76 L154 100 L128 75 Q115 91 91 103 L98 79Z","#427694");
  for(const x of [91,159]){
    p.fillStyle="#18475f";p.beginPath();p.ellipse(x,129,9,14,0,0,7);p.fill();
    p.fillStyle="#fff";p.fillRect(x-4,120,6,6);p.fillStyle="#ed9da5";p.fillRect(x-12,151,23,5);
  }
  shape("M117 150 Q126 155 135 150 Q128 173 117 150","#255579");
  shape("M81 177 L101 176 L102 196 H149 L150 176 H169 L181 251 Q126 278 70 250Z","#346383");
  shape("M101 220 H150 V246 H101Z","#235272");
  shape("M165 211 L204 137 L216 129 L215 144 L177 220Z","#f2b950");
  shape("M42 184 Q12 221 79 225 Q104 199 42 184 M194 179 Q224 213 170 222 Q144 198 194 179",fog);
  return c;
}

let R3=null,labels=()=>{},face=()=>{};
const HALF=Math.PI/2;
function buildRoom(){
  R3?.stop();R3=null;face=()=>{};
  const cv=$("room"), fx=T.look.fx, workshop=fx==="ghost";
  document.body.dataset.scene=fx;
  cv.hidden=$("turn").hidden=!workshop;
  $("stage").hidden=workshop;
  labels=()=>{chips();sceneUI()};
  if(!workshop){R3={stop(){}};labels();return}
  let renderer;
  try{renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true})}
  catch{cv.hidden=$("turn").hidden=true;labels();return}
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(70,1,.1,30),walls=[],groups=[];
  const texture=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t};
  for(let w=0;w<4;w++){
    let map;
    map=texture(still(fx,w+2,()=>{if(map)map.needsUpdate=true}));
    const wall=new THREE.Mesh(new THREE.PlaneGeometry(9,5.97),new THREE.MeshBasicMaterial({map}));
    wall.rotation.y=-w*HALF;wall.translateZ(-4.5);walls.push(wall);scene.add(wall);
  }
  const ghost=new THREE.Sprite(new THREE.SpriteMaterial({map:texture(spirit()),transparent:true,depthWrite:false}));
  ghost.scale.set(1.12,1.54,1);ghost.position.set(.37,.12,-4);scene.add(ghost);
  const anchors=[[-2.65,-.04],[2.87,-.26],[-1.65,-.76],[2.83,.46],[-2.31,.12],[2.02,.05],[0,-.24]];
  T.stations.forEach((st,i)=>{
    const a=st.wall*HALF, [x,y]=anchors[i],g=new THREE.Group();
    g.rotation.y=-a;g.translateZ(-4.4);g.translateX(x);
    const hit=new THREE.Mesh(new THREE.PlaneGeometry(i===6?7:3.28,4.7),new THREE.MeshBasicMaterial({visible:false}));
    const tag=new THREE.Sprite(new THREE.SpriteMaterial({transparent:true,depthTest:false}));
    tag.scale.set(2.91,.73,1);tag.position.y=1.94;
    const target=new THREE.Sprite(new THREE.SpriteMaterial({map:textTexture("◎",128,128,108,"#ffea92",null),transparent:true,depthTest:false}));
    target.position.y=i===0?-1.03:y;target.scale.setScalar(.68);
    g.add(hit,tag,target);g.userData={tag,target};g.traverse(o=>o.userData.i=i);groups.push(g);scene.add(g);
  });
  // Project a dimensional beveled switch onto the plate in the artwork.
  const profile=new THREE.Shape();
  profile.moveTo(-.17,-.37);profile.lineTo(.17,-.37);profile.lineTo(.17,.37);profile.lineTo(-.17,.37);profile.closePath();
  const rocker=new THREE.Mesh(new THREE.ExtrudeGeometry(profile,{depth:.09,bevelThickness:.025,bevelSize:.018,bevelSegments:3}),new THREE.MeshStandardMaterial({color:0xd5b893,metalness:.24,roughness:.44}));
  rocker.position.set(-2.49,.02,-4.19);rocker.rotation.x=-.45;
  const light=new THREE.PointLight(0xffdcad,7);light.position.set(-2,1,-2.7);
  scene.add(light,rocker,new THREE.AmbientLight(0xbbeaff,1.2));
  let yaw=0,goal=0,down=null,moved=0,live=true;
  face=w=>{goal=yaw+Math.atan2(Math.sin(w*HALF-yaw),Math.cos(w*HALF-yaw))};
  $("turn-l").onclick=()=>goal=Math.round(goal/HALF-1)*HALF;
  $("turn-r").onclick=()=>goal=Math.round(goal/HALF+1)*HALF;
  const ray=new THREE.Raycaster();
  cv.onpointerdown=e=>{down=e.clientX;moved=0;cv.setPointerCapture(e.pointerId)};
  cv.onpointermove=e=>{if(down==null)return;const dx=e.clientX-down;moved+=Math.abs(dx);yaw-=dx*.005;goal=yaw;down=e.clientX};
  cv.onpointerup=e=>{
    if(down==null)return;down=null;goal=Math.round(yaw/HALF)*HALF;if(moved>8)return;
    const b=cv.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1),cam);
    const hit=ray.intersectObjects(groups,true)[0];if(hit)visit(hit.object.userData.i);
  };
  cv.onpointercancel=()=>down=null;
  labels=()=>{
    const current=objective();
    groups.forEach((g,i)=>{
      const st=T.stations[i],m=g.userData.tag.material,active=current===i;
      m.map?.dispose();m.map=textTexture((active?"▶ ":S.sol[st.id]?"✓ ":available(i)?"↩ ":"🔒 ")+st.name,512,128,55,active?"#261807":"#fff",active?"#ffda79":"#07172cda");m.needsUpdate=true;
      g.userData.target.visible=active;
    });
    rocker.rotation.x=S.sol.sw ? .5 : -.45;
    face(T.stations[current].wall);chips();sceneUI();
  };
  yaw=goal=T.stations[objective()].wall*HALF;
  function frame(ms){
    if(!live)return;requestAnimationFrame(frame);
    if(document.hidden||!$("ov").hidden||!$("story").hidden||$("game").hidden)return;
    const box=$("turn"), span=Math.min(box.clientWidth,box.clientHeight*621/412);
    if(Math.abs(cv.clientWidth-span)>1||Math.abs(cv.clientHeight-span*412/621)>1){
      cv.style.width=span+"px";cv.style.height=span*412/621+"px";
    }
    const w=cv.clientWidth,h=cv.clientHeight;
    if(!w||!h)return;
    if(cv.width!==Math.floor(w*renderer.getPixelRatio())||cv.height!==Math.floor(h*renderer.getPixelRatio())){
      renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=2*Math.atan(1/cam.aspect)*180/Math.PI;cam.updateProjectionMatrix();
    }
    yaw+=(goal-yaw)*(reduce.matches?1:.14);cam.rotation.y=-yaw;
    const calm=S.calm||reduce.matches,t=ms/1000;
    ghost.visible=!calm;ghost.material.opacity=.44+.21*Math.sin(t*.8);ghost.position.y=.16+.12*Math.sin(t);
    const level=S.sol.sw?1:.5;
    walls.forEach(o=>o.material.color.setScalar(level*(!calm&&Math.sin(t*2)>.993 ? .81 : 1)));
    renderer.render(scene,cam);
  }
  requestAnimationFrame(frame);
  R3={stop(){live=false;scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});renderer.dispose()}};
  labels();
}

// 3D 방 아래의 목록 버튼 (3D를 누르기 어려울 때도 쓸 수 있게)
function chips() {
  $("chips").innerHTML = "";
  T.stations.forEach((st, i) => { const k = S.sol[st.id] ? "done" : i===objective() ? "now" : ""; const b = el("button", k, `${S.sol[st.id] ? "✔" : !available(i) ? "🔒" : st.source ? "🎒" : "▶"} ${st.name}`); b.type = "button"; b.dataset.st = i; b.onclick = () => { visit(i); }; $("chips").append(b); });
  $("bag").textContent = `🎒 가방 ${S.inv.length}`;
}

// ───────── 화면 전환 ─────────
function screen(name) { for (const s of ["join", "pick", "game", "end"]) $(s).hidden = s !== name; }
function play() {
  T = THEMES[S.theme]; screen("game");
  if (T.stations.some(st => st.final && S.sol[st.id])) return finish();   // 마지막 문을 열고 엔딩 전에 창을 닫았던 경우
  $("hud-title").textContent = `${T.emoji} ${T.title}`;
  buildRoom(); if (!R3) labels();
}
function pick() {
  if (R3) { R3.stop(); R3 = null; }
  screen("pick"); $("who").textContent = `${S.no}번 ${S.name}`;
  $("cards").innerHTML = "";
  for (const [key, t] of Object.entries(THEMES)) {
    const b = el("button", "tcard", `<span>${t.emoji}</span><b>${t.title}</b><small>${t.tag}</small><em>${t.unit}</em>`); b.type = "button"; b.dataset.theme = key; b.prepend(still(t.look.fx,0));
    b.onclick = () => { Object.assign(S, {theme: key, sol: {}, prog: {}, inv: [], notes: [], at: "", t0: 0, pen: 0, hints: 0, done: 0, calm: $("calm").checked}); T = THEMES[key]; save(); story(T.intro, () => { S.t0 = Date.now(); save(); play(); }, "시작!"); };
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
$("bag").onclick = () => story([bagHtml()], null, "닫기");
setInterval(() => {
  if (!T || !S.t0) return;
  const left = LIMIT - elapsed(), c = $("clock");
  c.textContent = left >= 0 ? `⏱ ${mmss(left)}` : `⏱ +${mmss(-left)} 초과`; c.classList.toggle("late", left < 0); c.classList.toggle("soon", left >= 0 && left < 3 * 60e3);
  $("dots").textContent = goals().map(g => S.sol[g.id] ? "●" : "○").join("");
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
      quiet(db.update(me, {no: S.no, name: S.name, theme: S.theme || "", step: S.theme && S.sol ? Object.keys(S.sol).length : 0, at: (S.at || "").slice(0, 20), hints: S.hints || 0, done: S.done || 0, on: true, away: document.hidden, seen: db.serverTimestamp()})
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
