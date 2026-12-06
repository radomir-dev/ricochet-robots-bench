import type { Move, Puzzle, Robots } from "../model/puzzle";
import { ROBOT_COLORS } from "../model/puzzle";
import { legalMoves, applyMove, isSolved } from "../model/rules";
import type { SolveOptions, SolveResult, Solver } from "./types";

const DEFAULT_MAX_STATES = 1_000_000;

/**
 * Breadth-first search over the full robot arrangement.
 *
 * Kept deliberately plain: one node per arrangement, a string key, no move precomputation.
 * It is fast enough to be a baseline for small boards and an independent second opinion on
 * depth, and too slow to be a contender on the hard ones.
 */
export class NaiveBfsSolver implements Solver {
  readonly name = "naive-bfs";
  readonly version = "0.1.0";

  async solve(puzzle: Puzzle, options: SolveOptions = {}): Promise<SolveResult> {
    const started = performance.now();
    const maxStates = options.maxStates ?? DEFAULT_MAX_STATES;
    const deadline = options.timeLimitMs === undefined ? Infinity : started + options.timeLimitMs;

    const root = { ...puzzle.robots };
    const states: Robots[] = [root];
    const parents: number[] = [-1];
    const enteredBy: (Move | null)[] = [null];
    const depths: number[] = [0];
    const seen = new Set<string>([stateKey(root)]);

    if (isSolved(puzzle, root)) return finish(0, [], seen.size, true, started);

    for (let head = 0; head < states.length; head++) {
      if (seen.size > maxStates || performance.now() > deadline) {
        return { depth: -1, moves: null, states: seen.size, complete: false, timeMs: performance.now() - started };
      }

      for (const move of legalMoves(puzzle, states[head])) {
        const next = applyMove(puzzle, states[head], move);
        if (!next) continue;
        const key = stateKey(next);
        if (seen.has(key)) continue;

        seen.add(key);
        states.push(next);
        parents.push(head);
        enteredBy.push(move);
        depths.push(depths[head] + 1);

        if (isSolved(puzzle, next)) {
          return finish(depths[depths.length - 1], path(enteredBy, parents, states.length - 1), seen.size, true, started);
        }
      }
    }

    return { depth: -1, moves: null, states: seen.size, complete: true, timeMs: performance.now() - started };
  }
}

function path(enteredBy: (Move | null)[], parents: number[], last: number): Move[] {
  const moves: Move[] = [];
  for (let node = last; node > 0; node = parents[node]) moves.push(enteredBy[node] as Move);
  return moves.toReversed();
}

function stateKey(robots: Robots): string {
  return ROBOT_COLORS.map((color) => {
    const cell = robots[color];
    return cell ? `${cell.x},${cell.y}` : "-";
  }).join("|");
}

function finish(depth: number, moves: Move[], states: number, complete: boolean, started: number): SolveResult {
  return { depth, moves, states, complete, timeMs: performance.now() - started };
}
