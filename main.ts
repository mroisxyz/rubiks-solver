// Entry point: solve the ten cubes in one run, writing one verified move list per cube.
// Revision note: paths come from the environment and the module URL, never from process.cwd().
// Revision note: all ten instances are solved in one deterministic pass.
// Run locally with MAKEFUN_INPUT_DIR=<practice>/input MAKEFUN_OUTPUT_DIR=<out> node main.ts.
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initTables } from './src/coords.js';
import { solveCube } from './src/solve.js';
import { readCubeFile, writeSolutionFile } from './src/format.js';

// Use the module's own location, never process.cwd().
const HERE = fileURLToPath(new URL('.', import.meta.url));
const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ??
  (existsSync('/input') ? '/input' : join(HERE, '..', 'input'));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

initTables();
mkdirSync(OUTPUT_DIR, { recursive: true });

for (let k = 1; k <= 10; k++) {
  const id = 'i' + String(k).padStart(3, '0');
  const facelets = readCubeFile(join(INPUT_DIR, id, 'cube.txt'));
  const moves = solveCube(facelets);
  writeSolutionFile(join(OUTPUT_DIR, id, 'solution.txt'), moves);
}
