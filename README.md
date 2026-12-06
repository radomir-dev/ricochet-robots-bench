# ricochet-robots-bench

Runs Ricochet Robots solvers over the same puzzles and compares what they return: optimal
depth, the move list itself, time, and how many states each one visited.

Everything a solver produces is replayed by a rules engine that no solver wrote, so a result
is either reproduced move by move or reported as illegal.

```sh
npm install
npm run rrb -- report
```

```
metric: solve ms

puzzle             opt  naive-bfs      fogleman  kevincox-wasm
------             ---  ---------      --------  -------------
mirror-bounce        1  ✓ 0.1 ★        –         –
one-move             1  ✓ 0.0 ★        –         –
two-moves            2  ✓ 0.0 ★        –         –
mirror-tangle        5  ✓ 61.4 24×     –         ✓ 2.6 ★
open-east            5  ✓ 179.6 77×    –         ✓ 2.3 ★
open-south           5  ✓ 18.1 8.1×    –         ✓ 2.2 ★
mirror-pair-south    6  ✓ 829.3 332×   –         ✓ 2.5 ★
open-twin            6  ✓ 314.8 131×   –         ✓ 2.4 ★
mirror-diagonal      7  ✓ 212.1 72×    –         ✓ 3.0 ★
mirror-pair-north    7  ✓ 2526.1 684×  –         ✓ 3.7 ★
mirror-scatter       7  ✓ 53.0 21×     –         ✓ 2.5 ★
open-north           8  ✓ 403.1 136×   –         ✓ 3.0 ★

solver         legal  optimal  excess  wins  geomean    setup
------         -----  -------  ------  ----  -------    -----
naive-bfs      12/12    12/12       0     3  25.8 ms   0.0 ms
kevincox-wasm    9/9      9/9       0     9   2.7 ms  89.3 ms
fogleman           -        -       0     0        -        -
```

## How results are ranked

Fewer moves wins. Time only separates solvers that found equally long answers. That single
rule decides every table, every star and every sort order.

In the pivot table each cell is a verdict and a number: `✓` legal and optimal, `+2` legal but
two moves long, `✗` illegal, `⏱` gave up, `–` outside the solver's declared scope or declined
at runtime, `!` failed.
The `★` marks the puzzle's winner by moves and then time. A multiple such as `684×` is the
time against the fastest solver **that found an answer as short as this one**, so a fast wrong
answer never sets the bar for anyone else. Rows sort by depth, so the board that needs the
most moves sits at the bottom.

The leaderboard sorts by answers found, then total moves beyond optimal, then geometric mean
time. The mean is geometric because one two-second puzzle would otherwise drown out eleven
fast ones, and it covers only the puzzles that solver actually solved.

`setup` is wall time minus the time the solver reported for itself: process start, runtime
load, disk. It is reported once, here, so that `metric: solve` measures search rather than
startup. On this machine the WebAssembly adapter spends about 90 ms starting and about 3 ms
looking.

## Scopes and buckets

A solver declares what it accepts, and the harness never asks it anything else.

```json
{
  "name": "lireer",
  "capabilities": {
    "robots": { "max": 4 },
    "colors": ["red", "green", "yellow", "blue"],
    "mirrors": "none",
    "maxSize": "16x16",
    "anyTarget": false
  }
}
```

`robots` is either an exact list such as `[4, 5]` or a range such as `{ "min": 4, "max": 5 }`.
`colors` names the robot colours the solver can put on the board, `mirrors` is `"none"`,
`"colorless"`, `"colored"` or `"any"`, `maxSize` caps both dimensions, and `anyTarget: false`
says it needs a named target robot. Every field is optional; an omitted field is unconstrained.

Puzzles are tagged from the board itself — robot count, mirrors, size, depth — so the tags
cannot drift away from the files. `rrb report --group-by robots` then gives each bucket its
own leaderboard, and a solver that cannot enter a bucket is left out of it rather than shown
as a row of misses:

```
robots = 4 · 4 puzzles, provisional under 10
solver     legal  optimal  excess  wins  geomean    setup
------     -----  -------  ------  ----  -------    -----
fogleman     4/4      4/4       0     4   1.9 ms  76.8 ms
naive-bfs    4/4      4/4       0     0  52.3 ms   0.0 ms
```

`--where robots=5,mirrors=true` filters before anything runs, and `--group-by robots,mirrors`
splits on both at once. Buckets under ten puzzles are marked provisional, because at that size
one unusual board can turn the ranking over.

A declared scope is an advertisement, not a promise. A solver can still decline a puzzle
inside it when the limit depends on the board, such as having nowhere to park a robot it does
not use; the result is shown as `–` and reported as `declined`, not as an error.

## The raw table

