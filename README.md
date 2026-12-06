# ricochet-robots-bench

Runs Ricochet Robots solvers over the same puzzles and compares what they return: the depth,
the move list itself, time, and how much of the board each one had to look at.

Everything a solver produces is replayed by a rules engine that no solver wrote, so a result
is either reproduced move by move or reported as illegal.

```sh
npm install
npm run rrb -- harvest     # solve everything, write results/
npm run rrb -- report      # read the newest run and render it
```

Harvesting and reporting are separate commands on purpose. Harvesting is slow and happens once;
reporting only reads a file, so views, filters and buckets are free to ask for as often as you
like.

## Commands

| Command | What it does |
| --- | --- |
| `rrb harvest` | Solve the puzzle directories with every solver and save the answers. |
| `rrb generate [--count n] [--seed n]` | Write proven positions on stock boards to `corpus/tournament`. |
| `rrb report [--from latest\|<file>]` | Render a saved run. Never solves. |
| `rrb runs` | List the saved runs, newest first. |
| `rrb solvers` | List the built-in solver and every adapter, with the scope each one declares. |
| `rrb puzzles [dir[,dir]]` | List the puzzles in the given directories. |
| `rrb solve --puzzle f.json [--solver name]` | Solve one puzzle and print the move list plus the replay verdict. |
| `rrb validate --puzzle f.json --solution s.json` | Replay a move list from anywhere and report whether it is legal. |

## How results are ranked

Fewer moves wins. Time only separates solvers that found equally long answers. That single
rule decides every table, every star and every sort order.

In the pivot table each cell is a verdict and a number: `✓` legal and optimal, `+2` legal but
two moves long, `✗` illegal, `⏱` gave up, `–` outside the solver's declared scope or declined
at runtime, `!` failed. The `★` marks the puzzle's winner by moves and then time, and stars
every solver level with the best within measurement noise, so a reported `0.0 ms` does not
outrank a `0.007 ms` on its own. A multiple such as `680×` is the time against the fastest
solver **that found an answer as short as this one**, so a fast wrong answer never sets the bar
for anyone else. Rows sort by depth, so the board that needs the most moves sits at the bottom.

The leaderboard sorts by answers found, then total moves beyond optimal, then geometric mean
time. The mean is geometric because one slow puzzle would otherwise drown out the rest, and it
covers only the puzzles that solver actually solved. `wins` counts firsts taken alone and
`ties` firsts shared with another solver.

`setup` is wall time minus the time the solver reported for itself: process start, runtime
load, disk. It is reported once, here, so that `--metric solve` measures search rather than
startup. For a solver reached through a runtime that boots a virtual machine or a browser, it
dwarfs the search itself.

`--metric` chooses what the tables measure: `solve` for the solver's own timer, `wall` for the
whole call, `states` for search effort independent of the machine.

## Views

`--view` takes a comma list, so one run or one saved file feeds several views.

1. `pivot` — puzzles down, solvers across, one number per cell. This is the view that keeps
   working as solvers are added, because a new solver costs a column rather than a block of
   rows. It is the default.
2. `leaderboard` — one row per solver. Also a default.
3. `best` — two columns, the puzzle and the solver or solvers that won it. The same verdict the
   `★` carries, without the table around it.
4. `scenarios` — one row per robot count and mirror setting, one column per solver, and each
   cell that solver's time against the best optimal answer on those boards. This is the view
   that says who is strong where: the ratios compare across rows, where raw milliseconds
   cannot. `–` is outside the solver's scope, `·` entered but never optimal in that scenario.
5. `grouped` — one leaderboard per bucket of puzzles; see below. Implied by `--group-by`.
6. `table` — one row per answer, with the columns the summary leaves out: the claimed depth,
   the recorded depth, the length of the move list, and the states visited.

## Saved results

Every harvest writes `results/<timestamp>.json`, and `results/latest.json` points at the newest
one. The file holds the answers, the options they were produced with, the solvers and their
versions, and the machine they ran on, so a saved run can be read months later without guessing
what produced it. `--out` chooses another path, and `rrb runs` lists what is there.

`rrb report` reads `latest` unless `--from` names a file, and it never solves, so passing a
harvest flag such as `--repeat` is not accepted at all. Its first line states which file the
numbers came from and how old it is.

Report-time filters keep the expensive part paid once: `--where robots=5,mirrors=true` picks a
bucket of puzzles and `--solvers kevincox-wasm,naive-bfs` picks the columns worth looking at.

