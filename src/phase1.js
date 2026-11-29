// Phase 1: IDA* into the subgroup G1 (all edge flips zero, all corner twists zero,
// slice edges back in the middle slice). Every G1 endpoint is handed to a visitor.
// Revision note: same-face and reversed opposite-face neighbours are pruned canonically.
// Revision note: the depth bounds grow from the combined pruning heuristic.

import { turnCube, makeScratch, undoCube } from './faces.js';
import { FACE_OF, MOVE_COUNT } from './moves.js';
import {
  TWIST_MOVE, FLIP_MOVE, SLICE_MOVE,
  TWIST_SLICE_PRUNE, FLIP_SLICE_PRUNE,
  SLICE_SIZE, SLICE_SOLVED,
  encodeTwist, encodeFlip, encodeSlice,
} from './coords.js';

/** Enumerate distinct phase-1 solutions, shortest first, until a budget runs out. */
export function enumeratePhase1(cube, visitor, budget, maxDepth = 12) {
  const startTwist = encodeTwist(cube.co);
  const startFlip = encodeFlip(cube.eo);
  const startSlice = encodeSlice(cube.ep);
  const path = new Uint8Array(maxDepth + 1);
  const scratch = Array.from({ length: maxDepth + 2 }, makeScratch);
  let stop = false;

  function dfs(twist, flip, slice, left, lastFace, depth) {
    if (stop) return;
    if (++budget.p1Nodes > budget.p1NodeLimit) { stop = true; return; }
    const h = Math.max(
      TWIST_SLICE_PRUNE[twist * SLICE_SIZE + slice],
      FLIP_SLICE_PRUNE[flip * SLICE_SIZE + slice],
    );
    if (h > left) return;
    if (left === 0) {
      if (twist === 0 && flip === 0 && slice === SLICE_SOLVED) {
        budget.p1Solutions++;
        visitor(cube, path, depth);
        if (budget.p1Solutions >= budget.p1SolutionLimit) stop = true;
      }
      return;
    }
    for (let m = 0; m < MOVE_COUNT; m++) {
      const face = FACE_OF[m];
      if (face === lastFace || (lastFace >= 0 && face === lastFace - 3)) continue;
      turnCube(cube, m, scratch[depth]);
      path[depth] = m;
      dfs(
        TWIST_MOVE[twist * 18 + m],
        FLIP_MOVE[flip * 18 + m],
        SLICE_MOVE[slice * 18 + m],
        left - 1, face, depth + 1,
      );
      undoCube(cube, m, scratch[depth]);
      if (stop) return;
    }
  }

  const lower = Math.max(
    TWIST_SLICE_PRUNE[startTwist * SLICE_SIZE + startSlice],
    FLIP_SLICE_PRUNE[startFlip * SLICE_SIZE + startSlice],
  );
  for (let depth = lower; depth <= maxDepth && !stop; depth++) {
    dfs(startTwist, startFlip, startSlice, depth, -1, 0);
  }
}
