// Independent simulator check: replay a move list on the parsed cube.
// Revision note: verification happens before any solution is written to disk.
// Revision note: the simulator here is independent of the coordinate search tables.

import { Cube, cubeFromFacelets } from './faces.js';
import { moveName } from './moves.js';

export function verifySolution(facelets, moves) {
  const cube = cubeFromFacelets(facelets);
  if (cube === null) return false;
  const scratchCube = new Cube();
  scratchCube.cp.set(cube.cp);
  scratchCube.co.set(cube.co);
  scratchCube.ep.set(cube.ep);
  scratchCube.eo.set(cube.eo);
  scratchCube.apply(moves);
  return scratchCube.isSolved();
}

export function formatSolution(moves) {
  return moves.map(moveName).join(' ') + '\n';
}