`results/` is ignored by git: timings belong to the machine that produced them, not to the
repository.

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
cannot drift away from the files. `--group-by robots` gives each bucket its own leaderboard
and drops the solvers that cannot enter it, instead of showing them as a row of misses;
`--group-by robots,mirrors` splits on both at once. `--where robots=5,mirrors=true` narrows to
a single bucket. Buckets smaller than ten puzzles are marked provisional, because at that size
one unusual board can turn the ranking over.

A declared scope is an advertisement, not a promise. A solver can still decline a puzzle
inside it when the limit depends on the board, such as having nowhere to park a robot it does
not use; the result is shown as `–` and reported as `declined`, not as an error.

## Corpus

Ten boards photographed at the table, three small hand-made ones, nine cut down to four
robots, and one board that an exhaustive search cannot finish.

| Puzzle | Photo | Target | Mirrors | 4 robots |
| --- | --- | --- | --- | --- |
| `mirror-tangle` | `2023-01-15_IMG_20230115_012853.jpg` | red hex | 8, all over | 7 |
| `mirror-diagonal` | `2023-03-10_IMG_2381.jpg` | red square | 4, along a diagonal | 8 |
| `mirror-scatter` | `2026-03-28_IMG_20260328_125726256.jpg` | red circle | 8, all over | 7 |
| `open-south` | `2026-06-22_IMG_9927.jpg` | red square | none | 5 |
| `open-north` | `2026-09-03_IMG_0593.jpg` | red square | none | 8 |
| `open-east` | `upload-20261205043403-dmga.jpg` | red hex | none | 5 |
| `open-twin` | `upload-20261205045220-hog6.jpg` | red hex | none | 6 |
| `mirror-pair-south` | `upload-20261205043422-bbhe.jpg` | red hex | 2, south half | 6 |
| `mirror-pair-north` | `upload-20261205045153-w3hp.jpg` | red square | 2, north half | 7 |
| `mirror-pair-east` | `2026-05-08_IMG_9627.jpg` | red hex | 2, east half | — |
| `one-move`, `two-moves`, `mirror-bounce` | — | hand-made | 0, 0, 1 | — |

The photos are in `ricochet-robots-vision`, which scanned them into boards. Each puzzle file
records the depth established for it (`expected`), which is what makes a longer answer
reportable as `suboptimal` rather than merely suspicious.

`corpus/hard/` holds boards an exhaustive search cannot finish inside the default limits, so
they are kept out of the default run and passed with `--puzzles corpus,corpus/hard`.

`--puzzles` takes a comma-separated list of directories, and the default is `corpus,corpus/quad`,
so the four-robot reductions compete in the same run as the five-robot boards they came from.
`--puzzles corpus` leaves them out.

`open-twin` and `mirror-pair-south` are the same board photographed twice: same robots, same
target, three of four quadrants identical. They differ in the bottom-left quadrant and in the
mirrors, which makes the pair a free check that a solver notices mirrors at all.

`corpus/quad/` holds every five-robot board in the default run with the black robot removed,
so four robots is the whole puzzle rather than a reduction of a five-robot one. Solvers that
only handle four robots compete there.

Removing a robot is not a relaxation: a robot is an obstacle but also a tool, and taking one
away can make a puzzle harder. Both happen here: `mirror-tangle` needs five moves with the
black robot and seven without, `mirror-diagonal` seven and eight, while `mirror-pair-south`
needs six either way. A solver that sees fewer robots is answering a different question, not a
looser one, and has to say so rather than report a depth.

### Tournaments

`corpus/tournament/` holds generated positions rather than photographed ones, for the four
categories that a solver can be strong in: five robots or four, with mirrors or without. Every
board there stands on a stock 16 by 16 layout, so the walls and mirrors are ones that exist on
a real table, and only the robots and the target are drawn.

`rrb generate` writes them: it takes each layout from the corpus, and half the mirrored boards
from a random assembly of the four quarter tiles transcribed in `src/generate/quarters.ts`,
places five robots and a target at random, and keeps a position only when an exhaustive search
proves its optimal depth inside `--depth-min..--depth-max`. Each kept position is written twice,
`-r5` and `-r4` with the black robot removed, so a pair answers the same position with and
without the fifth robot.

```sh
rrb generate --count 10 --seed 1                      # 40 puzzles, about four minutes
rrb harvest --puzzles corpus/tournament --time-limit 15000
rrb report --group-by robots,mirrors
```

