// Phase 2: solve a state already in G1 using only U,D and the four half turns.
// Revision note: the phase-2 coordinate tables use just those ten allowed moves.
// Revision note: a completed suffix is returned only when all three coordinates are zero.
// Coordinates are corner permutation, UD-edge permutation and slice-edge permutation.

import { PHASE2_MOVES, FACE_OF } from './moves.js';
import {
  CP_MOVE, EP8_MOVE, SP_MOVE, CP_SP_PRUNE, EP8_SP_PRUNE, PERM4_SIZE,
  encodePerm8, encodePerm4,
} from './coords.js';

export function solvePhase2(cube, maxPhase2, budget) {
  const cp = encodePerm8(cube.cp);
  const ud = new Uint8Array(8);
  const sp = new Uint8Array(4);
  for (let i = 0; i < 8; i++) ud[i] = cube.ep[i];
  for (let i = 0; i < 4; i++) sp[i] = cube.ep[8 + i] - 8;
  const ep8 = encodePerm8(ud);
  const slicePerm = encodePerm4(sp);

  const lower = Math.max(
    CP_SP_PRUNE[cp * PERM4_SIZE + slicePerm],
    EP8_SP_PRUNE[ep8 * PERM4_SIZE + slicePerm],
  );
  if (lower > maxPhase2) return null;

  const path = new Uint8Array(maxPhase2 + 1);
  let result = null;

  function dfs(cpCoord, epCoord, spCoord, left, lastFace, depth) {
    if (++budget.p2Nodes > budget.p2NodeLimit) return false;
    const h = Math.max(
      CP_SP_PRUNE[cpCoord * PERM4_SIZE + spCoord],
      EP8_SP_PRUNE[epCoord * PERM4_SIZE + spCoord],
    );
    if (h > left) return false;
    if (left === 0) {
      if (cpCoord === 0 && epCoord === 0 && spCoord === 0) {
        result = path.slice(0, depth);
        return true;
      }
      return false;
    }
    for (let k = 0; k < PHASE2_MOVES.length; k++) {
      const m = PHASE2_MOVES[k];
      const face = FACE_OF[m];
      if (face === lastFace || (lastFace >= 0 && face === lastFace - 3)) continue;
      path[depth] = m;
      if (dfs(
        CP_MOVE[cpCoord * 10 + k],
        EP8_MOVE[epCoord * 10 + k],
        SP_MOVE[spCoord * 10 + k],
        left - 1, face, depth + 1,
      )) return true;
    }
    return false;
  }

  for (let depth = lower; depth <= maxPhase2; depth++) {
    if (dfs(cp, ep8, slicePerm, depth, -1, 0)) break;
    if (budget.p2Nodes > budget.p2NodeLimit) break;
  }
  return result;
}
