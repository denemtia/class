// 미니게임 목록과 시간표(학생·선생님 화면 공용)
import {G2D} from "./games2d.js";
import {G3D} from "./games3d.js";
import {G2B} from "./games2d_b.js";
import {G3B} from "./games3d_b.js";
export const GAMES = {...G2D, ...G3D, ...G2B, ...G3B};
const TEST = location.hash === "#test";
export const TL = TEST ? {ready: 2, how: 3, play: 15, res: 3} : {ready: 5, how: 15, play: 90, res: 10};
export const CYCLE = TL.ready + TL.how + TL.play + TL.res;
