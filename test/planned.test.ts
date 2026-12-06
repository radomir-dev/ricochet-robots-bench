import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { loadPuzzles } from "../src/model/load";
import { replay } from "../src/model/referee";
import { loadSolvers } from "../src/solvers/registry";

const CLINGO = process.env.RRB_CLINGO ?? "clingo";
const PLANNER = process.env.RRB_PDDL_PLANNER ?? "fast-downward.py";

function onPath(command: string, probe: string): boolean {
  const [binary, ...args] = command.split(/\s+/);
  return spawnSync(binary, [...args, probe], { timeout: 30_000 }).status === 0;
}

const haveClingo = onPath(CLINGO, "--version");
const havePlanner = onPath(PLANNER, "--help");

async function solver(name: string) {
  const found = (await loadSolvers("adapters")).get(name);
  if (!found) throw new Error(`${name} is missing`);
  return found.solver;
}

async function puzzleFrom(dir: string, id: string) {
  const puzzle = (await loadPuzzles(dir)).find((entry) => entry.id === id);
  if (!puzzle) throw new Error(`${dir}/${id}.json is missing`);
  return puzzle;
}

describe.runIf(haveClingo)("clingo-asp", () => {
  it("finds the optimal plan for a four-robot board", async () => {
    const puzzle = await puzzleFrom("corpus/quad", "open-east-quad");
    const result = await (await solver("clingo-asp")).solve(puzzle, { timeLimitMs: 120_000 });

    expect(result.depth).toBe(puzzle.expected);
    expect(result.complete).toBe(true);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  }, 240_000);
});

describe.runIf(havePlanner)("pddl-fd", () => {
  it("finds the optimal plan for a four-robot board", async () => {
    const puzzle = await puzzleFrom("corpus/quad", "open-south-quad");
    const result = await (await solver("pddl-fd")).solve(puzzle, { timeLimitMs: 120_000 });

    expect(result.depth).toBe(puzzle.expected);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  }, 240_000);
});

describe("the planned solvers' scope", () => {
  it("declines a mirrored board without starting a tool", async () => {
    const puzzle = await puzzleFrom("corpus", "mirror-tangle");
    for (const name of ["clingo-asp", "pddl-fd"]) {
      const result = await (await solver(name)).solve(puzzle);
      expect(result.unsupported).toMatch(/mirrors/);
    }
  }, 30_000);
});
