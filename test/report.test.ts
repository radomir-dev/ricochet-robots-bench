import { describe, expect, it } from "vitest";
import { board } from "./helpers";
import type { RunRecord } from "../src/runner/run";
import { compare, excess, geomean, marker, metricValue } from "../src/runner/rank";
import { leaderboard, pivot } from "../src/runner/summary";
import { grouped } from "../src/runner/grouped";
import { scenarios } from "../src/runner/scenarios";
import { best } from "../src/runner/best";
import { notes, table } from "../src/runner/report";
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

  it("stars every solver level with the best, and only those", () => {
    const rows = [
      record({ solver: "clocked", solveMs: 0.007 }),
      record({ solver: "reported-zero", solveMs: 0 }),
      record({ solver: "behind", solveMs: 5 }),
    ];
    const row = pivot(rows, "solve").split("\n")[2];
    expect(row.match(/★/g)).toHaveLength(2);
    expect(row).toContain("5.0");
    expect(row).not.toMatch(/5\.0 ★/);
  });

  it("says how many robots each board has", () => {
    const rows = [record({ puzzle: "p", tags: { robots: 4, mirrors: false, size: "16x16" }, solveMs: 1 })];
    expect(pivot(rows, "solve").split("\n")[2]).toMatch(/^p\s+4\s+5\s/);
  });
});

describe("table", () => {
  it("carries the robot count beside each answer", () => {
    const lines = table([record({ puzzle: "p", tags: { robots: 4, mirrors: false, size: "16x16" } })]).split("\n");
    expect(lines[0]).toMatch(/^puzzle\s+robots\s+solver/);
    expect(lines[2]).toMatch(/^p\s+4\s+s\s/);
  });
});

describe("leaderboard ties", () => {
  it("counts a first taken alone apart from one shared", () => {
    const rows = [
      record({ puzzle: "a", solver: "lone", solveMs: 1 }),
      record({ puzzle: "a", solver: "other", solveMs: 0.95 }),
      record({ puzzle: "b", solver: "lone", solveMs: 1 }),
      record({ puzzle: "b", solver: "other", solveMs: 5 }),
    ];
    const text = leaderboard(rows, "solve");
    expect(text).toMatch(/lone\s+2\/2\s+2\/2\s+0\s+1\s+1\s/);
    expect(text).toMatch(/other\s+2\/2\s+2\/2\s+0\s+0\s+1\s/);
  });
});

describe("scenarios", () => {
  const tags = (robots: number, mirrors: boolean) => ({ robots, mirrors, size: "16x16" });

  it("normalises each puzzle to its fastest optimal answer", () => {
    const rows = [
      record({ puzzle: "a", solver: "fast", tags: tags(5, false), solveMs: 2 }),
      record({ puzzle: "a", solver: "slow", tags: tags(5, false), solveMs: 20 }),
      record({ puzzle: "b", solver: "fast", tags: tags(5, false), solveMs: 20 }),
      record({ puzzle: "b", solver: "slow", tags: tags(5, false), solveMs: 2 }),
    ];
    const text = scenarios(rows, "solve");
    const [header, , row] = text.split("\n");
    expect(header).toMatch(/fast\s+slow/);
    expect(row).toContain("open · 5 robots · 2 puzzles · 2/2 entered");
    expect(row.match(/3\.2×/g)).toHaveLength(2);
  });

  it("tells a solver that cannot enter apart from one that entered and missed", () => {
    const rows = [
      record({ puzzle: "a", solver: "here", tags: tags(4, false), solveMs: 2 }),
      record({ puzzle: "a", solver: "absent", tags: tags(4, false), verdict: "unsupported", depth: -1, moves: 0 }),
      record({ puzzle: "a", solver: "late", tags: tags(4, false), depth: 6, verdict: "suboptimal", solveMs: 1 }),
    ];
    const [header, , row] = scenarios(rows, "solve").split("\n");
    expect(header).toMatch(/here\s+absent\s+late/);
    expect(row).toContain("2/3 entered");
    expect(row).toMatch(/1\.0×\s+–\s+·/);
  });

  it("does not divide by a clock that reported zero", () => {
    const rows = [
      record({ puzzle: "a", solver: "zero", tags: tags(1, true), solveMs: 0 }),
      record({ puzzle: "a", solver: "tiny", tags: tags(1, true), solveMs: 0.01 }),
      record({ puzzle: "a", solver: "real", tags: tags(1, true), solveMs: 2 }),
    ];
    const [header, , row] = scenarios(rows, "solve").split("\n");
    expect(header).toMatch(/tiny\s+zero\s+real/);
    expect(row).not.toMatch(/Infinity|NaN/);
    expect(row).toMatch(/1\.0×\s+1\.0×\s+40×/);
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

describe("best", () => {
  it("names the winner of each puzzle and every solver level with it", () => {
    const rows = [
      record({ puzzle: "a", solver: "slow", solveMs: 5 }),
      record({ puzzle: "a", solver: "quick", solveMs: 1 }),
      record({ puzzle: "b", solver: "slow", solveMs: 1 }),
      record({ puzzle: "b", solver: "quick", solveMs: 1 }),
      record({ puzzle: "c", solver: "broken", verdict: "illegal", depth: 3 }),
    ];
    const [header, , ...lines] = best(rows, "solve").split("\n");
    expect(header).toMatch(/^puzzle\s+best$/);
    expect(lines[0]).toMatch(/^a\s+quick$/);
    expect(lines[1]).toMatch(/^b\s+quick, slow$/);
    expect(lines[2]).toMatch(/^c\s+-$/);
  });
});
