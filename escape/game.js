// 방탈출 게임 엔진: 입장 → 테마 고르기 → 3D 방 → 퍼즐 → 엔딩. 내용은 themes.js에 있다.
import * as THREE from "./vendor/three.module.min.js";
import {THEMES} from "./themes.js?v=room21"; /* 내용이 바뀌면 index.html의 game.js?v= 와 함께 올린다(옛 themes.js가 캐시에 남으면 장치가 어긋난다) */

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
const VO_SPLIT = new Set(["love-intro-2", "love-outro-1", "game-intro-2", "game-outro-2"]), VO_FX = {"horror-intro-1": "unlock", "horror-outro-2": "unlock"};
let muted = localStorage.getItem("escape-mute") === "1", bgm = null, voice = [], voiceTimer = 0;
const SFX = {}, BGM_VOL = .22;
// 효과음: 소리마다 3개만 만들어 돌려 쓴다(누를 때마다 새로 만들면 아이패드에서 쌓여 갈수록 느려진다)
const sfx = n => { if (muted) return; const p = (SFX[n] ||= {i: 0, els: [0, 1, 2].map(() => new Audio(`audio/sfx/${n}.mp3`))}), a = p.els[p.i++ % 3]; a.volume = .7; try { a.currentTime = 0; } catch (e) {} a.play().catch(() => {}); };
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
    const card = id => { const it = T.items[id], b = el("button", "exh", `${it.img ? `<img src="${it.img}" alt="">` : `<i class="exe">${it.e}</i>`}<span>${it.n}</span><em class="ink">${s.year[id]}</em>`); b.type = "button"; b.dataset.ex = id; return b; };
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
      if (rocks.some(([a, b]) => a === r && b === c)) { cell.classList.add("rock"); if (s.rockE) cell.textContent = s.rockE; }
      if (k >= 0) { cell.type = "button"; cell.dataset.m = k; cell.classList.add("mir"); cell.onclick = () => { m[k].o = m[k].o === "/" ? "\\" : "/"; sfx("tap"); trace(); }; }
      st.append(cell);
    }
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("viewBox", `0 0 ${cols * 10} ${rows * 10}`); svg.classList.add("mbeam");
    st.append(svg, el("i", "msrc", s.srcE || "💡"), el("i", "mship", s.dstE || "🚢"));
    st.querySelector(".msrc").style.top = `calc(${(src + .5) / rows * 100}% - 16px)`; st.querySelector(".mship").style.top = `calc(${(ship + .5) / rows * 100}% - 18px)`;
    box.append(el("p", "guide", s.guide || "거울을 눌러 기울기를 바꾸세요. 불빛이 바위에 막히거나 바다로 새지 않게, 구조선까지 이어지면 성공!"), st);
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
  // ───── 새 테마 장치 (2026-12-23): 기존 파트와 겹치지 않는 방탈출·게임식 조작 ─────
  // 바퀴 배치 → 바닥 자국 미리보기. 증거 자국과 똑같이 만들면 통과
  wheels(s, box) {
    const SP = ["FL", "FC", "FR", "RL", "RC", "RR"], X = {L: 30, C: 60, R: 90}, on = new Set();
    const track = set => [...set].map(k => `<line x1="${X[k[1]]}" y1="${k[0] === "F" ? 24 : 62}" x2="${X[k[1]]}" y2="150"/>`).join("");
    const pic = (t, set) => `<figure><svg viewBox="0 0 120 150" class="wtrack">${track(set)}</svg><figcaption>${t}</figcaption></figure>`;
    const wrap = el("div", "wheels"), chassis = el("div", "chassis"), live = el("div", "wlive");
    wrap.append(el("div", "wev", pic("증거: 바닥 자국", new Set(s.ans))), chassis, live); box.append(wrap);
    SP.forEach(k => { const b = el("button", "wh", "⚫"); b.type = "button"; b.dataset.wh = k; b.title = (k[0] === "F" ? "앞 " : "뒤 ") + {L: "왼쪽", C: "가운데", R: "오른쪽"}[k[1]];
      b.onclick = () => { on.has(k) ? on.delete(k) : on.add(k); sfx("tap"); draw(); }; chassis.append(b); });
    chassis.insertAdjacentHTML("afterbegin", `<b class="wfront">▲ 앞</b>`);
    const draw = () => { chassis.querySelectorAll("[data-wh]").forEach(b => b.classList.toggle("on", on.has(b.dataset.wh))); live.innerHTML = pic(`내가 놓은 바퀴 ${on.size}개의 자국`, on); };
    draw();
    return () => {
      const cols = set => [...new Set([...set].map(k => k[1]))].sort().join(""), want = new Set(s.ans);
      if (!on.size) return "바퀴 자리를 눌러 바퀴를 놓아 보자.";
      if (cols(on) !== cols(want)) return s.why || "자국의 줄 수나 줄 사이 간격이 증거와 다르다.";
      if (on.size !== want.size || [...want].some(k => !on.has(k))) return s.why2 || "줄 수는 맞다. 그런데 줄이 끝나는 자리(앞바퀴인지 뒷바퀴인지)가 증거와 다르다.";
      return true;
    };
  },
  // 저울질: 짐을 놓을 자리를 골라 수평과 최대 무게를 맞춘다 (무게중심)
  balance(s, box) {
    const at = {}; let sel = null;
    const tray = el("div", "tray2"), stage = el("div", "bstage"), beam = el("div", "bbeam"), meter = el("p", "bmeter");
    stage.append(el("div", "bbody", s.body || "🚢"), beam); box.append(tray, stage, meter);
    const W8 = id => s.crates.find(c => c.id === id);
    const draw = () => {
      tray.innerHTML = ""; beam.innerHTML = "";
      s.crates.filter(c => !Object.values(at).includes(c.id)).forEach(c => { const b = el("button", "chip" + (sel === c.id ? " sel" : ""), `<i>${c.e}</i> <span>${c.n} (무게 ${c.w})</span>`); b.type = "button"; b.dataset.crate = c.id; b.onclick = () => { sel = sel === c.id ? null : c.id; draw(); }; tray.append(b); });
      s.slots.forEach(p => { const id = at[p], b = el("button", "bslot" + (id ? " full" : ""), id ? `<i>${W8(id).e}</i><small>${W8(id).w}</small>` : `<small>${p === 0 ? "가운데" : (p < 0 ? "왼쪽 " : "오른쪽 ") + Math.abs(p)}</small>`); b.type = "button"; b.dataset.bs = p;
        b.onclick = () => { if (id) { delete at[p]; } else if (sel) { at[p] = sel; sel = null; sfx("tap"); } draw(); }; beam.append(b); });
      const tq = Object.entries(at).reduce((a, [p, id]) => a + p * W8(id).w, 0), tot = Object.values(at).reduce((a, id) => a + W8(id).w, 0);
      stage.style.setProperty("--tilt", Math.max(-14, Math.min(14, tq * 2)) + "deg"); stage.classList.toggle("sink", tot > s.cap);
      meter.innerHTML = `${s.capName || "실은 무게"} <b>${tot}</b> / 최대 ${s.cap} · ${tq === 0 ? "⚖️ 수평" : tq < 0 ? "↙ 왼쪽으로 기울었다" : "↘ 오른쪽으로 기울었다"}`;
    };
    draw();
    return () => {
      const ids = Object.values(at), bad = ids.find(id => s.fail?.[id]);
      if (bad) return s.fail[bad];
      const tot = ids.reduce((a, id) => a + W8(id).w, 0); if (tot > s.cap) return s.over;
      const left = s.need.filter(id => !ids.includes(id)); if (left.length) return `아직 싣지 않은 짐이 ${left.length}개 있다.`;
      const tq = Object.entries(at).reduce((a, [p, id]) => a + p * W8(id).w, 0); if (tq) return s.tilt;
      return true;
    };
  },
  // 7세그먼트 표시판: 막대를 하나씩 켜서 숫자를 만든다
  segment(s, box) {
    const SEG = {0: "abcdef", 1: "bc", 2: "abdeg", 3: "abcdg", 4: "bcfg", 5: "acdfg", 6: "acdefg", 7: "abc", 8: "abcdefg", 9: "abcdfg"};
    const on = s.ans.split("").map(() => new Set()), row = el("div", "segrow"); box.append(row);
    on.forEach((set, d) => { const g = el("div", "seg"); [..."abcdefg"].forEach(k => { const b = el("button", "sg s-" + k); b.type = "button"; b.dataset.seg = d + "-" + k; b.onclick = () => { set.has(k) ? set.delete(k) : set.add(k); b.classList.toggle("on"); sfx("tap"); }; g.append(b); }); row.append(g); });
    return () => s.ans.split("").every((c, d) => [...SEG[c]].sort().join("") === [...on[d]].sort().join("")) || s.why;
  },
  // 경로 프로그래밍: 명령을 쌓은 뒤 실행 버튼으로 한 번에 움직인다
  maze(s, box) {
    const G = s.grid, H = G.length, Wd = G[0].length, D = {U: [-1, 0, "⬆"], D: [1, 0, "⬇"], L: [0, -1, "⬅"], R: [0, 1, "➡"]};
    const find = ch => { for (let r = 0; r < H; r++) { const c = G[r].indexOf(ch); if (c >= 0) return [r, c]; } };
    const start = find("S"), cmds = [], map = el("div", "mzmap"), q = el("div", "mzq"), pad = el("div", "mzpad");
    map.style.gridTemplateColumns = `repeat(${Wd},1fr)`; box.append(map, q, pad);
    const cells = []; G.forEach((row, r) => [...row].forEach((ch, c) => { const d = el("div", "mz k" + ({"#": "w", G: "g", S: "s"}[ch] || "e"), ch === "#" ? (s.wallE || "🧱") : ch === "G" ? (s.goalE || "🏁") : ""); map.append(d); cells.push(d); }));
    const bot = el("div", "mzbot", s.botE || "🤖"); map.append(bot);
    const put = ([r, c]) => { bot.style.left = (c + .5) * 100 / Wd + "%"; bot.style.top = (r + .5) * 100 / H + "%"; };
    put(start);
    const drawQ = () => { q.innerHTML = `<small>명령 ${cmds.length}/${s.max}</small> ` + (cmds.map(k => `<b>${D[k][2]}</b>`).join("") || "<em>아래 버튼으로 명령을 쌓으세요</em>"); };
    Object.entries(D).forEach(([k, v]) => { const b = el("button", "opt", v[2]); b.type = "button"; b.dataset.mv = k; b.onclick = () => { if (cmds.length < s.max) { cmds.push(k); sfx("tap"); drawQ(); } }; pad.append(b); });
    const undo = el("button", "opt", "⌫ 하나 지우기"); undo.type = "button"; undo.onclick = () => { cmds.pop(); drawQ(); }; pad.append(undo);
    drawQ();
    return () => {
      if (!cmds.length) return "명령을 먼저 쌓아야 한다.";
      let [r, c] = start;
      for (let i = 0; i < cmds.length; i++) { r += D[cmds[i]][0]; c += D[cmds[i]][1];
        if (r < 0 || c < 0 || r >= H || c >= Wd || G[r][c] === "#") { put(start); const n = i + 1; cmds.length = 0; drawQ(); return `${n}번째 명령에서 ${s.crash || "부딪혔다"}! 처음부터 다시 짜 보자.`; } }
      put([r, c]);
      if (G[r][c] !== "G") { cmds.length = 0; drawQ(); setTimeout(() => put(start), 600); return s.short || "목적지에 닿지 못했다. 경로를 다시 짜 보자."; }
      return true;
    };
  },
  // 암호 풀이: 열쇠표를 보고 받은 신호를 글자로 바꿔 입력한다
  lock(s, box) {
    const v = [...s.ans].map(() => 0), w = el("div", "nlock"); box.append(w);
    const draw = () => { w.innerHTML = v.map((d, i) => `<div class="nw"><button type="button" data-nl="${i}:1">▲</button><b>${d}</b><button type="button" data-nl="${i}:-1">▼</button></div>`).join(""); w.querySelectorAll("[data-nl]").forEach(b => b.onclick = () => { const [i, d] = b.dataset.nl.split(":").map(Number); v[i] = (v[i] + d + 10) % 10; sfx("tap"); draw(); }); };
    draw(); return () => v.join("") === s.ans || s.why;
  },
  cipher(s, box) {
    if (s.dial) { const v = s.msg.map(() => 0), w = el("div", "nlock"); box.append(el("p", "cmsg", `📨 ${s.msgLabel || "받은 신호"}`), w);
      const draw = () => { w.innerHTML = s.msg.map((m, i) => `<div class="nw"><span class="nwpic">${m}</span><button type="button" data-nl="${i}:1">▲</button><b>${v[i]}</b><button type="button" data-nl="${i}:-1">▼</button></div>`).join(""); w.querySelectorAll("[data-nl]").forEach(b => b.onclick = () => { const [i, d] = b.dataset.nl.split(":").map(Number); v[i] = (v[i] + d + 10) % 10; sfx("tap"); draw(); }); };
      draw(); return () => v.join("") === s.ans || s.why; }
    const got = [], keys = [...new Set(s.key.map(k => k.t))].sort(), out = el("div", "cout"), kb = el("div", "ckb");
    box.append(el("div", "ckey", s.key.map(k => `<span><b>${k.c}</b>${k.t}</span>`).join("")), el("p", "cmsg", `📨 ${s.msgLabel || "받은 신호"}: ` + s.msg.map(m => `<b>${m}</b>`).join(" ")), out, kb);
    const draw = () => { out.innerHTML = s.ans.split("").map((_, i) => `<button type="button" class="cslot" data-cs="${i}">${got[i] || "?"}</button>`).join(""); out.querySelectorAll(".cslot").forEach(b => b.onclick = () => { got.length = +b.dataset.cs; draw(); }); };
    keys.forEach(t => { const b = el("button", "opt", t); b.type = "button"; b.dataset.ck = t; b.onclick = () => { if (got.length < s.ans.length) { got.push(t); sfx("tap"); draw(); } }; kb.append(b); });
    draw();
    return () => got.length < s.ans.length ? "아직 빈 칸이 있다. 신호를 하나씩 열쇠표에서 찾아보자." : got.join("") === s.ans || (got.length = 0, draw(), s.why);
  },
  // 논리 격자: 칸을 눌러 ✓/✗ 표시. 사람마다 한 곳씩
  logic(s, box) {
    const m = s.rows.map(() => s.cols.map(() => 0)), t = el("table", "lgrid"); box.append(t);
    const draw = () => { t.innerHTML = `<tr><th></th>${s.cols.map(c => `<th>${c}</th>`).join("")}</tr>` + s.rows.map((r, i) => `<tr><th>${r.e} ${r.n}</th>${s.cols.map((_, j) => `<td><button type="button" data-lg="${i}-${j}">${["", "✓", "✗"][m[i][j]]}</button></td>`).join("")}</tr>`).join("");
      t.querySelectorAll("[data-lg]").forEach(b => b.onclick = () => { const [i, j] = b.dataset.lg.split("-").map(Number); m[i][j] = (m[i][j] + 1) % 3; sfx("tap"); draw(); }); };
    draw();
    return () => {
      const pick = m.map(r => r.indexOf(1));
      if (m.some(r => r.filter(v => v === 1).length !== 1)) return "사람마다 ✓를 꼭 하나씩 표시하자. (한 번 누르면 ✓, 두 번 누르면 ✗)";
      if (new Set(pick).size !== pick.length) return "한 곳에 두 사람이 있을 수는 없다. 단서를 다시 읽자.";
      const bad = pick.findIndex((p, i) => p !== s.ans[i]); if (bad >= 0) return s.why;
      return true;
    };
  },
  // 선로 전환기: 전환기 셋을 눌러 열차가 갈 길을 정한다
  track(s, box, pen, known) { const blind = s.blind && !known; /* blind: 주변에서 단서를 다 찾기 전에는 선로 끝이 안 보이고, 틀리면 30초가 깎인다 */
    const st = {S1: "L", S2: "L", S3: "L"}, svg = el("div", "trk"), btns = el("div", "trkb"); box.append(svg, btns);
    const route = () => { const a = st.S1 === "L" ? "S2" : "S3"; return [a, s.ends[a + st[a]]]; };
    const draw = () => {
      const [a] = route(), hot = (n, d) => (n === "S1" || n === a) && st[n] === d ? " on" : "";
      svg.innerHTML = `<svg viewBox="0 0 320 170"><path class="r${hot("S1", "L")}" d="M30 85 H90 L150 45"/><path class="r${hot("S1", "R")}" d="M90 85 L150 125"/>
        <path class="r${hot("S2", "L")}" d="M150 45 L210 20 H290"/><path class="r${hot("S2", "R")}" d="M150 45 L210 65 H290"/><path class="r${hot("S3", "L")}" d="M150 125 L210 105 H290"/><path class="r${hot("S3", "R")}" d="M150 125 L210 150 H290"/>
        <text x="4" y="90">${s.srcE || "🚂"}</text>${["S2L", "S2R", "S3L", "S3R"].map((k, i) => `<text x="294" y="${[25, 70, 110, 155][i]}">${blind ? "❓" : s.icons[k]}</text>`).join("")}
        ${[["S1", 90, 85], ["S2", 150, 45], ["S3", 150, 125]].map(([n, x, y]) => `<circle cx="${x}" cy="${y}" r="9"/><text class="sn" x="${x - 8}" y="${y - 12}">${n[1]}</text>`).join("")}</svg>`;
      btns.innerHTML = ""; ["S1", "S2", "S3"].forEach(n => { const b = el("button", "opt", `전환기 ${n[1]}: ${st[n] === "L" ? "⬆ 위로" : "⬇ 아래로"}`); b.type = "button"; b.dataset.tk = n; b.onclick = () => { st[n] = st[n] === "L" ? "R" : "L"; sfx("tap"); draw(); }; btns.append(b); });
    };
    draw();
    if (blind) box.append(el("p", "guide", "❓ 어두워서 선로 끝이 안 보인다. 닫고 <b>주변에서 단서</b>를 찾자."));
    return () => { const end = route()[1]; if (end === s.goal) return true; if (s.blind) { pen(); return s.msgs[end] + " <b>(+30초)</b>"; } return s.msgs[end]; };
  },
  // 동력 전달: 체인(같은 방향)과 맞물린 기어(반대 방향), 바퀴 쪽 톱니 크기
  gear(s, box) {
    const j = ["chain", "chain"]; let size = "S";
    const stage = el("div", "gstage"), ctl = el("div", "gctl"); box.append(stage, ctl);
    const dirs = () => { let d = 1; const out = [d]; j.forEach(k => { if (k === "mesh") d = -d; out.push(d); }); return out; };
    const draw = () => {
      const d = dirs(), R = {S: 14, M: 20, L: 28}, n = ["🦶 페달 기어", "가운데 축", "🛞 바퀴 기어"];
      stage.innerHTML = `<svg viewBox="0 0 330 120">${[0, 1].map(i => j[i] === "chain" ? `<path class="gchain" d="M${55 + i * 110} 38 H${165 + i * 110} M${55 + i * 110} 82 H${165 + i * 110}"/>` : `<text class="gmesh" x="${100 + i * 110}" y="66">⚙맞물림⚙</text>`).join("")}
        ${[0, 1, 2].map(i => { const r = i === 2 ? R[size] : 20; return `<g transform="translate(${55 + i * 110} 60)"><circle class="gw ${d[i] > 0 ? "cw" : "ccw"}" r="${r}"/><text class="garr" y="5">${d[i] > 0 ? "↻" : "↺"}</text><text class="glab" y="${r + 16}">${n[i]}</text></g>`; }).join("")}</svg>`;
      ctl.innerHTML = "";
      j.forEach((k, i) => { const b = el("button", "opt", `${i + 1}번 잇기: ${k === "chain" ? "⛓ 체인" : "⚙ 맞물림"}`); b.type = "button"; b.dataset.gj = i; b.onclick = () => { j[i] = j[i] === "chain" ? "mesh" : "chain"; sfx("tap"); draw(); }; ctl.append(b); });
      ["S", "M", "L"].forEach(k => { const b = el("button", "opt" + (size === k ? " on" : ""), `바퀴 기어 ${{S: "작게", M: "중간", L: "크게"}[k]}`); b.type = "button"; b.dataset.gs = k; b.onclick = () => { size = k; sfx("tap"); draw(); }; ctl.append(b); });
    };
    draw();
    return () => dirs()[2] < 0 ? s.back : size !== s.size ? s.sizeMsg[size] : true;
  },
  // 배관 회전: 칸을 눌러 90°씩 돌려 시작점에서 끝점까지 잇는다
  pipe(s, box) {
    const OPEN = {"-": [1, 3], L: [0, 1], T: [1, 2, 3], "+": [0, 1, 2, 3]}, rot = s.start.map(r => r.slice()), H = s.tiles.length, Wd = s.tiles[0].length;
    const grid = el("div", "pgrid"); grid.style.gridTemplateColumns = `repeat(${Wd},1fr)`; box.append(grid);
    const opens = (r, c) => { const t = s.tiles[r][c]; if (t === "S") return [s.srcDir]; if (t === "E") return [s.endDir]; return (OPEN[t] || []).map(d => (d + rot[r][c]) % 4); };
    const flow = () => { const seen = new Set(), st = [s.src]; const DR = [[-1, 0], [0, 1], [1, 0], [0, -1]];
      while (st.length) { const [r, c] = st.pop(), k = r + "," + c; if (seen.has(k)) continue; seen.add(k);
        for (const d of opens(r, c)) { const nr = r + DR[d][0], nc = c + DR[d][1]; if (nr < 0 || nc < 0 || nr >= H || nc >= Wd) continue; if (opens(nr, nc).includes((d + 2) % 4)) st.push([nr, nc]); } }
      return seen; };
    const draw = () => { const wet = flow(); grid.innerHTML = "";
      s.tiles.forEach((row, r) => [...row].forEach((t, c) => { const b = el("button", "pt" + (wet.has(r + "," + c) ? " wet" : "") + (t === "." ? " empty" : ""), t === "S" ? (s.srcE || "🔥") : t === "E" ? (s.endE || "⚙️") : t === "." ? "" : `<svg viewBox="0 0 40 40" style="transform:rotate(${rot[r][c] * 90}deg)">${OPEN[t].map(d => `<line x1="20" y1="20" x2="${[20, 40, 20, 0][d]}" y2="${[0, 20, 40, 20][d]}"/>`).join("")}</svg>`);
        b.type = "button"; b.dataset.pp = r + "-" + c; b.dataset.r = rot[r][c];
        if ("-LT+".includes(t)) b.onclick = () => { rot[r][c] = (rot[r][c] + 1) % 4; sfx("tap"); draw(); };
        grid.append(b); })); };
    draw();
    return () => { const [er, ec] = s.end; return flow().has(er + "," + ec) || s.why; };
  },
  // 짝 맞추기: 카드 두 장을 뒤집어 같은 짝이면 남는다
  pairs(s, box) {
    const cards = s.pairs.flatMap((p, i) => [[p[0], i], [p[1], i]]), order = cards.map((_, i) => i).sort((a, b) => ((a * 7 + 3) % cards.length) - ((b * 7 + 3) % cards.length));
    const done = new Set(); let open = [], lock = false; const g = el("div", "pcards"); box.append(g);
    const btn = order.map(k => { const [t, p] = cards[k], b = el("button", "pcard", `<span>${t}</span>`); b.type = "button"; b.dataset.pc = k; b.dataset.pp = p;
      b.onclick = () => { if (lock || done.has(p) || open.includes(b)) return; b.classList.add("up"); sfx("tap"); open.push(b);
        if (open.length === 2) { const [x, y] = open; if (x.dataset.pp === y.dataset.pp) { done.add(p); x.classList.add("got"); y.classList.add("got"); open = []; if (done.size === s.pairs.length) say("모든 짝을 찾았다! 아래 버튼을 누르자.", true); }
          else { lock = true; setTimeout(() => { x.classList.remove("up"); y.classList.remove("up"); open = []; lock = false; }, 900); } } };
      g.append(b); return b; });
    return () => done.size === s.pairs.length || `아직 짝을 찾지 못한 카드가 ${(s.pairs.length - done.size) * 2}장 있다. ${s.why || ""}`;
  },
  // 보스전(액션): 답이 적힌 공격 구슬이 날아온다. 맞는 구슬을 눌러 되받아치면 보스 체력이 준다. 틀린 구슬을 누르거나 정답을 놓치면 하트가 준다
  boss(s, box) {
    let k = 0, hearts = 3, timer = 0; const top = el("div", "bhud"), ask = el("div", "bask"), arena = el("div", "barena"); box.append(top, ask, arena);
    const hud = () => top.innerHTML = `<div class="bfoe"><i>${s.foe.e}</i><b>${s.foe.n}</b><span class="hp"><em style="width:${(s.qs.length - k) * 100 / s.qs.length}%"></em></span></div><div class="bme">${"❤️".repeat(hearts)}${"🖤".repeat(3 - hearts)}</div>`;
    const lose = msg => { hearts--; sfx("bad"); arena.classList.remove("hurt"); arena.offsetWidth; arena.classList.add("hurt");
      if (!hearts) { k = 0; hearts = 3; say(`하트를 모두 잃었다! 처음부터 다시. (${msg})`); } else say(`으악! ${msg}`); wave(); };
    function wave() {
      clearTimeout(timer); hud(); arena.innerHTML = "";
      if (k >= s.qs.length) { ask.innerHTML = ""; arena.append(el("p", "bwin", s.win || "보스가 비틀거린다! 아래 버튼으로 마무리하자.")); return; }
      const Q = s.qs[k]; ask.innerHTML = `<i>${s.foe.e}</i> ${Q.q}`;
      const n = Q.opts.length, order = Q.opts.map((_, i) => i).sort(() => Math.random() - .5);
      order.forEach((i, slot) => { const b = el("button", "orb", Q.opts[i]); b.type = "button"; b.dataset.bq = i;
        b.style.left = (6 + slot * (88 / n)) + "%"; b.style.width = (84 / n) + "%"; b.style.animationDelay = (slot * .35) + "s";
        b.onclick = () => { if (b.disabled) return;
          if (i === Q.ans) { clearTimeout(timer); b.classList.add("back"); sfx("ok"); k++; say(`💥 되받아쳤다! ${Q.ok || ""}`, true); top.classList.remove("hit"); top.offsetWidth; top.classList.add("hit"); setTimeout(wave, 700); arena.querySelectorAll(".orb").forEach(o => o.disabled = true); }
          else { b.disabled = true; b.classList.add("pop"); lose(Q.why); } };
        arena.append(b); });
      timer = setTimeout(() => lose(`정답 구슬을 놓쳤다! ${Q.why}`), 9000 + n * 350);   // 구슬이 바닥에 닿으면
    }
    wave(); cleanup.push(() => clearTimeout(timer));
    return () => k >= s.qs.length || "아직 보스가 버티고 있다. 날아오는 구슬 중 맞는 답을 눌러 되받아치자!";
  },
  // 조작판: 절차대로 버튼을 누른다. 계기판이 따라 움직이고, 틀리면 경보 후 처음부터
  panel(s, box) {
    let n = 0; const gauge = el("div", "pgauge"), g = el("div", "pbtns"); box.append(gauge, g);
    const draw = () => { gauge.innerHTML = `<b>${s.gauge}</b><span class="pbar"><em style="width:${n * 100 / s.order.length}%"></em></span><small>${n ? s.btns[s.order[n - 1]].done || "" : s.idle || ""}</small>`;
      g.querySelectorAll("button").forEach((b, i) => b.classList.toggle("on", s.order.slice(0, n).includes(i))); };
    s.btns.forEach((x, i) => { const b = el("button", "pbtn", `<i>${x.e}</i><span>${x.t}</span>`); b.type = "button"; b.dataset.pb = i;
      b.onclick = () => { if (n >= s.order.length || s.order.slice(0, n).includes(i)) return;
        if (s.order[n] === i) { n++; sfx("tap"); if (n === s.order.length) say(s.ready || "절차 완료! 아래 버튼을 누르자.", true); }
        else { sfx("bad"); say(`🚨 ${x.wrong || s.why}`); n = 0; } draw(); }; g.append(b); });
    draw();
    return () => n >= s.order.length || "절차를 아직 다 마치지 않았다.";
  },
  // 추력기: 한쪽 추력기를 뿜으면 반대쪽으로 한 칸 밀린다 (작용·반작용)
  thrust(s, box) {
    const G = s.grid, H = G.length, Wd = G[0].length; let pos, used = 0;
    const find = ch => { for (let r = 0; r < H; r++) { const c = G[r].indexOf(ch); if (c >= 0) return [r, c]; } };
    const map = el("div", "mzmap"), info = el("p", "thinfo"), pad = el("div", "thpad"); map.style.gridTemplateColumns = `repeat(${Wd},1fr)`; box.append(map, info, pad);
    G.forEach(row => [...row].forEach(ch => map.append(el("div", "mz k" + ({"#": "w", G: "g"}[ch] || "e"), ch === "#" ? (s.wallE || "☄️") : ch === "G" ? (s.goalE || "🎯") : ""))));
    const ship = el("div", "mzbot", s.shipE || "🛰️"); map.append(ship);
    const put = () => { ship.style.left = (pos[1] + .5) * 100 / Wd + "%"; ship.style.top = (pos[0] + .5) * 100 / H + "%"; info.innerHTML = `연료 ${s.fuel - used} / ${s.fuel}`; };
    const reset = () => { pos = find("S"); used = 0; put(); }; reset();
    const MV = {L: [0, 1, "왼쪽 추력기"], R: [0, -1, "오른쪽 추력기"], U: [1, 0, "위쪽 추력기"], D: [-1, 0, "아래쪽 추력기"]};
    Object.entries(MV).forEach(([k, v]) => { const b = el("button", "opt th-" + k, `🔥 ${v[2]}`); b.type = "button"; b.dataset.th = k;
      b.onclick = () => { if (G[pos[0]][pos[1]] === "G") return; const r = pos[0] + v[0], c = pos[1] + v[1]; sfx("tap"); used++;
        if (r < 0 || c < 0 || r >= H || c >= Wd || G[r][c] === "#") { say(s.crash); reset(); return; }
        pos = [r, c]; put(); if (G[r][c] === "G") say(s.dock || "도킹 위치에 도착!", true); else if (used >= s.fuel) { say(s.empty); reset(); } }; pad.append(b); });
    const rs = el("button", "opt", "↺ 처음 자리로"); rs.type = "button"; rs.onclick = reset; pad.append(rs);
    return () => G[pos[0]][pos[1]] === "G" || s.why;
  },
  // 정보 통신 ①: 흩어진 자료 조각을 골라 순서대로 놓으면 쓸모 있는 정보가 된다
  decode(s, box) {
    const at = s.slots.map(() => -1), pool = el("div", "tray2"), row = el("div", "dcrow"), screen = el("div", "dcscreen"); box.append(screen, row, pool);
    const order = s.frags.map((_, i) => i).sort((a, b) => ((a * 5 + 2) % s.frags.length) - ((b * 5 + 2) % s.frags.length));
    const draw = () => {
      pool.innerHTML = ""; row.innerHTML = "";
      order.filter(i => !at.includes(i)).forEach(i => { const b = el("button", "chip", s.frags[i]); b.type = "button"; b.dataset.fr = i; b.onclick = () => { const k = at.indexOf(-1); if (k >= 0) { at[k] = i; sfx("tap"); draw(); } }; pool.append(b); });
      s.slots.forEach((sl, k) => { const b = el("button", "dcslot" + (at[k] >= 0 ? " full" : ""), `<small>${sl}</small><b>${at[k] >= 0 ? s.frags[at[k]] : "?"}</b>`); b.type = "button"; b.dataset.ds = k; b.onclick = () => { at[k] = -1; draw(); }; row.append(b); });
      screen.innerHTML = `${s.screen || "📟 화면"}: <b>${at.map(i => i >= 0 ? s.frags[i] : "___").join(" ")}</b>`;
    };
    draw();
    return () => { if (at.includes(-1)) return "빈칸이 있다. 조각을 눌러 칸을 채우자."; const bad = at.find(i => s.junk && s.junk[i]); if (bad !== undefined) return s.junk[bad];
      return at.every((i, k) => i === s.ans[k]) || s.why; };
  },
  // 정보 통신 ②: 곳마다 유선(선)과 무선(전파) 중 알맞은 방식을 고른다
  wave(s, box) {
    const pick = s.dests.map(() => ""), tower = el("div", "wvtower", `<i>${s.srcE || "📡"}</i><b>${s.src}</b>`), list = el("div", "wvlist"); box.append(tower, list);
    const draw = () => { list.innerHTML = "";
      s.dests.forEach((d, i) => { const r = el("div", "wvrow"), line = el("span", "wvline " + (pick[i] || "none"), pick[i] === "wire" ? "━━━━━━" : pick[i] === "air" ? "〰️〰️〰️" : "· · · ·");
        const b = el("button", "opt", pick[i] === "wire" ? "🔌 유선" : pick[i] === "air" ? "📶 무선" : "눌러서 고르기"); b.type = "button"; b.dataset.wv = i;
        b.onclick = () => { pick[i] = pick[i] === "wire" ? "air" : "wire"; sfx("tap"); draw(); };
        r.append(line, el("span", "wvdest", `<i>${d.e}</i><b>${d.n}</b><small>${d.d}</small>`), b); list.append(r); }); };
    draw();
    return () => { const i = s.dests.findIndex((d, k) => pick[k] !== d.ans); return i < 0 || (pick[i] ? s.dests[i].why : "아직 방식을 고르지 않은 곳이 있다."); };
  },
  // 정보 통신 ③: 안테나를 돌려 송신 → (위성) 전송 → 수신으로 신호를 잇는다
  dish(s, box) {
    const ang = s.dishes.map(d => d.start), wrap = el("div", "dsh"), ctl = el("div", "dshctl"); box.append(wrap, ctl);
    const P = s.points, ok = i => Math.abs(((ang[i] - s.dishes[i].target + 540) % 360) - 180) <= 8;
    const draw = () => {
      const beams = s.dishes.map((d, i) => { const [x, y] = P[d.at], r = ang[i] * Math.PI / 180; return `<line class="beam ${ok(i) ? "on" : ""}" x1="${x}" y1="${y}" x2="${x + Math.cos(r) * 230}" y2="${y + Math.sin(r) * 230}"/>`; }).join("");
      wrap.innerHTML = `<svg viewBox="0 0 400 260">${beams}${Object.entries(P).map(([k, [x, y]]) => `<text x="${x}" y="${y + 9}" class="dsi">${s.icons[k]}</text><text x="${x}" y="${y + 34}" class="dsl">${s.names[k]}</text>`).join("")}</svg>
        <p class="dsm">신호 세기 ${"▮".repeat(s.dishes.filter((_, i) => ok(i)).length * 3)}${"▯".repeat((s.dishes.length - s.dishes.filter((_, i) => ok(i)).length) * 3)}</p>`;
      ctl.innerHTML = ""; s.dishes.forEach((d, i) => { const g = el("div", "dshg", `<b>${d.n}</b>`); [["↺", -15], ["↻", 15]].forEach(([t, v]) => { const b = el("button", "opt", t); b.type = "button"; b.dataset.dsh = i + (v > 0 ? "+" : "-"); b.onclick = () => { ang[i] = (ang[i] + v + 360) % 360; sfx("tap"); draw(); }; g.append(b); }); ctl.append(g); });
    };
    draw();
    return () => { const i = s.dishes.findIndex((_, k) => !ok(k)); return i < 0 || s.dishes[i].why; };
  },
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
      return n !== s.ans.length ? `${s.why} ${s.countMsg || "차단기는 꼭"} ${s.ans.length}개만 올려야 한다.` : `${s.why} ${s.mixMsg || "올린 것 중에 재생 에너지 라인이 섞여 있었다."}`;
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
      if (!inv.length && Object.entries(s.parts).some(([id, q]) => q.need && !fit[id])) bagRow.append(el("small", "", "가방이 비어 있다. 부품 창고에서 필요한 것을 챙겨 오자."));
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
      if (left.length) return (s.leftMsg || "아직 세우지 않은 발전기가 {n}기 있다.").replace("{n}", left.length) + " 지도를 눌러 알맞은 곳을 찾아보자.";
      return true;
    };
  },
  // 드론 힘 화살표: 화살표 끝 칸에 힘 이름표를 붙인다. 도전 모드는 양력·추력 화살표 길이를 직접 맞춰 균형을 잡는다.
  forces(s, box) {
    const U = 9, F = {up: s.load, down: s.load, left: s.wind, right: s.wind}, adj = {up: challenge ? 4 : s.load, right: challenge ? 6 : s.wind};
    const at = s.slots.map(() => null); let sel = null;
    const pal = el("div", "tray2"), stage = el("div", "fstage"); box.append(pal, stage);
    stage.innerHTML = `<svg viewBox="-150 -150 300 300" aria-hidden="true"><defs><marker id="fhead" viewBox="0 0 10 10" refX="5" refY="5" markerUnits="userSpaceOnUse" markerWidth="20" markerHeight="20" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>
      <g class="fgo"><text x="-140" y="-128">${s.dest || "선로 건너편으로"} →</text><path d="M-132 -112h70M-120 -100h52M-132 -88h70"/></g><g class="fdrone"><rect x="-34" y="-10" width="68" height="20" rx="8"/><circle class="fcam" cx="38" cy="0" r="5"/><line x1="-46" y1="-14" x2="-22" y2="-14"/><line x1="22" y1="-14" x2="46" y2="-14"/><rect x="-14" y="10" width="28" height="22" rx="3" class="fbox"/><text x="0" y="26">🎁</text></g>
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
  clue.before(facts);facts.append(summary,clue);facts.open=true;   // 설명을 읽고 풀 수 있게 단서는 늘 펼쳐 둔다(선생님 피드백)
  if(s.tip)guide.textContent=s.tip;
  if(st.id==="sw")guide.textContent="길게 늘어나고 전기가 통하는 막대를 전선 사이에 끼우세요.";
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


// 방에서 찾는 단서: 단계의 see[j]는 방 그림 속 ✨를 눌러 찾아야 가까이 본 화면에 나온다. 찾은 것은 S.clues["장소:단계:번호"]
const found = (st, k, j) => !!(S.clues || {})[`${st.id}:${k}:${j}`];
const seen = (st, j) => !!(S.clues || {})[`${st.id}:r2:${j}`];
const cards = (st, k, s) => st.spots ? st.spots.map((sp, j) => ({sp, j})).filter(o => o.sp.clue && (o.sp.k || 0) === k).map(o => ({h: o.sp.clue, ok: seen(st, o.j)})) : (s.see || []).map((c, j) => ({h: c.t || c, ok: found(st, k, j)}));
function openStation(i) {
  const st = T.stations[i];
  if (S.sol[st.id]) {   // 이미 푼 곳: 보상을 다시 읽어 주지 않고, 지금 할 일로 안내한다
    const nx = T.stations[objective()], go = nx && !S.sol[nx.id] && nx !== st;
    return story([`✔ <b>${josa(st.name, "은", "는")}</b> 이미 다녀온 곳이다.` + (go ? `<br>다음 목적지는 <b>${nx.name}</b>.${missions[nx.id] ? "<br><small>" + missions[nx.id] + "</small>" : ""}` : "")], go ? () => visit(objective()) : null, go ? `${ro(nx.name)} 가기 →` : "닫기", true);
  }
  if (!usable(st)) return story([`🔒 <b>${st.name}</b><br>${st.needs.msg}`], null, "닫기");
  S.at = st.name; net.put();
  if (st.spots && !st.steps.length) return; /* 주변 살펴보기 방식: 가까이 본 화면(칠판) 없이 장면에서 바로 푼다 */
  let hint = 0, check, interlock;
  const show = () => {
    cleanup.forEach(f => f()); cleanup = [];
    const k = S.prog[st.id] || 0, s = st.steps[k];
    $("ov-title").textContent = `${st.name} — ${s.title}`;
    $("ov").classList.toggle("lean", !!s.do);
    if (s.do) $("ov-clue").innerHTML = (s.line ? `<p class="sline">${s.line}</p>` : "") + `<div class="todo"><span>🎯</span><b>${s.do}</b></div>` + (cards(st, k, s).length ? `<div class="sees">${cards(st, k, s).map(c => c.ok ? `<div class="seecard">${c.h}</div>` : `<div class="seecard lock">❓ <b>아직 못 찾은 단서</b> — 닫고 주변을 더 살펴보세요</div>`).join("")}</div>` : "") + (s.idea ? `<div class="idea">📘 ${s.idea}</div>` : "");
    else $("ov-clue").innerHTML = (s.clue || "") + (s.info ? `<div class="infobox">${s.tip ? s.info.replace(/<br><b>하는 법<\/b>:[^]*$/, "") : s.info}</div>` : ""); $("ov-note").innerHTML = notebook() + bagHtml();
    $("ov-box").innerHTML = ""; $("ov").hidden = false; $("ov-main").scrollTop = 0;
    $("ov-ok").hidden = s.type === "take"; $("ov-ok").textContent = s.go || "작동";
    check = W[s.type](s, $("ov-box"), () => { S.pen = (S.pen || 0) + PEN; save(); }, cards(st, k, s).every(c => c.ok));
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
    const HS = (st.steps[S.prog[st.id] || 0] || {}).hints || st.hints; /* 단계마다 힌트를 따로 줄 수 있다 */
    if (hint >= HS.length) return say(`힌트를 모두 봤어요. 마지막 힌트: ${HS.at(-1)}`, true);
    S.hints = (S.hints || 0) + 1; S.pen = (S.pen || 0) + PEN; save();
    say(`💡 힌트 ${hint + 1}/${HS.length} (+30초): ${HS[hint++]}`, true);
  };
  $("ov-close").onclick = () => { closeOv(); labels(); };
}

function finish() {
  S.done = elapsed(); save(); sfx("win");
  story(T.late && S.done > LIMIT ? T.late : T.outro, () => {
    $("end-title").textContent = `${T.emoji} ${T.title} — 탈출 성공!`;
    $("end-time").innerHTML = `걸린 시간 <b>${mmss(S.done)}</b>${S.done > LIMIT ? " (20분 초과)" : ""} · 힌트 ${S.hints || 0}번`;
    $("end-list").innerHTML = T.summary.map(t => `<li>${t}</li>`).join("");
    $("end").style.backgroundImage=`linear-gradient(90deg,#03131cde,#07182775),url(./img/scene-${T.endScene||T.stations.at(-1).id}.webp)`; $("end").style.backgroundSize="cover"; $("end").style.backgroundPosition="center"; /* 끝 화면 배경 = 그 테마의 마지막 장면 */
    screen("end");
  }, "끝");
}

