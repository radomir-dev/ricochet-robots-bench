import { describe, expect, it } from "vitest";
import { loadPuzzles } from "../src/model/load";
import { replay } from "../src/model/referee";
import { loadSolvers } from "../src/solvers/registry";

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

describe("srd", () => {
  it("answers a four-robot board and the move list replays", async () => {
    const puzzle = await puzzleFrom("corpus/quad", "open-east-quad");
    const result = await (await solver("srd")).solve(puzzle, { timeLimitMs: 30_000 });

    expect(result.depth).toBe(puzzle.expected);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  }, 60_000);

  it("reaches the target on half a board's worth of robots", async () => {
    const puzzle = await puzzleFrom("corpus", "two-moves");
    const result = await (await solver("srd-fast")).solve(puzzle, { timeLimitMs: 30_000 });

    expect(result.depth).toBe(2);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  }, 60_000);

  it("says so instead of guessing when the puzzle has mirrors", async () => {
    const puzzle = await puzzleFrom("corpus", "mirror-tangle");
    const result = await (await solver("srd")).solve(puzzle);

    expect(result.unsupported).toMatch(/mirrors/);
    expect(result.moves).toBeNull();
  }, 60_000);
});
