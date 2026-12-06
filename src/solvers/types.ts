import type { Puzzle } from "../model/puzzle";
import type { SolveResult } from "../model/solution";
import type { Capabilities } from "./capabilities";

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
  /** What it promises to handle; anything outside is skipped before it is asked. */
  readonly capabilities?: Capabilities;
  solve(puzzle: Puzzle, options?: SolveOptions): Promise<SolveResult>;
}
