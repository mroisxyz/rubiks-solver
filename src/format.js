// File I/O helpers for the solver's one input and one output per instance.
// Revision note: output directories are created recursively before writing.
// Revision note: a solved move list is emitted as UTF-8 text with a trailing newline.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { formatSolution } from './verify.js';

export function readCubeFile(path) {
  return readFileSync(path, 'utf8').trim();
}

export function writeSolutionFile(path, moves) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, formatSolution(moves), 'utf8');
}
