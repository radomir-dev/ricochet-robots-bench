import { describe, expect, it } from "vitest";
import { loadPuzzles } from "../src/model/load";
import { replay } from "../src/model/referee";
import { loadSolvers } from "../src/solvers/registry";

async function kevincox() {
  const solver = (await loadSolvers("adapters")).get("kevincox-wasm");
  if (!solver) throw new Error("kevincox-wasm adapter is missing");
  return solver.solver;
}

describe("kevincox-wasm adapter", () => {
  it("solves a photographed board and the move list replays", async () => {
    const [puzzle] = await loadPuzzles("corpus/hard");
    const result = await (await kevincox()).solve(puzzle);

    expect(result.depth).toBe(puzzle.expected);
    expect(result.complete).toBe(true);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  }, 60_000);

  it("fits a puzzle smaller than 16 by 16 into the fixed board", async () => {
    const puzzle = (await loadPuzzles("corpus")).find((entry) => entry.id === "two-moves");
    if (!puzzle) throw new Error("corpus/two-moves.json is missing");

    const result = await (await kevincox()).solve(puzzle);
    expect(result.depth).toBe(2);
    expect(result.complete).toBe(true);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  }, 60_000);

  it("declines a full-size board with no room to park the spare robots", async () => {
    const puzzle = (await loadPuzzles("corpus/quad")).find((entry) => entry.id === "open-east-quad");
    if (!puzzle) throw new Error("corpus/quad/open-east-quad.json is missing");

    const result = await (await kevincox()).solve(puzzle);
    expect(result.unsupported).toMatch(/park/);
  }, 60_000);
});
