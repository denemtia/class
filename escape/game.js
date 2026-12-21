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
  const show = () => { $("st-text").innerHTML = lines[i]; $("st-next").textContent = i < lines.length - 1 ? "다음 ▶" : last; };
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
    if (k + 1 < st.steps.length) { S.prog[st.id] = k + 1; save(); labels(); return story([`✨ ${s.ok || "됐다!"}`], () => openStation(i)); }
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
  door: g => { g.add(B(1.5, 2.4, 0.1, 0x3b2a1c, 0, 1.2, 0.05), B(1.24, 2.2, 0.08, 0x8a5a36, 0, 1.12, 0.1)); const k = new THREE.Mesh(new THREE.SphereGeometry(0.07,10,8), new THREE.MeshLambertMaterial({color: 0xf2cc8f})); k.position.set(0.45, 1.1, 0.2); g.add(k, B(0.3, 0.4, 0.06, 0x222a30, 0, 1.45, 0.16)); },
};

// Scene illustrations are drawn once, shared by the cards and room.
function panorama(fx) {
  const c = document.createElement("canvas"), p = c.getContext("2d");
  c.width=768; c.height=384;
  const rail=fx==="hearts", sea=fx==="power";
  const rect=(color,...args)=>{p.fillStyle=color;p.fillRect(...args)};
  const dot=(color,x,y,r)=>{p.fillStyle=color;p.beginPath();p.arc(x,y,r,0,7);p.fill()};
  const poly=(color,...v)=>{p.fillStyle=color;p.beginPath();for(let i=0;i<v.length;i+=2)p.lineTo(v[i],v[i+1]);p.fill()};
  const sky=p.createLinearGradient(0,0,0,320);
  sky.addColorStop(0,rail?"#975397":"#091735"); sky.addColorStop(1,rail?"#ffda9e":sea?"#4995a7":"#687cc0");
  rect(sky,0,0,768,384);
  for(let i=0;i<88;i++)dot("#fff9",i*257%768,i*i*17%224,i%3*.7);
  p.shadowColor=rail?"#ffce92":"#a5eeff";p.shadowBlur=44;
  dot(rail?"#ffefbe":"#e3faff",rail?548:257,106,rail?66:39);p.shadowBlur=0;
  if(sea){
    rect("#103652",0,244,768,140);
    for(let i=0;i<160;i++)rect(i%4?"#65b5c166":"#c8ffff88",i*73%768,246+i*41%139,8+i%43,2);
    poly("#091934",309,280,401,227,488,211,633,285);
    poly("#ffed9966",461,94,0,29,0,184);
    poly("#ecdfc1",425,235,445,99,476,99,495,235);
    rect("#c24940",438,130,44,32);rect("#bc4145",432,188,56,30);
    rect("#122039",427,105,66,10);rect("#ffe694",441,76,38,29);
    poly("#e45c51",427,76,460,50,494,76);
  } else {
    for(let i=0;i<24;i++){
      const y=150+i*71%133;
      rect(rail?"#9b5976":"#182646",i*34,y,36,250);
      for(let j=0;j<5;j++)rect("#ffda9177",i*34+6,y+12+j*23,13,6);
    }
    if(rail){
      rect("#ffeed8",0,258,768,126);rect("#bd4167",0,341,768,15);
      for(let i=0;i<9;i++)rect("#55385a",i*94+6,272,76,52);
      rect("#382845",75,0,114,151);p.font="bold 104px sans-serif";p.fillStyle="#ffefcf";p.fillText("3",103,119);
      rect("#382845",0,12,768,14);
    } else {
      for(let x of [24,640,720])for(let j=0;j<4;j++)poly("#08192c",x,50+j*55,x-85,220+j*55,x+85,220+j*55);
      for(let x of [105,555])rect("#101a31",x,0,14,384);
      rect("#101a31",0,182,768,10);rect("#101a31",0,352,768,32);
    }
  }
  return c;
}
function surface(canvas){
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function furnish(scene,L,floor,shell){
  const rail=L.fx==="hearts",sea=L.fx==="power";
  const steel=rail?0xa55767:0x344760, trim=rail?0xffbd88:sea?0x56cdd4:0xbb8252;
  const tile=document.createElement("canvas");tile.width=tile.height=512;
  const p=tile.getContext("2d");
  p.fillStyle=rail?"#f6d8be":sea?"#4c6579":"#996c50";p.fillRect(0,0,512,512);
  for(let i=0;i<4200;i++){p.fillStyle=i%2?"#ffffff12":"#110d2020";p.fillRect(Math.random()*512,Math.random()*512,rail||sea?2:60,1)}
  p.strokeStyle="#141e3455";p.lineWidth=5;p.strokeRect(0,0,512,512);
  const grain=surface(tile);grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.repeat.set(7,sea||rail?7:26);
  floor.material.map=grain;floor.material.color.set(0xffffff);
  shell.material.color.set(rail?0xffe4d3:sea?0x537689:0x74899a);
  // Painted wall panels and baked pools of light, without shadow maps.
  const panels=document.createElement("canvas"); panels.width=1024; panels.height=384;
  const q=panels.getContext("2d");
  q.fillStyle=rail?"#bfacaa":"#c4c9da";q.fillRect(0,0,1024,384);
  for(let x=0;x<1024;x+=64){
    q.fillStyle="#13233833";q.fillRect(x,0,2,384);
    q.fillStyle="#ffffff44";q.fillRect(x+2,0,1,384);
    for(let y of [58,254])q.fillRect(x+6,y,3,3);
  }
  for(let x of [286,738]){
    const halo=q.createRadialGradient(x,32,4,x,113,215);
    halo.addColorStop(0,sea?"#ff8070":"#fffdeb");halo.addColorStop(1,"#ffffff00");
    q.fillStyle=halo;q.fillRect(0,0,1024,384);
  }
  shell.material.map=surface(panels);
  if(rail)floor.material.color.set(0xbcaea8);
  const view=surface(panorama(L.fx)), bulb=new THREE.MeshBasicMaterial({color:rail?0xff90ba:sea?0xff4738:0xc3faff});
  const fixtures=new THREE.Group();scene.add(fixtures);
  for(let w=0;w<4;w++){
    const wall=new THREE.Group();wall.rotation.y=-w*HALF;fixtures.add(wall);
    const add=(x,y,width,height,d,color,z=.05)=>wall.add(B(width,height,d,color,x,y,z-4.5));
    const art=(map,x,y,width,height,z=.13)=>{
      const m=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map}));
      m.position.set(x,y,z-4.5);wall.add(m);
    };
    add(0,.48,9,.96,.05,steel,0);add(0,.98,9,.05,.06,trim);
    add(0,.11,9,.19,.08,0x212d39);add(0,3.21,9,.22,.26,steel);
    for(let x of [-3.28,3.28,-.65,.65])add(x,1.65,.08,3.3,.06,steel,.012);
    for(let x of [-2,2]){
      const strip=B(sea?.46:2,.07,.28,0xffffff,x,3.08,-4.14);strip.material=bulb;wall.add(strip);
      add(x,3.16,sea?.6:2.12,.1,.36,steel,.36);
    }
    for(let x of [-3.85,3.85]){
      add(x,1.62,.64,2.83,.09,steel);
      for(let j=0;j<8;j++)add(x,1.55+j*.12,.48,.045,.04,trim,.13);
    }
    const center=w===3||rail&&w===2;
    for(let x of center?[-2.32,2.32]:[0]){
      const wide=center?2.38:1.22;
      add(x,1.72,wide+.1,1.46,.09,steel);
      if(rail && !center){
        art(textTexture("03",256,256,150,"#ffe2ab","#322039"),x,1.92,wide,.94);
        art(textTexture("승강장  →",320,104,56,"#fff","#b23764"),x,1.26,wide,.36);
      } else if(!rail&&!sea&&w===1){
        add(x,1.72,wide,1.3,.03,0x845232,.11);
        for(let j=-1;j<=1;j++){add(j*.34,1.68,.055,.65,.08,trim,.18);add(j*.34,2,.24,.14,.1,steel,.19)}
      } else if(!sea&&!rail&&w===3&&x<0){
        art(textTexture("△  기술 실습실",512,256,65,"#f6f3d1","#183d35"),x,1.72,wide,1.32);
      } else art(view,x,1.72,wide,center?1.25:.7);
      if(!center&&!rail&&!(w===1&&!sea)){
        art(textTexture(sea?"LAB   /   0"+(w+1):"실습실   •   0"+(w+1),384,96,52,"#d4f5ff","#112835"),x,2.25,wide,.29);
        for(let j=0;j<3;j++)add(x,1.13+j*.07,wide*.85,.03,.05,steel,.16);
      }
      add(x,1.02,wide+.1,.06,.24,trim,.12);
      if(rail){
        add(x,.49,wide,.14,.52,0xd76083,.36);add(x,.78,wide,.48,.14,0xed849b,.16);
        for(let s of [-1,1])add(x+s*wide*.36,.24,.08,.48,.4,steel,.35);
      }
    }
    if(rail)art(textTexture("03   EXPRESS    •    출발 예정",768,100,54,"#ffda87","#241e39"),0,2.96,3.3,.32);
    if(w<2&&(sea||rail))for(let s of [-1,1])add(s*2,.023,.055,.014,8,trim,4.5);
  }
  // Batch static boxes per wall so off-screen geometry can be culled.
  for(const wall of fixtures.children){
    const boxes=wall.children.filter(m=>m.isMesh&&!m.material.map&&m.material!==bulb);
    const batch=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial(),boxes.length);
    boxes.forEach((m,i)=>{
      const {width,height,depth}=m.geometry.parameters;
      m.scale.set(width,height,depth);m.updateMatrix();batch.setMatrixAt(i,m.matrix);batch.setColorAt(i,m.material.color);
      wall.remove(m);m.geometry.dispose();m.material.dispose();
    });wall.add(batch);
  }
  return bulb;
}
function detail(g,type,fx){
  const rail=fx==="hearts",sea=fx==="power",accent=rail?0xfe8397:sea?0x58d8dc:0xf7be67;
  const add=(x,y,z,w,h,d,col)=>g.add(B(w,h,d,col,x,y,z));
  if(rail||sea)g.children.forEach(m=>m.material.color.lerp(new THREE.Color(rail?0xe68a9a:0x34628b),.48));
  switch(type){
    case "shelf":
      for(const x of [-.78,.78])add(x,1,.27,.07,2,.53,0x493445);
      for(const y of [.57,1.12,1.67])for(const x of [-.5,0,.5])add(x,y,.436,.18,.07,.02,0xffe7b7);
      break;
    case "drawer":
      add(0,1.13,.35,1.48,.09,.8,accent);
      add(-.25,1.27,.4,.12,.24,.12,0x273047);add(-.18,1.42,.4,.46,.16,.18,accent);add(.12,1.42,.4,.16,.1,.12,0x394456);break;
    case "table":
      add(0,.65,.8,1.5,.17,.08,accent);add(0,1.28,.16,1.38,.74,.05,0x20364a);
      for(let i=0;i<5;i++)add(i*.24-.48,1.3,.21,.11,.16+i*.08,.08,accent);break;
    case "box":
      for(let x of [-.29,.29])for(let y of [1.36,1.44,1.52])add(x,y,.65,.34,.035,.02,0x192c3d);
      add(0,1,.72,.31,.35,.08,0x182c3c);add(0,1.09,.77,.21,.06,.02,accent);break;
    case "board":{
      const c=document.createElement("canvas");c.width=512;c.height=256;const p=c.getContext("2d");
      p.fillStyle=rail?"#482c4b":"#155174";p.fillRect(0,0,512,256);
      p.strokeStyle="#ffffff28";for(let i=0;i<512;i+=16){p.strokeRect(i,0,1,256);p.strokeRect(0,i,512,1)}
      p.strokeStyle=rail?"#ffa398":"#b9faf5";p.lineWidth=4;
      if(rail){p.strokeRect(54,120,392,5);for(let x=62;x<480;x+=94){p.fillStyle="#fff";p.beginPath();p.arc(x,122,12,0,7);p.fill()}}
      else for(let x of [70,270]){p.strokeRect(x,60,140,142);p.strokeRect(x+32,98,76,66)}
      const drawing=new THREE.Mesh(new THREE.PlaneGeometry(2.18,1.19),new THREE.MeshBasicMaterial({map:surface(c)}));drawing.position.set(0,1.45,.16);g.add(drawing);break;
    }
    case "panel":
      add(0,1.35,.04,1.73,1.35,.06,accent);
      for(let x of [-.69,.69])for(let y of [.88,1.82])add(x,y,.14,.055,.055,.06,0x929aa8);
      if(rail){
        add(0,.49,.44,1.72,.47,.9,0x313348);
        for(let i=-5;i<=5;i++)add(i*.15,.74,.46,.126,.04,.83,0x8895a0);
        add(-.28,.99,.5,.6,.46,.4,accent);add(-.28,1.25,.5,.2,.07,.08,0x242537);
      }else for(let i=0;i<6;i++)add(i%3*.45-.45,1.6-Math.floor(i/3)*.5,.2,.15,.055,.07,0xe7e6cb);
      break;
    case "map":
      add(0,.63,1.06,1.76,.05,.03,accent);add(.57,1,.5,.13,.42,.13,0xffedd3);add(.57,1.2,.5,.18,.09,.18,0xf25648);break;
    case "door":
      for(let x of [-.66,.66])add(x,1.22,.18,.066,2.36,.1,accent);
      add(0,1.92,.16,1,.41,.03,0x192c43);
      for(let x of [-.34,0,.34])add(x,1.92,.19,.28,.33,.04,0x81cfda);
      add(0,.38,.16,1.12,.24,.03,0x424458);
      if(rail)for(let x of [-.9,.9]){add(x,.56,.65,.29,1.12,1,0xb45576);add(x,1.14,.65,.3,.06,1,accent)}
  }
  // Keep hit testing inside the station group, including instanced details.
  const parts=g.children.filter(o=>o.geometry.type==="BoxGeometry");
  const batch=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial(),parts.length);
  parts.forEach((o,i)=>{
    const {width,height,depth}=o.geometry.parameters;
    o.scale.set(width,height,depth);o.updateMatrix();batch.setMatrixAt(i,o.matrix);batch.setColorAt(i,o.material.color);
    g.remove(o);o.geometry.dispose();o.material.dispose();
  });
  g.add(batch);
  const shade=document.createElement("canvas");shade.width=shade.height=64;
  const ctx=shade.getContext("2d"),grad=ctx.createRadialGradient(32,32,4,32,32,32);
  grad.addColorStop(0,"#050615bf");grad.addColorStop(1,"#05061500");ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2.7,1.6),new THREE.MeshBasicMaterial({map:surface(shade),transparent:true,depthWrite:false}));
  shadow.rotation.x=-HALF;shadow.position.set(0,.036,.42);shadow.raycast=()=>{};g.add(shadow);
  const bar=new THREE.Mesh(new THREE.BoxGeometry(1.38,.045,.05),new THREE.MeshBasicMaterial({color:0xffda64}));
  bar.position.set(0,type==="door"?2.48:2.18,.32);g.add(bar);return bar;
}


