// 테크 레이스 공용: 아바타 그리기, Firebase 연결(방탈출과 같은 escape/<코드>/<uid> 자리를 씀 — 규칙 추가 없이 동작)
export const COLORS = ["#ff5b5b", "#ffa63d", "#ffd93d", "#6bdc5a", "#3ccfcf", "#4d8dff", "#9b6bff", "#ff6bd2", "#f2f2f2", "#7a5a3a", "#2c2c2c", "#00c48c"];
export const HATS = ["", "👑", "🎧", "🧢", "🎀", "⭐", "🔥", "🌸", "⚡", "🍀", "🎮", "🚀"];
export const STAGES = ["🧱 블록 런", "🎯 네온 사격장", "🏎️ 카트 레이스"];

// 네모난 블록 캐릭터 (얼굴 + 모자). ava = {c: 색 번호, h: 모자 번호}
export function avatar(ctx, x, y, s, ava = {}, opt = {}) {
  const c = COLORS[ava.c % COLORS.length || 0] || COLORS[0];
  ctx.save(); ctx.translate(x, y);
  if (opt.tilt) ctx.rotate(opt.tilt);
  const h = s, w = s * .86;
  ctx.fillStyle = "#0005"; ctx.beginPath(); ctx.ellipse(0, h * .55, w * .45, h * .08, 0, 0, 7); ctx.fill();
  ctx.fillStyle = c; ctx.strokeStyle = "#0008"; ctx.lineWidth = Math.max(1, s * .05);
  roundRect(ctx, -w / 2, -h / 2, w, h * .62, s * .12); ctx.fill(); ctx.stroke();            // 머리
  ctx.fillStyle = shade(c, -30); roundRect(ctx, -w * .38, h * .1, w * .76, h * .4, s * .08); ctx.fill(); ctx.stroke();   // 몸
  ctx.fillStyle = "#fff"; ctx.fillRect(-w * .26, -h * .32, w * .16, h * .16); ctx.fillRect(w * .1, -h * .32, w * .16, h * .16);
  ctx.fillStyle = "#111"; ctx.fillRect(-w * .2, -h * .28, w * .08, h * .1); ctx.fillRect(w * .16, -h * .28, w * .08, h * .1);
  ctx.fillStyle = "#111"; ctx.fillRect(-w * .14, -h * .08, w * .28, h * .05);
  const hat = HATS[ava.h || 0]; if (hat) { ctx.font = `${s * .5}px sans-serif`; ctx.textAlign = "center"; ctx.fillText(hat, 0, -h * .5); }
  ctx.restore();
}
// 구형 브라우저(크롬 98 이하·사파리 15 이하)에는 캔버스 roundRect가 없어 3D 이름표가 깨진다 → 채워 넣는다
if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
// 화면 위쪽 상태 표시(왼쪽·오른쪽 칩)를 그릴 높이. 좁은 화면에서 안내 띠가 칩 자리까지 넓어지면 mp.js가 띠 아래로 내린다
export const TOP = {y: 54, b: 50}; // y: 칩을 그릴 높이, b: 안내 띠의 아래 끝(게임 판이 띠에 가리지 않게 여기부터 그린다)
export function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function shade(hex, d) { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, v + d)); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; }
export const avatarURL = (ava, s = 64) => { const c = document.createElement("canvas"); c.width = c.height = s; avatar(c.getContext("2d"), s / 2, s * .55, s * .8, ava); return c.toDataURL(); };

// 서버 시계 맞추기 + 내 기록 자리
export async function connect(room) {
  const {db, au, auth, d} = await fb();
  const uid = (auth.currentUser || (await au.signInAnonymously(auth)).user).uid;
  let off = 0; db.onValue(db.ref(d, ".info/serverTimeOffset"), s => { off = s.val() || 0; });
  return {db, d, uid, me: db.ref(d, `escape/${room}/${uid}`), all: db.ref(d, `escape/${room}`), now: () => Date.now() + off};
}
// 파일 없이 바로 만드는 효과음: zap(레이저), splash(풍덩)
let AC; const ac = () => AC ||= new (window.AudioContext || window.webkitAudioContext)();
export const zap = hit => { try { const A = ac(), t = A.currentTime, o = A.createOscillator(), g = A.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(hit ? 1700 : 1300, t); o.frequency.exponentialRampToValueAtTime(170, t + .16); g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(g).connect(A.destination); o.start(t); o.stop(t + .2); } catch {} };
export const beep = (ms = 120, hz = 620) => { try { const A = ac(), t = A.currentTime, o = A.createOscillator(), g = A.createGain(); o.type = "sine"; o.frequency.value = hz; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + .01); g.gain.setValueAtTime(.2, t + ms / 1000 - .02); g.gain.exponentialRampToValueAtTime(.0001, t + ms / 1000); o.connect(g).connect(A.destination); o.start(t); o.stop(t + ms / 1000 + .02); } catch {} };
export const splash = () => { try { const A = ac(), t = A.currentTime, n = A.sampleRate * .5, buf = A.createBuffer(1, n, A.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2); const src = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); src.buffer = buf; f.type = "lowpass"; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(300, t + .45); g.gain.value = .35; src.connect(f).connect(g).connect(A.destination); src.start(t); } catch {} };
export const sfx = (() => { const A = {}; return n => { try { const a = A[n] ||= Object.assign(new Audio(`../escape/audio/sfx/${n}.mp3`), {volume: .6}); a.currentTime = 0; a.play().catch(() => {}); /* 소리마다 하나를 다시 쓴다: 낼 때마다 복제하면 오래 할수록 재생기가 쌓여 패드에서 소리가 끊긴다 */ } catch {} }; })();

// 배경 음악: 한 곡씩 반복. 선생님 화면(교실 스피커)에서 틀고, 학생은 혼자 연습·미리 해보기 때만.
let bgmA = null, bgmN = "", bgmOff = false; try { bgmOff = localStorage.getItem("party-mute") === "1"; } catch {}
export function music(n) {
  if (n === bgmN && bgmA) { if (!bgmOff && bgmA.paused) bgmA.play().catch(() => {}); return; }
  bgmN = n; if (bgmA) { bgmA.pause(); bgmA = null; } if (!n) return;
  bgmA = Object.assign(new Audio(`audio/${n}.mp3`), {loop: true, volume: .35}); if (!bgmOff) bgmA.play().catch(() => {});
}
export function musicMute(off) { bgmOff = off; try { localStorage.setItem("party-mute", off ? "1" : "0"); } catch {} if (bgmA) off ? bgmA.pause() : bgmA.play().catch(() => {}); return off; }
export const musicIsOff = () => bgmOff;
// 브라우저는 첫 터치 전에는 소리를 막으므로, 첫 터치 때 다시 틀어 본다
addEventListener("pointerdown", () => { if (bgmA && !bgmOff && bgmA.paused) bgmA.play().catch(() => {}); });
