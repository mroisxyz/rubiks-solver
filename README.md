# Rubik's Cube solver

Run with Node 22 (or newer):

```
MAKEFUN_INPUT_DIR=/input MAKEFUN_OUTPUT_DIR=/output node main.ts
```

`main.ts` reads `cube.txt` (54 Kociemba-order facelets U,R,F,D,L,B) from
`/input/i001` … `/input/i010` and writes a verified move list to
`/output/<id>/solution.txt`. Locally, `MAKEFUN_INPUT_DIR` and
`MAKEFUN_OUTPUT_DIR` stand in for those directories; `MAKEFUN_BOT_DIR`
points at this repository.

## Algorithm

Two-phase Kociemba search, all tables built at runtime (no committed data):

* `src/moves.js` builds the 18 half-turn-metric turns from six quarter turns.
* `src/faces.js` parses/renders facelets and applies turns to cubies.
* `src/coords.js` builds orientation/slice and permutation move tables plus
  four BFS pruning tables (twist+slice, flip+slice, corner-perm+slice-perm,
  UD-edge-perm+slice-perm).
* `src/phase1.js` runs IDA* to the subgroup G1 and visits many endpoints.
* `src/phase2.js` solves each G1 endpoint with U/D and half turns only.
* `src/solve.js` keeps the shortest solution found under fixed work budgets,
  then cancels same-face neighbours, tries insertions and a small last-move
  IDA* to shorten it further.
* `src/verify.js` replays every candidate solution on the original cube.

All search limits are deterministic node counters; no clock or random source
is used, so two runs write byte-identical files.
