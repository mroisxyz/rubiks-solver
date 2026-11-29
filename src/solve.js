// Search driver: one fast two-phase pass per viewing orientation, verification
// of every candidate, then local shortening. Work budgets are node counters,
// Revision note: the fast pass keeps six views but no second deep search.
// Revision note: phase-1 stops at depth 11 and the fallback is used only if needed.
// never wall-clock checks, so repeated runs are deterministic.
// This is the speed-tuned revision: no second deep pass, phase-1 depth capped at 11.

import { Cube, cubeFromFacelets, makeScratch, turnCube, undoCube } from './faces.js';
import { MOVE_COUNT, FACE_OF } from './moves.js';
import { enumeratePhase1 } from './phase1.js';
import { solvePhase2 } from './phase2.js';
import { verifySolution } from './verify.js';
import {
  SLICE_SIZE, TWIST_SLICE_PRUNE, FLIP_SLICE_PRUNE,
  TWIST_MOVE, FLIP_MOVE, SLICE_MOVE,
  encodeTwist, encodeFlip, encodeSlice,
} from './coords.js';
import { ORIENTATIONS, rotateFacelets, mapMovesBack } from './rotate.js';

const FAST = { p1NodeLimit: 600000, p1SolutionLimit: 150, p2NodeLimit: 600000, p2CallLimit: 100 };
const FALLBACK = { p1NodeLimit: 3000000, p1SolutionLimit: 800, p2NodeLimit: 3000000, p2CallLimit: 800 };
const PHASE1_DEPTH = 11;
const INITIAL_LENGTH = 30;

/** Merge neighbouring turns on the same face (used after every local change). */
function cancelAdjacent(moves) {
  const out = [];
  for (const m of moves) {
    const face = FACE_OF[m];
    if (out.length > 0 && FACE_OF[out[out.length - 1]] === face) {
      const previous = out.pop();
      const quarters = (((previous % 3) + 1) + ((m % 3) + 1)) % 4;
      if (quarters !== 0) out.push(face * 3 + (quarters - 1));
    } else {
      out.push(m);
    }
  }
  return out;
}

/** Try inserting one turn at every position; keep any verified shorter sequence. */
function insertionAttempts(start, facelets) {
  let cur = start;
  let again = true;
  while (again) {
    again = false;
    for (let pos = 0; pos <= cur.length && !again; pos++) {
      for (let m = 0; m < MOVE_COUNT; m++) {
        const trial = cancelAdjacent(cur.slice(0, pos).concat(m, cur.slice(pos)));
        if (trial.length < cur.length && verifySolution(facelets, trial)) {
          cur = trial;
          again = true;
          break;
        }
      }
    }
  }
  return cur;
}

/** Small last-move IDA*: replace a short suffix by a strictly shorter one. */
function findShortSuffix(state, maxLen) {
  const startTwist = encodeTwist(state.co);
  const startFlip = encodeFlip(state.eo);
  const startSlice = encodeSlice(state.ep);
  const path = new Uint8Array(maxLen);
  const scratch = Array.from({ length: maxLen + 1 }, makeScratch);
  let found = null;

  function dfs(twist, flip, slice, left, lastFace, depth) {
    const h = Math.max(
      TWIST_SLICE_PRUNE[twist * SLICE_SIZE + slice],
      FLIP_SLICE_PRUNE[flip * SLICE_SIZE + slice],
    );
    if (h > left) return false;
    if (left === 0) {
      if (state.isSolved()) {
        found = path.slice(0, depth);
        return true;
      }
      return false;
    }
    for (let m = 0; m < MOVE_COUNT; m++) {
      const face = FACE_OF[m];
      if (face === lastFace || (lastFace >= 0 && face === lastFace - 3)) continue;
      turnCube(state, m, scratch[depth]);
      path[depth] = m;
      if (dfs(
        TWIST_MOVE[twist * 18 + m],
        FLIP_MOVE[flip * 18 + m],
        SLICE_MOVE[slice * 18 + m],
        left - 1, face, depth + 1,
      )) return true;
      undoCube(state, m, scratch[depth]);
    }
    return false;
  }

  const lower = Math.max(
    TWIST_SLICE_PRUNE[startTwist * SLICE_SIZE + startSlice],
    FLIP_SLICE_PRUNE[startFlip * SLICE_SIZE + startSlice],
  );
  for (let depth = lower; depth < maxLen; depth++) {
    if (dfs(startTwist, startFlip, startSlice, depth, -1, 0)) break;
  }
  return found;
}

function shortenSuffix(start, facelets, maxSuffix) {
  let cur = start;
  for (let k = 2; k <= maxSuffix; k++) {
    if (cur.length <= k) break;
    const prefix = cur.slice(0, cur.length - k);
    const state = new Cube().apply(prefix);
    const alternative = findShortSuffix(state, k);
    if (alternative === null) continue;
    const trial = cancelAdjacent(prefix.concat(Array.from(alternative)));
    if (trial.length < cur.length && verifySolution(facelets, trial)) cur = trial;
  }
  return cur;
}

function shortenSolution(candidate, facelets) {
  let cur = cancelAdjacent(candidate);
  cur = insertionAttempts(cur, facelets);
  cur = shortenSuffix(cur, facelets, 5);
  cur = cancelAdjacent(cur);
  return verifySolution(facelets, cur) ? cur : candidate;
}

/** One two-phase search from a facelet view; moves are returned in that view's notation. */
function searchFrom(facelets, limits, initialLength, maxDepth) {
  const budget = {
    p1Nodes: 0, p1NodeLimit: limits.p1NodeLimit,
    p1Solutions: 0, p1SolutionLimit: limits.p1SolutionLimit,
    p2Nodes: 0, p2NodeLimit: limits.p2NodeLimit,
    p2Calls: 0, p2CallLimit: limits.p2CallLimit,
  };
  let best = null;
  let bestLength = initialLength;

  enumeratePhase1(cubeFromFacelets(facelets), (state, path, phase1Length) => {
    if (budget.p2Calls >= budget.p2CallLimit) return;
    budget.p2Calls++;
    const maxTotal = Math.min(bestLength - 1, 30);
    const phase2 = solvePhase2(state, maxTotal - phase1Length, budget);
    if (phase2 === null) return;
    const candidate = Array.from(path.subarray(0, phase1Length)).concat(Array.from(phase2));
    if (candidate.length < bestLength && verifySolution(facelets, candidate)) {
      best = candidate;
      bestLength = candidate.length;
    }
  }, budget, maxDepth);
  return best;
}

/** Solve one cube. Returns move indices in the original face notation. */
export function solveCube(facelets) {
  let best = null;
  let bestLength = Infinity;

  for (const orientation of ORIENTATIONS) {
    const rotated = rotateFacelets(facelets, orientation);
    const found = searchFrom(rotated, FAST, INITIAL_LENGTH, PHASE1_DEPTH);
    if (found === null) continue;
    const original = mapMovesBack(found, orientation);
    if (verifySolution(facelets, original) && original.length < bestLength) {
      best = original;
      bestLength = original.length;
    }
  }

  if (best === null) {
    const fallback = searchFrom(facelets, FALLBACK, 30, 12);
    if (fallback === null) throw new Error('no two-phase solution found within budget');
    best = fallback;
  }

  best = shortenSolution(best, facelets);
  if (!verifySolution(facelets, best)) throw new Error('shortened solution did not verify');
  return best;
}