`rrb run` prints one row per answer, with the columns the summary leaves out:

`depth` is the move count the solver claims, `expected` the depth established for that puzzle
elsewhere, and `moves` the length of the move list it returned. They agree when a solver is
right and disagree when it is not, which is the point of showing all three.

`states` is what separates a good solver from a lucky one: on `mirror-tangle` both solvers are
optimal, and one gets there by looking at thirteen times fewer arrangements.

`wall ms` includes starting a process for an adapter and loading its runtime, so it measures
the cost of asking, not the cost of solving. `solve ms` is the number the solver reported for
itself, which is the one to compare algorithms with. For a solver that reports nothing it
shows the wall time, because that is all there is.

Rows are ordered by the same rule as everything else: within a puzzle, the shortest answer
first, then the fastest.

The baseline stops at 5 seconds or a million visited states. A solve that hits either limit
is reported as `unverified` rather than given a number, and `--time-limit` / `--max-states`
raise them.

## Commands

| Command | What it does |
| --- | --- |
| `rrb solvers` | List the built-in solver and every adapter, with the scope each one declares. |
| `rrb puzzles [dir]` | List the puzzles in a directory. |
| `rrb solve --puzzle f.json [--solver name]` | Solve one puzzle and print the move list plus the replay verdict. |
| `rrb run [--puzzles dir] [--solvers a,b] [--repeat n]` | Solve the corpus with each solver and print one row per answer. |
| `rrb report [--metric solve\|wall\|states] [--group-by robots,mirrors] [--where robots=5]` | The pivot table and the leaderboard. |
| `rrb validate --puzzle f.json --solution s.json` | Replay a move list from anywhere and report whether it is legal. |

`--repeat` runs each solve several times and reports the median.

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

The photos are in `ricochet-robots-vision`, which scanned them into boards. `mirror-pair-east`
lives in `corpus/hard/` and is a different game entirely:

```
$ npm run rrb -- run --puzzles corpus/hard

mirror-pair-east  naive-bfs      none   14  0   unverified  399371  5000.1  5000.1
mirror-pair-east  kevincox-wasm  14     14  14  legal       43756   106.6   13.8
```

`open-twin` and `mirror-pair-south` are the same board photographed twice: same robots, same
target, three of four quadrants identical. They differ in the bottom-left quadrant and in the
mirrors, and both take 6 moves, which makes them a free check that a solver notices mirrors
at all.

`corpus/quad/` holds four of those positions with the black robot removed, for solvers that
only handle four robots. Their depths are 5, 5, 6 and 8, all proved by the baseline and all
reproduced by every solver that can see them.

Removing a robot is not a relaxation: a robot is an obstacle but also a tool, and taking one
away can make a puzzle harder. `open-east` takes 5 moves with the blue robot and 6 without it.
So a solver that sees fewer robots is answering a different question, not a looser one, and
has to say so rather than report a depth.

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

Two ways in, both through a folder under `adapters/` with a `manifest.json` that carries the
name, version and capabilities. The manifest says `command` for a subprocess or `module` for
an in-process solver; not both.

**In process**, for a solver written in TypeScript: point `module` at a file that
default-exports `solve(puzzle, options)`. Nothing else in the harness changes.

```ts
import type { SolveResult } from "../../src/solvers/types";

export default async function solve(): Promise<SolveResult> {
  return { depth: 0, moves: [], complete: true };
}
```

```json
{
  "name": "johnnoel",
  "version": "0.1.0",
  "module": "./index.ts",
  "capabilities": { "robots": { "max": 4 }, "mirrors": "none" }
}
```

**Out of process**, for anything else: point `command` at the program to run. The harness runs
one process per puzzle, writes one line of JSON to stdin, and reads one line of JSON from
stdout.

```json
{
  "name": "kevincox-rust",
  "version": "0.1.0",
  "command": ["./target/release/rrb-adapter"],
  "capabilities": { "robots": { "max": 5 }, "maxSize": "16x16" }
}
```

`capabilities` may be omitted, which means the solver accepts anything; it can then answer
`unsupported` at runtime for what it cannot express, and the harness records that as
`declined`.

The command runs with the adapter folder as its working directory.

Request on stdin:

```json
{ "type": "solve", "puzzle": { "id": "...", "width": 16 }, "options": { "timeLimitMs": 10000 } }
```

`puzzle` is exactly the format above, with `cell` as `{ "x": 1, "y": 2 }`. `options` may be
absent, and its limits are advisory: an adapter that cannot stop early may ignore them.

Response on stdout, one line:

```json
{ "depth": 12, "moves": [{ "robot": "red", "dir": "N" }], "complete": true, "states": 12345, "timeMs": 3.4 }
```