// Chapter art. Each atlas contains two story frames and four locations.
const atlases = new Map(), reduce = matchMedia("(prefers-reduced-motion: reduce)");
function still(fx, frame, update) {
  let img = atlases.get(fx);
  if (!img) {
    img = new Image(); img.src = "./img/" + ({dread: "ghost"}[fx] || fx) + ".webp"; /* 괴담 테마는 예전 기술실 그림 묶음을 쓴다 */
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
  const fx=T.look.fx, names={ghost:"목공 선배",hearts:"하람",power:"루미",...(T.cast?{[fx]:T.cast}:{})}; /* cast가 없는 테마에서 이름표가 undefined로 뜨던 것 */

  const film=el("div","film fx-"+fx+(fx==="dread"&&!S.sol[T.stations[0].id]?" off":"")), actor=el("div","actor "+fx); if(T.radio&&!(intro&&i<2)&&!/^윤 탐정:/.test(text)) actor.className="actor "+(/📻/.test(text)?"radio":"none"); /* 붙잡힌 탐정은 화면에 안 나온다. 무전은 무전기 그림으로 */
  const caption=/📻/.test(text)?(T.cast||names[fx]):/^R-07:/.test(text)?"R-07":T.radio&&(intro||ending)?(/^윤 탐정:/.test(text)?T.cast:"나"):/[“”]/.test(text)&&(intro||ending)?names[fx]:intro||ending?"나":/^✨/.test(text)?(T.doneLabel||"작업 완료"):/^🎒/.test(text)?"가방":"수첩";
  const shot=ending?5:lastShot;
  const backdrops={ghost:["wall0","wall3","wall0","wall1","wall0"],hearts:["gate","desk","belt","museum"],power:["tower","power","labx","map"]};
  const ids=T.stations.map(s=>s.id), backdrop=intro?(backdrops[fx]||T.backdrops||ids)[i]||ids[0]:fx==="ghost"?"wall"+(shot-2):ending?(T.endScene||T.stations.at(-1).id):lastPlace||T.stations[objective()].id;
  film.append(panoramaImage(backdrop),actor,el("b","",T.title+"　"+(i+1)+" / "+lines.length));
  $("st-text").before(film);
  $("st-text").dataset.speaker=caption;
  $("st-text").scrollTop=0;
  story.style.setProperty("--tone",T.tone||({ghost:"#ffdb91",hearts:"#ffb8ce",power:"#81f6fc"})[fx]);
  if(!reduce.matches)$("st-text").animate([{opacity:.25,translate:"0 6px"},{opacity:1,translate:"0 0"}],{duration:220});
}

// Visual state is read from the controls; only the original puzzle checks decide success.
const plates={sw:[0],shelf:[1],bench:[2,3],lab:[4],safe:[5],board:[6],door:[7,2],
  belt:[8],museum:[9,10],garage:[11],drone:[12],desk:[13],gate:[14,14],
  power:[16],store:[17],labx:[18],map:[19],village:[20,20],printer:[21],tower:[22,22]};
function instrument(st,k,s){
  lastShot=st.wall+2;lastPlace=st.id;
  const code=plates[st.id]?.[k],box=$("ov-box"),panel=$("instrument"),host=$("ov-main");
  const tile=code%16,cols=code<16?4:3, rows=code<16?4:2;
  const face=el("div","machine"),status=el("div","reading");
  const plate=el("div","plate"),fx=el("div","effect");
  panel.replaceChildren(face,status);face.append(plate,fx);
  panel.dataset.kind=s.type;
  if(code===undefined)plate.append(panoramaImage(st.id));
  else if(code===22)plate.append(panoramaImage("tower"));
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
  belt:"하람이의 가방을 찾아 줘",museum:"전시물의 나이를 밝혀 사물함을 열어 줘",garage:"터널을 통과할 차를 골라 줘",drone:"드론으로 선물을 받아 줘",desk:"선물의 그림자로 도면을 맞춰 줘",gate:"안내표를 단말기에 넣어 줘",
  power:"비상 전원 연결",store:"실험에 필요한 부품 수집",labx:"수소 발전 장치 가동",map:"섬 전체에 전력 분배",village:"마을과 통신 연결",printer:"터빈 부품 출력",tower:"풍력 터빈 재가동"
};
// ── 주변 살펴보기(포인트 앤드 클릭): 장소의 spots = 장면 그림 속 진짜 물건 자리(그림 기준 %). 칠판 대화창 없이 장면을 확대한 화면(.closeup)에서 물건을 직접 만진다.
//    steps가 빈 장소는 spots만으로 푼다: final 표시가 붙은 장치를 열면 그 장소가 풀린다(roomSolved).
//    spot: {x, y, n 이름, t 열렸을 때 나오는 것(쪽지), kind?, ask?(장치 앞에 적힌 글), clue?(단서 수첩에 적힐 글), give?(가방), req?+reqMsg(필요한 물건), after?(이 번호 물건을 본 뒤에야 보임), final?}
//    order(opts를 차례로 누르기, ans:"2130" = 누를 순서의 번호) · torch의 tip = 안내 글
//    kind: slide(뚜껑 밀어 올리기) · lever(손잡이 당기기) · torch(문질러 비추기) · mirror(손거울 대기) · sw(스위치 ans:"101") · num(번호 ans, pics?) · dir(방향 ans:"URDL") · pick(opts, ans 번호)
//    mine(icon을 hits번 두드려 캐기) · craft(pool의 재료 중 ans를 골라 만들기, bad = 틀린 재료의 까닭, go = 단추 글) · boss(rounds: [{q, opts, ans, hit, miss}])
//    scope(렌즈로 at=[x,y] 자리의 점을 찾아 확대) · fill(꾹 눌러 zone=[lo,hi]에서 떼기) · tune(손잡이를 target 근처로) · catch(떠다니는 icon 잡기, move:"belt"면 벨트처럼 지나감)
//    sw·num·dir·pick은 [확인]을 눌러야 열린다. 틀리면 why를 보여 주고, final 장치는 30초를 잃는다(막 눌러 풀기 방지).
let spotRO=null;
function roomSolved(i){ const st=T.stations[i]; S.sol[st.id]=true; S.inv=S.inv.filter(id=>!(st.needs?.items||[]).includes(id)); give(st.gives); if(st.note)S.notes.push(st.note); save(); labels(); lastPlace=st.id; /* 보상 장면의 배경 = 방금 푼 장소 */
  story([`✨ ${st.reward}`, ...(st.gives?[`🎒 가방에 들어왔다: <b>${st.gives.map(id=>T.items[id].n).join(", ")}</b>`]:[]), ...(st.note?[`📒 수첩에 적었다.<br>${st.note}`]:[])], ()=>st.final&&finish()); }
function roomSpots(i,st,btn,art,cx,cy){
  const stage=$("stage"), lab=btn.querySelector("strong"), els=[], ARW={U:"⬆",D:"⬇",L:"⬅",R:"➡"}; btn.onclick=()=>{}; btn.classList.add("explore");
  const vis=sp=>sp.after==null||seen(st,sp.after);
  const mark=()=>{ lab.textContent=`🔍 주변을 살펴보자 — ${st.spots.filter((sp,j)=>seen(st,j)).length}/${st.spots.length}`; els.forEach(([b,sp,j])=>{ if(j<0) return; b.hidden=!vis(sp); b.classList.toggle("seen",seen(st,j)); }); const n=st.spots.filter((sp,j)=>sp.clue&&seen(st,j)).length; nb.textContent=`📒 단서 ${n}`; };
  const layout=()=>{ const r=art.getBoundingClientRect(), s0=stage.getBoundingClientRect(), iw=art.naturalWidth||1280, ih=art.naturalHeight||720, sc=Math.max(r.width/iw,r.height/ih), ox=(r.width-iw*sc)*cx/100, oy=(r.height-ih*sc)*cy/100;
    const cl=(v,a,z)=>Math.max(a+34,Math.min(z-34,v)), R=Math.min(r.right,s0.right,innerWidth)-s0.left, B=Math.min(r.bottom,s0.bottom,innerHeight)-s0.top, L=Math.max(r.left,s0.left)-s0.left, Tp=Math.max(r.top,s0.top)-s0.top; /* 세로 화면에서 그림 옆이 잘려도 점은 화면 안에 남긴다 */
    els.forEach(([b,sp,j])=>{ const x=r.left-s0.left+ox+sp.x/100*iw*sc, y=r.top-s0.top+oy+sp.y/100*ih*sc; b.style.left=(j<0?x:cl(x,L,R))+"px"; b.style.top=(j<0?y:cl(y,Tp,B))+"px"; }); };
  const close=()=>{ stage.querySelector(".closeup")?.remove(); mark(); };
  const panel=(sp,title,body)=>{ close(); const z=2.8, f=v=>Math.max(0,Math.min(100,(v/100-.5/z)/(1-1/z)*100)), c=el("div","closeup fx-"+T.look.fx+(sp?"":" plain"));
    if(sp) c.style.cssText=`background-image:url(./img/scene-${st.id}.webp);background-size:${z*100}% auto;background-position:${f(sp.x)}% ${f(sp.y)}%`;
    { const r=art.getBoundingClientRect(), s0=stage.getBoundingClientRect(), L=Math.max(r.left,s0.left), Tp=Math.max(r.top,s0.top), R=Math.min(r.right,s0.right,innerWidth), B=Math.min(r.bottom,s0.bottom,innerHeight); c.style.left=(L-s0.left)+"px"; c.style.top=(Tp-s0.top)+"px"; c.style.width=(R-L)+"px"; c.style.height=(B-Tp)+"px"; } /* 화면에 보이는 장면 넓이만큼만 덮는다 */
    c.innerHTML=`<button type="button" class="cx" aria-label="닫기">✕</button><h3>${title}</h3>${body}`.replaceAll("{me}",S.name||"나"); /* {me} = 들어올 때 적은 내 이름 */ c.querySelector(".cx").onclick=close; stage.append(c);
    if(sp){ /* 장치를 만지는 중에도 찾은 단서를 펼쳐 볼 수 있다 */ const cb=el("button","cn","📒 단서"), box=el("div","cluebox"); cb.type="button"; box.hidden=true; c.append(cb,box);
      cb.onclick=()=>{ const L=st.spots.filter((s2,j)=>s2.clue&&seen(st,j)); box.innerHTML=L.length?L.map(s2=>`<div class="note">${s2.clue}</div>`).join(""):`<div class="note">아직 찾은 단서가 없다. 닫고 주변의 반짝이는 곳을 눌러 보자.</div>`; box.hidden=!box.hidden; c.classList.toggle("clues",!box.hidden); cb.textContent=box.hidden?"📒 단서":"📒 단서 접기"; }; }
    return c; };
  const open=(sp,j)=>{ stage.scrollLeft=stage.scrollTop=0;
    const lack=sp.req&&!S.inv.includes(sp.req), done=seen(st,j), K=done&&!["torch","mirror"].includes(sp.kind)?null:sp.kind;
    const pay=()=>{ const first=!seen(st,j); (S.clues||={})[`${st.id}:r2:${j}`]=1; if(sp.give&&first) give([].concat(sp.give)); save(); if(first) sfx(sp.give?"take":"unlock"); return `<div class="note">${sp.t}${sp.give?`<br>🎒 <b>${[].concat(sp.give).map(id=>T.items[id].e+" "+T.items[id].n).join(" · ")}</b>을(를) 챙겼다!`:""}${sp.clue?`<small>📒 단서 수첩에 적었다.</small>`:""}</div>`.replaceAll("{me}",S.name||"나"); };
    const lockUI=`<div class="row"></div><button type="button" class="opt go">확인</button><p class="msg"></p>`;
    const dev=lack?(sp.kind==="mirror"?`<div class="obj glass"><div class="flipd">${sp.t}</div></div>`:"")+`<div class="note">${sp.reqMsg}</div>`
      :{slide:`<div class="obj crate"><div class="in"></div><div class="lid"><span>⬆</span>${sp.cover||"뚜껑"}</div></div>`,
        lever:`<div class="obj lev"><div class="rail"><div class="knob"></div></div><i>${sp.cover||"손잡이"}<br>⬇ 당기기</i></div>`,
        torch:`<div class="obj dark"><div>${sp.t}</div></div><p class="tip">${sp.tip||"🔦 손전등으로 문질러 비춰 보자"}</p>`,
        mirror:`<div class="obj glass"><div class="flipd">${sp.t}</div></div><button type="button" class="opt go">${sp.use||"🪞 손거울 대 보기"}</button>`,
        sw:`<div class="obj lock sw">${lockUI}</div>`, num:`<div class="obj lock num">${lockUI}</div>`, dir:`<div class="obj lock dir">${lockUI}</div>`, order:`<div class="obj lock order">${lockUI}</div>`,
        pick:`<div class="obj lock pick${sp.inline?" inline":""}"><div class="row"></div><p class="msg"></p></div>`,
        scope:`<div class="obj sky"><i class="dot" style="left:${(sp.at||[50,50])[0]}%;top:${(sp.at||[50,50])[1]}%"></i><div class="plate" style="left:${(sp.at||[50,50])[0]}%;top:${(sp.at||[50,50])[1]}%">${sp.t}</div><div class="lens"></div></div><p class="tip">${sp.tip||"🔭 렌즈를 움직여 희미한 점을 찾아 확대하자"}</p>`,
        fill:`<div class="obj lock fill"><div class="gauge"><i class="zone" style="left:${(sp.zone||[62,78])[0]}%;width:${(sp.zone||[62,78])[1]-(sp.zone||[62,78])[0]}%"></i><b class="bar"></b></div><button type="button" class="opt hold">${sp.hold||"꾹 누르고 있기"}</button><p class="msg"></p></div>`,
        tune:`<div class="obj lock tune"><div class="wave">${sp.sig||"〰️"}</div><input type="range" min="0" max="100" value="${sp.start??8}" class="sl"><button type="button" class="opt go">${sp.go||"📡 여기로 고정"}</button><p class="msg"></p></div>`,
        catch:`<div class="obj float ${sp.move||"drift"}"><button type="button" class="fl">${sp.icon||"✨"}</button></div><p class="tip">${sp.tip||"둥둥 떠다니는 것을 잡자"}</p>`,
        mine:`<div class="obj block"><button type="button" class="blk">${sp.icon||"🪨"}</button><p class="tip">⛏️ 톡톡 두드려 캐자 <b class="cnt">0</b>/${sp.hits||4}</p></div>`,
        craft:`<div class="obj lock craft"><div class="grid"></div><div class="row"></div><button type="button" class="opt go">${sp.go||"🔨 제작"}</button><p class="msg"></p></div>`,
        boss:`<div class="obj lock boss"><div class="hp"></div><p class="bq"></p><div class="row"></div><p class="msg"></p></div>`}[K]||"";
    const c=panel(sp,sp.n,(sp.ask&&K&&!lack?`<p class="ask">${sp.ask}</p>`:"")+dev+`<div class="out">${!lack&&!K?pay():""}</div>`); if(lack||!K){ mark(); return; }
    const o=c.querySelector(".obj"), out=c.querySelector(".out"), finishIt=()=>{ o.classList.add("open"); const m=o.querySelector(".msg"); if(m) m.textContent=""; out.innerHTML=pay(); c.querySelector(".ask")?.remove(); mark(); if(sp.final) setTimeout(()=>{ close(); roomSolved(i); },1100); };
    const wrong=()=>{ sfx("bad"); o.classList.remove("shake"); o.offsetWidth; o.classList.add("shake"); const pn=sp.final||sp.pen; if(pn){ S.pen=(S.pen||0)+PEN; save(); } o.querySelector(".msg").innerHTML=(sp.why||"열리지 않는다.")+(pn?" <b>(+30초)</b>":""); };
    const got=()=>{ pay(); mark(); out.innerHTML=`<p class="tip">📒 찾았다! 단서 수첩에 적었다.</p>`; if(sp.final) setTimeout(()=>{ close(); roomSolved(i); },1500); };
    if(K==="torch"){ let paid=done; const mv=e=>{ const r=o.getBoundingClientRect(); o.style.setProperty("--x",(e.clientX-r.left)+"px"); o.style.setProperty("--y",(e.clientY-r.top)+"px"); o.classList.add("on"); if(!paid){ paid=true; got(); } }; o.onpointermove=o.onpointerdown=mv; }
    if(K==="mirror") c.querySelector(".go").onclick=e=>{ e.target.remove(); o.classList.add("flip"); if(!done) got(); };
    if(K==="slide"||K==="lever"){ const h=o.querySelector(K==="slide"?".lid":".knob"), dir=K==="slide"?-1:1, max=K==="slide"?110:84; let y0=null,dy=0,fin=false;
      const end=()=>{ if(fin) return; if(dy>max*.6){ fin=true; h.style.transform=`translateY(${dir*(K==="slide"?170:max)}px)`; if(K==="slide") h.style.opacity=0; finishIt(); } else { dy=0; h.style.transform=""; } y0=null; };
      h.onpointerdown=e=>{ y0=e.clientY; h.setPointerCapture(e.pointerId); }; h.onpointermove=e=>{ if(y0==null||fin) return; dy=Math.max(0,Math.min(max,(e.clientY-y0)*dir)); h.style.transform=`translateY(${dir*dy}px)`; }; h.onpointerup=end; h.onpointercancel=end; h.onclick=()=>{ if(!fin&&dy<4){ dy=max; end(); } }; }
    if(K==="sw"||K==="num"||K==="dir"||K==="order"){ const row=o.querySelector(".row"), v=K==="dir"||K==="order"?[]:[...sp.ans].map(()=>0), val=()=>v.join("");
      const draw=()=>{ if(K==="sw") row.innerHTML=v.map((d,q)=>`<button type="button" class="tg${d?" up":""}" data-q="${q}"><b></b><small>${(sp.labels||[])[q]||q+1}</small></button>`).join("");
        if(K==="num") row.innerHTML=v.map((d,q)=>`<div class="nw">${sp.pics?`<span class="nwpic">${sp.pics[q]}</span>`:""}<button type="button" data-n="${q}:1">▲</button><b>${d}</b><button type="button" data-n="${q}:-1">▼</button></div>`).join("");
        if(K==="dir") row.innerHTML=`<div class="seq">${[...sp.ans].map((_,q)=>`<b>${v[q]?ARW[v[q]]:"·"}</b>`).join("")}</div><div class="pad">${["U","L","R","D"].map(d=>`<button type="button" data-d="${d}" class="a${d}">${ARW[d]}</button>`).join("")}<button type="button" data-d="X" class="aX">지우기</button></div>`;
        if(K==="order") row.innerHTML=sp.opts.map((t,q)=>`<button type="button" class="opt ob${v.includes(q)?" on":""}" data-o="${q}"><i>${v.indexOf(q)+1||""}</i>${t}</button>`).join("");
        row.querySelectorAll("[data-o]").forEach(b=>b.onclick=()=>{ const q=+b.dataset.o, at=v.indexOf(q); at>=0?v.splice(at):v.push(q); sfx("tap"); draw(); });
        row.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>{ v[+b.dataset.q]^=1; sfx("tap"); draw(); });
        row.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>{ const [q,d]=b.dataset.n.split(":").map(Number); v[q]=(v[q]+d+10)%10; sfx("tap"); draw(); });
        row.querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{ if(b.dataset.d==="X") v.length=0; else if(v.length<sp.ans.length) v.push(b.dataset.d); sfx("tap"); draw(); }); };
      draw(); o.querySelector(".go").onclick=()=>{ if(o.classList.contains("open")) return; val()===sp.ans?finishIt():wrong(); if((K==="dir"||K==="order")&&val()!==sp.ans){ v.length=0; draw(); } }; }
    if(K==="scope"){ /* 망원경: 렌즈를 움직여 희미한 점 위에 올리면 명판이 확대된다 */ let paid=done; const at=sp.at||[50,50]; if(done) o.classList.add("found");
      const mv=e=>{ const r=o.getBoundingClientRect(), x=e.clientX-r.left, y=e.clientY-r.top; o.style.setProperty("--x",x+"px"); o.style.setProperty("--y",y+"px"); o.classList.add("on"); if(Math.hypot(x-at[0]/100*r.width,y-at[1]/100*r.height)<46){ o.classList.add("found"); if(!paid){ paid=true; got(); } } }; o.onpointermove=o.onpointerdown=mv; }
    if(K==="fill"){ /* 꾹 눌러 채우다가 초록 칸에서 손을 뗀다 */ const bar=o.querySelector(".bar"), hb=o.querySelector(".hold"), z=sp.zone||[62,78]; let v=0, tm=0; const show=()=>{ bar.style.width=v+"%"; o.dataset.v=v; };
      const stop=()=>{ if(!tm) return; clearInterval(tm); tm=0; if(o.classList.contains("open")) return; if(v>=z[0]&&v<=z[1]) finishIt(); else { const w=sp.why; sp.why=v<z[0]?(sp.low||"모자라다. 조금 더 채우자."):(sp.over||"넘쳤다! 다시 처음부터."); wrong(); sp.why=w; v=0; show(); } };
      hb.onpointerdown=e=>{ if(o.classList.contains("open")||tm) return; hb.setPointerCapture(e.pointerId); tm=setInterval(()=>{ v=Math.min(100,v+1.1); show(); if(v>=100) stop(); },30); }; hb.onpointerup=hb.onpointercancel=stop; show(); }
    if(K==="tune"){ /* 손잡이를 밀어 신호가 또렷해지는 자리를 찾는다 */ const sl=o.querySelector(".sl"), wv=o.querySelector(".wave"), tg=sp.target??68; const show=()=>{ const d=Math.abs(sl.value-tg); wv.style.filter=`blur(${Math.max(0,d-3)*.55}px)`; wv.style.opacity=Math.max(.25,1-d/60); wv.style.letterSpacing=(d>3?d*.12:0)+"px"; }; sl.oninput=show; show();
      o.querySelector(".go").onclick=()=>{ if(o.classList.contains("open")) return; Math.abs(sl.value-tg)<=4?finishIt():wrong(); }; }
    if(K==="catch") o.querySelector(".fl").onclick=e=>{ if(o.classList.contains("open")) return; e.target.classList.add("got"); finishIt(); };
    if(K==="mine"){ const blk=o.querySelector(".blk"), need=sp.hits||4; let n=0; blk.onclick=()=>{ if(n>=need) return; n++; sfx("tap"); o.querySelector(".cnt").textContent=n; blk.style.setProperty("--crack",n/need); blk.classList.remove("hit"); blk.offsetWidth; blk.classList.add("hit"); if(n>=need){ blk.classList.add("gone"); finishIt(); } }; }
    if(K==="craft"){ /* 가방 속 재료(pool) 중에서 골라 만든다. bad = 넣으면 안 되는 재료와 그 까닭 */ const row=o.querySelector(".row"), grid=o.querySelector(".grid"), pick=new Set();
      const draw=()=>{ row.innerHTML=sp.pool.map(id=>S.inv.includes(id)?`<button type="button" class="it${pick.has(id)?" on":""}" data-it="${id}"><b>${T.items[id].e}</b>${T.items[id].n}</button>`:`<span class="it none"><b>❓</b>아직 없음</span>`).join(""); grid.innerHTML=[...pick].map(id=>`<b>${T.items[id].e}</b>`).join("")||"<i>재료를 골라 넣자</i>";
        row.querySelectorAll("[data-it]").forEach(b=>b.onclick=()=>{ const id=b.dataset.it; pick.has(id)?pick.delete(id):pick.add(id); sfx("tap"); draw(); }); };
      draw(); o.querySelector(".go").onclick=()=>{ if(o.classList.contains("open")) return; const bad=[...pick].find(id=>sp.bad&&sp.bad[id]); if(bad){ const w=sp.why; sp.why=sp.bad[bad]; wrong(); sp.why=w; return; } pick.size===sp.ans.length&&sp.ans.every(id=>pick.has(id))?finishIt():wrong(); }; }
    if(K==="boss"){ /* 보스전: 문제를 맞힐 때마다 체력이 한 칸 깎인다 */ const row=o.querySelector(".row"); let r=0;
      const draw=()=>{ o.querySelector(".hp").innerHTML=`${sp.boss||"👿"} `+sp.rounds.map((_,q)=>`<i class="${q<sp.rounds.length-r?"":"off"}"></i>`).join(""); if(r>=sp.rounds.length){ o.querySelector(".bq").textContent=""; row.innerHTML=""; return finishIt(); } const R=sp.rounds[r]; o.querySelector(".bq").innerHTML=R.q; row.innerHTML="";
        R.opts.forEach((t,q)=>{ const b=el("button","opt",t); b.type="button"; b.dataset.b=q; b.onclick=()=>{ if(q===R.ans){ r++; sfx("ok"); o.querySelector(".msg").innerHTML=R.hit||"명중!"; o.classList.remove("shake"); o.offsetWidth; o.classList.add("shake"); draw(); } else { const w=sp.why; sp.why=R.miss||w; wrong(); sp.why=w; } }; row.append(b); }); };
      draw(); }
    if(K==="pick"){ const row=o.querySelector(".row"); sp.opts.forEach((t,q)=>{ const b=el("button","opt",t.replaceAll("{me}",S.name||"나")); b.type="button"; b.dataset.p=q; b.onclick=()=>{ if(o.classList.contains("open")) return; q===sp.ans?finishIt():wrong(); }; row.append(b); }); }
  };
  st.spots.forEach((sp,j)=>{ const b=el("button","spot"+(sp.final?" fin":"")); b.type="button"; b.ariaLabel=sp.n; b.onclick=e=>{ e.stopPropagation(); open(sp,j); }; stage.append(b); els.push([b,sp,j]); });
  (st.fx||[]).forEach(([x,y,kd])=>{ const d=el("i","fxl "+kd); stage.append(d); els.push([d,{x,y},-1]); }); /* 배경에서 움직이는 것: 깜빡이는 불·일렁이는 빛·안개 */
  const bar=el("div","roombar"), nb=el("button","opt"), hb=el("button","opt","💡 힌트"); nb.type=hb.type="button"; bar.append(nb,hb); stage.append(bar);
  nb.onclick=()=>{ const L=st.spots.filter((sp,j)=>sp.clue&&seen(st,j)); panel(null,"📒 단서 수첩",L.length?L.map(sp=>`<div class="note">${sp.clue}</div>`).join(""):`<div class="note">아직 찾은 단서가 없다. 반짝이는 곳을 눌러 보자.</div>`); };
  hb.onclick=()=>{ const H=st.hints||[], n=Math.min(((S.hk||={})[st.id]||0),H.length-1); if(!H.length) return; if((S.hk[st.id]||0)<H.length){ S.hk[st.id]=n+1; S.hints=(S.hints||0)+1; S.pen=(S.pen||0)+PEN; save(); } panel(null,`💡 힌트 ${n+1}/${H.length} (+30초)`,`<div class="note">${H[n]}</div>`); };
  mark(); art.complete?layout():art.addEventListener("load",layout); requestAnimationFrame(layout); spotRO?.disconnect(); spotRO=new ResizeObserver(layout); spotRO.observe(stage);
}
function sceneUI(){
  const i=objective(), st=T.stations[i], fx=T.look.fx;
  $("mission").innerHTML="<small>"+(T.label||{ghost:"수사 수첩",hearts:"하람의 메시지",power:"LUMI  /  "+solvedN()+" 단계 복구"}[fx])+"</small><b>"+(st.mission||missions[st.id])+"</b>";
  $("mission").onclick=()=>visit(i);
  $("stage").replaceChildren();
  $("stage").dataset.dark=fx==="dread"?(S.sol[T.stations[0].id]?"dim":"off"):""; /* 괴담 테마: 불을 켜기 전에는 캄캄하고, 켠 뒤에도 어둑하다 */
  if(fx==="ghost")return;
  const btn=el("button","location");
  const art=panoramaImage(st.id);
  const focus={belt:[48,64],museum:[61,51],garage:[50,57],drone:[50,53],desk:[52,61],gate:[50,57],power:[52,50],store:[51,66],labx:[49,56],map:[52,52],village:[54,62],printer:[50,60],tower:[50,48]};
  const [cx,cy]=focus[st.id]||[50,55];
  art.style.objectPosition=cx+"% "+cy+"%";
  btn.style.setProperty("--cx",cx+"%");btn.style.setProperty("--cy",cy+"%");
  btn.append(art,el("strong","",st.name+"　→"));
  btn.onclick=()=>visit(i);
  $("stage").append(btn);
  if(st.spots&&!S.sol[st.id]){ roomSpots(i,st,btn,art,cx,cy); return; }
  { // 새 방식 단계: 방 그림 곳곳의 ✨를 눌러 단서(쪽지·포스터·자국…)를 찾는다. 다 찾으면 장치 이름표가 반짝인다
    const k=S.prog[st.id]||0, s=st.steps[k], n=(s&&s.do&&s.see||[]).length, SPOTS=[[17,30],[82,26],[24,70],[78,68],[50,20],[60,44]];
    if(n&&!S.sol[st.id]){ const left=()=>s.see.filter((_,j)=>!found(st,k,j)).length, lab=btn.querySelector("strong"), base=lab.textContent;
      const mark=()=>{ const m=left(); lab.textContent=m?`🔍 단서 ${n-m}/${n} — ✨를 눌러 찾아보세요`:"🔧 "+base; btn.classList.toggle("ready",!m); }; mark();
      s.see.forEach((card,j)=>{ if(found(st,k,j))return; const [x,y]=SPOTS[(i*2+k+j*3)%SPOTS.length], G=card.g, sp=el("button","spark"+(card.lock?" locked":""),card.lock?"🔒":"✨"); sp.type="button"; sp.style.left=x+"%"; sp.style.top=y+"%"; sp.ariaLabel=card.lock?"잠긴 서랍":"무언가 있다";
        const got=()=>{ (S.clues||={})[`${st.id}:${k}:${j}`]=1; save(); sfx("take"); sp.remove(); mark(); };
        const reveal=()=>{ got(); const t=card.t||card;
          // 기믹: torch = 어두워서 손전등(손가락)을 비춘 곳만 보인다 · mirror = 거울 글씨라 거울에 비춰야 읽힌다
          const body=G==="torch"?`🔦 <b>어두워서 안 보인다.</b> 손가락으로 문질러 손전등을 비춰 보자.<div class="gim torch"><div>${t}</div></div>`:G==="mirror"?`🪞 <b>글씨가 거꾸로다!</b> 눌러서 거울에 비춰 보자.<div class="gim mirror"><div>${t}</div></div>`:`🔎 <b>단서 발견!</b><br>${t}`;
          story([body], null, left()?"계속 찾기":"장치를 조사하자");
          const gm=$("st-text").querySelector(".gim"); if(gm){ if(G==="torch"){ const mv=e=>{ const r=gm.getBoundingClientRect(); gm.style.setProperty("--x",(e.clientX-r.left)+"px"); gm.style.setProperty("--y",(e.clientY-r.top)+"px"); gm.classList.add("on"); }; gm.onpointermove=gm.onpointerdown=mv; } else gm.onclick=()=>gm.classList.toggle("flip"); } };
        sp.onclick=e=>{ e.stopPropagation(); if(!card.lock) return reveal();
          // 기믹: 번호 자물쇠 서랍 — 다른 단서에서 번호를 알아내야 열린다
          story([`🔒 <b>잠긴 서랍</b> — ${card.ask}<div class="gim lockin"><input inputmode="numeric" maxlength="${card.lock.length}" placeholder="${"0".repeat(card.lock.length)}" aria-label="자물쇠 번호"><button type="button">열기</button><i></i></div>`], null, "닫기");
          const box=$("st-text").querySelector(".lockin"), inp=box.querySelector("input"), msg=box.querySelector("i"); const tryIt=()=>{ if(inp.value.trim()===card.lock){ $("story").hidden=true; sfx("unlock"); reveal(); } else { sfx("bad"); msg.textContent="철컥… 안 열린다. 방 안의 다른 단서를 다시 보자."; inp.value=""; } };
          box.querySelector("button").onclick=tryIt; inp.onkeydown=ev=>{ if(ev.key==="Enter") tryIt(); }; };
        $("stage").append(sp); }); } }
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
    if(fx==="ghost")renderer.render(scene,cam); /* 그림 장면을 쓰는 테마는 3D 방이 안 보이므로 그리지 않는다(패드 부담) */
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
  // 단원 묶음: 수송 기술 · 정보 통신 기술만 다루는 방을 먼저 따로 묶어 보여 준다
  const GROUPS = [["🚗📡 수송 기술 · 정보 통신 기술", ["case", "game", "space"]], ["📚 그 밖의 단원", null]], seen = new Set(GROUPS[0][1]);
  for (const [gname, keys] of GROUPS) { $("cards").append(el("h2", "tgroup", gname));
  for (const [key, t] of Object.entries(THEMES)) { if (keys ? !keys.includes(key) : seen.has(key)) continue;
    const b = el("button", "tcard", `<span>${t.emoji}</span><b>${t.title}</b><em>${t.unit}</em>`); b.type = "button"; b.dataset.theme = key; b.prepend(t.card?Object.assign(el("img","tcardimg"),{src:t.card,alt:""}):still(t.look.fx,0));
    b.onclick = () => { Object.assign(S, {theme: key, sol: {}, prog: {}, inv: [], notes: [], at: "", t0: 0, pen: 0, hints: 0, done: 0, calm: false}); T = THEMES[key]; save(); music(key); story(T.intro, () => { S.t0 = Date.now(); save(); play(); }, "시작!"); };
    $("cards").append(b);
  } }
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

// 태블릿 대응: 화면 높이 변수(dvh를 모르는 브라우저용)와, 손가락으로 안 내려가는 기기를 위한 ▲▼ 스크롤 버튼
const setVh = () => document.documentElement.style.setProperty("--vh", innerHeight / 100 + "px");
setVh(); addEventListener("resize", setVh); addEventListener("orientationchange", () => setTimeout(setVh, 300));
{
  const main = $("ov-main"), wrap = el("div", "ovscroll"), up = el("button", "", "▲"), down = el("button", "", "▼");
  up.type = down.type = "button"; up.ariaLabel = "위로"; down.ariaLabel = "아래로"; wrap.append(up, down); wrap.hidden = true;
  document.querySelector("#ov .board").append(wrap);
  const sync = () => { const over = main.scrollHeight > main.clientHeight + 8; wrap.hidden = !over; up.disabled = main.scrollTop < 4; down.disabled = main.scrollTop + main.clientHeight >= main.scrollHeight - 4; };
  const go = d => { main.scrollBy({top: d * main.clientHeight * .7, behavior: "smooth"}); setTimeout(sync, 400); };
  up.onclick = () => go(-1); down.onclick = () => go(1);
  main.addEventListener("scroll", sync, {passive: true}); addEventListener("resize", sync);
  if (window.ResizeObserver) { const ro = new ResizeObserver(sync); ro.observe(main); ro.observe($("ov-box")); }
  new MutationObserver(sync).observe(main, {childList: true, subtree: true});
}
