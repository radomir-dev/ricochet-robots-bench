import { describe, expect, it } from "vitest";
import { board } from "./helpers";
import type { RunRecord } from "../src/runner/run";
import { compare, excess, geomean, marker, metricValue } from "../src/runner/rank";
import { grouped, leaderboard, pivot } from "../src/runner/summary";
import { notes } from "../src/runner/report";
import { puzzleTags, tagFilter } from "../src/model/tags";
import { supports } from "../src/solvers/capabilities";

function record(overrides: Partial<RunRecord>): RunRecord {
  return {
    puzzle: "p",
    solver: "s",
    depth: 5,
    expected: 5,
    tags: { robots: 5, mirrors: false, size: "16x16" },
    moves: 5,
    verdict: "legal",
    detail: "ok",
    complete: true,
    wallMs: 10,
    solveMs: 10,
    ...overrides,
  };
}

const fourRobots = board({
  width: 16,
  height: 16,
  robots: { red: { x: 0, y: 0 }, yellow: { x: 15, y: 15 }, green: { x: 1, y: 1 }, blue: { x: 2, y: 2 } },
  target: { robot: "red", cell: { x: 3, y: 3 } },
});

describe("ranking", () => {
  it("puts fewer moves ahead of a faster solver", () => {
    const slowOptimal = record({ solver: "slow", depth: 5, solveMs: 184.1 });
    const fastLong = record({ solver: "fast", depth: 7, solveMs: 0.4 });
    expect(compare(slowOptimal, fastLong, "solve")).toBeLessThan(0);
  });

  it("lets time separate solvers that found equally long solutions", () => {
    const slow = record({ solver: "slow", solveMs: 2.3 });
    const fast = record({ solver: "fast", solveMs: 0.6 });
    expect(compare(fast, slow, "solve")).toBeLessThan(0);
  });

  it("counts only moves beyond the recorded depth", () => {
    expect(excess(record({ depth: 5 }))).toBe(0);
    expect(excess(record({ depth: 7 }))).toBe(2);
    expect(excess(record({ depth: 7, verdict: "illegal" }))).toBeUndefined();
  });

  it("marks each verdict differently", () => {
    expect(marker(record({}))).toBe("✓");
    expect(marker(record({ depth: 7, verdict: "suboptimal" }))).toBe("+2");
    expect(marker(record({ verge: "x", verdict: "unverified" } as Partial<RunRecord>))).toBe("⏱");
    expect(marker(record({ verdict: "unsupported" }))).toBe("–");
    expect(marker(record({ verdict: "declined" }))).toBe("–");
  });

  it("has no time for a solver that declined", () => {
    expect(metricValue(record({ verdict: "declined" }), "solve")).toBeUndefined();
  });

  it("averages ratios geometrically so one slow puzzle cannot hide the rest", () => {
    expect(geomean([1, 4])).toBeCloseTo(2);
  });
});

describe("pivot", () => {
  it("stars the solver with the shortest answer, not the fastest one", () => {
    const rows = [
      record({ solver: "greedy", depth: 7, verdict: "suboptimal", solveMs: 0.4 }),
      record({ solver: "exact", depth: 5, solveMs: 2.3 }),
    ];
    const text = pivot(rows, "solve");
    expect(text).toMatch(/✓ 2\.3 ★/);
    expect(text).toMatch(/\+2 0\.4/);
  });
});

describe("buckets", () => {
  it("leaves out a solver that cannot enter the bucket", () => {
    const rows = [
      record({ puzzle: "a", solver: "fogleman", tags: { robots: 4, mirrors: false, size: "16x16" } }),
      record({ puzzle: "a", solver: "naive", tags: { robots: 4, mirrors: false, size: "16x16" } }),
      record({
        puzzle: "a",
        solver: "kevincox",
        verdict: "unsupported",
        depth: -1,
        tags: { robots: 4, mirrors: false, size: "16x16" },
      }),
    ];
    const text = grouped(rows, "solve", ["robots"]);
    expect(text).toContain("robots = 4");
    expect(text).toContain("fogleman");
    expect(text).not.toContain("kevincox");
  });

  it("counts puzzles per bucket and calls a small one provisional", () => {
    const rows = [record({ puzzle: "a", solver: "one", tags: { robots: 4, mirrors: false, size: "16x16" } })];
    expect(grouped(rows, "solve", ["robots"])).toContain("robots = 4 · 1 puzzle");
    expect(grouped(rows, "solve", ["robots"])).toContain("provisional");
  });

  it("leaves out a solver that declined rather than answered", () => {
    const rows = [
      record({ puzzle: "a", solver: "answered", tags: { robots: 4, mirrors: false, size: "16x16" } }),
      record({
        puzzle: "a",
        solver: "skipped",
        verdict: "declined",
        detail: "no room to park a spare robot",
        depth: -1,
        moves: 0,
        tags: { robots: 4, mirrors: false, size: "16x16" },
      }),
    ];
    const text = grouped(rows, "solve", ["robots"]);
    expect(text).toContain("answered");
    expect(text).not.toContain("skipped");
    expect(notes(rows)).toContain("a / skipped: declined — no room to park a spare robot");
  });

  it("sorts the leaderboard by legality, then excess, then time", () => {
    const rows = [
      record({ puzzle: "a", solver: "fast-wrong", depth: 8 }),
      record({ puzzle: "a", solver: "slow-right", solveMs: 900 }),
      record({ puzzle: "a", solver: "broken", verdict: "illegal", depth: 0 }),
    ];
    const lines = leaderboard(rows, "solve").split("\n");
    expect(lines[2]).toContain("slow-right");
    expect(lines[3]).toContain("fast-wrong");
    expect(lines[4]).toContain("broken");
  });
});

describe("tags and capabilities", () => {
  it("reads the tags off the board", () => {
    expect(puzzleTags(fourRobots)).toMatchObject({ robots: 4, mirrors: false, size: "16x16" });
  });

  it("filters by tag on the command line", () => {
    expect(tagFilter("robots=4")(fourRobots)).toBe(true);
    expect(tagFilter("robots=5,mirrors=true")(fourRobots)).toBe(false);
  });

  it("skips puzzles outside a solver's declared scope", () => {
    expect(supports({ robots: [4], mirrors: "none" }, fourRobots)).toBe(true);
    expect(supports({ robots: [5] }, fourRobots)).toBe(false);
    expect(supports(undefined, fourRobots)).toBe(true);
  });
});