| Field | Meaning |
| --- | --- |
| `depth` | Optimal move count, or `-1` when no solution exists. |
| `moves` | The move list, or `null` if the solver only reports a depth. |
| `complete` | `false` when a state or time limit cut the search short, or when the answer is only an upper bound. |
| `states` | Distinct states visited, optional. |
| `timeMs` | Internal search time, optional; the harness times the process itself. |
| `unsupported` | Set instead of an answer when the solver cannot represent or accept this puzzle, with the reason. |

Diagnostics belong on stderr, where they are shown if the result cannot be used. An adapter
that does not answer within 60 seconds is killed and reported as an error.

### The shipped adapters

**`adapters/kevincox-wasm/`** runs Kevin Cox's solver as WebAssembly. The build in `vendor/` is
Apache-2.0, taken from `ricochet-robots-vision` so no Rust toolchain is needed here. It is the
worked example of the protocol, and it had to solve three problems worth knowing about.

1. The board is fixed at 16 by 16 with five robots. A smaller puzzle is placed in the corner
   and sealed with walls on its south and east edges, and the spare robots are parked in the
   padding where nothing can reach them, so the depth comes through unchanged. On a full-size
   board with fewer than five robots there is nowhere to park them: the adapter places them
   anyway and reports `complete: false`, because they are now obstacles that can move.
2. An empty move list means a solved board and an unsolvable one alike, so the adapter checks
   the input itself before calling zero moves a solution.
3. A mirror that bounces every robot has no representation, since every mirror belongs to a
   colour. It borrows the colour of a parked robot, which no moving robot can be confused for.

**`adapters/fogleman-c/`** runs fogleman's solver, which despite the issue that asked for it is
C, not Go. `build.sh` pins the upstream commit and compiles it on first use, so the first run
needs `cc` and network; nothing is vendored because the repository carries no license. JSON
stops at the adapter: the C program reads a wall grid, four robot cells and a target cell.

It answers only four-robot, mirror-free puzzles, and says so otherwise. The interesting part
is why reducing five robots to four is not allowed: a robot is an obstacle but also a tool, so
removing one can add a move, and the reduction is neither a relaxation nor a restriction. Its
results on `corpus/quad/` match the baseline exactly.

**`adapters/driftingdroids/`** runs Michael Henke's DriftingDroids, the most complete implementation
of the game, with the solver called directly instead of through its GUI. `build.sh` pins the
upstream commit and compiles its model package on first use, so the first run needs `git`, a JDK
and network; nothing is vendored. It handles four or five robots on any board it can represent,
but has no mirrors, and says so rather than guessing.

It also enforces one rule this harness does not: the active robot must change direction before
it reaches the goal, so it will not finish on a single straight slide. The adapter spots those
boards and answers them itself, which is why `one-move` comes back as one move rather than three.
**`adapters/lireer-rust/`** runs Lireer's solver, using its A*. `build.sh` pins the upstream
commit and runs `cargo build` on first use, so the first run needs Rust and network; nothing is
vendored because the repository carries no license. JSON stops at the adapter: the Rust program
reads a 16 by 16 wall grid, four robot cells and a target.

Its board is fixed at four robots in four colours, with no mirrors and no black robot. A smaller
puzzle is sealed into the corner and its spare robots are parked in the padding, so `one-move`
and `two-moves` come through unchanged. A full-size board with fewer than four robots has
nowhere safe to park them; five robots, a black robot or a mirror are refused rather than
reduced, because dropping a robot asks a different question.

On `corpus/quad/` it returns 5, 8, 5 and 6, the depths the baseline proves. Each quad board is
its full board with the black robot removed, so comparing those depths with Kevin Cox on the
full boards is the fifth-robot check: the depths with black are the same four, and removing it
changed nothing here. `mirror-pair-east` is the one hard board it cannot touch, because it needs
five robots and two mirrors; Kevin Cox settles it at 14 and this solver has nothing to say about
it, which is a gap in scope rather than a disagreement about depth.

## Validation

A result is checked in three layers, cheapest first.

1. The referee in `src/model/referee.ts` replays every move against the puzzle: each one must
   be a maximal legal slide, and the last must leave the target robot on the target cell. This
   proves a solution legal, not optimal. A solver that cannot represent the puzzle says
   `unsupported` and is left out of the notes rather than counted as a failure.
2. `expected` in the puzzle file gives an independently established depth. A solver that
   returns a longer one is `suboptimal`.
3. Two independent solvers agreeing on a depth, where at least one of them proves it by
   exhaustive search, is what turns a number into a claim.

The baseline is exhaustive, so on every puzzle it finishes it proves the depth it reports.
Kevin Cox's solver agrees with it on all twelve, DriftingDroids on the six without mirrors, and
Kevin Cox settles the fourteenth-move board the baseline cannot reach.
