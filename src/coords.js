// Runtime-built coordinate move tables and pattern databases.
// Revision note: the slice combination ranks are enumerated, never hard-coded.
// Revision note: each pruning table is a BFS over a pair of coordinates.
// Nothing is loaded from disk: all tables are derived from the six quarter turns.

import { MOVES, PHASE2_MOVES } from './moves.js';

export const TWIST_SIZE = 2187;   // 3^7 corner orientations
export const FLIP_SIZE = 2048;    // 2^11 edge orientations
export const SLICE_SIZE = 495;    // C(12,4) slice edge placements
export const PERM8_SIZE = 40320;  // 8!
export const PERM4_SIZE = 24;     // 4!

export let TWIST_MOVE, FLIP_MOVE, SLICE_MOVE;
export let CP_MOVE, EP8_MOVE, SP_MOVE;
export let TWIST_SLICE_PRUNE, FLIP_SLICE_PRUNE, CP_SP_PRUNE, EP8_SP_PRUNE;
export let SLICE_MASK_TO_IDX, SLICE_IDX_TO_MASK, SLICE_SOLVED;
export let PERM8, PERM4;

const tmp8 = new Uint8Array(12);
const tmp12 = new Uint8Array(12);
let ready = false;

/* ---------- coordinate encoding / decoding ---------- */

export function encodeTwist(co) {
  let idx = 0;
  for (let i = 0; i < 7; i++) idx = idx * 3 + co[i];
  return idx;
}

function decodeTwist(idx, out) {
  let sum = 0;
  for (let i = 6; i >= 0; i--) {
    out[i] = idx % 3;
    sum += out[i];
    idx = (idx / 3) | 0;
  }
  out[7] = (3 - (sum % 3)) % 3;
}

export function encodeFlip(eo) {
  let idx = 0;
  for (let i = 0; i < 11; i++) idx = (idx << 1) | eo[i];
  return idx;
}

function decodeFlip(idx, out) {
  let sum = 0;
  for (let i = 10; i >= 0; i--) {
    out[i] = idx & 1;
    sum += out[i];
    idx >>>= 1;
  }
  out[11] = sum & 1;
}

export function encodeSliceFromMask(mask) {
  return SLICE_MASK_TO_IDX[mask];
}

export function encodeSlice(ep) {
  let mask = 0;
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) mask |= 1 << i;
  return SLICE_MASK_TO_IDX[mask];
}

function decodeSlice(idx, out) {
  const mask = SLICE_IDX_TO_MASK[idx];
  let slice = 8;
  let other = 0;
  for (let i = 0; i < 12; i++) {
    if (mask & (1 << i)) out[i] = slice++;
    else out[i] = other++;
  }
}

/** Lehmer rank of a permutation of n elements (0..n-1). */
export function encodePerm(p, n) {
  let rank = 0;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (p[j] < p[i]) smaller++;
    rank = rank * (n - i) + smaller;
  }
  return rank;
}

export function encodePerm8(p) { return encodePerm(p, 8); }
export function encodePerm4(p) { return encodePerm(p, 4); }

function factorial(n) {
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}

function nextPermutation(p) {
  const n = p.length;
  let i = n - 2;
  while (i >= 0 && p[i] >= p[i + 1]) i--;
  if (i < 0) return false;
  let j = n - 1;
  while (p[j] <= p[i]) j--;
  const t = p[i]; p[i] = p[j]; p[j] = t;
  i++;
  j = n - 1;
  while (i < j) {
    const u = p[i]; p[i] = p[j]; p[j] = u;
    i++; j--;
  }
  return true;
}

function buildPermTable(n) {
  const count = factorial(n);
  const table = new Uint8Array(count * n);
  const p = Uint8Array.from({ length: n }, (_, i) => i);
  let rank = 0;
  do {
    for (let i = 0; i < n; i++) table[rank * n + i] = p[i];
    rank++;
  } while (nextPermutation(p));
  return table;
}

/* ---------- coordinate move tables ---------- */

function buildSliceCombinationTables() {
  SLICE_MASK_TO_IDX = new Int16Array(4096).fill(-1);
  SLICE_IDX_TO_MASK = new Int16Array(SLICE_SIZE);
  let rank = 0;
  for (let a = 0; a < 9; a++) {
    for (let b = a + 1; b < 10; b++) {
      for (let c = b + 1; c < 11; c++) {
        for (let d = c + 1; d < 12; d++) {
          const mask = (1 << a) | (1 << b) | (1 << c) | (1 << d);
          SLICE_MASK_TO_IDX[mask] = rank;
          SLICE_IDX_TO_MASK[rank] = mask;
          rank++;
        }
      }
    }
  }
  let solvedMask = 0;
  for (let i = 8; i < 12; i++) solvedMask |= 1 << i;
  SLICE_SOLVED = SLICE_MASK_TO_IDX[solvedMask];
}

