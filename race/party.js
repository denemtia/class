// 미니게임 목록과 시간표(학생·선생님 화면 공용)
import {G2D} from "./games2d.js";
import {G3D} from "./games3d.js";
import {G2B} from "./games2d_b.js";
import {G3B} from "./games3d_b.js";
import {GLIVE} from "./games_live.js";
export const GAMES = {...G2D, ...G3D, ...G2B, ...G3B, ...GLIVE};
// 한 판: 무작위 4게임 + 마지막은 늘 실시간 레이싱
// topic: "t" 수송만 / "c" 통신만이면 반대쪽 전용 게임은 뽑지 않는다
export const fits = (G, topic) => !G.topic || !topic || topic === "all" || G.topic === topic;
export const makePlan = topic => [...Object.keys(GAMES).filter(k => !GAMES[k].live && fits(GAMES[k], topic)).sort(() => Math.random() - .5).slice(0, 4), "liverace"];
const TEST = location.hash === "#test";
export const TL = TEST ? {ready: 2, how: 3, play: 15, res: 3} : {ready: 3, how: 8, play: 120, res: 6};
export const CYCLE = TL.ready + TL.how + TL.play + TL.res;
export const LIVE = TEST ? 30 : 180; /* 실시간 카트 레이싱 진행 시간(초). 3개 트랙을 1/3씩 달린다 */
export const playLen = gid => GAMES[gid]?.live ? LIVE : TL.play;
// 지금 몇 번째 게임의 몇 초째인지. 실시간 게임은 항상 맨 마지막이라, 마지막 칸만 길게 잡는다
export const slot = (el, plan) => { const n = plan.length, lastLen = n ? playLen(plan[n - 1]) : TL.play, start = (n - 1) * CYCLE; if (n && el >= start) { const sub = el - start, cyc = CYCLE - TL.play + lastLen; return sub < cyc ? {i: n - 1, sub, len: lastLen, cyc} : {i: n, sub: 0, len: TL.play, cyc: CYCLE}; } const i = Math.floor(el / CYCLE); return {i, sub: el - i * CYCLE, len: TL.play, cyc: CYCLE}; };
