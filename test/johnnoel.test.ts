import { describe, expect, it } from "vitest";
import { loadPuzzles } from "../src/model/load";
import { replay } from "../src/model/referee";
import { JohnnoelSolver } from "../src/solvers/johnnoel/solver";

async function puzzle(id: string) {
  const found = (await loadPuzzles("corpus")).find((entry) => entry.id === id);
  if (!found) throw new Error(`corpus/${id}.json is missing`);
  return found;
}

describe("johnnoel solver", () => {
  it("solves a mirror-free board with a replayable move list", async () => {
    const board = await puzzle("open-south");
    const result = await new JohnnoelSolver().solve(board);

    expect(result.depth).toBe(board.expected);
    expect(replay(board, result.moves ?? []).verdict.legal).toBe(true);
  }, 60_000);

  it("admits that its depth is unproven, because it never revisits a state", async () => {
    const result = await new JohnnoelSolver().solve(await puzzle("open-south"));
    expect(result.complete).toBe(false);
  }, 60_000);

  it("declares that it cannot do mirrors, so it is never asked to", () => {
    expect(new JohnnoelSolver().capabilities).toMatchObject({ mirrors: "none" });
  });
});
