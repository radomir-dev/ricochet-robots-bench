import { describe, expect, it } from "vitest";
import { replay } from "../src/model/referee";
import { NaiveBfsSolver } from "../src/solvers/naive";
import { board } from "./helpers";

const solver = new NaiveBfsSolver();

describe("NaiveBfsSolver", () => {
  it("finds an optimal two-move solution", async () => {
    const puzzle = board({
      width: 6,
      height: 6,
      robots: { red: { x: 0, y: 0 }, blue: { x: 2, y: 2 } },
      target: { robot: "red", cell: { x: 5, y: 5 } },
    });
    const result = await solver.solve(puzzle);

    expect(result.depth).toBe(2);
    expect(result.complete).toBe(true);
    expect(replay(puzzle, result.moves ?? []).verdict.legal).toBe(true);
  });

  it("reports depth zero when the robot already stands on the target", async () => {
    const puzzle = board({ width: 4, height: 4, robots: { red: { x: 1, y: 1 } }, target: { robot: "red", cell: { x: 1, y: 1 } } });
    const result = await solver.solve(puzzle);

    expect(result.depth).toBe(0);
    expect(result.moves).toEqual([]);
  });

  it("proves that a boxed-in robot cannot reach the target", async () => {
    const puzzle = board({
      width: 3,
      height: 3,
      robots: { red: { x: 0, y: 0 } },
      target: { robot: "red", cell: { x: 2, y: 2 } },
      hWalls: [0x07, 0x01, 0x00, 0x07],
      vWalls: [0x07, 0x01, 0x00, 0x07],
    });
    const result = await solver.solve(puzzle);

    expect(result.depth).toBe(-1);
    expect(result.moves).toBeNull();
    expect(result.complete).toBe(true);
  });

  it("admits when the state limit cut the search short", async () => {
    const puzzle = board({
      width: 6,
      height: 6,
      robots: { red: { x: 0, y: 0 }, blue: { x: 2, y: 2 } },
      target: { robot: "red", cell: { x: 5, y: 5 } },
    });
    const result = await solver.solve(puzzle, { maxStates: 1 });

    expect(result.complete).toBe(false);
    expect(result.depth).toBe(-1);
  });
});
