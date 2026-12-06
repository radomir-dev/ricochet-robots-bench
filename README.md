# ricochet-robots-bench

Runs Ricochet Robots solvers over the same puzzles and compares what they return: optimal
depth, the move list itself, wall time, and how many states each one visited.

Everything a solver produces is replayed by a rules engine that no solver wrote, so a result
is either reproduced move by move or reported as illegal.

```sh
npm install
npm run rrb -- run
```

```
puzzle             solver     depth  expected  moves  verdict  states  ms
------             ------     -----  --------  -----  -------  ------  --
mirror-bounce      naive-bfs  1      1         1      legal    2       0.0
mirror-diagonal    naive-bfs  7      7         7      legal    24089   214.6
mirror-pair-north  naive-bfs  7      7         7      legal    258858  2538.8
mirror-pair-south  naive-bfs  6      6         6      legal    84290   752.9
mirror-scatter     naive-bfs  7      7         7      legal    5785    53.6
mirror-tangle      naive-bfs  5      5         5      legal    6863    63.1
one-move           naive-bfs  1      1         1      legal    2       0.0
open-east          naive-bfs  5      5         5      legal    25766   183.4
open-north         naive-bfs  8      8         8      legal    43698   406.1
open-south         naive-bfs  5      5         5      legal    2811    18.2
open-twin          naive-bfs  6      6         6      legal    36168   271.2
two-moves          naive-bfs  2      2         2      legal    8       0.0

all results replayed cleanly
```

## Commands

| Command | What it does |
| --- | --- |
| `rrb solvers` | List the built-in solver and every adapter under `adapters/`. |
| `rrb puzzles [dir]` | List the puzzles in a directory. |
| `rrb solve --puzzle f.json [--solver name]` | Solve one puzzle and print the move list plus the replay verdict. |
| `rrb run [--puzzles dir] [--solvers a,b] [--repeat n]` | Solve the corpus with each solver and print the table. |
| `rrb validate --puzzle f.json --solution s.json` | Replay a move list from anywhere and report whether it is legal. |

`--repeat` runs each solve several times and reports the median wall time. A solve that
passes 5 seconds, or 1,000,000 visited states, is stopped and reported as cut short; raise
either with `--time-limit` and `--max-states`.

## Corpus

Ten boards photographed at the table, three small hand-made ones, and one board that the
baseline cannot reach.

| Puzzle | Photo | Target | Mirrors | Depth |
| --- | --- | --- | --- | --- |
| `mirror-tangle` | `2023-01-15_IMG_20230115_012853.jpg` | red hex | 8, all over | 5 |
| `mirror-diagonal` | `2023-03-10_IMG_2381.jpg` | red square | 4, along a diagonal | 7 |
| `mirror-scatter` | `2026-03-28_IMG_20260328_125726256.jpg` | red circle | 8, all over | 7 |
| `open-south` | `2026-06-22_IMG_9927.jpg` | red square | none | 5 |
| `open-north` | `2026-09-03_IMG_0593.jpg` | red square | none | 8 |
| `open-east` | `upload-20261205043403-dmga.jpg` | red hex | none | 5 |
| `open-twin` | `upload-20261205045220-hog6.jpg` | red hex | none | 6 |
| `mirror-pair-south` | `upload-20261205043422-bbhe.jpg` | red hex | 2, south half | 6 |
| `mirror-pair-north` | `upload-20261205045153-w3hp.jpg` | red square | 2, north half | 7 |
| `mirror-pair-east` | `2026-05-08_IMG_9627.jpg` | red hex | 2, east half | 14 |
| `one-move`, `two-moves`, `mirror-bounce` | — | hand-made | 0, 0, 1 | 1, 2, 1 |

The photos are in `ricochet-robots-vision`, which scanned them into boards. The depths come
from Kevin Cox's solver running over the same decoded boards, and the baseline above reaches
every one of them except `mirror-pair-east`, which lives in `corpus/hard/` and needs a real
solver (`--puzzles corpus/hard`).

