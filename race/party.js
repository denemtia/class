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
export const makePlan = (topic, n = 5) => [/* n: 게임 수(마지막은 늘 카트) */ ...Object.keys(GAMES).filter(k => !GAMES[k].live && fits(GAMES[k], topic)).sort(() => Math.random() - .5).slice(0, Math.max(0, n - 1)), "liverace"];
const TEST = location.hash === "#test";
export const TL = TEST ? {ready: 2, how: 3, play: 15, res: 3} : {ready: 3, how: 8, play: 60, res: 6};
export const CYCLE = TL.ready + TL.how + TL.play + TL.res;
export const LIVE = TEST ? 30 : 360; /* 실시간 카트 레이싱 진행 시간(초). 3개 트랙을 2분씩 달린다 */
export const playLen = gid => { const G = GAMES[gid]; return G?.live ? LIVE : TEST ? TL.play : G?.len || TL.play; }; /* 게임마다 len(초)을 따로 줄 수 있다 */
// 지금 몇 번째 게임의 몇 초째인지(게임마다 길이가 달라서 앞에서부터 더해 간다). start = 그 게임 칸이 시작하는 때(초)
export const slot = (el, plan) => { let start = 0; for (let i = 0; i < plan.length; i++) { const len = playLen(plan[i]), cyc = TL.ready + TL.how + len + TL.res; if (el < start + cyc) return {i, sub: el - start, len, cyc, start}; start += cyc; } return {i: plan.length, sub: 0, len: TL.play, cyc: CYCLE, start}; };
