import { describe, expect, it } from "vitest";
import { loadPuzzles } from "../src/model/load";
import { replay } from "../src/model/referee";
import { loadSolvers } from "../src/solvers/registry";

async function solver(name: string) {
  const entry = (await loadSolvers("adapters")).get(name);
  if (!entry) throw new Error(`${name} adapter is missing`);
  return entry.solver;
}

async function puzzleFrom(dir: string, id: string) {
  const puzzle = (await loadPuzzles(dir)).find((entry) => entry.id === id);
  if (!puzzle) throw new Error(`${dir}/${id}.json is missing`);
  return puzzle;
}

describe("driftingdroids adapter", () => {
  it("solves a five-robot board and agrees with kevincox", async () => {
    const puzzle = await puzzleFrom("corpus", "open-east");
    const [driftingdroids, kevincox] = await Promise.all([solver("driftingdroids"), solver("kevincox-wasm")]);
    const [result, other] = await Promise.all([driftingdroids.solve(puzzle), kevincox.solve(puzzle)]);

    expect(result.depth).toBe(puzzle.expected);
    expect(result.depth).toBe(other.depth);
    expect(result.complete).toBe(true);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  }, 180_000);

  it("solves a four-robot board and the move list replays", async () => {
    const puzzle = await puzzleFrom("corpus/quad", "open-north-quad");
    const result = await (await solver("driftingdroids")).solve(puzzle);

    expect(result.depth).toBe(puzzle.expected);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  }, 120_000);

  it("answers a board the goal is one straight slide away from", async () => {
    const puzzle = await puzzleFrom("corpus", "one-move");
    const result = await (await solver("driftingdroids")).solve(puzzle);

    expect(result.depth).toBe(1);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  }, 120_000);

  it("says so instead of guessing when the puzzle has mirrors", async () => {
    const puzzle = await puzzleFrom("corpus", "mirror-tangle");
    const result = await (await solver("driftingdroids")).solve(puzzle);

    expect(result.unsupported).toMatch(/mirrors/);
    expect(result.moves).toBeNull();
  }, 120_000);
});