function buildPhase1MoveTables() {
  TWIST_MOVE = new Uint16Array(TWIST_SIZE * 18);
  for (let t = 0; t < TWIST_SIZE; t++) {
    decodeTwist(t, tmp8);
    for (let m = 0; m < 18; m++) {
      const mv = MOVES[m];
      for (let to = 0; to < 8; to++) {
        const from = mv.cp[to];
        tmp12[to] = (tmp8[from] + mv.co[to]) % 3;
      }
      let idx = 0;
      for (let i = 0; i < 7; i++) idx = idx * 3 + tmp12[i];
      TWIST_MOVE[t * 18 + m] = idx;
    }
  }

  FLIP_MOVE = new Uint16Array(FLIP_SIZE * 18);
  for (let f = 0; f < FLIP_SIZE; f++) {
    decodeFlip(f, tmp12);
    for (let m = 0; m < 18; m++) {
      const mv = MOVES[m];
      for (let to = 0; to < 12; to++) {
        const from = mv.ep[to];
        tmp8[to] = (tmp12[from] + mv.eo[to]) % 2;
      }
      let idx = 0;
      for (let i = 0; i < 11; i++) idx = (idx << 1) | tmp8[i];
      FLIP_MOVE[f * 18 + m] = idx;
    }
  }

  SLICE_MOVE = new Uint16Array(SLICE_SIZE * 18);
  for (let s = 0; s < SLICE_SIZE; s++) {
    decodeSlice(s, tmp12);
    for (let m = 0; m < 18; m++) {
      const mv = MOVES[m];
      for (let to = 0; to < 12; to++) tmp8[to] = tmp12[mv.ep[to]];
      let mask = 0;
      for (let i = 0; i < 12; i++) if (tmp8[i] >= 8) mask |= 1 << i;
      SLICE_MOVE[s * 18 + m] = SLICE_MASK_TO_IDX[mask];
    }
  }
}

function buildPhase2MoveTables() {
  CP_MOVE = new Uint16Array(PERM8_SIZE * 10);
  for (let p = 0; p < PERM8_SIZE; p++) {
    for (let i = 0; i < 8; i++) tmp8[i] = PERM8[p * 8 + i];
    for (let k = 0; k < 10; k++) {
      const mv = MOVES[PHASE2_MOVES[k]];
      for (let to = 0; to < 8; to++) tmp12[to] = tmp8[mv.cp[to]];
      CP_MOVE[p * 10 + k] = encodePerm8(tmp12);
    }
  }

  EP8_MOVE = new Uint16Array(PERM8_SIZE * 10);
  for (let p = 0; p < PERM8_SIZE; p++) {
    for (let i = 0; i < 8; i++) tmp8[i] = PERM8[p * 8 + i];
    for (let k = 0; k < 10; k++) {
      const mv = MOVES[PHASE2_MOVES[k]];
      for (let to = 0; to < 8; to++) tmp12[to] = tmp8[mv.ep[to]];
      EP8_MOVE[p * 10 + k] = encodePerm8(tmp12);
    }
  }

  SP_MOVE = new Uint8Array(PERM4_SIZE * 10);
  for (let p = 0; p < PERM4_SIZE; p++) {
    for (let i = 0; i < 4; i++) tmp8[i] = PERM4[p * 4 + i];
    for (let k = 0; k < 10; k++) {
      const mv = MOVES[PHASE2_MOVES[k]];
      for (let to = 8; to < 12; to++) tmp12[to - 8] = tmp8[mv.ep[to] - 8];
      SP_MOVE[p * 10 + k] = encodePerm4(tmp12.subarray(0, 4));
    }
  }
}

/* ---------- pruning tables (breadth-first over coordinate pairs) ---------- */

function buildPrune(aSize, bSize, moveA, moveB, stride, startA, startB) {
  const count = aSize * bSize;
  const dist = new Uint8Array(count).fill(255);
  const queue = new Int32Array(count);
  let head = 0;
  let tail = 0;
  const root = startA * bSize + startB;
  dist[root] = 0;
  queue[tail++] = root;
  while (head < tail) {
    const idx = queue[head++];
    const nextDist = dist[idx] + 1;
    const a = (idx / bSize) | 0;
    const b = idx - a * bSize;
    const baseA = a * stride;
    const baseB = b * stride;
    for (let m = 0; m < stride; m++) {
      const ni = moveA[baseA + m] * bSize + moveB[baseB + m];
      if (dist[ni] === 255) {
        dist[ni] = nextDist;
        queue[tail++] = ni;
      }
    }
  }
  return dist;
}

function buildPruningTables() {
  TWIST_SLICE_PRUNE = buildPrune(TWIST_SIZE, SLICE_SIZE, TWIST_MOVE, SLICE_MOVE, 18, 0, SLICE_SOLVED);
  FLIP_SLICE_PRUNE = buildPrune(FLIP_SIZE, SLICE_SIZE, FLIP_MOVE, SLICE_MOVE, 18, 0, SLICE_SOLVED);
  CP_SP_PRUNE = buildPrune(PERM8_SIZE, PERM4_SIZE, CP_MOVE, SP_MOVE, 10, 0, 0);
  EP8_SP_PRUNE = buildPrune(PERM8_SIZE, PERM4_SIZE, EP8_MOVE, SP_MOVE, 10, 0, 0);
}

/** Build every table once. Repeated calls are no-ops. */
export function initTables() {
  if (ready) return;
  buildSliceCombinationTables();
  PERM8 = buildPermTable(8);
  PERM4 = buildPermTable(4);
  buildPhase1MoveTables();
  buildPhase2MoveTables();
  buildPruningTables();
  ready = true;
}
