import { describe, expect, it } from "vitest";
import { benchmark } from "../src/runner/run";
import type { Solver } from "../src/solvers/types";
import { board } from "./helpers";

const four = board({
  width: 6,
  height: 6,
  robots: { red: { x: 0, y: 0 }, green: { x: 1, y: 0 }, yellow: { x: 2, y: 0 }, blue: { x: 3, y: 0 } },
  target: { robot: "red", cell: { x: 5, y: 5 } },
});

const five = board({
  width: 6,
  height: 6,
  robots: {
    red: { x: 0, y: 0 },
    green: { x: 1, y: 0 },
    yellow: { x: 2, y: 0 },
    blue: { x: 3, y: 0 },
    black: { x: 4, y: 0 },
  },
  target: { robot: "red", cell: { x: 5, y: 5 } },
});

describe("benchmark scope", () => {
  it("never asks a solver about a puzzle outside its declared scope", async () => {
    let calls = 0;
    const solver: Solver = {
      name: "four-only",
      version: "0",
      capabilities: { robots: [4] },
      async solve() {
        calls++;
        return { depth: -1, moves: null, complete: true };
      },
    };

    const [record] = await benchmark([five], [solver], { repeat: 1 });
    expect(calls).toBe(0);
    expect(record.verdict).toBe("unsupported");
    expect(record.detail).toBe("outside its declared scope: 5 robots, but this solver accepts 4 robots");
  });

  it("records a runtime decline as declined rather than as an error", async () => {
    const solver: Solver = {
      name: "declining",
      version: "0",
      capabilities: { robots: { max: 4 } },
      async solve() {
        return { depth: -1, moves: null, complete: false, unsupported: "no room to park a spare robot" };
      },
    };

    const [record] = await benchmark([four], [solver], { repeat: 1 });
    expect(record.verdict).toBe("declined");
    expect(record.detail).toBe("no room to park a spare robot");
  });

  it("still reports a crash as an error", async () => {
    const solver: Solver = {
      name: "broken",
      version: "0",
      async solve() {
        throw new Error("the wheels came off");
      },
    };

    const [record] = await benchmark([four], [solver], { repeat: 1 });
    expect(record.verdict).toBe("error");
    expect(record.detail).toBe("the wheels came off");
  });
});
