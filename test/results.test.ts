import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadRun, saveRun, type SolverSummary } from "../src/runner/results";
import type { RunRecord } from "../src/runner/run";

const solvers: SolverSummary[] = [{ name: "naive-bfs", version: "0.1.0", origin: "builtin" }];

function record(overrides: Partial<RunRecord> = {}): RunRecord {
  return {
    puzzle: "open-east",
    solver: "naive-bfs",
    depth: 5,
    expected: 5,
    tags: { robots: 5, mirrors: false, size: "16x16", depth: 5 },
    moves: 5,
    verdict: "legal",
    detail: "ok",
    complete: true,
    states: 25766,
    wallMs: 184.2,
    solveMs: 184.2,
    ...overrides,
  };
}

let cwd: string;
let scratch: string;

beforeEach(() => {
  cwd = process.cwd();
  scratch = mkdtempSync(join(tmpdir(), "rrb-results-"));
  process.chdir(scratch);
});

afterEach(() => {
  process.chdir(cwd);
  rmSync(scratch, { recursive: true, force: true });
});

describe("saved results", () => {
  it("round-trips the records and the run they came from", () => {
    const saved = saveRun([record()], { repeat: 3, timeLimitMs: 5000 }, solvers);
    const loaded = loadRun(saved.path);

    expect(loaded.records).toEqual([record()]);
    expect(loaded.meta.options.repeat).toBe(3);
    expect(loaded.meta.solvers[0].name).toBe("naive-bfs");
    expect(loaded.meta.environment.cores).toBeGreaterThan(0);
  });

  it("points latest.json at the newest run", () => {
    const first = saveRun([record({ puzzle: "one" })], {}, solvers);
    const second = saveRun([record({ puzzle: "two" })], {}, solvers);

    expect(loadRun("latest").path).toBe(second.path);
    expect(loadRun("latest").records[0].puzzle).toBe("two");
    expect(first.path).not.toBe(second.path);
  });

  it("refuses a run written by a newer schema", () => {
    const saved = saveRun([record()], {}, solvers);
    writeNewer(saved.path);
    expect(() => loadRun(saved.path)).toThrow(/newer version/);
  });

  it("says to run the benchmark when nothing is saved yet", () => {
    expect(() => loadRun("latest")).toThrow(/rrb harvest/);
  });
});

function writeNewer(path: string): void {
  const raw = JSON.parse(readFileSync(path, "utf8"));
  raw.meta.schemaVersion = 999;
  writeFileSync(path, JSON.stringify(raw));
}
