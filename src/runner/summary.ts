import {
  excess,
  geomean,
  isLegal,
  isOptimal,
  marker,
  median,
  metricValue,
  tierBests,
  winners,
  type Metric,
} from "./rank";
import { WORTH_SHOWING, formatRatio } from "./format";
import { tagValue, type TagKey } from "../model/tags";
import type { RunRecord } from "./run";

const ENOUGH_PUZZLES = 10;

/**
 * Puzzles down the page, solvers across it, one number per cell: the view that keeps working
 * as solvers are added, because a new solver costs a column rather than a block of rows.
 */
export function pivot(records: RunRecord[], metric: Metric): string {
  const solvers = [...new Set(records.map((record) => record.solver))];
  const puzzles = groupByPuzzle(records);
  const stars = winners(records, metric);

  const rows = [...puzzles.entries()]
    .sort(([leftId, left], [rightId, right]) => depthOf(left) - depthOf(right) || leftId.localeCompare(rightId))
    .map(([id, list]) => {
      const bests = tierBests(list, metric);
      return {
        id,
        robots: list[0].tags.robots,
        depth: depthOf(list),
        cells: solvers.map((solver) => {
          const record = list.find((entry) => entry.solver === solver);
          return record ? cell(record, bests, stars.get(id)?.includes(record) ?? false, metric) : "–";
        }),
      };
    });

  const puzzleHeader = "puzzle";
  const robotsHeader = "robots";
  const depthHeader = "opt";
  const puzzleWidth = Math.max(puzzleHeader.length, ...rows.map((row) => row.id.length));
  const robotsWidth = Math.max(robotsHeader.length, ...rows.map((row) => String(row.robots).length));
  const depthWidth = Math.max(depthHeader.length, ...rows.map((row) => String(row.depth).length));
  const widths = solvers.map((solver, column) =>
    Math.max(solver.length, ...rows.map((row) => row.cells[column].length)),
  );

  const line = (left: string, robots: string, depth: string, cells: string[]) =>
    [
      left.padEnd(puzzleWidth),
      robots.padStart(robotsWidth),
      depth.padStart(depthWidth),
      ...cells.map((value, index) => value.padEnd(widths[index])),
    ]
      .join("  ")
      .trimEnd();

  return [
    line(puzzleHeader, robotsHeader, depthHeader, solvers),
    line(
      "-".repeat(puzzleHeader.length),
      "-".repeat(robotsHeader.length),
      "-".repeat(depthHeader.length),
      solvers.map((solver) => "-".repeat(solver.length)),
    ),
    ...rows.map((row) =>
      line(row.id, String(row.robots), row.depth === Number.POSITIVE_INFINITY ? "-" : String(row.depth), row.cells),
    ),
  ].join("\n");
}

