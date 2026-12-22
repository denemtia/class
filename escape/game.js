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

// 받침에 맞춰 조사를 붙인다: josa("안내 데스크", "은", "는") → "안내 데스크는", ro("스크린도어") → "스크린도어로"
const jong = w => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 : 0; };
const josa = (w, a, b) => w + (jong(w) ? a : b);
const ro = w => w + (jong(w) && jong(w) !== 8 ? "으로" : "로");
// ───────── 가방(인벤토리)과 진행 상태 ─────────
const goals = () => T.stations.filter(s => !s.source);
const solvedN = () => goals().filter(s => S.sol[s.id]).length;
const usable = st => !st.needs || ((st.needs.flags || []).every(f => S.sol[f]) && (st.needs.items || []).every(i => S.inv.includes(i)));
// ── 소리: ElevenLabs로 만든 효과음·이야기 음성·배경음 (audio/). 🔊 버튼으로 끄고 켠다 ──
const VO_SPLIT = new Set(["horror-intro-2", "horror-outro-1", "love-intro-2", "love-outro-1"]), VO_FX = {"horror-intro-1": "unlock", "horror-outro-2": "unlock"};
let muted = localStorage.getItem("escape-mute") === "1", bgm = null, voice = [], voiceTimer = 0;
const SFX = {}, BGM_VOL = .22;
const sfx = n => { if (muted) return; const a = (SFX[n] ||= new Audio(`audio/sfx/${n}.mp3`)).cloneNode(); a.volume = .7; a.play().catch(() => {}); };
const duck = on => bgm && (bgm.volume = on ? .07 : BGM_VOL);
function music(theme) {
  if (bgm?.dataset.theme === theme) { if (!muted && bgm.paused) bgm.play().catch(() => {}); return; }
  bgm?.pause(); bgm = null; if (!theme) return;
  bgm = Object.assign(new Audio(`audio/bgm/${theme}.mp3`), {loop: true, volume: BGM_VOL}); bgm.dataset.theme = theme;
  if (!muted) bgm.play().catch(() => {});
}
function speak(key) {
  clearTimeout(voiceTimer); voice.forEach(a => a.pause()); voice = []; duck(false);
  if (!key || muted) return;
  voice = (VO_SPLIT.has(key) ? [key + "a", key + "b"] : [key]).map(n => new Audio(`audio/vo/${n}.mp3`));
  voice.forEach((a, i) => a.onended = () => voice[i + 1] ? voice[i + 1].play().catch(() => {}) : duck(false));
  if (VO_FX[key]) sfx(VO_FX[key]);
  duck(true); voiceTimer = setTimeout(() => voice[0]?.play().catch(() => duck(false)), VO_FX[key] ? 900 : 150);
}
// 새로 고침 뒤에는 브라우저가 자동 재생을 막으므로 첫 터치 때 배경음을 다시 튼다
addEventListener("pointerdown", () => { if (bgm && bgm.paused && !muted) bgm.play().catch(() => {}); });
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
          else { S.inv.push(id); sfx("take"); }
          save(); say(held ? "" : `${josa(it.n, "을", "를")} 가방에 넣었다.`, true); draw();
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
      // 가방에서는 이 장치에 맞는 부품과 이 장치의 함정 부품만 꺼낸다 (다른 곳에서 담은 물건은 보이지 않게)
      const fits = id => s.slots.some(sl => sl.want === id) || (s.fail && id in s.fail);
      const pool = [...new Set([...(s.tray || []), ...S.inv.filter(fits)])].filter(id => !at.includes(id));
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
  // 수하물 분류기: 가방이 벨트를 타고 오면 분기 게이트를 돌려 알맞은 수송 길로 보낸다
  route(s, box) {
    const MED = ["땅 위의 도로나 철길", "하늘이나 우주", "물 위나 물속"], WAIT = challenge ? 2600 : 1e9, RIDE = 2200;
    const queue = s.items.map((_, i) => i), sent = s.bins.map(() => []);
    let gate = 1, cur = -1, t0 = 0, waitAt = 0, raf = 0, busy = false;
    const st = el("div", "rstage");
    st.innerHTML = `<div class="rbelt"><i class="rroll"></i></div><div class="rgate" style="--g:0"><b></b></div>` +
      `<svg class="rpaths" viewBox="0 0 100 250" preserveAspectRatio="none">${[42, 125, 208].map((y, b) => `<path class="rp p${b}" d="M52 125 C59 125 59 ${y} 66 ${y}"/>`).join("")}</svg>` +
      s.bins.map((n, b) => `<div class="rlane l${b}" data-lane="${b}"><span>${s.lanes?.[b] || ""}</span><b>${n}</b><em>0</em><div class="rgo"></div></div>`).join("");
    const bag = el("div", "rbag"); st.append(bag);
    const gates = el("div", "rgates");
    s.bins.forEach((n, b) => { const k = el("button", "", `${["▲", "▶", "▼"][b] || ""} ${n.replace(" 벨트", "")}`); k.type = "button"; k.dataset.gate = b; k.onclick = () => setGate(b, true); gates.append(k); });
    box.append(el("p", "guide", challenge ? "가방이 분기 게이트에 닿기 전에 갈 길을 골라 게이트를 돌리세요. 게이트 앞에서 잠깐 멈췄다가 그대로 보내집니다." : "가방이 분기 게이트 앞에 서면, 갈 길을 골라 게이트를 돌리세요."), st, gates);
    const lanes = [...st.querySelectorAll(".rlane")];
    const setGate = (b, push) => { gate = b; st.querySelector(".rgate").style.setProperty("--g", b - 1); st.querySelectorAll(".rp").forEach((x, i) => x.classList.toggle("on", i === b)); lanes.forEach((x, i) => x.classList.toggle("on", i === b)); gates.querySelectorAll("button").forEach(x => x.classList.toggle("on", +x.dataset.gate === b)); sfx("tap"); if (push && waitAt) release(); };
    const next = () => { if (!queue.length) { bag.hidden = true; return; } cur = queue.shift(); bag.hidden = false; bag.className = "rbag"; bag.dataset.i = cur; bag.innerHTML = `<small>꼬리표</small>${s.items[cur].t.replace("🧳 ", "")}`; t0 = performance.now(); waitAt = 0; };
    const release = () => {
      waitAt = 0; busy = true; const ok = gate === s.ans[cur], name = s.items[cur].t.replace("🧳 ", "");
      bag.className = "rbag to" + gate;
      setTimeout(() => {
        if (ok) {
          sent[gate].push(cur); lanes[gate].querySelector("em").textContent = sent[gate].length;
          const v = el("i", "veh", s.items[cur].e || "🧳"); lanes[gate].querySelector(".rgo").append(v); sfx("take");
          setTimeout(() => v.remove(), 2600);
        } else { sfx("bad"); queue.push(cur); say(`${josa(name, "은", "는")} ${ro(MED[s.ans[cur]])} 다니는 탈것이다. 가방이 벨트 끝으로 되돌아갔다.`); }
        busy = false; next();
      }, 650);
    };
    const tick = now => {
      raf = requestAnimationFrame(tick); if (!st.isConnected) return cancelAnimationFrame(raf);
      if (cur < 0 || busy || bag.hidden) return;
      const x = Math.min(1, (now - t0) / RIDE); bag.style.setProperty("--x", x);
      if (x >= 1 && !waitAt) waitAt = now;
      if (waitAt && now - waitAt > WAIT) release();
    };
    setGate(1); next(); raf = requestAnimationFrame(tick);
    return () => {
      const left = queue.length + (bag.hidden ? 0 : 1);
      return left ? `아직 보내지 않은 가방이 ${left}개 있다. 가방마다 게이트를 돌려 알맞은 길로 보내자.` : true;
    };
  },
  // 전시실: 자외선 손전등으로 받침에 숨겨 쓴 연도를 비춰 보고, 쓰러진 전시물을 받침대 위에 일으켜 세운다
  exhibit(s, box) {
    const at = s.slots.map(() => null); let sel = null;
    const hall = el("div", "hall"), floor = el("div", "floor"), peds = el("div", "peds"), uv = el("div", "uv", "<i></i>");
    hall.append(peds, floor, uv);
    box.append(el("p", "guide", "🔦 보라색 손전등을 끌어 전시물을 비춰 보세요. 받침에 무언가 숨어 있어요. 쓰러진 전시물을 누르고 받침대를 누르면 일으켜 세웁니다."), hall);
    const card = id => { const it = T.items[id], b = el("button", "exh", `<img src="${it.img}" alt=""><span>${it.n}</span><em class="ink">${s.year[id]}</em>`); b.type = "button"; b.dataset.ex = id; return b; };
    const draw = () => {
      floor.innerHTML = ""; peds.innerHTML = "";
      s.slots.forEach((sl, k) => { const d = el("button", "ped", `<b>${sl.label}</b>`); d.type = "button"; d.dataset.slot = k;
        if (at[k]) { const c = card(at[k]); c.classList.add("up"); c.onclick = e => { e.stopPropagation(); at[k] = null; draw(); }; d.prepend(c); }
        d.onclick = () => { if (!sel) return; const old = at.indexOf(sel); if (old >= 0) at[old] = null; at[k] = sel; sel = null; sfx("tap"); draw(); };
        peds.append(d); });
      s.tray.filter(id => !at.includes(id)).forEach(id => { const c = card(id); c.classList.toggle("sel", sel === id); c.onclick = () => { sel = sel === id ? null : id; draw(); }; floor.append(c); });
      shine();
    };
    // 손전등 빛 안에 들어온 글씨만 보인다
    const shine = () => { const r = uv.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      hall.querySelectorAll(".ink").forEach(n => { const q = n.getBoundingClientRect(), d = Math.hypot(q.left + q.width / 2 - cx, q.top + q.height / 2 - cy); n.style.opacity = Math.max(0, 1 - Math.max(0, d - 40) / 50); }); };
    let drag = null;
    uv.onpointerdown = e => { drag = {x: e.clientX - uv.offsetLeft, y: e.clientY - uv.offsetTop}; uv.setPointerCapture(e.pointerId); };
    uv.onpointermove = e => { if (!drag) return; const W2 = hall.clientWidth - uv.offsetWidth, H2 = hall.clientHeight - uv.offsetHeight;
      uv.style.left = Math.max(0, Math.min(W2, e.clientX - drag.x)) + "px"; uv.style.top = Math.max(0, Math.min(H2, e.clientY - drag.y)) + "px"; shine(); };
    uv.onpointerup = () => drag = null;
    draw();
    return () => {
      if (at.includes(null)) return "받침대가 아직 비어 있다. 전시물 다섯 개를 모두 세워야 조명이 들어온다.";
      const bad = at.filter((id, k) => id !== s.slots[k].want).length;
      if (!bad) return true;
      at.forEach((id, k) => { if (id !== s.slots[k].want) at[k] = null; }); sel = null; draw();
      return `${s.why} (${bad}개가 다시 쓰러졌다)`;
    };
  },
  // 등대 반사경: 거울을 눌러 돌려 등대 불빛을 구조선까지 보낸다
  mirror(s, box) {
    const {cols, rows, src, ship, rocks} = s, m = s.mirrors.map(x => ({...x, o: x.start || "/"}));
    const st = el("div", "mgrid"); st.style.setProperty("--c", cols); st.style.setProperty("--r", rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const k = m.findIndex(x => x.r === r && x.c === c), cell = el(k >= 0 ? "button" : "div", "mcell");
      if (rocks.some(([a, b]) => a === r && b === c)) cell.classList.add("rock");
      if (k >= 0) { cell.type = "button"; cell.dataset.m = k; cell.classList.add("mir"); cell.onclick = () => { m[k].o = m[k].o === "/" ? "\\" : "/"; sfx("tap"); trace(); }; }
      st.append(cell);
    }
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("viewBox", `0 0 ${cols * 10} ${rows * 10}`); svg.classList.add("mbeam");
    st.append(svg, el("i", "msrc", "💡"), el("i", "mship", "🚢"));
    st.querySelector(".msrc").style.top = `calc(${(src + .5) / rows * 100}% - 16px)`; st.querySelector(".mship").style.top = `calc(${(ship + .5) / rows * 100}% - 18px)`;
    box.append(el("p", "guide", "거울을 눌러 기울기를 바꾸세요. 불빛이 바위에 막히거나 바다로 새지 않게, 구조선까지 이어지면 성공!"), st);
    let hit = false;
    function trace() {
      let r = src, c = 0, dr = 0, dc = 1; const pts = [[0, r * 10 + 5]]; hit = false;
      for (let n = 0; n < 60; n++) {
        if (c >= cols) { hit = r === ship; pts.push([cols * 10, r * 10 + 5]); break; }
        if (r < 0 || r >= rows || c < 0) { pts.push([c * 10 + 5 - dc * 5, r * 10 + 5 - dr * 5]); break; }
        if (rocks.some(([a, b]) => a === r && b === c)) { pts.push([c * 10 + 5 - dc * 5, r * 10 + 5 - dr * 5]); break; }
        const k = m.findIndex(x => x.r === r && x.c === c);
        if (k >= 0) { pts.push([c * 10 + 5, r * 10 + 5]); [dr, dc] = m[k].o === "/" ? [-dc, -dr] : [dc, dr]; }
        r += dr; c += dc;
      }
      svg.innerHTML = `<polyline points="${pts.map(p => p.join(",")).join(" ")}"/>`;
      st.querySelectorAll(".mir").forEach(b => { const k = +b.dataset.m; b.dataset.o = m[k].o === "/" ? "a" : "b"; b.innerHTML = `<svg viewBox="0 0 10 10"><line x1="1.5" x2="8.5" y1="${m[k].o === "/" ? 8.5 : 1.5}" y2="${m[k].o === "/" ? 1.5 : 8.5}"/></svg>`; });
      st.classList.toggle("lit", hit);
    }
    trace();
    return () => hit || (s.why || "불빛이 구조선에 닿지 않았다. 빛이 어디서 꺾이고 어디서 막히는지 따라가 보자.");
  },
  // 목공 비밀 상자: 나뭇결을 따라 미는 판만 미끄러진다. 판을 연 순서대로 다음 판 표시가 나온다
  slidebox(s, box) {
    const open = s.panels.map(() => false), wrapEl = el("div", "sbox");
    box.append(el("p", "guide", "판을 손가락으로 쭉 밀어 보세요. 나뭇결(줄무늬) 방향으로만 미끄러지고, 다른 판이 막고 있으면 덜컥 멈춥니다."), wrapEl);
    const D = {left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1]};
    s.panels.forEach((pn, i) => {
      const b = el("div", "spanel g-" + (pn.dir === "left" || pn.dir === "right" ? "h" : "v") + " n-" + pn.dir, `<b>${pn.mark}</b>`), under = el("div", "sunder", pn.under);
      b.dataset.pn = i; wrapEl.append(under, b); under.style.gridArea = b.style.gridArea = pn.at;
      let st0 = null;
      b.onpointerdown = e => { if (open[i]) return; st0 = [e.clientX, e.clientY]; b.setPointerCapture(e.pointerId); };
      b.onpointermove = e => { if (!st0) return; const dx = e.clientX - st0[0], dy = e.clientY - st0[1]; if (Math.hypot(dx, dy) < 28) return;
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"); st0 = null; push(i, dir); };
      b.onpointerup = () => st0 = null;
    });
    function push(i, dir) {
      const pn = s.panels[i], b = wrapEl.querySelector(`[data-pn="${i}"]`);
      // 나뭇결과 같은 축이면 어느 쪽으로 밀어도 된다(선생님 피드백: 홈을 손잡이로 착각)
      const axisOk = (pn.dir === "left" || pn.dir === "right") === (dir === "left" || dir === "right");
      const blocked = s.panels.findIndex((q, j) => q.order < pn.order && !open[j]);
      if (axisOk && blocked < 0) { open[i] = true; b.classList.add("open"); b.style.translate = `${D[dir][0] * 78}% ${D[dir][1] * 78}%`; sfx("take"); return; }
      b.classList.remove("jig"); void b.offsetWidth; b.classList.add("jig"); sfx("bad");
      say(!axisOk ? "끼익… 나뭇결을 거슬러 미니 판이 꽉 걸린다. 줄무늬 방향으로 밀어 보자." : "덜컥. 다른 판이 안에서 막고 있다. 먼저 열어야 할 판이 있다.");
    }
    return () => open.every(Boolean) || "아직 닫힌 판이 있다. 모든 판을 열어야 안쪽 열쇠가 나온다.";
  },
  // 출발 신호: 기관사가 보내는 신호등 순서를 그대로 따라 누른다
  signal(s, box) {
    const lamps = el("div", "slamps"), play = el("button", "opt", "▶ 신호 다시 보기"); play.type = "button";
    const L = s.lamps.map((l, i) => { const b = el("button", "slamp c" + i, `<i></i><span>${l}</span>`); b.type = "button"; b.dataset.lamp = i; b.onclick = () => press(i); lamps.append(b); return b; });
    box.append(el("p", "guide", "기관사 신호를 잘 보고, 같은 순서로 신호등을 누르세요."), lamps, play);
    let got = [], done = false, showing = 0;
    const flash = i => { L[i].classList.add("on"); sfx("tap"); setTimeout(() => L[i].classList.remove("on"), 380); };
    const show = () => { clearTimeout(showing); got = []; let k = 0; const step = () => { if (k < s.seq.length) { flash(s.seq[k++]); showing = setTimeout(step, 650); } }; showing = setTimeout(step, 400); };
    play.onclick = show;
    function press(i) {
      if (done) return; flash(i); got.push(i);
      if (s.seq[got.length - 1] !== i) { got = []; sfx("bad"); say(s.why); return; }
      if (got.length === s.seq.length) { done = true; lamps.classList.add("ok"); say("신호가 맞았다! 출발 버튼을 누르자.", true); }
    }
    show();
    return () => done || "신호 순서를 아직 다 따라 누르지 않았다. ▶ 신호 다시 보기로 다시 확인하자.";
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
    // 단서는 자물쇠 바로 옆에: 벽의 패널(사진·연도·설명)과 붙어 있는 쪽지
    if (s.plaques) { const row = el("div", "plaques"); s.plaques.forEach(p => row.append(el("figure", "plq", (p.img ? `<img src="img/${p.img}.jpg" alt="">` : `<i>${p.e || "🧪"}</i>`) + (p.y ? `<b>${p.y}</b>` : "") + `<figcaption>${p.n}${p.d ? `<small>${p.d}</small>` : ""}</figcaption>`))); box.append(row); }
    if (s.ask) box.append(el("div", "ask", s.ask));
    // 구멍 뚫린 카드를 편지 위에 겹치면 숨은 글자만 보인다
    if (s.letter) {
      const {cols, text, holes} = s.letter, wrap = el("div", "grille"), paper = el("div", "paper"), cardEl = el("div", "gcard");
      paper.style.setProperty("--c", cols); cardEl.style.setProperty("--c", cols);
      [...text].forEach(ch => paper.append(el("span", "", ch)));
      [...text].forEach((ch, i) => { const c = el("i", holes.includes(i) ? "hole" : ""); if (holes.includes(i)) c.dataset.ch = ch; cardEl.append(c); });
      cardEl.append(el("b", "", "♡ 하람이 카드 ♡"));
      wrap.append(paper, cardEl); const gw = el("div", "gwrap"); gw.append(el("p", "guide", "편지는 글자가 뒤죽박죽이다. 하람이 가방에서 나온 구멍 뚫린 카드를 끌어 편지 위에 딱 맞게 겹쳐 보세요."), wrap); box.append(gw);
      let dg = null, ox = 0, oy = 0;
      const put = (x, y) => { ox = x; oy = y; cardEl.style.translate = `${x}px ${y}px`; const on = Math.hypot(x, y) < 18; cardEl.classList.toggle("on", on); if (on && (x || y)) { put(0, 0); sfx("tap"); } };
      cardEl.onpointerdown = e => { dg = {x: e.clientX - ox, y: e.clientY - oy}; cardEl.setPointerCapture(e.pointerId); };
      cardEl.onpointermove = e => dg && put(e.clientX - dg.x, e.clientY - dg.y);
      cardEl.onpointerup = () => dg = null;
      requestAnimationFrame(() => { wrap.style.paddingBottom = paper.offsetHeight + 14 + "px"; put(0, paper.offsetHeight + 14); });
    }
    const v = s.ans.map(() => 0), d = el("div", "lock"); box.append(d);
    s.ans.forEach((_, i) => {
      const col = el("div", "dial"), val = el("b", "", set[0]); col.dataset.d = i;
      const turn = (n, t) => { const b = el("button", "", t); b.type = "button"; b.dataset.turn = n; b.onclick = () => { v[i] = (v[i] + n + set.length) % set.length; val.textContent = set[v[i]]; }; return b; };
      col.append(turn(1, "▲"), val, turn(-1, "▼")); d.append(col);
    });
    return () => v.every((x, i) => set[x] === s.ans[i]) || `철컥… ${s.why || "열리지 않는다."}`;
  },
  // 실습대: 히팅건을 끌어 조각에 대면 온도가 오르고, 떼면 식는다.
  // A(생수병, 열가소성)는 80℃부터 처지며 말랑해지고, B(냄비 손잡이, 열경화성)는 달아올라도 모양이 그대로다.
  // 말랑한 A를 열쇠 틀에 끌어 넣으면 홈을 따라 채워지고, 식으면 열쇠가 된다.
  // 도전 모드: 170℃를 넘기면 묽어져 틀 밖으로 넘친다(온도를 보며 넣어야 한다).
  heat(s, box) {
    const ROOM = 20, SOFT = 80, RUN = challenge ? 170 : 999, CHAR = 260, RATE = 55, COOL = 0.05, TAP = 70;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const P = [{n: "A", name: "생수병 조각", T: ROOM}, {n: "B", name: "냄비 손잡이 조각", T: ROOM}];
    let made = false, pouring = false, gunOn = false, gunAt = -1, sel = -1, charSaid = false, raf = 0, last = performance.now();
    const lab = el("div", "hlab"), pieces = el("div", "hpieces"), bench = el("div", "hbench");
    // 열쇠 틀: 홈(어두운 부분) 위에 녹은 플라스틱(채움)이 왼쪽부터 흘러 들어간다
    const KEYSHAPE = '<circle cx="40" cy="45" r="27"/><rect x="62" y="38" width="122" height="15" rx="3"/><rect x="136" y="50" width="10" height="13"/><rect x="152" y="50" width="10" height="19"/><rect x="168" y="50" width="12" height="11"/>';
    const mold = el("button", "hmold", `<svg viewBox="0 0 200 90" aria-hidden="true"><defs><clipPath id="hkey">${KEYSHAPE}</clipPath></defs>
      <rect x="1" y="1" width="198" height="88" rx="10" class="plate"/><g class="cavity">${KEYSHAPE}</g>
      <g clip-path="url(#hkey)"><rect class="fill" x="0" y="0" width="200" height="90"/></g>
      <circle cx="40" cy="45" r="9" class="hole"/></svg><span class="htag">⚿ 열쇠 틀 — 말랑해진 조각을 여기로 끌어 놓기</span><output class="mtemp"></output>`);
    mold.type = "button"; mold.dataset.mold = "";
    const gun = el("button", "hgun", `<svg viewBox="0 0 120 80" aria-hidden="true"><path d="M34 16h58a12 12 0 0 1 12 12v12a12 12 0 0 1-12 12H72l-7 24H47l5-24H34z" fill="#e8742c" stroke="#5a2a0c" stroke-width="3"/>
      <rect x="3" y="23" width="33" height="20" rx="4" fill="#8d9aa1" stroke="#2e3a40" stroke-width="3"/><rect x="58" y="22" width="30" height="5" rx="2" fill="#ffd8a8"/><circle cx="88" cy="35" r="6" fill="#ffd166" stroke="#5a2a0c" stroke-width="2"/></svg>
      <i class="hair"><b></b><b></b><b></b></i><small>히팅건<br>끌어서 대기</small>`);
    gun.type = "button"; gun.setAttribute("aria-label", "히팅건 — 끌어서 조각에 대고 있으면 뜨거워진다");
    const view = P.map((p, i) => {
      const d = el("div", "hp" + (i ? " thermoset" : " thermoplastic"));
      d.dataset.piece = i;
      d.innerHTML = `<div class="hbody"><i class="drip"></i><i class="smoke"></i><b>${p.n}</b></div>
        <div class="hgauge"><i></i><em style="bottom:${(SOFT - ROOM) / 2.6}%"></em>${challenge ? `<em class="max" style="bottom:${(RUN - ROOM) / 2.6}%"></em>` : ""}</div>
        <output>20℃</output><b class="hname">조각 ${p.n} · ${p.name}</b><p class="hstate">딱딱하다.</p>`;
      const tap = el("button", "opt hsmall", "🔥 탭 가열"), press = el("button", "opt hsmall", "⬇ 틀에 넣기");
      tap.type = press.type = "button"; tap.dataset.h = i; press.dataset.press = i;
      tap.onclick = () => { if (pouring || made) return; p.T = Math.min(p.T + TAP, 320); puff(i); paint(); };
      press.onclick = () => pour(i);
      const row = el("div", "hbtns"); row.append(tap, press); d.append(row); pieces.append(d);
      return {d, body: d.querySelector(".hbody"), out: d.querySelector("output"), bar: d.querySelector(".hgauge i"), st: d.querySelector(".hstate")};
    });
    bench.append(pieces, mold, gun); lab.append(bench); box.append(lab);
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    function paint() {
      P.forEach((p, i) => {
        const v = view[i], h = clamp((p.T - ROOM) / 200, 0, 1), soft = i ? 0 : clamp((p.T - SOFT) / 90, 0, 1);
        v.d.style.setProperty("--h", h.toFixed(3)); v.d.style.setProperty("--s", soft.toFixed(3));
        v.out.textContent = Math.round(p.T) + "℃"; v.bar.style.height = clamp((p.T - ROOM) / 2.6, 0, 100) + "%";
        v.body.classList.toggle("hot", p.T >= 60);
        v.d.classList.toggle("soft", !i && p.T >= SOFT && p.T <= RUN);
        v.d.classList.toggle("runny", !i && p.T > RUN);
        v.d.classList.toggle("char", !!i && p.T > CHAR);
        v.st.textContent = i
          ? (p.T > CHAR ? "녹지 않고 시커멓게 타기 시작했다!" : p.T >= 60 ? "뜨겁게 달았지만 모양은 그대로다." : "딱딱하다.")
          : (p.T > RUN ? "너무 뜨거워 묽게 흘러내린다! 조금 식히자." : p.T >= SOFT ? "말랑말랑해졌다! 지금 틀에 넣자." : p.T >= 55 ? "따뜻해졌지만 아직 딱딱하다." : "딱딱하다.");
        if (!i && (pouring || made)) { v.st.textContent = made ? "열쇠가 되었다." : "틀 안으로 흘러 들어갔다."; v.out.textContent = "—"; }
        v.d.classList.toggle("sel", sel === i);
        v.d.classList.toggle("heating", gunOn && gunAt === i);
      });
      if (!charSaid && P[1].T > CHAR) { charSaid = true; say("조각 B가 녹지 않고 <b>타 버렸다</b>. 한번 굳으면 다시 녹지 않는 <b>열경화성 플라스틱</b>은 열을 받으면 녹는 대신 탄다.", true); }
    }
    const puff = i => { if (reduce) return; view[i].body.animate([{filter: "brightness(1.6)"}, {filter: "none"}], {duration: 400}); };
    // 매 프레임: 히팅건이 대고 있는 조각은 데우고, 나머지는 실온으로 식는다
    function tick(now) {
      if (!lab.isConnected) return;
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      gunAt = -1;
      if (gunOn) {
        // 뜨거운 바람이 닿는 곳(노즐 앞)에서 가장 가까운 조각 하나만 데운다
        const g = gun.getBoundingClientRect(), hx = g.left - 26, hy = g.top + g.width * 0.27;
        let best = 40;
        view.forEach((v, i) => { const r = v.body.getBoundingClientRect(), dx = Math.max(r.left - hx, 0, hx - r.right), dy = Math.max(r.top - hy, 0, hy - r.bottom), d = Math.hypot(dx, dy); if (d < best) { best = d; gunAt = i; } });
      }
      P.forEach((p, i) => { if (pouring && i === 0) return; if (i === gunAt) p.T = Math.min(p.T + RATE * dt, 320); else p.T = ROOM + (p.T - ROOM) * Math.exp(-COOL * dt); });
      gun.classList.toggle("on", gunOn); gun.classList.toggle("aim", gunAt >= 0);
      paint(); raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick); cleanup.push(() => cancelAnimationFrame(raf));
    // 히팅건 끌기
    let grab = null;
    gun.addEventListener("pointerdown", e => {
      if (made || pouring) return;
      e.preventDefault(); gun.setPointerCapture(e.pointerId);
      const g = gun.getBoundingClientRect(); grab = {dx: e.clientX - g.left, dy: e.clientY - g.top}; gunOn = true; gun.classList.add("held");
    });
    gun.addEventListener("pointermove", e => {
      if (!grab) return;
      const b = bench.getBoundingClientRect();
      gun.style.left = clamp(e.clientX - b.left - grab.dx, -20, b.width - gun.offsetWidth + 20) + "px";
      gun.style.top = clamp(e.clientY - b.top - grab.dy, -20, b.height - gun.offsetHeight + 20) + "px";
      gun.style.right = gun.style.bottom = "auto";
    });
    const dropGun = () => { if (!grab) return; grab = null; gunOn = false; gun.classList.remove("held"); gun.style.left = gun.style.top = gun.style.right = gun.style.bottom = ""; };
    gun.addEventListener("pointerup", dropGun); gun.addEventListener("pointercancel", dropGun);
    // 조각 끌어서 틀에 넣기 (또는 조각을 누르고 틀을 눌러도 된다)
    view.forEach((v, i) => {
      let start = null;
      v.body.addEventListener("pointerdown", e => { if (pouring || made) return; e.preventDefault(); v.body.setPointerCapture(e.pointerId); start = {x: e.clientX, y: e.clientY, moved: false}; });
      v.body.addEventListener("pointermove", e => {
        if (!start) return;
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (Math.hypot(dx, dy) > 8) start.moved = true;
        v.body.style.translate = dx + "px " + dy + "px"; v.d.classList.add("drag");
        const m = mold.getBoundingClientRect(); mold.classList.toggle("landing", e.clientX > m.left && e.clientX < m.right && e.clientY > m.top && e.clientY < m.bottom);
      });
      const up = e => {
        if (!start) return;
        const moved = start.moved, land = mold.classList.contains("landing") && e.type === "pointerup";
        start = null; v.body.style.translate = ""; v.d.classList.remove("drag"); mold.classList.remove("landing");
        if (land) pour(i); else if (!moved) { sel = sel === i ? -1 : i; paint(); }
      };
      v.body.addEventListener("pointerup", up); v.body.addEventListener("pointercancel", up);
    });
    mold.onclick = () => { if (sel >= 0) pour(sel); else say("말랑해진 조각을 틀로 끌어 오세요. (조각을 누르고 틀을 눌러도 돼요)"); };
    const bounce = i => { if (!reduce) view[i].body.animate([{translate: "0 0"}, {translate: "0 -14px"}, {translate: "6px 0"}, {translate: "0 0"}], {duration: 380}); };
    // 틀에 넣기
    function pour(i) {
      if (made || pouring) return;
      const p = P[i]; sel = -1;
      if (p.T < (i ? 60 : SOFT)) { bounce(i); return say(`조각 ${p.n}는 아직 딱딱해서 틀에 눌리지 않는다. 먼저 히팅건으로 가열해 보자.`); }
      if (i) { bounce(i); return say("조각 B는 뜨겁게 달았는데도 전혀 물러지지 않아 틀에 눌리지 않는다. 한번 굳으면 다시 녹지 않는 <b>열경화성 플라스틱</b>이다. 냄비 손잡이가 열에 녹지 않는 까닭이다."); }
      if (p.T > RUN) {
        mold.classList.add("spill"); setTimeout(() => mold.classList.remove("spill"), 900);
        p.T = Math.min(p.T, RUN + 12);   // 넘친 만큼 덜어 낸 나머지는 조금 식은 상태
        return say(`너무 뜨거워 묽어진 플라스틱이 틀 밖으로 <b>넘쳐 흘렀다!</b> 열쇠 모양이 잡히지 않는다. 온도계를 보며 <b>${SOFT}~${RUN}℃</b>로 말랑할 때 넣어야 한다. 조금 식혀서 다시 해 보자.`);
      }
      // 성공: 조각이 틀로 들어가 홈을 채우고, 식으면서 굳는다
      pouring = true; view[0].d.classList.add("poured"); mold.classList.add("pouring");
      say("말랑한 플라스틱이 열쇠 홈을 따라 꽉 채워진다…", true);
      const T0 = p.T, fillMs = reduce ? 150 : 1700, coolMs = reduce ? 150 : 2200, t0 = performance.now(), mt = mold.querySelector(".mtemp");
      (function run(now) {
        if (!lab.isConnected) return;
        const t = now - t0, c = clamp((t - fillMs) / coolMs, 0, 1);
        mold.style.setProperty("--fill", clamp(t / fillMs, 0, 1).toFixed(3)); mold.style.setProperty("--cool", c.toFixed(3));
        mt.textContent = Math.round(T0 - (T0 - 40) * c) + "℃";
        if (t < fillMs + coolMs) return requestAnimationFrame(run);
        made = true; pouring = false; mold.classList.remove("pouring"); mold.classList.add("done", "keyed");
        mold.querySelector(".htag").textContent = "🔑 열쇠 모양으로 굳었다!";
        say("식으면서 단단하게 굳었다. 열가소성 플라스틱은 열을 가하면 부드러워져 모양을 바꿀 수 있고, 식으면 그 모양으로 굳는다. 이제 <b>열쇠 꺼내기</b>!", true);
      })(t0);
    }
    paint();
    return () => made || (pouring ? "아직 굳는 중이다. 조금만 기다리자." : "아직 열쇠가 만들어지지 않았다. 히팅건으로 조각을 데워 말랑할 때 열쇠 틀에 넣어 보자.");
  },
  // 열쇠 돌리기: 열쇠를 손가락으로 잡고 돌린다. 목표 각도에서 손을 떼면 열리고, 너무 돌리면 헛돌아 처음으로 돌아간다.
  turn(s, box) {
    const has = S.inv.includes(s.need), STEP = 30, SLACK = 15, OVER = 45;
    let ang = 0, open = false, drag = null;
    const wrap = el("div", "tturn"), ticks = Array.from({length: 12}, (_, i) => { const a = i * 30 * Math.PI / 180, x = 100 + 78 * Math.sin(a), y = 100 - 78 * Math.cos(a); return `<text x="${x}" y="${y + 6}">${i || 12}</text>`; }).join("");
    wrap.innerHTML = `<div class="tlock"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="96" class="tface"/>${ticks}
      <circle cx="100" cy="100" r="34" class="tplug"/><g class="tkey"${has ? "" : ' style="display:none"'}><rect x="94" y="30" width="12" height="70" rx="5"/><circle cx="100" cy="26" r="16"/><circle cx="100" cy="26" r="6" class="thole"/></g>
      <rect x="96" y="${has ? 112 : 86}" width="8" height="${has ? 22 : 28}" rx="3" class="tslot"/></svg></div>
      <p class="tinfo">${has ? "열쇠를 손가락으로 잡고 돌려 보세요." : "열쇠 구멍이 비어 있다."}</p>`;
    const rot = el("div", "opts tbtns");
    [[-STEP, "⟲ 한 칸 되돌리기"], [STEP, "⟳ 한 칸 돌리기"]].forEach(([d, t]) => { const b = el("button", "opt hsmall", t); b.type = "button"; b.dataset.rot = d; b.onclick = () => { if (!has || open) return; set(ang + d); settle(); }; rot.append(b); });
    wrap.append(rot); box.append(wrap);
    const svg = wrap.querySelector("svg"), key = wrap.querySelector(".tkey"), plug = wrap.querySelector(".tplug"), info = wrap.querySelector(".tinfo");
    const set = a => { ang = Math.max(0, a); key.style.transform = plug.style.transform = `rotate(${ang}deg)`; if (ang > s.target + OVER) jam(); };
    const jam = () => { ang = 0; drag = null; wrap.classList.add("jam"); setTimeout(() => wrap.classList.remove("jam"), 500); key.style.transform = plug.style.transform = "rotate(0deg)"; say("끼익… 너무 많이 돌려서 열쇠가 헛돈다. 처음 자리(12시)로 돌아왔다. " + (s.why || "")); };
    const settle = () => { if (Math.abs(ang - s.target) <= SLACK) { set(s.target); open = true; wrap.classList.add("open"); info.textContent = "찰칵! 걸쇠가 풀렸다."; say("찰칵! 걸쇠가 풀렸다. 이제 뚜껑을 열자.", true); } };
    const center = () => { const r = svg.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const angleAt = e => { const [cx, cy] = center(); return Math.atan2(e.clientX - cx, cy - e.clientY) * 180 / Math.PI; };
    svg.addEventListener("pointerdown", e => { if (!has || open) return; e.preventDefault(); svg.setPointerCapture(e.pointerId); drag = angleAt(e); });
    svg.addEventListener("pointermove", e => { if (drag == null) return; const a = angleAt(e); let d = a - drag; if (d > 180) d -= 360; if (d < -180) d += 360; drag = a; set(ang + d); });
    const up = () => { if (drag == null) return; drag = null; settle(); };
    svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
    return () => { if (!has) return "열쇠 구멍이 비어 있다. 열쇠부터 구해 오자."; if (!open) return "아직 걸쇠가 걸려 있다. " + (s.why || ""); S.inv = S.inv.filter(x => x !== s.need); return true; };
  },
  // 배관·전선 잇기: 단자를 누르고 이어질 단자를 누르면(또는 끌면) 선이 생긴다. 선을 누르면 끊어진다.
  connect(s, box, penalize) {
    const fit = {};   // 자리에 실제로 끼운 부품
    const board = el("div", "cboard"), lines = document.createElementNS("http://www.w3.org/2000/svg", "svg"), links = new Set();
    const bagRow = el("div", "tray2 ctray"); let hold = null;
    lines.classList.add("clines"); board.append(lines);
    const key = (a, b) => [a, b].sort().join("|");
    const cards = {};
    function build() {
      for (const [id, p] of Object.entries(s.parts)) {
        const gone = p.need && !fit[id];
        const card = cards[id] || el("div", "cpart"); cards[id] = card; card.className = "cpart" + (gone ? " gone" : "");
        const tag = "ABCDEFG"[Object.keys(s.parts).filter(k => s.parts[k].need).indexOf(id)];
        card.innerHTML = gone ? `<i>❔</i><b>빈 자리 ${tag}</b><button type="button" class="csock" data-sock="${id}">단자를 보고 알맞은 부품 끼우기</button>` : `<i>${p.e}</i><b>${p.n}</b>`;
        card.style.left = p.x + "%"; card.style.top = p.y + "%";
        for (const [pid, label] of Object.entries(p.ports)) { const b = el("button", "cport", `<span>${label}</span>`); b.type = "button"; b.dataset.port = id + "." + pid; b.disabled = gone; card.append(b); }
        if (!card.isConnected) board.append(card);
      }
      bagRow.innerHTML = "";
      const inv = S.inv.filter(x => !Object.keys(fit).some(k => fit[k] === x));
      if (!inv.length) bagRow.append(el("small", "", "가방이 비어 있다. 부품 창고에서 필요한 것을 챙겨 오자."));
      inv.forEach(x => { const c = itemChip(x); c.classList.toggle("sel", hold === x); c.onclick = () => { hold = hold === x ? null : x; build(); }; bagRow.append(c); });
    }
    board.addEventListener("click", e => {
      const sock = e.target.closest(".csock"); if (!sock) return; e.stopPropagation();
      if (!hold) { say("가방에서 끼울 물건을 먼저 누르세요."); return; }
      const id = sock.dataset.sock, p = s.parts[id], it = T.items[hold];
      if (p.need === hold) { fit[id] = hold; hold = null; sfx("ok"); build(); requestAnimationFrame(draw); return; }
      sfx("bad"); penalize && penalize();
      say((s.junk && s.junk[hold]) || `${josa(it.n, "을", "를")} 끼워 봤지만 단자가 맞지 않는다. 이 자리에 달린 입구와 출구를 다시 살펴보자.`); hold = null; build();
    }, true);
    box.append(el("p", "guide", "🎒 가방"), bagRow, board);
    build();
    let pick = null, tmp = null, dragEnd = 0;
    const pos = id => { const b = board.querySelector(`[data-port="${id}"]`).getBoundingClientRect(), r = board.getBoundingClientRect(); return [b.left - r.left + b.width / 2, b.top - r.top + b.height / 2]; };
    const draw = () => {
      const r = board.getBoundingClientRect(); lines.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`); lines.innerHTML = "";
      for (const k of links) { const [a, b] = k.split("|"), [x1, y1] = pos(a), [x2, y2] = pos(b), mx = (x1 + x2) / 2;
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path"); path.setAttribute("d", `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`); path.dataset.link = k; path.classList.add("clink"); lines.append(path); }
      if (tmp) { const [x1, y1] = pos(tmp.from); const l = document.createElementNS("http://www.w3.org/2000/svg", "line"); Object.entries({x1, y1, x2: tmp.x - r.left, y2: tmp.y - r.top}).forEach(([k, v]) => l.setAttribute(k, v)); l.classList.add("ctmp"); lines.append(l); }
      board.querySelectorAll(".cport").forEach(b => { b.classList.toggle("sel", b.dataset.port === pick); b.classList.toggle("on", [...links].some(k => k.split("|").includes(b.dataset.port))); });
    };
    // 선을 하나 이을 때마다 바로 맞는지 알려 준다(수업 피드백: 다 잇고 나서야 알 수 있어 포기)
    const want0 = new Set(s.links.map(([a, b]) => key(a, b)));
    const join = (a, b) => { if (a.split(".")[0] === b.split(".")[0]) return; const k = key(a, b);
      if (links.has(k)) { links.delete(k); return; }
      if (!want0.has(k)) { sfx("bad"); say((s.bad && s.bad[k]) || s.why || "그 둘은 이어지지 않는다."); return; }
      links.add(k); sfx("tap"); say(links.size === want0.size ? "모든 배관과 전선이 이어졌다! 아래 버튼으로 장치를 켜 보자." : `연결 성공! (${links.size} / ${want0.size})`, true); };
    board.addEventListener("click", e => {
      if (performance.now() - dragEnd < 350) return;   // 끌어서 이은 직후의 클릭은 무시
      const port = e.target.closest(".cport"), path = e.target.closest(".clink");
      if (path) { links.delete(path.dataset.link); draw(); return; }
      if (!port || port.disabled) return;
      const id = port.dataset.port; if (!pick) pick = id; else if (pick === id) pick = null; else { join(pick, id); pick = null; }
      draw();
    });
    board.addEventListener("pointerdown", e => { const port = e.target.closest(".cport"); if (!port || port.disabled) return; tmp = {from: port.dataset.port, x: e.clientX, y: e.clientY, moved: false}; });
    board.addEventListener("pointermove", e => { if (!tmp) return; if (Math.hypot(e.clientX - tmp.x, e.clientY - tmp.y) > 10) tmp.moved = true; tmp.x = e.clientX; tmp.y = e.clientY; if (tmp.moved) { e.preventDefault(); draw(); } });
    board.addEventListener("pointerup", e => {
      if (!tmp) return; const t = tmp; tmp = null;
      if (!t.moved) { draw(); return; }
      const over = document.elementFromPoint(e.clientX, e.clientY)?.closest(".cport");
      if (over && !over.disabled && over.dataset.port !== t.from) { join(t.from, over.dataset.port); pick = null; }
      draw(); dragEnd = performance.now();
    });
    const ro2 = new ResizeObserver(draw); ro2.observe(board); cleanup.push(() => ro2.disconnect());
    requestAnimationFrame(draw);
    return () => {
      const empty = Object.entries(s.parts).filter(([id, p]) => p.need && !fit[id]);
      if (empty.length) return `아직 빈 자리가 ${empty.length}곳 있다. 단자를 보고 가방에서 알맞은 부품을 골라 끼우자.`;
      const want = new Set(s.links.map(([a, b]) => key(a, b)));
      const extra = [...links].filter(k => !want.has(k));
      if (extra.length) { const why = extra.map(k => s.bad && s.bad[k]).find(Boolean); extra.forEach(k => links.delete(k)); draw(); return (why || s.why || "맞지 않는 연결이 있다.") + (extra.length > 1 ? ` (틀린 연결 ${extra.length}개를 뺐다)` : " (틀린 연결을 뺐다)"); }
      const left = [...want].filter(k => !links.has(k)).length;
      if (left) return `아직 이어지지 않은 곳이 ${left}군데 있다. 기체와 전기가 어디서 나와 어디로 가야 하는지 따라가 보자.`;
      board.classList.add("live"); S.inv = S.inv.filter(x => !Object.values(s.parts).some(p => p.need === x));
      return true;
    };
  },
  // 섬 지도: 이름 없는 지도 칸을 눌러 지형을 살펴보고, 발전기를 알맞은 칸에 세운다.
  grid(s, box) {
    const cells = s.map.join("").split(""), W = s.map[0].length, at = {}; let sel = null;
    const pal = el("div", "tray2"), info = el("p", "ginfo", "칸을 눌러 어떤 곳인지 살펴보세요."), map = el("div", "gmap");
    map.style.gridTemplateColumns = `repeat(${W}, 1fr)`; box.append(pal, info, map);
    const draw = () => {
      pal.innerHTML = ""; map.innerHTML = "";
      s.tray.filter(id => !Object.values(at).includes(id)).forEach(id => { const c = itemChip(id); if (id === sel) c.classList.add("sel"); c.onclick = () => { sel = sel === id ? null : id; draw(); }; pal.append(c); });
      cells.forEach((k, i) => {
        const t = s.land[k], b = el("button", "gcell slot k-" + k, `<i>${t.e}</i><small>${t.s || t.n}</small>`); b.type = "button"; b.dataset.slot = i; b.title = t.n;
        if (at[i]) { const c = itemChip(at[i]); c.onclick = e => { e.stopPropagation(); delete at[i]; draw(); }; b.append(c); b.classList.add("full"); }
        b.onclick = () => { info.innerHTML = `<b>${t.n}</b> — ${t.d}`; if (!sel || at[i]) return; at[i] = sel; sel = null; draw(); };
        map.append(b);
      });
    };
    draw();
    return () => {
      const placed = Object.entries(at);
      const bad = placed.find(([i, id]) => !s.need[id] || cells[i] !== s.need[id]);
      if (bad) { const [i, id] = bad; delete at[i]; draw(); return (s.fail && s.fail[id]) || (cells[i] === "~" && s.sea?.[id]) || s.why[id] || "그 자리에는 맞지 않는다."; }
      const left = Object.keys(s.need).filter(id => !placed.some(([, x]) => x === id));
      if (left.length) return `아직 세우지 않은 발전기가 ${left.length}기 있다. 지도를 눌러 알맞은 곳을 찾아보자.`;
      return true;
    };
  },
  // 드론 힘 화살표: 화살표 끝 칸에 힘 이름표를 붙인다. 도전 모드는 양력·추력 화살표 길이를 직접 맞춰 균형을 잡는다.
  forces(s, box) {
    const U = 9, F = {up: s.load, down: s.load, left: s.wind, right: s.wind}, adj = {up: challenge ? 4 : s.load, right: challenge ? 6 : s.wind};
    const at = s.slots.map(() => null); let sel = null;
    const pal = el("div", "tray2"), stage = el("div", "fstage"); box.append(pal, stage);
    stage.innerHTML = `<svg viewBox="-150 -150 300 300" aria-hidden="true"><defs><marker id="fhead" viewBox="0 0 10 10" refX="5" refY="5" markerUnits="userSpaceOnUse" markerWidth="20" markerHeight="20" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>
      <g class="fgo"><text x="-140" y="-128">선로 건너편으로 →</text><path d="M-132 -112h70M-120 -100h52M-132 -88h70"/></g><g class="fdrone"><rect x="-34" y="-10" width="68" height="20" rx="8"/><circle class="fcam" cx="38" cy="0" r="5"/><line x1="-46" y1="-14" x2="-22" y2="-14"/><line x1="22" y1="-14" x2="46" y2="-14"/><rect x="-14" y="10" width="28" height="22" rx="3" class="fbox"/><text x="0" y="26">🎁</text></g>
      ${["up", "down", "left", "right"].map(d => `<line class="farrow a-${d}" marker-end="url(#fhead)"/><text class="fnum n-${d}"></text>`).join("")}
      ${challenge ? '<circle class="fgrip g-up" r="13"/><circle class="fgrip g-right" r="13"/>' : ""}</svg>`;
    const slotEls = s.slots.map((sl, i) => { const b = el("button", "slot fslot f-" + sl.dir, "<em>?</em>"); b.type = "button"; b.dataset.slot = i; b.onclick = () => { if (!sel) return; at[i] = sel; sel = null; draw(); }; stage.append(b); return b; });
    const ctl = el("div", "opts fadj");
    if (challenge) [["up", "양력"], ["right", "추력"]].forEach(([d, n]) => { for (const v of [-1, 1]) { const b = el("button", "opt hsmall", `${n} ${v > 0 ? "＋" : "－"}`); b.type = "button"; b.dataset.adj = d + (v > 0 ? "+" : "-"); b.onclick = () => { adj[d] = Math.max(0, Math.min(12, adj[d] + v)); paint(); }; ctl.append(b); } });
    stage.after(ctl);
    const svg = stage.querySelector("svg");
    const len = d => (d === "up" || d === "right" ? adj[d] : F[d]) * U;
    function paint() {
      const dir = {up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]};
      for (const [d, [vx, vy]] of Object.entries(dir)) {
        const st = vy ? 34 : 50, l = len(d), a = svg.querySelector(".a-" + d), t = svg.querySelector(".n-" + d);
        a.setAttribute("x1", vx * st); a.setAttribute("y1", vy * st); a.setAttribute("x2", vx * (st + l)); a.setAttribute("y2", vy * (st + l));
        t.setAttribute("x", vx * (st + l / 2) + (vy ? 18 : 0)); t.setAttribute("y", vy * (st + l / 2) + (vx ? -8 : 4)); t.textContent = (d === "up" || d === "right") ? adj[d] : F[d];
        a.classList.toggle("adj", challenge && (d === "up" || d === "right"));
        const g = svg.querySelector(".g-" + d); if (g) { g.setAttribute("cx", vx * (st + l)); g.setAttribute("cy", vy * (st + l)); }
      }
      const dy = Math.max(-1, Math.min(1, (F.down - adj.up) / 4)), dx = Math.max(-1, Math.min(1, (adj.right - F.left) / 4));
      svg.querySelector(".fdrone").style.transform = `translate(${dx * 10}px, ${dy * 12}px) rotate(${dx * 8}deg)`;
      stage.classList.toggle("drift", challenge && (dx !== 0 || dy !== 0));
    }
    // 화살표 끝을 끌어 길이 조절 (도전 모드)
    let pull = null;
    svg.addEventListener("pointerdown", e => { const a = e.target.closest(".farrow.adj,.fgrip"); if (!a) return; e.preventDefault(); svg.setPointerCapture(e.pointerId); pull = a.matches(".a-up,.g-up") ? "up" : "right"; });
    svg.addEventListener("pointermove", e => { if (!pull) return; const r = svg.getBoundingClientRect(), sc = 300 / r.width, x = (e.clientX - r.left) * sc - 150, y = (e.clientY - r.top) * sc - 150;
      adj[pull] = Math.max(0, Math.min(12, Math.round(((pull === "up" ? -y - 34 : x - 50)) / U))); paint(); });
    const end = () => pull = null; svg.addEventListener("pointerup", end); svg.addEventListener("pointercancel", end);
    function draw() {
      pal.innerHTML = "";
      s.tray.filter(id => !at.includes(id)).forEach(id => { const c = itemChip(id); if (id === sel) c.classList.add("sel"); c.onclick = () => { sel = sel === id ? null : id; draw(); }; pal.append(c); });
      slotEls.forEach((b, i) => { b.innerHTML = ""; if (at[i]) { const c = itemChip(at[i]); c.onclick = e => { e.stopPropagation(); at[i] = null; draw(); }; b.append(c); } else b.append(el("em", "", "?")); b.classList.toggle("full", !!at[i]); });
    }
    draw(); paint();
    return () => {
      if (at.includes(null)) return "아직 이름표가 붙지 않은 화살표가 있다. 화살표가 가리키는 방향을 보고 이름표를 붙이자.";
      const wrong = at.map((id, i) => id !== s.slots[i].want ? id : null).filter(Boolean);
      if (wrong.length) { const told = wrong.find(id => s.fail && s.fail[id]); at.forEach((id, i) => { if (id !== s.slots[i].want) at[i] = null; }); draw(); return told ? s.fail[told] : s.why; }
      if (challenge && (adj.up !== F.down || adj.right !== F.left)) {
        const v = adj.up > F.down ? "위로 솟구친다" : adj.up < F.down ? "아래로 처진다" : "", h = adj.right > F.left ? "점점 빨라진다" : adj.right < F.left ? "점점 느려진다" : "";
        return `드론이 ${[v, h].filter(Boolean).join(", 그리고 ")}. 위아래 힘끼리, 앞뒤 힘끼리 크기가 같아야 같은 높이에서 같은 빠르기로 난다.`;
      }
      stage.classList.add("fly"); return true;
    };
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
  const group = lines === T?.intro ? "intro" : lines === T?.outro ? "outro" : lines === T?.late ? "late" : "";
  const show = () => { speak(group && `${S.theme}-${group}-${i}`); cinematic(lines,i); $("st-text").innerHTML = lines[i]; $("st-next").textContent = i < lines.length - 1 ? "다음 ▶" : last; };
  $("st-next").onclick = () => { if (++i < lines.length) show(); else { speak(); $("story").hidden = true; then && then(); } };
  show(); $("story").hidden = false;
}
const notebook = () => `<div class="notes"><b>📒 수첩</b>${S.notes.length ? `<ul>${S.notes.map(n => `<li>${n}</li>`).join("")}</ul>` : "<p>아직 적힌 것이 없어요.</p>"}</div>`;
const say = (t, ok) => { const m = $("ov-msg"); m.innerHTML = t; m.className = ok ? "ok" : "no"; if (!ok && t) { sfx("bad"); m.style.animation = "none"; m.offsetWidth; m.style.animation = ""; } };
const closeOv = () => { cleanup.forEach(f => f()); cleanup = []; $("ov").hidden = true; $("ov-box").innerHTML = ""; };

// All controls below operate the existing puzzle buttons. No answers are kept in the UI.
const challenge=true;   // 연습 모드는 없앴다(사용자 요청). 도전 모드 장치만 쓴다
function controls(st,k,s) {
  const box=$("ov-box"), main=$("ov-main"), scope=new AbortController();
  const listen=(o,type,fn,capture=false)=>o.addEventListener(type,fn,{signal:scope.signal,capture});
  const q=sel=>box.querySelector(sel), all=sel=>[...box.querySelectorAll(sel)];
  const shell=$("ov"), clue=$("ov-clue");
  shell.dataset.device=st.id; shell.dataset.type=s.type;
  $("ov-more").open=false;
  const guide=el("div","guide");
  box.before(guide);
  const tips={rig:"부품을 끌어 장착하세요. 눌러서 선택한 뒤 자리를 눌러도 돼요.",take:"가방에 담거나 꺼낼 물건을 고르세요.",dial:"바퀴를 위아래로 밀어 돌리세요.",sort:"수하물을 해당 벨트로 끌어 놓으세요.",draw:"칸을 누르거나 선을 그리듯 쓸어 칠하세요.",place:"세 방향을 촬영하고 사진을 도면 판에 끌어 놓으세요.",build:"바닥을 눌러 쌓고 아래로 밀어 한 층씩 빼세요.",switches:"레버를 위로 밀어 켜고 아래로 내려 끄세요.",turn:"열쇠를 손가락으로 잡고 시계 방향으로 돌리세요. 맞는 자리에서 손을 떼면 걸쇠가 풀려요.",connect:"단자를 누르고 이어질 단자를 누르세요(끌어서 이어도 돼요). 이어진 선을 누르면 끊어져요.",grid:"지도 칸을 눌러 어떤 곳인지 살펴보고, 발전기를 알맞은 칸으로 끌어 놓으세요.",forces:"이름표를 화살표 끝 물음표 칸으로 끌어 놓으세요."+(challenge?" 양력·추력 화살표는 끝을 끌어 길이를 바꿀 수 있어요.":""),heat:"히팅건을 끌어 조각에 대고 데우세요. 온도계를 보며 말랑할 때 조각을 열쇠 틀로 끌어 놓으세요."};
  guide.textContent=tips[s.type];
  const facts=el("details","facts");
  const summary=el("summary","","단서 펼치기");
  clue.before(facts);facts.append(summary,clue);facts.open=!["dial","draw","place","build"].includes(s.type)&&st.id!=="sw";
  if(st.id==="sw")guide.textContent="길게 늘어나고 전기가 통하는 막대를 전선 사이에 끼우세요."+(challenge?" 두 손가락으로 벌리거나 눈금을 움직이세요.":"");
  if(s.type==="dial"){
    guide.textContent=(q(".ask")?"쪽지를 읽고 위의 단서에서 답을 찾은 뒤, ":"")+"바퀴를 위아래로 밀어 맞추세요."+(challenge?" 바퀴를 돌리면 오른쪽 바퀴도 함께 한 칸 돌아가니 왼쪽부터 맞추세요.":"");
    const lock=q(".lock");
    lock.classList.add(st.id==="safe"?"vault":"padlock");
    const scale=s.set==="digit"?[..."0123456789"]:s.set;
    let coupled=false;
    all(".dial").forEach((o,i)=>{
      const v=o.querySelector("b");
      const tick=()=>{
        const n=scale.indexOf(v.textContent);
        v.dataset.above=scale[(n+scale.length-1)%scale.length];v.dataset.below=scale[(n+1)%scale.length];
      };
      tick();
      listen(o,"click",e=>{
        const d=e.target.closest("[data-turn]");if(!d)return;
        tick();
        if(challenge&&!coupled){
          coupled=true;
          q('[data-d="'+(i+1)+'"] [data-turn="'+d.dataset.turn+'"]')?.click();
          coupled=false;
        }
      });
      listen(v,"wheel",e=>{e.preventDefault();o.querySelector('[data-turn="'+(e.deltaY>0?1:-1)+'"]').click()});
    });
    $("ov-ok").textContent=st.id==="safe"?"손잡이 돌리기":"고리 당기기";
    const handle=el("button","pull",st.id==="safe"?"✥":"");
    handle.type="button";handle.ariaLabel=$("ov-ok").textContent;
    lock.before(handle);handle.onclick=()=>$("ov-ok").click();
  }

  let ghost,active,blockClick=false,scrollFrame=0,scrollSpeed=0;
  const clear=()=>{cancelAnimationFrame(scrollFrame);scrollFrame=0;scrollSpeed=0;ghost?.remove();ghost=null;active=null;document.querySelectorAll(".landing").forEach(o=>o.classList.remove("landing"))};
  const dropSelector=".rslot,.bin,.slot,.wireGap";
  function hover(x,y){
    const zone=document.elementFromPoint(x,y)?.closest(dropSelector);
    document.querySelectorAll(".landing").forEach(o=>o.classList.remove("landing"));
    if(zone)zone.classList.add("landing");
    return zone;
  }
  function scroll(){
    if(!active||!scrollSpeed){scrollFrame=0;return}
    main.scrollTop+=scrollSpeed;
    scrollFrame=requestAnimationFrame(scroll);
  }
  listen(shell,"click",e=>{if(blockClick&&e.isTrusted&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();blockClick=false}},true);
  listen(shell,"pointerdown",e=>{
    if(active||e.button!==0||(!e.isPrimary&&e.pointerType!=="pen"))return;
    blockClick=false;
    const o=e.target.closest(".tray2 [data-item],.tray2 [data-i],.tray2 [data-card],.dial b,.sw,.pad button,.pull");
    if(!o)return;
    active={o,id:e.pointerId,x:e.clientX,y:e.clientY,prev:e.clientY,seen:new Set(),moved:false};
    o.setPointerCapture(e.pointerId);
  });
  listen(shell,"pointermove",e=>{
    const a=active;if(!a||a.id!==e.pointerId)return;
    const o=a.o,dy=e.clientY-a.y,dx=e.clientX-a.x;
    if(!a.moved&&Math.hypot(dx,dy)<7)return;
    a.moved=true;blockClick=true;
    if(o.matches(".dial b")){
      const n=Math.trunc((a.prev-e.clientY)/26);
      for(let j=0;j<Math.abs(n);j++)o.parentElement.querySelector('[data-turn="'+Math.sign(n)+'"]').click();
      a.prev-=n*26;o.style.translate="0 "+(e.clientY-a.prev)*.35+"px";
    }else if(o.matches(".sw")){if(o.classList.contains("on")!==(dy<0))o.click()}
    else if(o.matches(".pull")){o.classList.add("dragging");o.style.setProperty("--lift",Math.max(-36,Math.min(0,dy))+"px")}
    else if(o.matches(".pad button")){
      const n=Math.trunc((a.prev-e.clientY)/32);
      for(let i=0;i<Math.abs(n);i++)for(let j=0;j<(n>0?1:3);j++)o.click();
      a.prev-=n*32;
    }else{
      if(!ghost){
        ghost=o.cloneNode(true);ghost.classList.add("floatingPart");ghost.removeAttribute("data-item");ghost.removeAttribute("data-i");ghost.removeAttribute("data-card");
        ghost.style.width=o.offsetWidth+"px";ghost.inert=true;ghost.style.setProperty("--material",getComputedStyle(o).getPropertyValue("--material"));document.body.append(ghost);
      }
      ghost.style.left=e.clientX+"px";ghost.style.top=e.clientY+"px";
      hover(e.clientX,e.clientY);
      const r=main.getBoundingClientRect();
      scrollSpeed=e.clientY>r.bottom-34?7:e.clientY<r.top+34?-7:0;
      if(!scrollFrame&&scrollSpeed)scroll();
    }
  });
  listen(shell,"pointerup",e=>{
    const a=active;if(!a||e.pointerId!==a.id)return;
    const o=a.o;
    if(o.matches(".dial b,.pull")){o.style.translate="";o.classList.remove("dragging")}
    if(ghost){
      const z=hover(e.clientX,e.clientY);
      if(z){
        const attr=z.matches(".bin")?"b":"slot",value=z.dataset[attr]??"0";
        if(!o.classList.contains("sel"))o.click();
        q('[data-'+attr+'="'+value+'"]')?.click();
      }
    }else if(a.moved&&o.matches(".pull")&&a.y-e.clientY>18)o.click();
    clear();
  });
  listen(shell,"pointercancel",()=>{if(active){active.o.style.translate="";active.o.classList.remove("dragging")}clear()});

  if(s.type==="draw"){
    const history=[],tools=el("div","sketchTools");
    const undo=el("button","","↶ 한 획 취소"),rubber=el("button","","지우개"),wipe=el("button","","전체 지우기");
    let erase=false,stroke=null;
    const mark=()=>{undo.disabled=!history.length};
    const remember=cells=>{if(cells.length){history.push(cells);if(history.length>60)history.shift()}mark()};
    undo.onclick=()=>{history.pop()?.forEach(o=>o.click());mark()};
    wipe.onclick=()=>{const cells=all(".vg button.on");cells.forEach(o=>o.click());remember(cells)};
    rubber.onclick=()=>{erase=!erase;rubber.setAttribute("aria-pressed",String(erase));rubber.textContent=erase?"✓ 지우개":"지우개"};
    let action;
    listen(tools,"pointerdown",e=>{if(e.target.matches("button"))action=e.target});
    listen(tools,"pointercancel",()=>action=null);
    listen(tools,"pointerup",e=>{
      if(action&&document.elementFromPoint(e.clientX,e.clientY)===action)action.click();
      action=null;
    });
    listen(tools,"click",e=>{if(e.isTrusted&&e.detail>0)e.stopImmediatePropagation()},true);
    tools.append(rubber,undo,wipe);q(".tri").append(tools);mark();
    function paint(x,y){
      const a=stroke,b=a.bounds;
      const c=Math.floor(4*(x-b.left)/b.width),r=Math.floor(4*(y-b.top)/b.height);
      if(c<0||r<0||c>=4||r>=4)return;
      const cell=a.grid.children[r*4+c];
      if(cell.classList.contains("on")!==a.color){a.cells.push(cell);cell.click()}
    }
    listen(box,"pointerdown",e=>{
      const cell=e.target.closest(".vg button");if(!cell||stroke||e.button!==0)return;
      const grid=cell.parentElement;
      stroke={grid,id:e.pointerId,bounds:grid.getBoundingClientRect(),cells:[],x:e.clientX,y:e.clientY,color:!erase&&!cell.classList.contains("on")};
      cell.setPointerCapture(e.pointerId);paint(e.clientX,e.clientY);
    });
    listen(box,"pointermove",e=>{
      const a=stroke;if(!a||a.id!==e.pointerId)return;
      const dx=e.clientX-a.x,dy=e.clientY-a.y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/5));
      for(let i=1;i<=n;i++)paint(a.x+dx*i/n,a.y+dy*i/n);
      a.x=e.clientX;a.y=e.clientY;
    });
    const finish=e=>{if(stroke?.id===e.pointerId){remember(stroke.cells);stroke=null}};
    listen(box,"pointerup",finish);listen(box,"pointercancel",finish);
    listen(box,"click",e=>{if(e.isTrusted&&e.detail>0&&e.target.closest(".vg button"))e.stopImmediatePropagation()},true);
  }


  // 도전 모드: 계산 대신 배운 내용을 상황에 적용하는 판단 문제
  function judge(prompt,opts,ans,help){
    const wrap=el("div","judge");let pick=-1;
    opts.forEach((o,i)=>{const b=el("button","",o);b.type="button";b.dataset.pick=i;b.onclick=()=>{pick=i;wrap.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b))};wrap.append(b)});
    extra.append(el("b","",prompt),wrap);
    tests.push(()=>pick===ans?"":pick<0?"아래 보기 중 하나를 골라야 장치가 움직인다.":help);
  }
  const tests=[];
  const extra=el("section","calibrate");
  if(challenge)box.after(extra);
  if(st.id==="sw"){
    // The gap and the part are the real drop target and the removable mounted item.
    const slot=q(".rslot");slot.classList.add("wireGap");
    const track=el("div","wireTrack");box.prepend(track);
    const refresh=()=>{
      const current=q(".rslot");current.classList.add("wireGap");
      const rod=current.querySelector("[data-item]");
      track.textContent=rod?rod.textContent+"　·　누르면 빼기":"막대를 가운데에 놓기";
    };
    const observer=new MutationObserver(refresh);observer.observe(q(".rslots"),{childList:true});refresh();
    cleanup.push(()=>observer.disconnect());
    if(challenge)judge("선배 메모: “막대를 끝까지 잡아 늘인 다음, 끝을 망치로 두드려 납작하게 펴서 전선에 감아라.” 차례대로 쓰인 금속의 성질은?",["전성 → 연성","연성 → 전성","탄성 → 소성","열 전도성 → 전기 전도성"],1,"길게 늘어나는 성질과 얇게 펴지는 성질의 이름을 떠올려 보자. 어느 것을 먼저 했지?");
  }
  if(challenge){
    if(st.id==="garage")judge("터널을 빠져나온 흰 차의 배기구에서 물방울만 똑똑 떨어진다. 이 차가 움직이는 원리는?",["휘발유를 태워 엔진의 피스톤을 움직인다","충전해 둔 배터리 전기로만 모터를 돌린다","수소와 산소를 반응시켜 만든 전기로 모터를 돌린다","엔진과 모터를 번갈아 쓴다"],2,"연료 전지에서 수소와 산소가 만나면 전기와 함께 무엇이 생기는지 떠올려 보자.");
    if(st.id==="labx")judge("루미: “장치는 다 이었어. 그런데 만든 수소를 바로 쓰지 않고 저장 통에 모아 두는 까닭이 뭘까?”",["수소가 공기보다 무거워 날아가지 않아서","햇빛이 없는 밤에도 연료 전지로 전기를 만들 수 있어서","수소를 태운 불빛으로 등대를 밝히려고","산소와 섞어 두면 수소가 더 늘어나서"],1,"태양광 패널은 언제 전기를 못 만들지? 수소는 무엇을 대신 담아 두는 역할일까?");
    if(st.id==="map")judge("루미: “밤이 되면 한 발전기가 멈춰. 그 발전기 몫만큼 낮에 연구소 배터리에 충전해 둬야 해.” 밤에 멈추는 발전기는?",["수력","지열","태양광","바이오"],2,"각 발전기가 무엇에서 에너지를 얻는지 떠올려 보자. 밤에 사라지는 것은?");
    if(st.id==="belt")judge("하람이 가방 꼬리표: ‘자기 부상 열차’. 이 열차가 바퀴 없이 떠서 달릴 수 있는 까닭은?",["공기를 아래로 세게 뿜어서","자석이 서로 밀어내는 힘으로 차체를 띄워서","프로펠러가 양력을 만들어서","물에 뜨는 부력을 이용해서"],1,"이름 속 ‘자기’가 무엇을 뜻하는지 생각해 보자.");
    if(st.id==="bench"&&!k)judge("선배 메모: “바닥판은 원목 말고 합판으로. 원목은 습기를 먹으면 휜다.” 합판이 원목보다 덜 휘는 까닭은?",["원목보다 훨씬 두꺼워서","얇은 판을 섬유 방향이 서로 직각이 되게 홀수 겹 붙여서","표면의 접착제가 물을 막아서","나무를 잘게 부숴 다시 굳혀서"],1,"합판 단면을 떠올려 보자. 겹마다 나뭇결 방향이 어떻게 놓여 있었지? (잘게 부숴 굳힌 것은 파티클 보드다.)");
    if(st.id==="power")judge("루미: “배터리가 바닥나기 전에 재생 에너지 라인 하나만 남겨 줘. 날씨와 낮밤에 상관없이 늘 전기를 낼 수 있는 걸로.”",["태양광","풍력","지열","태양열"],2,"해가 지거나 바람이 멎어도 계속 있는 에너지는 땅속에 있다.");
    if(st.id==="printer")judge("프린터 재료는 노즐에서 녹아 나왔다가 식으면 굳는다. 잘못 뽑은 부품을 다시 녹여 재료로 쓰려면 어떤 플라스틱이어야 할까?",["열경화성 플라스틱","열가소성 플라스틱","세라믹","탄소 섬유"],1,"열을 가하면 다시 부드러워지는 플라스틱과, 한 번 굳으면 다시 녹지 않는 플라스틱의 이름을 구분해 보자.");
  }
  // Coupled shafts on the final mechanisms. Rotating a shaft also turns its neighbour.
  if(challenge&&["draw","place"].includes(s.type)){
    const total=s.model.flat().reduce((a,b)=>a+b,0);
    if(st.id==="board")judge("도면을 완성하고 보니 모형 뒤쪽에 앞에서는 보이지 않는 홈이 있다. 정면도에 이 홈을 나타낼 선은?",["굵은 실선 (외형선)","가는 실선 (치수선)","파선 (숨은선)","가는 1점 쇄선 (중심선)"],2,"보이지 않는 부분을 나타내는 선의 이름을 떠올려 보자.");
    else judge("제3각법으로 놓은 도면에서, 평면도는 정면도와 어떤 관계로 그려야 할까?",["정면도 바로 위에, 가로 길이를 정면도와 같게","정면도 바로 아래에, 세로 길이를 정면도와 같게","정면도 왼쪽에, 높이를 정면도와 같게","어디든 축척만 맞으면 된다"],0,"제3각법은 본 쪽에 그대로 놓는다. 위에서 본 그림은 어디에 오고, 정면도와 어떤 길이를 함께 쓰지?");
  }
  if(challenge&&st.id==="village"&&k===1)judge("물통을 만들기 전에. 옆 마을은 전기 정수기를 기부받았는데 석 달 만에 멈춰 버렸다. 가장 큰 까닭은?",["정수기 성능이 낮아서","전기가 자주 끊기고, 고칠 기술자와 부품이 없어서","마을 물이 너무 깨끗해서","주민이 너무 적어서"],1,"마을 게시판에 적힌 형편 세 가지를 다시 읽어 보자. 적정 기술은 그 지역의 형편에 맞아야 한다.");


  cleanup.push(()=>{clear();scope.abort();guide.remove();facts.before(clue);facts.remove();extra.remove();delete shell.dataset.type;delete shell.dataset.device;box.style.removeProperty("--span")});
  return ()=>{for(const test of tests){const reason=test();if(reason){extra.scrollIntoView({block:"nearest"});return reason}}return ""};
}


function openStation(i) {
  const st = T.stations[i];
  if (S.sol[st.id]) {   // 이미 푼 곳: 보상을 다시 읽어 주지 않고, 지금 할 일로 안내한다
    const nx = T.stations[objective()], go = nx && !S.sol[nx.id] && nx !== st;
    return story([`✔ <b>${josa(st.name, "은", "는")}</b> 이미 다녀온 곳이다.` + (go ? `<br>다음 목적지는 <b>${nx.name}</b>.${missions[nx.id] ? "<br><small>" + missions[nx.id] + "</small>" : ""}` : "")], go ? () => visit(objective()) : null, go ? `${ro(nx.name)} 가기 →` : "닫기", true);
  }
  if (!usable(st)) return story([`🔒 <b>${st.name}</b><br>${st.needs.msg}`], null, "닫기");
  S.at = st.name; net.put();
  let hint = 0, check, interlock;
  const show = () => {
    cleanup.forEach(f => f()); cleanup = [];
    const k = S.prog[st.id] || 0, s = st.steps[k];
    $("ov-title").textContent = `${st.name} — ${s.title}`;
    $("ov-clue").innerHTML = s.clue || ""; $("ov-note").innerHTML = notebook() + bagHtml();
    $("ov-box").innerHTML = ""; $("ov").hidden = false; $("ov-main").scrollTop = 0;
    $("ov-ok").hidden = s.type === "take"; $("ov-ok").textContent = s.go || "작동";
    check = W[s.type](s, $("ov-box"), () => { S.pen = (S.pen || 0) + PEN; save(); });
    instrument(st,k,s); interlock=controls(st,k,s);
  };
  say(""); show();
  $("ov-ok").onclick = () => {
    const warning=interlock(); if(warning)return say(warning);
    const k = S.prog[st.id] || 0, s = st.steps[k], r = check();
    if (r !== true) return say(r);
    closeOv(); sfx(k + 1 < st.steps.length ? "ok" : "unlock");
    if (k + 1 < st.steps.length) { S.prog[st.id] = k + 1; save(); labels(); return story([`✨ ${s.ok || "됐다!"}`], () => objective()===i ? openStation(i) : labels()); }
    // 풀고 나면 이 장소에서 쓴 물건과, 이 장소의 함정으로만 쓰이던 물건(이제 쓸모없음)은 가방에서 뺀다
    const traps = st.steps.flatMap(x => Object.keys(x.fail || {})).filter(id => !T.stations.some(o => !S.sol[o.id] && o !== st && o.steps.some(x => x.slots?.some(sl => sl.want === id) || (x.fail && id in x.fail))));
    S.sol[st.id] = true; S.inv = S.inv.filter(id => !(st.needs?.items || []).includes(id) && !traps.includes(id)); give(st.gives); if (st.note) S.notes.push(st.note); save(); labels();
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
  S.done = elapsed(); save(); sfx("win");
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

let lastShot=2,lastPlace="";
function panoramaImage(id){
  const img=el("img","scenery");
  img.alt="";img.draggable=false;img.src="./img/scene-"+id+".webp";
  return img;
}
function cinematic(lines,i){
  const story=$("story"), intro=lines===T.intro, ending=lines===T.outro||lines===T.late;
  const text=lines[i], dialogue=intro||ending||/^(✨|🎒|📒)/.test(text);
  story.classList.toggle("cinema",dialogue);
  story.querySelector(".film")?.remove();
  if(!dialogue)return;
  const fx=T.look.fx, names={ghost:"목공 선배",hearts:"하람",power:"루미"};

  const film=el("div","film"), actor=el("div","actor "+fx);
  const caption=/[“”]/.test(text)&&(intro||ending)?names[fx]:intro||ending?"나":/^✨/.test(text)?"작업 완료":/^🎒/.test(text)?"가방":"수첩";
  const shot=ending?5:lastShot;
  const backdrops={ghost:["wall0","wall3","wall0","wall1","wall0"],hearts:["gate","desk","belt","museum"],power:["tower","power","labx","map"]};
  const backdrop=intro?backdrops[fx][i]:fx==="ghost"?"wall"+(shot-2):ending?T.stations.at(-1).id:lastPlace;
  film.append(panoramaImage(backdrop),actor,el("b","",T.title+"　"+(i+1)+" / "+lines.length));
  $("st-text").before(film);
  $("st-text").dataset.speaker=caption;
  $("st-text").scrollTop=0;
  story.style.setProperty("--tone",({ghost:"#ffdb91",hearts:"#ffb8ce",power:"#81f6fc"})[fx]);
  if(!reduce.matches)$("st-text").animate([{opacity:.25,translate:"0 6px"},{opacity:1,translate:"0 0"}],{duration:220});
}

// Visual state is read from the controls; only the original puzzle checks decide success.
const plates={sw:[0],shelf:[1],bench:[2,3],lab:[4],safe:[5],board:[6],door:[7,2],
  belt:[8],museum:[9,10],garage:[11],drone:[12],desk:[13],gate:[14,14],
  power:[16],store:[17],labx:[18],map:[19],village:[20,20],printer:[21],tower:[22,22]};
function instrument(st,k,s){
  lastShot=st.wall+2;lastPlace=st.id;
  const code=plates[st.id][k],box=$("ov-box"),panel=$("instrument"),host=$("ov-main");
  const tile=code%16,cols=code<16?4:3, rows=code<16?4:2;
  const face=el("div","machine"),status=el("div","reading");
  const plate=el("div","plate"),fx=el("div","effect");
  panel.replaceChildren(face,status);face.append(plate,fx);
  panel.dataset.kind=s.type;
  if(code===22)plate.append(panoramaImage("tower"));
  else{
    plate.style.backgroundImage="url(./img/"+(code<16?"tools":"devices")+".webp)";
    plate.style.backgroundSize=cols*100+"% "+rows*100+"%";
    plate.style.backgroundPosition=(tile%cols)*100/(cols-1)+"% "+Math.floor(tile/cols)*100/(rows-1)+"%";
  }
  if(st.id==="village"&&k)plate.style.transform="scale(1.9) translate(-20%,-21%)";
  const count=sel=>box.querySelectorAll(sel).length;
  const label=sel=>[...box.querySelectorAll(sel)].map(o=>o.textContent).join(" · ");
  function sync(){
    const placed=count(".rslot.full"), taken=count(".held");
    const messages={
      rig:"부품 배치　"+placed+" / "+(s.slots?.length||0),
      sort:"수하물 분류　"+count(".bin .chip")+" / "+(s.items?.length||0),
      take:"가방에 담은 물건　"+taken,
      heat:count(".keyed")?"열쇠 성형 완료":count(".pouring")?"틀에서 굳는 중":count(".hgun.aim")?"가열 중":count(".hot")?"뜨거운 조각 있음":"히팅건 대기",
      switches:"차단기 ON　"+count(".sw.on"),
      draw:"칠한 칸　"+count(".vg button.on"),
      place:"도면 배치　"+count(".slot .card2")+" / 3",
      dial:"입력　"+label(".dial b"),
      build:"블록　"+[...box.querySelectorAll(".pad button")].reduce((n,b)=>n+Number(b.textContent),0)
    };
    status.textContent=messages[s.type]||s.title;
    face.classList.toggle("powered",!!(placed||taken||count(".sw.on,.hot,.keyed,.bin .chip,.slot .card2,.pad .on,.vg button.on")));
    if(code===0)face.classList.toggle("joined",placed>0);
  }
  sync();
  function motion(e){
    const b=e.target.closest("button");if(!b)return;
    sync();
    if(reduce.matches)return;
    const frames=(o,a,d=420)=>o.animate(a.map(v=>({opacity:1,...v})),{duration:d,easing:"ease-out"});
    const from=b.closest(".dial");
    if(from)frames(from.querySelector("b"),[{transform:"rotateX(58deg)"},{transform:"rotateX(0)"}],210);
    if(b.matches("[data-item],[data-card],[data-i]")&&!b.closest(".bin"))return;
    if(b.matches("[data-take],[data-slot],[data-b]")){
      const dest=box.querySelector(b.dataset.slot!=null?'[data-slot="'+b.dataset.slot+'"]':b.dataset.b!=null?'[data-b="'+b.dataset.b+'"]':'[data-take="'+b.dataset.take+'"]');
      if(dest)frames(dest,[{transform:"translateY(-5px)",filter:"brightness(1.45)"},{transform:"translateY(0)",filter:"none"}],280);
    }
    fx.className="effect";fx.replaceChildren();
    if(code===21||code===19||code===8||code===12||code===7||code===2||code===20){
      // Animate individual device parts in the same coordinate space as the plate.
      fx.classList.add("parts");
      const part=(type,x,y,w,h)=>{
        const o=el("i",type);
        o.style.cssText="left:"+x+"%;top:"+y+"%;width:"+w+"%;height:"+h+"%";
        fx.append(o);return o;
      };
      if(code===21){
        frames(part("nozzle",49,37,7,10),[{translate:"-120% 0"},{translate:"130% 0"},{translate:"0 0",opacity:0}],600);
        frames(part("filament",20,60,62,2),[{scale:"0 1"},{scale:"1 1"},{opacity:0}],690);
      }else if(code===19){
        for(const [x,y] of [[24,54],[62,34],[72,58]])frames(part("ping",x,y,8,8),[{scale:.2},{scale:3,opacity:0}],700);
      }else if(code===8){
        frames(part("rollers",0,86,100,11),[{translate:"-15% 0"},{translate:"12% 0",opacity:0}],650);
      }else if(code===12){
        for(let x of [4,62])frames(part("propeller",x,24,34,4),[{scale:"1 1"},{scale:"0.06 1"},{scale:"1 1"},{scale:"0.1 1"},{scale:"1 1",opacity:0}],420);
      }else if(code===20){
        frames(part("drop",56,34,4,6),[{translate:"0 0"},{translate:"0 540%",opacity:0}],630);
      }else{
        frames(part("insert",code===7?26:20,code===7?21:35,code===7?46:59,code===7?62:38),[{translate:"0 -40%",opacity:0},{translate:"0 0"},{translate:"0 0",opacity:0}],740);
      }
    }else if(code===5||code===10||code===3){
      fx.classList.add("ring");
      frames(fx,[{rotate:"0deg"},{rotate:(Number(b.dataset.turn)||1)*70+"deg",opacity:0}]);
    }else if(code===18){
      for(let i=0;i<12;i++){
        const dot=el("i","bubble");dot.style.left=(i%2?27:65)+i%5*2+"%";fx.append(dot);
        frames(dot,[{translate:"0 0"},{translate:"0 -60px",opacity:0}],410+i*40);
      }
    }else if(code===4||code===16||code===0){
      fx.classList.add(code===4?"heatGlow":"spark");
      frames(fx,[{opacity:0},{opacity:.85},{opacity:0}],620);
    }else if(code===11||code===1||code===17){
      frames(plate,[{scale:1.07},{scale:1.16,translate:"5% 0"},{scale:1.07,translate:"0 0"}]);
    }else if(code===22){
      fx.classList.add("rotor");frames(fx,[{rotate:"0deg"},{rotate:"240deg",opacity:0}],810);
    }else{
      fx.classList.add("beam");
      frames(fx,[{top:"5%"},{top:"95%",opacity:0}],610);
    }
  }
  box.addEventListener("click",motion);
  const observer=new MutationObserver(sync);
  observer.observe(box,{subtree:true,childList:true,attributes:true,attributeFilter:["class"]});
  cleanup.push(()=>{box.removeEventListener("click",motion);observer.disconnect()});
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
  const art=panoramaImage(st.id);
  const focus={belt:[48,64],museum:[61,51],garage:[50,57],drone:[50,53],desk:[52,61],gate:[50,57],power:[52,50],store:[51,66],labx:[49,56],map:[52,52],village:[54,62],printer:[50,60],tower:[50,48]};
  const [cx,cy]=focus[st.id];
  art.style.objectPosition=cx+"% "+cy+"%";
  btn.style.setProperty("--cx",cx+"%");btn.style.setProperty("--cy",cy+"%");
  btn.append(art,el("strong","",st.name+"　→"));
  btn.onclick=()=>visit(i);
  $("stage").append(btn);
  if(fx==="power"){
    art.style.filter="brightness(" + (.62+solvedN()*.075) + ")";
    const grid=el("div","circuit");
    grid.append(panoramaImage("map"));
    T.stations.forEach((node,j)=>{
      const pin=el("button",j===i?"lit":S.sol[node.id]?"fixed":"",S.sol[node.id]?"✓":String(j+1));
      const [x,y]=[[13,63],[29,40],[38,75],[52,51],[68,68],[78,41],[90,22]][j];
      pin.style.left=x+"%";pin.style.top=y+"%";pin.ariaLabel=node.name;
      pin.onclick=()=>visit(j);grid.append(pin);
    });
    const toggle=el("button","mapSwitch","섬 지도 열기");
    grid.hidden=true;toggle.setAttribute("aria-expanded","false");
    toggle.onclick=()=>{grid.hidden=!grid.hidden;toggle.textContent=grid.hidden?"섬 지도 열기":"지도 닫기";toggle.setAttribute("aria-expanded",String(!grid.hidden))};
    $("stage").append(grid,toggle);
  }
}

// Use the same portrait on the workshop window and in dialogue.
function spirit(){
  const c=el("canvas"),p=c.getContext("2d"),img=new Image();
  c.width=350;c.height=580;
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  img.onload=()=>{
    p.drawImage(img,0,85,526,820,0,0,c.width,c.height);
    const fade=p.createLinearGradient(0,350,0,570);
    fade.addColorStop(0,"#fff");fade.addColorStop(1,"#fff0");
    p.globalCompositeOperation="destination-in";p.fillStyle=fade;p.fillRect(0,0,350,580);
    map.needsUpdate=true;
  };
  img.src="./img/cast.webp";return map;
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
    const image=panoramaImage("wall"+w);
    map=new THREE.Texture();
    map.colorSpace=THREE.SRGBColorSpace;
    const load=()=>{map.image=image;map.needsUpdate=true};
    image.onload=load;
    image.onerror=()=>{map.image=still(fx,w+2,()=>{map.needsUpdate=true});map.needsUpdate=true};
    if(image.naturalWidth)load();
    const wall=new THREE.Mesh(new THREE.PlaneGeometry(9,5.97),new THREE.MeshBasicMaterial({map}));
    wall.rotation.y=-w*HALF;wall.translateZ(-4.5);walls.push(wall);scene.add(wall);
  }
  const ghost=new THREE.Sprite(new THREE.SpriteMaterial({map:spirit(),color:0x9feaff,transparent:true,depthWrite:false}));
  ghost.scale.set(1.24,2.05,1);ghost.position.set(.37,.12,-4);scene.add(ghost);
  const anchors=[[-3.12,-.04],[2.87,-.26],[-1.12,-.59],[2.83,.15],[-2.31,.12],[2.02,.05],[0,-.24]];
  T.stations.forEach((st,i)=>{
    const a=st.wall*HALF, [x,y]=anchors[i],g=new THREE.Group();
    g.rotation.y=-a;g.translateZ(-4.4);g.translateX(x);
    const hit=new THREE.Mesh(new THREE.PlaneGeometry(i===6?7:3.28,4.7),new THREE.MeshBasicMaterial({visible:false}));
    const tag=new THREE.Sprite(new THREE.SpriteMaterial({transparent:true,depthTest:false}));
    tag.scale.set(2.64,.66,1);tag.position.x=THREE.MathUtils.clamp(x,-2.78,2.78)-x;tag.position.y=1.94;
    const target=new THREE.Sprite(new THREE.SpriteMaterial({map:textTexture("◎",128,128,108,"#ffea92",null),transparent:true,depthTest:false}));
    target.position.y=i===0?-1.03:y;target.scale.setScalar(.68);
    target.position.x=i===0?-.02:0;g.add(hit,tag,target);g.userData={tag,target};g.traverse(o=>o.userData.i=i);groups.push(g);scene.add(g);
  });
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

    face(T.stations[current].wall);chips();sceneUI();
  };
  yaw=goal=T.stations[objective()].wall*HALF;
  function frame(ms){
    if(!live)return;requestAnimationFrame(frame);
    if(document.hidden||!$("ov").hidden||!$("story").hidden||$("game").hidden)return;
    const box=$("turn"), span=Math.floor(Math.min(box.clientWidth,box.clientHeight*621/412));
    if(Math.abs(cv.clientWidth-span)>1||Math.abs(cv.clientHeight-span*412/621)>1){
      cv.style.width=span+"px";cv.style.height=span*412/621+"px";
    }
    const w=cv.clientWidth,h=cv.clientHeight;
    const inset=Math.max(0,(box.clientWidth-w)/2-64)+"px";
    if(box.style.getPropertyValue("--inset")!==inset)box.style.setProperty("--inset",inset);
    if(!w||!h)return;
    if(cam.aspect!==w/h||cv.width!==Math.floor(w*renderer.getPixelRatio())||cv.height!==Math.floor(h*renderer.getPixelRatio())){
      renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=2*Math.atan(Math.min(5.97/9,1/cam.aspect)*.996)*180/Math.PI;cam.updateProjectionMatrix();
    }
    yaw+=(goal-yaw)*(reduce.matches?1:.14);cam.rotation.y=-yaw;
    const calm=S.calm||reduce.matches,t=ms/1000;
    ghost.visible=!calm;ghost.material.opacity=.44+.21*Math.sin(t*.8);ghost.position.y=.16+.12*Math.sin(t);
    const level=S.sol.sw?1:.46;
    const view=String((Math.round(yaw/HALF)%4+4)%4);
    if($("game").dataset.wall!==view)$("game").dataset.wall=view;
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
  T = THEMES[S.theme]; screen("game"); music(S.theme);
  if (T.stations.some(st => st.final && S.sol[st.id])) return finish();   // 마지막 문을 열고 엔딩 전에 창을 닫았던 경우
  $("hud-title").textContent = `${T.emoji} ${T.title}`;
  buildRoom(); if (!R3) labels();
}
function pick() {
  if (R3) { R3.stop(); R3 = null; }
  music(null);
  screen("pick"); $("who").textContent = `${S.no}번 ${S.name}`;
  $("cards").innerHTML = "";
  for (const [key, t] of Object.entries(THEMES)) {
    const b = el("button", "tcard", `<span>${t.emoji}</span><b>${t.title}</b><em>${t.unit}</em>`); b.type = "button"; b.dataset.theme = key; b.prepend(still(t.look.fx,0));
    b.onclick = () => { Object.assign(S, {theme: key, sol: {}, prog: {}, inv: [], notes: [], at: "", t0: 0, pen: 0, hints: 0, done: 0, calm: false}); T = THEMES[key]; save(); music(key); story(T.intro, () => { S.t0 = Date.now(); save(); play(); }, "시작!"); };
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
const sndLabel = () => { $("snd").textContent = muted ? "🔇 소리" : "🔊 소리"; $("snd").ariaPressed = String(!muted); };
$("snd").onclick = () => { muted = !muted; localStorage.setItem("escape-mute", muted ? "1" : "0"); sndLabel(); if (muted) { speak(); bgm?.pause(); } else bgm?.play().catch(() => {}); };
sndLabel();
$("st-close").onclick = () => { speak(); $("story").hidden = true; };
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
  if (netOn || !room || !S.name || typeof fb !== "function") return void ($("net").textContent = room ? "" : "혼자 하기");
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
