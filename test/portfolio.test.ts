import { describe, expect, it } from "vitest";
import { ScenarioPortfolioSolver, scenarioPortfolio } from "../src/solvers/portfolio";
import type { SolveOptions, SolveResult, Solver } from "../src/solvers/types";
import { board } from "./helpers";

function fake(name: string, result: Partial<SolveResult>, delayMs = 0): Solver & { calls: number } {
  const solver = {
    name,
    version: "0.0.0",
    calls: 0,
    async solve(_puzzle: unknown, _options?: SolveOptions): Promise<SolveResult> {
      solver.calls++;
      if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
      return { depth: 3, moves: [], complete: true, states: 1, timeMs: delayMs, ...result };
    },
  };
  return solver;
}

function plan(overrides: Partial<ConstructorParameters<typeof ScenarioPortfolioSolver>[0]> = {}) {
  const five = fake("five", { timeMs: 5 });
  const mirrors = fake("mirrors", { timeMs: 6 });
  const quick = fake("quick", { timeMs: 1 });
  const slow = fake("slow", { timeMs: 9 }, 20);
  const portfolio = new ScenarioPortfolioSolver({ fiveRobots: five, withMirrors: mirrors, fourRobots: [slow, quick], ...overrides });
  return { portfolio, five, mirrors, quick, slow };
}

const fiveRobots = board({
  width: 16,
  height: 16,
  robots: { black: { x: 0, y: 0 }, red: { x: 1, y: 1 }, green: { x: 2, y: 2 }, yellow: { x: 3, y: 3 }, blue: { x: 4, y: 4 } },
  target: { robot: "red", cell: { x: 5, y: 5 } },
});

const fourRobots = board({
  width: 16,
  height: 16,
  robots: { red: { x: 1, y: 1 }, green: { x: 2, y: 2 }, yellow: { x: 3, y: 3 }, blue: { x: 4, y: 4 } },
  target: { robot: "red", cell: { x: 5, y: 5 } },
});

describe("scenario-portfolio", () => {
  it("hands five robots to the one solver that takes both counts and mirrors", async () => {
    const { portfolio, five, mirrors, quick, slow } = plan();
    await portfolio.solve(fiveRobots);

    expect([five.calls, mirrors.calls, quick.calls, slow.calls]).toEqual([1, 0, 0, 0]);
  });

  it("hands four robots with mirrors to the solver that still answers them", async () => {
    const { portfolio, mirrors, quick, slow } = plan();
    const mirrored = { ...fourRobots, mirrors: [{ cell: { x: 9, y: 9 }, lean: "left" as const, robot: null }] };
    await portfolio.solve(mirrored);

    expect([mirrors.calls, quick.calls, slow.calls]).toEqual([1, 0, 0]);
  });

  it("takes the first answer when four robots have no mirrors", async () => {
    const { portfolio, quick, slow } = plan();
    const result = await portfolio.solve(fourRobots);

    expect(result.timeMs).toBe(1);
    expect(quick.calls).toBe(1);
    expect(slow.calls).toBe(1);
  });

  it("does not let a decline win a race a real answer finishes later", async () => {
    const declining = fake("declining", { depth: -1, moves: null, unsupported: "no" }, 0);
    const answering = fake("answering", { timeMs: 4 }, 10);
    const portfolio = new ScenarioPortfolioSolver({ fiveRobots: answering, withMirrors: answering, fourRobots: [declining, answering] });
    const result = await portfolio.solve(fourRobots);

    expect(result.timeMs).toBe(4);
  });

  it("declines only when every member does", async () => {
    const first = fake("first", { depth: -1, moves: null, unsupported: "mine" });
    const second = fake("second", { depth: -1, moves: null, unsupported: "mine too" }, 5);
    const portfolio = new ScenarioPortfolioSolver({ fiveRobots: first, withMirrors: first, fourRobots: [first, second] });
    const result = await portfolio.solve(fourRobots);

    expect(result.unsupported).toBe("mine");
  });

  it("is left out when a member it needs is missing", () => {
    expect(scenarioPortfolio(() => undefined)).toBeUndefined();
  });
});
