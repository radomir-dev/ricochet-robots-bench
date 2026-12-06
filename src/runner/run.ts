import type { Puzzle } from "../model/puzzle";
import { replay } from "../model/referee";
import type { SolveResult } from "../model/solution";
import type { SolveOptions, Solver } from "../solvers/types";

export type Verdict = "legal" | "suboptimal" | "illegal" | "unverified" | "unsupported" | "error";

export interface RunRecord {
  puzzle: string;
  solver: string;
  /** -1 when the solver reports that no solution exists. */
  depth: number;
  expected?: number;
  moves: number;
  verdict: Verdict;
  detail: string;
  complete: boolean;
  states?: number;
  /** Median wall time of the repeated runs, in milliseconds. */
  wallMs: number;
  /** Median time the solver reported for itself, when it reports one. */
  solveMs?: number;
}

export interface RunOptions extends SolveOptions {
  repeat?: number;
}

export async function benchmark(puzzles: Puzzle[], solvers: Solver[], options: RunOptions = {}): Promise<RunRecord[]> {
  const records: RunRecord[] = [];
  for (const puzzle of puzzles) {
    for (const solver of solvers) records.push(await measure(puzzle, solver, options));
  }
  return records;
}

export function judge(puzzle: Puzzle, result: SolveResult): { verdict: Verdict; detail: string } {
  if (result.unsupported) return { verdict: "unsupported", detail: result.unsupported };
  if (result.depth < 0) {
    return { verdict: "unverified", detail: result.complete ? "reports no solution" : "cut short before a solution" };
  }
  if (result.moves === null) return { verdict: "unverified", detail: "depth only, nothing to replay" };
  if (result.moves.length !== result.depth) {
    return { verdict: "illegal", detail: `depth ${result.depth} but ${result.moves.length} moves` };
  }

  const { verdict } = replay(puzzle, result.moves);
  if (!verdict.legal) return { verdict: "illegal", detail: verdict.reason };

  const expected = puzzle.expected;
  if (expected !== undefined && result.depth > expected) {
    return { verdict: "suboptimal", detail: `depth ${result.depth}, recorded ${expected}` };
  }
  if (expected !== undefined && result.depth < expected) {
    return { verdict: "legal", detail: `beats the recorded depth of ${expected}` };
  }
  if (!result.complete) return { verdict: "unverified", detail: "path is legal, optimality unproven" };
  return { verdict: "legal", detail: "ok" };
}

async function measure(puzzle: Puzzle, solver: Solver, options: RunOptions): Promise<RunRecord> {
  const repeat = Math.max(1, options.repeat ?? 3);
  const solveOptions: SolveOptions = { maxStates: options.maxStates, timeLimitMs: options.timeLimitMs };
  const timings: number[] = [];
  const reported: number[] = [];
  let result: SolveResult | null = null;
  let failure = "";

  for (let attempt = 0; attempt < repeat; attempt++) {
    const started = performance.now();
    try {
      result = await solver.solve(puzzle, solveOptions);
      timings.push(performance.now() - started);
      if (result.timeMs !== undefined) reported.push(result.timeMs);
    } catch (error) {
      failure = (error as Error).message;
      break;
    }
  }

  const base = {
    puzzle: puzzle.id,
    solver: solver.name,
    wallMs: timing(timings) ?? Number.POSITIVE_INFINITY,
    solveMs: timing(reported),
  };
  if (!result) {
    return { ...base, depth: -1, moves: 0, verdict: "error", detail: failure, complete: false };
  }

  const { verdict, detail } = judge(puzzle, result);
  return {
    ...base,
    depth: result.depth,
    expected: puzzle.expected,
    moves: result.moves?.length ?? 0,
    verdict,
    detail,
    complete: result.complete,
    states: result.states,
  };
}

function timing(samples: number[]): number | undefined {
  if (samples.length === 0) return undefined;
  const sorted = [...samples].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}