The longer harness limit is not optional: the generator proves depths up to ten moves, and the
plain baseline can take more than the default five seconds to confirm those, which would leave
it `unverified` on its own tournament boards.

`--seed` makes the draw repeatable, and the layout id in each file name says where its board
came from: a corpus board keeps its name, an assembled one is `stock-` and a six-digit digest
of the four quarters and their turns. Generation adds to the directory rather than replacing
it, so remove `corpus/tournament/` before drawing a different seed, or the two tournaments
will be harvested together.

The catalogue carries four sets of quarter tiles, but only one set records its mirrors, so only
that set is transcribed here. A board assembled from the others would have the right walls and
the wrong mirrors, which is not a board that exists.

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

## Board analysis

`src/model/components.ts` reads a board as a graph: an edge for every slide a robot can take when
no other robot is on the board. From it come the strongly connected components, which tiles a lone
robot can reach from a tile and which can reach it, and the transitions a helper robot can create —
a slide cut short by another robot standing on the far side of the stopping cell. Nothing uses it
yet; it is the table the subgoal decomposition needs.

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
{
  "name": "kevincox-rust",
  "version": "0.1.0",
  "command": ["./target/release/rrb-adapter"],
  "capabilities": { "robots": [5], "mirrors": "any", "maxSize": "16x16" }
}
```

The command runs with the adapter folder as its working directory, and `capabilities` may be
omitted, which means the solver accepts anything; it then answers `unsupported` at runtime for
what it cannot express.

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
| `complete` | `false` when a state or time limit cut the search short. |
| `states` | Distinct states visited, optional. |
| `timeMs` | Internal search time, optional; the harness times the process itself. |
| `unsupported` | Set instead of an answer when the solver cannot represent the puzzle, with the reason. |

Diagnostics belong on stderr, where they are shown if the result cannot be used. An adapter
that does not answer within 60 seconds is killed and reported as an error.

### The shipped adapters

**`adapters/kevincox-wasm/`** runs Kevin Cox's solver as WebAssembly. The build in `vendor/` is
Apache-2.0, taken from `ricochet-robots-vision` so no Rust toolchain is needed here. It is the
worked example of the protocol, and it had to solve three problems worth knowing about.

1. The board is fixed at 16 by 16 with five robots. A smaller puzzle is placed in the corner
   and sealed with walls on its south and east edges, and the spare robots are parked in the
   padding where nothing can reach them, so the depth comes through unchanged. On a full-size
   board with fewer than five robots there is nowhere to park them, and inventing a cell would
   change the answer, so it declines instead of guessing.
2. An empty move list means a solved board and an unsolvable one alike, so the adapter checks
   the input itself before calling zero moves a solution.
3. A mirror that bounces every robot has no representation, since every mirror belongs to a
   colour. It borrows the colour of a parked robot, which no moving robot can be confused for.

**`adapters/fogleman-c/`** runs fogleman's solver, which despite the issue that asked for it is
C, not Go. `build.sh` pins the upstream commit and compiles it on first use, so the first run
needs `cc` and network; nothing is vendored because the repository carries no license. JSON
stops at the adapter: the C program reads a wall grid, four robot cells and a target cell.

**`adapters/kwazinator/`** runs Kwazinator/RobotSolver, a C solver written for the
robotreboot.com challenge, built the same way from a pinned commit. It answers four robots
without mirrors, which is the same shape fogleman's takes, and it lands within a tenth of a
millisecond of it on the same boards. Its win test only looks at robot slot 0, so the adapter
puts the puzzle's target robot there and maps the moves back. Turku25/RobotSolver is a fork
whose single commit lets any of the four robots reach the target; that patch is inert here for
the reason just given, and it is unsound for its own purpose, because the search still prunes
on the distance from slot 0 to the target.

It answers only four-robot, mirror-free puzzles, and says so otherwise. The interesting part
is why reducing five robots to four is not allowed: a robot is an obstacle but also a tool, so
removing one can add a move, and the reduction is neither a relaxation nor a restriction.

**`adapters/driftingdroids/`** runs Michael Henke's DriftingDroids, the most complete
implementation of the game, with the solver called directly instead of through its GUI.
`build.sh` pins the upstream commit and compiles its model package on first use, so the first
run needs `git`, a JDK and network; nothing is vendored. It handles four or five robots on any
board it can represent, but has no mirrors, and says so rather than guessing.

It also enforces one rule this harness does not: the active robot must change direction before
it reaches the goal, so it will not finish on a single straight slide. The adapter spots those
boards and answers them itself instead of forwarding a question the solver would answer wrongly.

**`adapters/lireer-rust/`** runs Lireer's solver, using its A*. `build.sh` pins the upstream
commit and runs `cargo build` on first use, so the first run needs Rust and network; nothing is
vendored because the repository carries no license. JSON stops at the adapter: the Rust
program reads a 16 by 16 wall grid, four robot cells and a target.

Its board is fixed at four robots in four colours, with no mirrors and no black robot. A
smaller puzzle is sealed into the corner and its spare robots are parked in the padding. A
full-size board with fewer than four robots has nowhere safe to park them; five robots, a black
robot or a mirror are refused rather than reduced, because dropping a robot asks a different
question.

**`src/solvers/johnnoel/`** runs johnnoel's TypeScript solver in process, the first one to take
that path rather than the subprocess protocol. It is A* over robot arrangements with a lower
bound from a precomputed slide distance to the target, adapted from the upstream source under
its MIT licence, which ships beside it.

Its search never revisits a state, so the first path that reaches one wins even when a shorter
path exists. That makes the returned depth unprovable in general, and on one mirror-free board
it is also a move longer than the optimum, which the harness reports as `suboptimal` rather
than smoothing over. The solver is left exactly as it behaves, because that is what it is.

**`src/solvers/subgoals.ts`** decomposes the goal the way Hůla, Adamczyk and Janota describe in
*Fast Heuristic for Ricochet Robots*: where the target robot cannot reach its tile alone, the
component graph names a transition a helper can create, and the helper is planned into place —
recursively, with each robot helping once — before the assisted slide. Plans are executed one
move at a time and rebuilt whenever a slide stops short, which is how a plan survives the robots
it did not account for.

It reports `complete: false` on purpose: the paper proves optimality only inside a restricted
space, so the depth is a found solution, not a bound. It also only argues about boards where a
slide keeps its heading, so it declares no mirrors.

**`src/solvers/asp/`** and **`src/solvers/pddl/`** ask someone else's solver to do the work:
clingo for an Answer Set Programming encoding of the board, and Fast Downward for a PDDL
problem where a slide is free `step` actions and one paid `start-move`. Both are optimal by
construction — the horizon is raised until a plan exists, and the planner's default search is
A\* with CEGAR — and both cost seconds where everything else here costs milliseconds.

They are the only solvers that need tools outside this repository:

```sh
python3 -m venv ~/.local/share/rrb-tools
~/.local/share/rrb-tools/bin/pip install clingo up-fast-downward

