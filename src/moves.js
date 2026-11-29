// Move tables for the 3x3 cube in the half-turn metric.
// Revision note: power codes 0,1,2 mean one, two and three quarter turns.
// Revision note: every turn cube is composed from the six basic quarter turns.
// Faces are ordered U, R, F, D, L, B; move m = 3 * face + power,
// power 0 = quarter turn, 1 = half turn, 2 = inverse quarter turn.
// A move cube has the same shape as a cubie state: it says where each
// position takes its cubie from and how much orientation it adds.

export const FACES = 'URFDLB';
export const MOVE_COUNT = 18;
export const PHASE2_MOVES = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16];

export function moveName(m) {
  return FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];
}

export function parseMoveToken(token) {
  const match = /^([URFDLB])([2']?)$/.exec(token);
  if (match === null) return -1;
  return FACES.indexOf(match[1]) * 3 + (match[2] === '' ? 0 : match[2] === '2' ? 1 : 2);
}

export function parseMoveText(text) {
  const out = [];
  for (const token of text.split(/\s+/)) {
    if (token === '') continue;
    const m = parseMoveToken(token);
    if (m < 0) return null;
    out.push(m);
  }
  return out;
}

/** c = a followed by b, in the "new position takes old cubie" convention. */
function compose(a, b) {
  const cp = new Uint8Array(8);
  const co = new Uint8Array(8);
  const ep = new Uint8Array(12);
  const eo = new Uint8Array(12);
  for (let to = 0; to < 8; to++) {
    const from = b.cp[to];
    cp[to] = a.cp[from];
    co[to] = (a.co[from] + b.co[to]) % 3;
  }
  for (let to = 0; to < 12; to++) {
    const from = b.ep[to];
    ep[to] = a.ep[from];
    eo[to] = (a.eo[from] + b.eo[to]) % 2;
  }
  return { cp, co, ep, eo };
}

// The six clockwise quarter turns. Corner slots are URF,UFL,ULB,UBR,DFR,DLF,DBL,DRB;
// edge slots are UR,UF,UL,UB,DR,DF,DL,DB,FR,FL,BL,BR.
const BASIC = [
  { // U
    cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  { // R
    cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  { // F
    cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0],
  },
  { // D
    cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  { // L
    cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  { // B
    cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
  },
];

/** All 18 turns, each as numeric cubie arrays. */
export const MOVES = (() => {
  const all = new Array(MOVE_COUNT);
  for (let face = 0; face < 6; face++) {
    const q = BASIC[face];
    const h = compose(q, q);
    all[face * 3] = q;
    all[face * 3 + 1] = h;
    all[face * 3 + 2] = compose(h, q);
  }
  return all;
})();

/** Index of the inverse of move m. */
export const INV_MOVE = Uint8Array.from({ length: MOVE_COUNT }, (_, m) => ((m / 3) | 0) * 3 + (2 - (m % 3)));

/** Face index of move m. */
export const FACE_OF = Uint8Array.from({ length: MOVE_COUNT }, (_, m) => (m / 3) | 0);