function buildRoom() {
  if (R3) { R3.stop(); R3 = null; }
  const cv = $("room"), L = T.look;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({canvas: cv, antialias: true}); } catch { cv.hidden = true; $("turn").hidden = true; return; }   // 3D가 안 되는 기기: 아래 목록 버튼만으로 진행
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(L.wall).multiplyScalar(0.4);
  const cam = new THREE.PerspectiveCamera(72, 1, 0.1, 40); cam.position.set(0, 1.5, 0); cam.rotation.order = "YXZ";
  const shell = new THREE.Mesh(new THREE.BoxGeometry(9, 3.4, 9), new THREE.MeshLambertMaterial({color: L.wall, side: THREE.BackSide})); shell.position.y = 1.7;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshLambertMaterial({color: L.floor})); floor.rotation.x = -HALF; floor.position.y = 0.01;
  const amb = new THREE.AmbientLight(L.light, 2.8 * L.dim), lamp = new THREE.PointLight(L.light, 90 * L.dim, 16); lamp.position.set(0, 3, 0);
  scene.add(shell, floor, amb, lamp);
  const bulb=furnish(scene,L,floor,shell), reduced=matchMedia("(prefers-reduced-motion: reduce)");
  const groups = T.stations.map((st, i) => {
    const g = new THREE.Group(), a = st.wall * HALF; PROPS[st.prop](g); const bar=detail(g,st.prop,L.fx);
    g.position.set(Math.sin(a) * 4.4 + Math.cos(a) * st.x, 0, -Math.cos(a) * 4.4 + Math.sin(a) * st.x); g.rotation.y = -a;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({transparent: true})); tag.scale.set(1.88, 0.47, 1); tag.position.set(0, st.prop === "door" ? 2.75 : 2.45, 0.4); g.add(tag);
    g.userData = {i, tag, bar}; g.traverse(o => o.userData.i = i); scene.add(g); return g;
  });
  const state = i => { const st = T.stations[i]; return S.sol[st.id] ? "done" : !usable(st) ? "lock" : st.source ? "src" : "now"; };
  labels = () => { groups.forEach((g, i) => { const m = g.userData.tag.material, k = state(i); g.userData.bar.visible = k === "now"; m.map?.dispose(); m.map = textTexture(`${{done: "✔", lock: "🔒", src: "🎒", now: "▶"}[k]} ${T.stations[i].name}`, 512, 128, 54, k === "now" ? "#231c13" : "#fff", k === "now" ? "#ffda66" : k === "done" ? "#186448" : k === "src" ? "#126975" : "#101b30ed"); m.needsUpdate = true; }); chips(); };
  // 분위기 효과
  const fx = new THREE.Group(); scene.add(fx);
  if (L.fx === "ghost" && !S.calm) { const m = new THREE.MeshBasicMaterial({color: 0xdfefff, transparent: true, opacity: 0.35}); const body = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.1, 12), m), head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), m); head.position.y = 0.6; fx.add(body, head); }
  if (L.fx === "hearts") for (let i = 0; i < 9; i++) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), new THREE.MeshBasicMaterial({color: i % 2 ? 0xff8fab : 0xffc2d1})); h.position.set(Math.random() * 8 - 4, Math.random() * 3, Math.random() * 8 - 4); fx.add(h); }
  // 시선: 끌면 돌고, 놓으면 가까운 벽을 바라본다
  let yaw = 0, goal = 0, down = null, moved = 0;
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
    if (cv.width !== Math.floor(w * renderer.getPixelRatio()) || cv.height !== Math.floor(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = Math.max(62,2*Math.atan(.82/cam.aspect)*180/Math.PI); cam.updateProjectionMatrix(); }
    yaw += (goal - yaw) * (reduced.matches ? 1 : 0.12); fx.visible=!reduced.matches; cam.rotation.y = -yaw;
    groups.forEach((g, i) => { const st = T.stations[i]; g.userData.tag.position.y = (st.prop === "door" ? 2.75 : 2.45) + (!reduced.matches && state(i) === "now" ? Math.sin(t * 3 + i) * 0.06 : 0); });
    const lit = !L.dark || S.sol[L.dark] ? 1 : 0.08;   // 불을 켜기 전에는 거의 깜깜하다
    amb.intensity = 2.8 * L.dim * lit;
    if (L.fx === "ghost") { lamp.intensity = 90 * L.dim * lit * (!reduced.matches && !S.calm && (Math.sin(t * 13) > 0.96 || Math.sin(t * 2.3) > 0.985) ? 0.74 : 1); fx.position.set(Math.sin(t * 0.25) * 3.4, 1.3 + Math.sin(t * 1.1) * 0.15, Math.cos(t * 0.25) * 3.4); }
    if (L.fx === "hearts") fx.children.forEach((h, i) => { h.position.y = (h.position.y + 0.004 + (i % 5) * 0.001) % 3.2; });
    if (L.fx === "power") { const p = solvedN() / goals().length; lamp.color.set(0xff5544).lerp(new THREE.Color(L.light), p); lamp.intensity = 70 * (0.35 + p * 0.9) * (!reduced.matches && p < 1 ? 0.85 + Math.sin(t * 4) * 0.15 : 1); amb.intensity = 1.1 + p * 1.6; }
    if(L.fx==="hearts") lamp.intensity=36;
    if(L.fx==="ghost") bulb.color.set(0xbdeaff).multiplyScalar(lamp.intensity/50);
    if(L.fx==="power") bulb.color.copy(lamp.color);
    renderer.render(scene, cam);
  };
  requestAnimationFrame(frame);
  R3 = {stop() { live = false; scene.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()}); renderer.dispose(); }};
  labels();
}