export RRB_CLINGO="$HOME/.local/share/rrb-tools/bin/python -m clingo"
export RRB_PDDL_PLANNER="$HOME/.local/share/rrb-tools/bin/python \
  $HOME/.local/share/rrb-tools/lib/python3.12/site-packages/up_fast_downward/downward/fast-downward.py"
```

Without the variable each falls back to `clingo` and `fast-downward.py` on `PATH`, and with
neither present they report `unsupported` with the missing command in the reason, so a harvest
without the tools still finishes.

**`src/solvers/srd/`** runs `srd` and `srd-fast`, a second independent build of the same paper,
vendored from the rrb-new-solvers bundle. Where `subgoals.ts` plans against the component graph,
this one branches over help trees with a relaxed-distance bound and replays every candidate
before returning it; `srd` adds a refining pass, `srd-fast` is the fast pass alone. Two builds
of one idea are here on purpose: they answer the same boards at very different speeds and
depths, which is exactly what a benchmark should show.

## Validation

A result is checked in three layers, cheapest first.

1. The referee in `src/model/referee.ts` replays every move against the puzzle: each one must
   be a maximal legal slide, and the last must leave the target robot on the target cell. This
   proves a solution legal, not optimal. A solver that cannot represent the puzzle says
   `unsupported` and is left out of the notes rather than counted as a failure.
2. `expected` in the puzzle file gives an independently established depth. A solver that
   returns a longer one is `suboptimal`; one that returns exactly it is `legal` even when its
   own search stopped early, because the file already proves the depth. Only puzzles without
   a recorded depth can end `unverified`.
3. Two independent solvers agreeing on a depth, where at least one of them proves it by
   exhaustive search, is what turns a number into a claim.

The baseline is exhaustive, so on every puzzle it finishes it proves the depth it reports.
Where a faster solver reports the same depth, the claim is confirmed from two directions.
