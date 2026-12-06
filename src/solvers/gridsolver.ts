import { toGrid } from "./convert";
import type { Puzzle } from "../model/puzzle";
import type { Capabilities } from "./capabilities";
import type { SolveOptions, SolveResult, Solver } from "./types";

/**
 * The vendored search solvers all speak the grid model and hand back robot indices, so this is
 * the whole adaptation: convert down, map the moves back up.
 */
export abstract class GridSolver implements Solver {
  abstract readonly name: string;
  readonly version = "0.1.0";
  readonly capabilities: Capabilities = { mirrors: "none" };

  /** Runs the vendored search and returns its depth, moves and whether the depth is a bound. */
  protected abstract search(
    puzzle: ReturnType<typeof toGrid>["puzzle"],
    options: SolveOptions,
  ): Promise<{ moves: { robot: number; dir: "N" | "E" | "S" | "W" }[] | null; optimal: boolean; detail?: string }>;

  async solve(puzzle: Puzzle, options: SolveOptions = {}): Promise<SolveResult> {
    if (puzzle.mirrors.length > 0) {
      return { depth: -1, moves: null, complete: false, unsupported: "this solver predates mirrors and cannot express them" };
    }

    const { puzzle: grid, colours } = toGrid(puzzle);
    const started = performance.now();
    let found: Awaited<ReturnType<GridSolver["search"]>>;
    try {
      found = await this.search(grid, options);
    } catch (error) {
      return { depth: -1, moves: null, complete: false, unsupported: unavailable(this.name, error) };
    }

    const timeMs = performance.now() - started;
    if (!found.moves) return { depth: -1, moves: null, complete: false, timeMs };
    return {
      depth: found.moves.length,
      moves: found.moves.map((move) => ({ robot: colours[move.robot], dir: move.dir })),
      complete: found.optimal,
      timeMs,
    };
  }
}

/** A missing external tool is a scope problem, not a crash: the whole harvest should not die. */
function unavailable(name: string, error: unknown): string {
  const reason = error instanceof Error ? error.message : String(error);
  if (/ENOENT/.test(reason)) return `${name}: the tool it runs is not installed (${reason})`;
  return `${name}: ${reason}`;
}
