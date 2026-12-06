import type { Puzzle } from "../model/puzzle";
import { replay } from "../model/referee";
import type { SolveResult } from "../model/solution";
import { puzzleTags, type PuzzleTags } from "../model/tags";
import { incompatibility } from "../solvers/capabilities";
import type { SolveOptions, Solver } from "../solvers/types";

export type Verdict = "legal" | "suboptimal" | "illegal" | "unverified" | "unsupported" | "declined" | "error";

export interface RunRecord {
  puzzle: string;
  solver: string;
  /** -1 when the solver reports that no solution exists. */
  depth: number;
  expected?: number;
  tags: PuzzleTags;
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

const FAILING: ReadonlySet<Verdict> = new Set(["illegal", "error", "suboptimal"]);

/** Whether this verdict is a failure rather than an answer. */
export function failing(verdict: Verdict): boolean {
  return FAILING.has(verdict);
}

/** Whether a run saw something it should not have: an illegal or slow answer, or a crash. */
export function failed(records: RunRecord[]): boolean {
  return records.some((record) => failing(record.verdict));
}

export async function benchmark(puzzles: Puzzle[], solvers: Solver[], options: RunOptions = {}): Promise<RunRecord[]> {
  const records: RunRecord[] = [];
  for (const puzzle of puzzles) {
    for (const solver of solvers) records.push(await measure(puzzle, solver, options));
  }
  return records;
}

export function judge(puzzle: Puzzle, result: SolveResult): { verdict: Verdict; detail: string } {
  if (result.unsupported) return { verdict: "declined", detail: result.unsupported };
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
  if (expected !== undefined) {
    if (result.depth > expected) return { verdict: "suboptimal", detail: `depth ${result.depth}, recorded ${expected}` };
    if (result.depth < expected) return { verdict: "legal", detail: `beats the recorded depth of ${expected}` };
    return { verdict: "legal", detail: "ok" };
  }
  if (!result.complete) return { verdict: "unverified", detail: "path is legal, optimality unproven" };
  return { verdict: "legal", detail: "ok" };
}

async function measure(puzzle: Puzzle, solver: Solver, options: RunOptions): Promise<RunRecord> {
  const base = {
    puzzle: puzzle.id,
    solver: solver.name,
    expected: puzzle.expected,
    tags: puzzleTags(puzzle),
  };
  const outside = incompatibility(solver.capabilities, puzzle);
  if (outside) {
    return {
      ...base,
      wallMs: Number.POSITIVE_INFINITY,
      depth: -1,
      moves: 0,
      verdict: "unsupported",
      detail: `outside its declared scope: ${outside}`,
      complete: false,
    };
  }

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

  const measured = { ...base, wallMs: timing(timings) ?? Number.POSITIVE_INFINITY, solveMs: timing(reported) };
  if (!result) {
    return { ...measured, depth: -1, moves: 0, verdict: "error", detail: failure, complete: false };
  }

  if (result.unsupported) {
    return {
      ...measured,
      depth: -1,
      moves: 0,
      verdict: "declined",
      detail: result.unsupported,
      complete: false,
    };
  }

  const { verdict, detail } = judge(puzzle, result);
  return {
    ...measured,
    depth: result.depth,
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
