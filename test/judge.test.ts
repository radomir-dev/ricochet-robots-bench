import { describe, expect, it } from "vitest";
import { judge } from "../src/runner/run";
import type { Puzzle } from "../src/model/puzzle";
import { board } from "./helpers";

const solved = {
  depth: 2,
  moves: [
    { robot: "red" as const, dir: "E" as const },
    { robot: "red" as const, dir: "S" as const },
  ],
  complete: true,
};

function puzzle(expected?: number): Puzzle {
  const base = board({
    width: 6,
    height: 6,
    robots: { red: { x: 0, y: 0 }, blue: { x: 2, y: 2 } },
    target: { robot: "red", cell: { x: 5, y: 5 } },
  });
  return expected === undefined ? base : { ...base, expected };
}

describe("judge", () => {
  it("accepts a depth that matches the recorded one", () => {
    expect(judge(puzzle(2), solved).verdict).toBe("legal");
  });

  it("flags a solution longer than the recorded one", () => {
    expect(judge(puzzle(1), solved)).toMatchObject({ verdict: "suboptimal", detail: "depth 2, recorded 1" });
  });

  it("reports a solution that beats the recorded depth", () => {
    expect(judge(puzzle(3), solved)).toMatchObject({ verdict: "legal", detail: "beats the recorded depth of 3" });
  });

  it("accepts an answer at the recorded depth even when the solver stopped early", () => {
    expect(judge(puzzle(2), { ...solved, complete: false })).toEqual({ verdict: "legal", detail: "ok" });
  });

  it("keeps the optimality unproven when no depth is recorded", () => {
    expect(judge(puzzle(), { ...solved, complete: false })).toMatchObject({
      verdict: "unverified",
      detail: "path is legal, optimality unproven",
    });
  });

  it("still replays the moves when no depth is recorded", () => {
    expect(judge(puzzle(), solved).verdict).toBe("legal");
  });

  it("takes an out-of-scope puzzle as a result, not a failure", () => {
    const verdict = judge(puzzle(2), { depth: -1, moves: null, complete: false, unsupported: "five robots" });
    expect(verdict).toEqual({ verdict: "declined", detail: "five robots" });
  });
});
