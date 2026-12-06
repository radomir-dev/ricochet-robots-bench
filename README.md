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
puzzle         solver     depth  moves  verdict  states  ms
------         ------     -----  -----  -------  ------  --
mirror-bounce  naive-bfs  1      1      legal    2       0.1
one-move       naive-bfs  1      1      legal    2       0.0
two-moves      naive-bfs  2      2      legal    8       0.1
```

## Commands

| Command | What it does |
| --- | --- |
| `rrb solvers` | List the built-in solver and every adapter under `adapters/`. |
| `rrb puzzles [dir]` | List the puzzles in a directory. |
| `rrb solve --puzzle f.json [--solver name]` | Solve one puzzle and print the move list plus the replay verdict. |
| `rrb run [--puzzles dir] [--solvers a,b] [--repeat n]` | Solve the corpus with each solver and print the table. |
| `rrb validate --puzzle f.json --solution s.json` | Replay a move list from anywhere and report whether it is legal. |

`--repeat` runs each solve several times and reports the median wall time.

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
  "mirrors": [{ "cell": [1, 0], "lean": "left" }]
}
```

`hWalls` has `height + 1` entries and `vWalls` has `width + 1`; bit `x` of `hWalls[row]` walls
the north edge of cell `(x, row)`, bit `y` of `vWalls[col]` walls the west edge of `(col, y)`.
Outer rows and columns are forced to walls, so they can be written as `0x00`. Entries may be
numbers or hex strings. Boards are at most 16 by 16.

`mirrors` is optional. `lean` is `left` (`\`) or `right` (`/`); `robot` defaults to `null`,
which bounces every robot, while a colour lets that colour pass straight through.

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

The referee in `src/model/referee.ts` replays every returned move against the puzzle and
checks that it is a maximal legal slide and that the final arrangement puts the target robot
on the target cell. That proves a solution is legal; it does not prove the depth is optimal.

Two independent solvers agreeing on a depth is evidence, and a depth one of them proves by
exhaustive search is proof. Neither check exists yet for adapters, which is why the first real
solver to land should be a second independent implementation rather than a wrapper around the
naive one.
