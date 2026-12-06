import { describe, expect, it } from "vitest";
import { loadPuzzles } from "../src/model/load";
import { replay } from "../src/model/referee";
import { loadSolvers } from "../src/solvers/registry";

async function fogleman() {
  const solver = (await loadSolvers("adapters")).get("fogleman");
  if (!solver) throw new Error("fogleman adapter is missing");
  return solver.solver;
}

async function puzzleFrom(dir: string, id: string) {
  const puzzle = (await loadPuzzles(dir)).find((entry) => entry.id === id);
  if (!puzzle) throw new Error(`${dir}/${id}.json is missing`);
  return puzzle;
}

describe("fogleman adapter", () => {
  it("solves a four-robot board and the move list replays", async () => {
    const puzzle = await puzzleFrom("corpus/quad", "open-south-quad");
    const result = await (await fogleman()).solve(puzzle);

    expect(result.depth).toBe(puzzle.expected);
    expect(result.complete).toBe(true);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  }, 120_000);

  it("fits a puzzle smaller than 16 by 16 into the fixed board", async () => {
    const puzzle = await puzzleFrom("corpus", "two-moves");
    const result = await (await fogleman()).solve(puzzle);

    expect(result.depth).toBe(2);
    expect(result.complete).toBe(true);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  }, 120_000);

  it("says so instead of guessing when the puzzle has five robots", async () => {
    const puzzle = await puzzleFrom("corpus", "open-east");
    const result = await (await fogleman()).solve(puzzle);

    expect(result.unsupported).toMatch(/four robots/);
    expect(result.moves).toBeNull();
  }, 120_000);
});