/** One row per solver: the headline, and the only view where solvers are directly comparable. */
export function leaderboard(records: RunRecord[], metric: Metric): string {
  const stars = winners(records, metric);
  const solvers = [...new Set(records.map((record) => record.solver))];

  const rows = solvers.map((solver) => {
    const own = records.filter((record) => record.solver === solver);
    const attempted = own.filter((record) => record.verdict !== "unsupported" && record.verdict !== "declined");
    const legal = attempted.filter(isLegal);
    const optimal = attempted.filter(isOptimal);
    const total = attempted.length;
    const excessMoves = legal.reduce((sum, record) => sum + (excess(record) ?? 0), 0);
    const wins = own.filter((record) => standing(stars.get(record.puzzle), record) === "solo").length;
    const ties = own.filter((record) => standing(stars.get(record.puzzle), record) === "tie").length;
    const times = optimal.map((record) => metricValue(record, metric)).filter((value): value is number => value !== undefined);
    const setup = own
      .filter((record) => record.solveMs !== undefined && Number.isFinite(record.wallMs))
      .map((record) => record.wallMs - (record.solveMs as number));

    return {
      solver,
      legal: total === 0 ? "-" : `${legal.length}/${total}`,
      legalCount: legal.length,
      optimal: total === 0 ? "-" : `${optimal.length}/${total}`,
      excess: excessMoves,
      wins,
      ties,
      time: geomean(times),
      setup: median(setup),
    };
  });

  rows.sort(
    (left, right) =>
      right.legalCount - left.legalCount ||
      left.excess - right.excess ||
      (left.time ?? Number.POSITIVE_INFINITY) - (right.time ?? Number.POSITIVE_INFINITY) ||
      left.solver.localeCompare(right.solver),
  );

  const headers = ["solver", "legal", "optimal", "excess", "wins", "ties", "geomean", "setup"];
  const body = rows.map((row) => [
    row.solver,
    row.legal,
    row.optimal,
    String(row.excess),
    String(row.wins),
    String(row.ties),
    row.time === undefined ? "-" : `${row.time.toFixed(1)} ms`,
    row.setup === undefined ? "-" : `${row.setup.toFixed(1)} ms`,
  ]);

  const widths = headers.map((header, column) => Math.max(header.length, ...body.map((row) => row[column].length)));
  const numeric = new Set([1, 2, 3, 4, 5, 6, 7]);
  const line = (cells: string[]) =>
    cells.map((text, column) => (numeric.has(column) ? text.padStart(widths[column]) : text.padEnd(widths[column]))).join("  ");

  return [line(headers), line(headers.map((header) => "-".repeat(header.length))), ...body.map(line)].join("\n");
}

function cell(
  record: RunRecord,
  bests: Map<number, number>,
  winner: boolean,
  metric: Metric,
): string {
  const text = marker(record);
  const value = metricValue(record, metric);
  if (value === undefined) return text;

  const best = isLegal(record) ? bests.get(excess(record) ?? 0) : undefined;
  const ratio = best === undefined || best <= 0 ? undefined : value / best;

  const parts = [text, format(value, metric)];
  if (ratio !== undefined && ratio > WORTH_SHOWING) parts.push(formatRatio(ratio));
  if (winner) parts.push("★");

  return parts.join(" ");
}

/** Which share of a puzzle's first place this record holds: all of it, part of it, or none. */
function standing(list: RunRecord[] | undefined, record: RunRecord): "solo" | "tie" | "none" {
  if (!list?.includes(record)) return "none";
  return list.length === 1 ? "solo" : "tie";
}

function format(value: number, metric: Metric): string {
  return metric === "states" ? String(Math.round(value)) : value.toFixed(1);
}

function depthOf(records: RunRecord[]): number {
  const expected = records.find((record) => record.expected !== undefined)?.expected;
  return expected ?? Number.POSITIVE_INFINITY;
}

function groupByPuzzle(records: RunRecord[]): Map<string, RunRecord[]> {
  const puzzles = new Map<string, RunRecord[]>();
  for (const record of records) {
    const list = puzzles.get(record.puzzle);
    if (list) list.push(record);
    else puzzles.set(record.puzzle, [record]);
  }
  return puzzles;
}

/** A bucket's worth of puzzles is its own competition: solvers that cannot enter it are left out. */
export function grouped(records: RunRecord[], metric: Metric, keys: TagKey[]): string {
  const buckets = new Map<string, RunRecord[]>();
  for (const record of records) {
    const label = keys.map((key) => `${key} = ${tagValue(record.tags, key)}`).join("  ");
    const list = buckets.get(label);
    if (list) list.push(record);
    else buckets.set(label, [record]);
  }

  const sections = [...buckets.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([label, list]) => {
      const size = new Set(list.map((record) => record.puzzle)).size;
      const entered = new Set(
        list
          .filter((record) => record.verdict !== "unsupported" && record.verdict !== "declined")
          .map((record) => record.solver),
      );
      const rows = list.filter((record) => entered.has(record.solver));
      const caveat = size < ENOUGH_PUZZLES ? `, provisional under ${ENOUGH_PUZZLES}` : "";

      return [`${label} · ${size} ${size === 1 ? "puzzle" : "puzzles"}${caveat}`, leaderboard(rows, metric)].join("\n");
    });

  return sections.join("\n\n");
}