// 3D 방 아래의 목록 버튼 (3D를 누르기 어려울 때도 쓸 수 있게)
function chips() {
  $("chips").innerHTML = "";
  T.stations.forEach((st, i) => { const k = S.sol[st.id] ? "done" : !usable(st) ? "" : "now"; const b = el("button", k, `${S.sol[st.id] ? "✔" : !usable(st) ? "🔒" : st.source ? "🎒" : "▶"} ${st.name}`); b.type = "button"; b.dataset.st = i; b.onclick = () => { face(st.wall); openStation(i); }; $("chips").append(b); });
  $("bag").textContent = `🎒 가방 ${S.inv.length}`;
}

// ───────── 화면 전환 ─────────
function screen(name) { for (const s of ["join", "pick", "game", "end"]) $(s).hidden = s !== name; }
function play() {
  T = THEMES[S.theme]; screen("game");
  if (T.stations.some(st => st.final && S.sol[st.id])) return finish();   // 마지막 문을 열고 엔딩 전에 창을 닫았던 경우
  $("hud-title").textContent = `${T.emoji} ${T.title}`;
  buildRoom(); if (!R3) chips();
}
function pick() {
  if (R3) { R3.stop(); R3 = null; }
  screen("pick"); $("who").textContent = `${S.no}번 ${S.name}`;
  $("cards").innerHTML = "";
  for (const [key, t] of Object.entries(THEMES)) {
    const b = el("button", "tcard", `<span>${t.emoji}</span><b>${t.title}</b><small>${t.tag}</small><em>${t.unit}</em>`); b.type = "button"; b.dataset.theme = key; b.prepend(panorama(t.look.fx));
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
