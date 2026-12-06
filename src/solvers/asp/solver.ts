import { GridSolver } from "../gridsolver";
import { solveAsp } from "./search";
import type { SolveOptions } from "../types";

/**
 * Answer Set Programming, after Gebser, Obermeier and Schaub's *Ricochet Robots: A Transverse
 * ASP Benchmark*: one fixed horizon per call, raised until clingo finds a plan, so the plan it
 * returns is optimal. The tool is `clingo` on PATH, or whatever `RRB_CLINGO` names
 * (`python3 -m clingo` works for the pip build, which ships no script).
 */
export class AspSolver extends GridSolver {
  readonly name = "clingo-asp";

  protected async search(puzzle: Parameters<typeof solveAsp>[0], options: SolveOptions) {
    const result = await solveAsp(puzzle, { timeoutMs: options.timeLimitMs });
    return { moves: result.moves, optimal: result.optimal, detail: result.detail };
  }
}
