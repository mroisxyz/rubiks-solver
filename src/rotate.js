// Optional restarts from a different viewing orientation of the same cube.
// A proper spatial rotation relabels faces; quarter-turn directions are kept.
// Revision note: facelets are keyed by position plus outward normal, so corners stay distinct.
// Revision note: colours are relabelled so the rotated centres still read URFDLB.

const NORMAL = {
  U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1],
  D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1],
};
const FACE_ORDER = ['U', 'R', 'F', 'D', 'L', 'B'];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Six deterministic orientations: identity plus five other choices of "up". */
export const ORIENTATIONS = [
  { up: 'U', front: 'F' },
  { up: 'F', front: 'U' },
  { up: 'R', front: 'U' },
  { up: 'B', front: 'U' },
  { up: 'L', front: 'U' },
  { up: 'D', front: 'F' },
].map((o) => {
  const u = NORMAL[o.up];
  const f = NORMAL[o.front];
  return { ...o, u, f, r: cross(u, f) };
});

/** Position and outward normal of one facelet, in cube coordinates. */
function faceletGeometry(i) {
  const face = (i / 9) | 0;
  const row = ((i % 9) / 3) | 0;
  const col = i % 3;
  switch (face) {
    case 0: return { p: [col - 1, 1, row - 1], n: NORMAL.U };
    case 1: return { p: [1, 1 - row, 1 - col], n: NORMAL.R };
    case 2: return { p: [col - 1, 1 - row, 1], n: NORMAL.F };
    case 3: return { p: [col - 1, -1, 1 - row], n: NORMAL.D };
    case 4: return { p: [-1, 1 - row, col - 1], n: NORMAL.L };
    default: return { p: [1 - col, 1 - row, -1], n: NORMAL.B };
  }
}

const posKey = (p) => (p[0] + 1) * 9 + (p[1] + 1) * 3 + (p[2] + 1);
const norKey = (n) => (n[0] + 1) * 9 + (n[1] + 1) * 3 + (n[2] + 1);
const geometry = Array.from({ length: 54 }, (_, i) => faceletGeometry(i));
const FACELET_OF = new Int8Array(27 * 27).fill(-1);
for (let i = 0; i < 54; i++) {
  const g = geometry[i];
  FACELET_OF[norKey(g.n) * 27 + posKey(g.p)] = i;
}

function inverseMap(v, orientation) {
  const { r, u, f } = orientation;
  return [
    r[0] * v[0] + u[0] * v[1] + f[0] * v[2],
    r[1] * v[0] + u[1] * v[1] + f[1] * v[2],
    r[2] * v[0] + u[2] * v[1] + f[2] * v[2],
  ];
}

/** Return the facelet string of the cube as seen in the given orientation,
 *  with colours relabelled so the six centres still read U,R,F,D,L,B. */
export function rotateFacelets(facelets, orientation) {
  const relabel = new Array(6);
  for (let face = 0; face < 6; face++) {
    const nn = NORMAL[FACE_ORDER[face]];
    const rotated = [
      dot(nn, orientation.r), dot(nn, orientation.u), dot(nn, orientation.f),
    ];
    relabel[face] = FACE_ORDER.findIndex((name) => dot(NORMAL[name], rotated) === 1);
  }
  const out = new Array(54);
  for (let j = 0; j < 54; j++) {
    const g = geometry[j];
    const p = inverseMap(g.p, orientation);
    const n = inverseMap(g.n, orientation);
    const i = FACELET_OF[norKey(n) * 27 + posKey(p)];
    if (i < 0) throw new Error('bad rotation mapping');
    out[j] = FACE_ORDER[relabel[FACE_ORDER.indexOf(facelets[i])]];
  }
  return out.join('');
}

/** Convert a move expressed in the rotated view back to the original view. */
export function mapMoveBack(m, orientation) {
  const face = (m / 3) | 0;
  const power = m % 3;
  const normals = [orientation.u, orientation.r, orientation.f,
    orientation.u.map((v) => -v), orientation.r.map((v) => -v), orientation.f.map((v) => -v)];
  const originalFace = FACE_ORDER.findIndex((name) => dot(NORMAL[name], normals[face]) === 1);
  return originalFace * 3 + power;
}

export function mapMovesBack(moves, orientation) {
  return moves.map((m) => mapMoveBack(m, orientation));
}
