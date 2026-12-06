import type { Puzzle } from "../model/puzzle";
import type { SolveResult } from "../model/solution";

export type { SolveResult };

export interface SolveOptions {
  /** Stop once this many distinct states have been seen. */
  maxStates?: number;
  /** Stop once this many milliseconds have been spent searching. */
  timeLimitMs?: number;
}

export interface Solver {
  readonly name: string;
  readonly version: string;
  solve(puzzle: Puzzle, options?: SolveOptions): Promise<SolveResult>;
}
