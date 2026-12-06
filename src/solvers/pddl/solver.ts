import { GridSolver } from "../gridsolver";
import { solvePddl } from "./search";
import type { SolveOptions } from "../types";

/**
 * The same board as a PDDL problem, planned by Fast Downward: a slide is a free `step` and a
 * paid `start-move`, so the plan cost is the number of moves. The default search is A* with the
 * CEGAR heuristic, which is optimal; `RRB_PDDL_PLANNER` points at the driver when it is not on
 * PATH (`python3 .../fast-downward.py`).
 */
export class PddlSolver extends GridSolver {
  readonly name = "pddl-fd";

  protected async search(puzzle: Parameters<typeof solvePddl>[0], options: SolveOptions) {
    const result = await solvePddl(puzzle, { timeoutMs: options.timeLimitMs });
    return { moves: result.moves, optimal: result.optimal, detail: result.detail };
  }
}
