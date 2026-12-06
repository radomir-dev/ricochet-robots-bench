import { describe, expect, it } from "vitest";
import { loadPuzzles } from "../src/model/load";
import { replay } from "../src/model/referee";
import { loadSolvers } from "../src/solvers/registry";

async function kwazinator() {
  const solver = (await loadSolvers("adapters")).get("kwazinator");
  if (!solver) throw new Error("kwazinator adapter is missing");
  return solver.solver;
}

async function puzzleFrom(dir: string, id: string) {
  const puzzle = (await loadPuzzles(dir)).find((entry) => entry.id === id);
  if (!puzzle) throw new Error(`${dir}/${id}.json is missing`);
  return puzzle;
}

describe("kwazinator adapter", () => {
  it("solves a four-robot board and the move list replays", async () => {
    const puzzle = await puzzleFrom("corpus/quad", "open-east-quad");
    const result = await (await kwazinator()).solve(puzzle);

    expect(result.depth).toBe(puzzle.expected);
    expect(result.complete).toBe(true);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  }, 120_000);

  it("fits a puzzle smaller than 16 by 16 into the fixed board", async () => {
    const puzzle = await puzzleFrom("corpus", "two-moves");
    const result = await (await kwazinator()).solve(puzzle);

    expect(result.depth).toBe(2);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  }, 120_000);

  it("says so instead of guessing when the puzzle has mirrors", async () => {
    const puzzle = await puzzleFrom("corpus/quad", "mirror-scatter-quad");
    const result = await (await kwazinator()).solve(puzzle);

    expect(result.unsupported).toMatch(/mirrors/);
    expect(result.moves).toBeNull();
  }, 120_000);

  it("gives up at the time limit instead of searching a sealed target forever", async () => {
    const base = await puzzleFrom("corpus/quad", "open-north-quad");
    const { x, y } = base.target.cell;
    const puzzle = {
      ...base,
      hWalls: base.hWalls.map((row, index) => (index === y || index === y + 1 ? row | (1 << x) : row)),
      vWalls: base.vWalls.map((column, index) => (index === x || index === x + 1 ? column | (1 << y) : column)),
    };

    const result = await (await kwazinator()).solve(puzzle, { timeLimitMs: 1_000 });

    expect(result.depth).toBe(-1);
    expect(result.complete).toBe(false);
  }, 120_000);
});