`open-twin` and `mirror-pair-south` are the same board photographed twice: same robots, same
target, three of four quadrants identical. They differ in the bottom-left quadrant and in the
mirrors, and both take 6 moves, which makes them a free check that a solver notices mirrors
at all.

## Puzzle format

```json
{
  "id": "mirror-bounce",
  "width": 4,
  "height": 4,
  "hWalls": ["0x0f", "0x00", "0x00", "0x00", "0x0f"],
  "vWalls": ["0x0f", "0x00", "0x00", "0x00", "0x0f"],
  "robots": { "red": [1, 3] },
  "target": { "robot": "red", "cell": [0, 0] },
  "mirrors": [{ "cell": [1, 0], "lean": "left" }],
  "expected": 1
}
```

`hWalls` has `height + 1` entries and `vWalls` has `width + 1`; bit `x` of `hWalls[row]` walls
the north edge of cell `(x, row)`, bit `y` of `vWalls[col]` walls the west edge of `(col, y)`.
Outer rows and columns are forced to walls, so they can be written as `0x00`. Entries may be
numbers or hex strings. Boards are at most 16 by 16.

`mirrors` is optional. `lean` is `left` (`\`) or `right` (`/`); `robot` defaults to `null`,
which bounces every robot, while a colour lets that colour pass straight through.

`expected` is optional and records a depth established elsewhere. A solver that beats it is
reported as such rather than as an error, because the recorded value is the thing that is
wrong in that case.

## Rules the harness enforces

1. A move names one robot and a compass direction. It slides until a wall, the board edge or
   another robot stops it, and it must travel at least one cell.
2. Entering a mirror cell turns the robot 90° and it keeps sliding.
3. No robot may come to rest on a mirror cell.
4. Only the named target robot counts; `"robot": null` accepts any robot.
5. A slide that ends where it started is not a move.
6. A trajectory that bounces between mirrors forever never comes to rest, so it is not a move.

## Adding a solver

Two ways in, both plugging into the same `Solver` interface in `src/solvers/types.ts`.

**In process**, for a solver written in TypeScript: implement `solve(puzzle, options)` and
return `{ depth, moves, complete }`, then register it in `src/solvers/registry.ts`.

**Out of process**, for anything else: create a folder under `adapters/` with a
`manifest.json` and the program it names. The harness runs one process per puzzle, writes one
line of JSON to stdin, and reads one line of JSON from stdout.

```json
{ "name": "kevincox-rust", "version": "0.1.0", "command": ["./target/release/rrb-adapter"] }
```

The command runs with the adapter folder as its working directory.

Request on stdin:

```json
{ "type": "solve", "puzzle": { "id": "...", "width": 16 }, "options": { "timeLimitMs": 10000 } }
```

`puzzle` is exactly the format above; `options` may be absent and its limits are advisory.

Response on stdout, one line:

```json
{ "depth": 12, "moves": [{ "robot": "red", "dir": "N" }], "complete": true, "states": 12345, "timeMs": 3.4 }
```

| Field | Meaning |
| --- | --- |
| `depth` | Optimal move count, or `-1` when no solution exists. |
| `moves` | The move list, or `null` if the solver only reports a depth. |
| `complete` | `false` when a state or time limit cut the search short. |
| `states` | Distinct states visited, optional. |
| `timeMs` | Internal search time, optional; the harness times the process itself. |

Diagnostics belong on stderr, where they are shown if the result cannot be used. An adapter
that does not answer within 60 seconds is killed and reported as an error.

## Validation

A result is checked in three layers, cheapest first.

1. The referee in `src/model/referee.ts` replays every move against the puzzle: each one must
   be a maximal legal slide, and the last must leave the target robot on the target cell. This
   proves a solution legal, not optimal.
2. `expected` in the puzzle file gives an independently established depth. A solver that
   returns a longer one is `suboptimal`.
3. Two independent solvers agreeing on a depth, where at least one of them proves it by
   exhaustive search, is what turns a number into a claim.

The baseline is exhaustive, so on every puzzle it finishes it proves the depth it reports.
That is what the corpus depths are checked against, and what makes the pump worth priming
before the harder adapters land.
