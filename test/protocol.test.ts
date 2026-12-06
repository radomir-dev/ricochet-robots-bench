import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadSolvers } from "../src/solvers/registry";
import { SubprocessSolver } from "../src/solvers/subprocess";
import { board } from "./helpers";

const adapters = "test/fixtures/adapters";
const puzzle = board({ width: 3, height: 3, robots: { red: { x: 0, y: 0 } }, target: { robot: "red", cell: { x: 1, y: 1 } } });

describe("adapter protocol", () => {
  it("discovers and runs an adapter from a manifest", async () => {
    const solvers = await loadSolvers(adapters);
    const echo = solvers.get("fixture-echo");
    expect(echo?.solver.version).toBe("0.0.1");

    const result = await echo!.solver.solve(puzzle);
    expect(result.depth).toBe(0);
    expect(result.moves).toEqual([]);
    expect(result.complete).toBe(true);
  });

  it("loads an in-process adapter from a module", async () => {
    const solvers = await loadSolvers(adapters);
    const module = solvers.get("fixture-module");
    expect(module?.solver.capabilities).toEqual({
      robots: { max: 1 },
      colors: ["red"],
      mirrors: "none",
      maxSize: "3x3",
      anyTarget: false,
    });

    const result = await module!.solver.solve(puzzle);
    expect(result.depth).toBe(0);
    expect(result.complete).toBe(true);
  });

  it("rejects a manifest that is both a command and a module", async () => {
    await expect(loadSolvers("test/fixtures/bad-adapters")).rejects.toThrow(/exactly one of command/);
  });

  it("reports malformed output together with the adapter's stderr", async () => {
    const solvers = await loadSolvers(adapters);
    await expect(solvers.get("fixture-garbage")!.solver.solve(puzzle)).rejects.toThrow(
      /not JSON[\s\S]*adapter is confused/,
    );
  });

  it("kills an adapter that never answers", async () => {
    const hang = new SubprocessSolver(
      { name: "fixture-hang", version: "0.0.1", command: ["node", "index.mjs"], capabilities: {}, dir: resolve(adapters, "hang") },
      100,
    );
    await expect(hang.solve(puzzle)).rejects.toThrow(/no answer within 100 ms/);
  });
});
