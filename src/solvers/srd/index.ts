import type { Puzzle } from "../../model/puzzle";
import type { Capabilities } from "../capabilities";
import type { SolveOptions, SolveResult, Solver } from "../types";
import { solveSrd } from "./search";
import { toGrid } from "../convert";
import type { Dir } from "../grid";

/**
 * The subgoal search from the rrb-new-solvers bundle, one robot arrangement away from our model.
 *
 * It cannot represent mirrors, and it does not prove optimality: the plan it returns is replayed
 * before it is handed back, but nothing more, so `complete` stays false unless the plan matches
 * the relaxed lower bound.
 */
export class SrdSolver implements Solver {
  readonly name: string;
  readonly version = "0.1.0";
  readonly capabilities = { mirrors: "none" } satisfies Capabilities;
  private readonly mode: "fast" | "full";

  constructor(mode: "fast" | "full") {
    this.mode = mode;
    this.name = mode === "fast" ? "srd-fast" : "srd";
  }

  solve(puzzle: Puzzle, options: SolveOptions = {}): Promise<SolveResult> {
    if (puzzle.mirrors.length > 0) {
      return Promise.resolve({ depth: -1, moves: null, complete: false, unsupported: "this solver predates mirrors and cannot express them" });
    }

    const { puzzle: grid, colours } = toGrid(puzzle);
    const started = performance.now();
    const result = solveSrd(grid, { timeoutMs: options.timeLimitMs, mode: this.mode });
    const timeMs = performance.now() - started;

    if (!result.moves) return Promise.resolve({ depth: -1, moves: null, complete: false, states: result.nodes, timeMs });

    return Promise.resolve({
      depth: result.moves.length,
      moves: result.moves.map((move) => ({ robot: colours[move.robot], dir: move.dir })),
      complete: result.optimal,
      states: result.nodes,
      timeMs,
    });
  }
}

export function srdSolvers(): Solver[] {
  return [new SrdSolver("full"), new SrdSolver("fast")];
}


export type { Dir };
