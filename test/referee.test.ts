import { describe, expect, it } from "vitest";
import { replay } from "../src/model/referee";
import { board } from "./helpers";

const puzzle = board({ width: 5, height: 5, robots: { red: { x: 0, y: 4 } }, target: { robot: "red", cell: { x: 0, y: 0 } } });

describe("replay", () => {
  it("accepts a solution that reaches the target", () => {
    const { robots, verdict } = replay(puzzle, [{ robot: "red", dir: "N" }]);
    expect(verdict.legal).toBe(true);
    expect(robots.red).toEqual({ x: 0, y: 0 });
  });

  it("rejects a path that stops short of the target", () => {
    const { verdict } = replay(puzzle, [{ robot: "red", dir: "E" }]);
    expect(verdict.legal).toBe(false);
    expect(verdict.reason).toMatch(/target cell is not reached/);
  });

  it("rejects a move by a robot that is not on the board", () => {
    const { verdict } = replay(puzzle, [{ robot: "blue", dir: "N" }]);
    expect(verdict.reason).toMatch(/blue is not on the board/);
  });

  it("rejects a move that does not move", () => {
    const { verdict } = replay(puzzle, [{ robot: "red", dir: "S" }]);
    expect(verdict.reason).toMatch(/does not move/);
  });
});
