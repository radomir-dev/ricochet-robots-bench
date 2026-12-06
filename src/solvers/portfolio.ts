import type { Puzzle } from "../model/puzzle";
import type { Capabilities } from "./capabilities";
import type { SolveOptions, SolveResult, Solver } from "./types";

export interface Plan {
  /** Five robots, mirrors or not: one solver has both, and wins both. */
  fiveRobots: Solver;
  /** Fewer robots with mirrors: whatever still answers them. */
  withMirrors: Solver;
  /** Fewer robots, no mirrors: several are close, so they are raced. */
  fourRobots: Solver[];
}

/**
 * A static per-scenario selector: the board decides which solver runs, not a model.
 *
 * With fewer robots and no mirrors the members are raced instead of chosen, which is a
 * parallel portfolio — the first usable answer wins, and the losers are left to finish.
 */
export class ScenarioPortfolioSolver implements Solver {
  readonly name = "scenario-portfolio";
  readonly version = "0.1.0";
  readonly capabilities = { robots: { max: 5 }, mirrors: "any", maxSize: "16x16" } satisfies Capabilities;
  private readonly plan: Plan;

  constructor(plan: Plan) {
    this.plan = plan;
  }

  solve(puzzle: Puzzle, options: SolveOptions = {}): Promise<SolveResult> {
    if (count(puzzle) >= 5) return this.plan.fiveRobots.solve(puzzle, options);
    if (puzzle.mirrors.length > 0) return this.plan.withMirrors.solve(puzzle, options);
    return firstAnswer(this.plan.fourRobots, puzzle, options);
  }
}

export function scenarioPortfolio(lookup: (name: string) => Solver | undefined): ScenarioPortfolioSolver | undefined {
  const five = lookup("kevincox-wasm");
  const mirrors = lookup("naive-bfs");
  const four = [lookup("fogleman"), lookup("lireer")].filter((solver): solver is Solver => solver !== undefined);
  if (!five || !mirrors || four.length === 0) return undefined;
  return new ScenarioPortfolioSolver({ fiveRobots: five, withMirrors: mirrors, fourRobots: four });
}

function count(puzzle: Puzzle): number {
  return Object.keys(puzzle.robots).length;
}

/** The earliest answer that is a solution; a decline only wins when nothing else answers. */
function firstAnswer(members: Solver[], puzzle: Puzzle, options: SolveOptions): Promise<SolveResult> {
  return new Promise((resolve, reject) => {
    const failures: Error[] = [];
    let declined: SolveResult | undefined;
    let finished = 0;
    let settled = false;

    for (const member of members) {
      member.solve(puzzle, options).then(
        (result) => {
          if (settled) return;
          if (usable(result)) {
            settled = true;
            resolve(result);
            return;
          }
          declined ??= result;
          done();
        },
        (error: Error) => {
          failures.push(error);
          done();
        },
      );
    }

    function done(): void {
      finished++;
      if (finished < members.length || settled) return;
      settled = true;
      if (declined) resolve(declined);
      else reject(failures[0]);
    }
  });
}

function usable(result: SolveResult): boolean {
  return result.unsupported === undefined && result.depth >= 0;
}
