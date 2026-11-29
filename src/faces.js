// Cubie-level cube state and facelet parsing/rendering.
// Revision note: search nodes reuse scratch buffers, so they allocate nothing.
// Revision note: facelet parsing rejects any string that cannot round-trip.
// Facelets use Kociemba order U,R,F,D,L,B, nine per face, face seen from outside.

import { FACES, MOVES, INV_MOVE } from './moves.js';

const facelet = (face, n) => 9 * FACES.indexOf(face) + n - 1;

const CORNER_FACELET = [
  [facelet('U', 9), facelet('R', 1), facelet('F', 3)],
  [facelet('U', 7), facelet('F', 1), facelet('L', 3)],
  [facelet('U', 1), facelet('L', 1), facelet('B', 3)],
  [facelet('U', 3), facelet('B', 1), facelet('R', 3)],
  [facelet('D', 3), facelet('F', 9), facelet('R', 7)],
  [facelet('D', 1), facelet('L', 9), facelet('F', 7)],
  [facelet('D', 7), facelet('B', 9), facelet('L', 7)],
  [facelet('D', 9), facelet('R', 9), facelet('B', 7)],
];
const EDGE_FACELET = [
  [facelet('U', 6), facelet('R', 2)], [facelet('U', 8), facelet('F', 2)],
  [facelet('U', 4), facelet('L', 2)], [facelet('U', 2), facelet('B', 2)],
  [facelet('D', 6), facelet('R', 8)], [facelet('D', 2), facelet('F', 8)],
  [facelet('D', 4), facelet('L', 8)], [facelet('D', 8), facelet('B', 8)],
  [facelet('F', 6), facelet('R', 4)], [facelet('F', 4), facelet('L', 6)],
  [facelet('B', 6), facelet('L', 4)], [facelet('B', 4), facelet('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

/** Scratch buffers for a depth of the search tree (no allocation per node). */
export function makeScratch() {
  return {
    cp: new Uint8Array(8), co: new Uint8Array(8),
    ep: new Uint8Array(12), eo: new Uint8Array(12),
  };
}

/** Apply move m to state, using scratch as temporary storage. */
export function turnCube(state, m, scratch) {
  const mv = MOVES[m];
  for (let to = 0; to < 8; to++) {
    const from = mv.cp[to];
    scratch.cp[to] = state.cp[from];
    scratch.co[to] = (state.co[from] + mv.co[to]) % 3;
  }
  for (let to = 0; to < 12; to++) {
    const from = mv.ep[to];
    scratch.ep[to] = state.ep[from];
    scratch.eo[to] = (state.eo[from] + mv.eo[to]) % 2;
  }
  state.cp.set(scratch.cp);
  state.co.set(scratch.co);
  state.ep.set(scratch.ep);
  state.eo.set(scratch.eo);
}

export function undoCube(state, m, scratch) {
  turnCube(state, INV_MOVE[m], scratch);
}

export class Cube {
  constructor() {
    this.cp = Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7]);
    this.co = new Uint8Array(8);
    this.ep = Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    this.eo = new Uint8Array(12);
  }

  clone() {
    const c = new Cube();
    c.cp.set(this.cp); c.co.set(this.co); c.ep.set(this.ep); c.eo.set(this.eo);
    return c;
  }

  turn(m) {
    turnCube(this, m, makeScratch());
    return this;
  }

  apply(moves) {
    const scratch = makeScratch();
    for (const m of moves) turnCube(this, m, scratch);
    return this;
  }

  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }

  toFacelets() {
    const out = new Array(54);
    for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
    for (let i = 0; i < 8; i++) {
      for (let n = 0; n < 3; n++) {
        out[CORNER_FACELET[i][(n + this.co[i]) % 3]] = CORNER_COLOR[this.cp[i]][n];
      }
    }
    for (let i = 0; i < 12; i++) {
      for (let n = 0; n < 2; n++) {
        out[EDGE_FACELET[i][(n + this.eo[i]) % 2]] = EDGE_COLOR[this.ep[i]][n];
      }
    }
    return out.join('');
  }
}

/** Parse a facelet string, or return null when it does not name a valid cube. */
export function cubeFromFacelets(s) {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
  const c = new Cube();
  const seenCorners = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const key = s[CORNER_FACELET[i][ori]] +
      s[CORNER_FACELET[i][(ori + 1) % 3]] + s[CORNER_FACELET[i][(ori + 2) % 3]];
    const j = CORNER_COLOR.indexOf(key);
    if (j < 0 || seenCorners[j]) return null;
    seenCorners[j] = 1;
    c.cp[i] = j;
    c.co[i] = ori;
  }
  const seenEdges = new Uint8Array(12);
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]];
    const b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.indexOf(a + b);
    let ori = 0;
    if (j < 0) { j = EDGE_COLOR.indexOf(b + a); ori = 1; }
    if (j < 0 || seenEdges[j]) return null;
    seenEdges[j] = 1;
    c.ep[i] = j;
    c.eo[i] = ori;
  }
  if (c.toFacelets() !== s) return null;
  return c;
}
