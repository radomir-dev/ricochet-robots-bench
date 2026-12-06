import { describe, expect, it } from "vitest";
import { loadPuzzles } from "../src/model/load";
import { replay } from "../src/model/referee";
import { isSolved } from "../src/model/rules";
import { SubgoalSolver } from "../src/solvers/subgoals";

async function puzzle(id: string) {
  const found = (await loadPuzzles("corpus")).find((entry) => entry.id === id);
  if (!found) throw new Error(`corpus/${id}.json is missing`);
  return found;
}

describe("subgoal decomposition", () => {
  it("plans a helper into place and reaches the goal", async () => {
    const board = await puzzle("open-south");
    const result = await new SubgoalSolver().solve(board);

    expect(result.depth).toBe(board.expected);
    expect(result.moves?.length).toBe(result.depth);
    expect(replay(board, result.moves ?? []).verdict.legal).toBe(true);
  }, 60_000);

  it("gets there with a handful of subgoals where the baseline visits thousands of states", async () => {
    const board = await puzzle("open-east");
    const result = await new SubgoalSolver().solve(board);

    expect(result.depth).toBe(board.expected);
    expect(result.states).toBeLessThan(20);
  }, 60_000);

  it("says a board is solved only when the target robot really is there", async () => {
    const board = await puzzle("two-moves");
    const result = await new SubgoalSolver().solve(board);

    const robots = replay(board, result.moves ?? []).robots;
    expect(isSolved(board, robots)).toBe(true);
  }, 60_000);

  it("admits that the depth it found is not proven optimal", async () => {
    const result = await new SubgoalSolver().solve(await puzzle("open-south"));
    expect(result.complete).toBe(false);
  }, 60_000);

  it("declares that it cannot do mirrors", () => {
    expect(new SubgoalSolver().capabilities).toMatchObject({ mirrors: "none" });
  });
});
