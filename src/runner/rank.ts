import type { RunRecord } from "./run";

export type Metric = "solve" | "wall" | "states";

export const METRICS: readonly Metric[] = ["solve", "wall", "states"];

export const FLOOR_MS = 0.05;

/** Two answers closer than this are level: a timing over one machine's clock, not a result. */
const TIE_RATIO = 0.1;
const TIE_FLOOR_MS = 0.02;

/** The number the ranking and the tables measure: it is what a solver can control. */
export function metricValue(record: RunRecord, metric: Metric): number | undefined {
  if (record.verdict === "unsupported" || record.verdict === "declined" || record.verdict === "error") return undefined;
  if (metric === "states") return record.states;
  if (metric === "wall") return Number.isFinite(record.wallMs) ? record.wallMs : undefined;
  if (record.solveMs !== undefined) return record.solveMs;
  return Number.isFinite(record.wallMs) ? record.wallMs : undefined;
}

/** A solution exists and replays, whether or not it is the shortest one. */
export function isLegal(record: RunRecord): boolean {
  return record.verdict === "legal" || record.verdict === "suboptimal";
}

export function isOptimal(record: RunRecord): boolean {
  return record.verdict === "legal";
}

/** Moves beyond the recorded optimum, or undefined when there is no legal answer to count. */
export function excess(record: RunRecord): number | undefined {
  if (!isLegal(record)) return undefined;
  if (record.expected === undefined) return 0;
  return Math.max(0, record.depth - record.expected);
}

export function marker(record: RunRecord): string {
  switch (record.verdict) {
    case "legal":
      return "✓";
    case "suboptimal":
      return `+${record.depth - (record.expected ?? record.depth)}`;
    case "unverified":
      return "⏱";
    case "unsupported":
    case "declined":
      return "–";
    case "error":
      return "!";
    default:
      return "✗";
  }
}

/** The depth established for a puzzle, or infinity when nobody recorded one. */
export function recordedDepth(records: RunRecord[]): number {
  const expected = records.find((record) => record.expected !== undefined)?.expected;
  return expected ?? Number.POSITIVE_INFINITY;
}

/** Fewer moves first; time only separates solvers that found equally good answers. */
export function compare(left: RunRecord, right: RunRecord, metric: Metric): number {
  const moves =
    (excess(left) ?? Number.POSITIVE_INFINITY) - (excess(right) ?? Number.POSITIVE_INFINITY);
  if (moves !== 0) return moves;

  const time =
    (metricValue(left, metric) ?? Number.POSITIVE_INFINITY) -
    (metricValue(right, metric) ?? Number.POSITIVE_INFINITY);
  if (time !== 0) return time;

  return left.solver.localeCompare(right.solver);
}

/** The fastest solver in each group of equally long solutions, keyed by excess moves. */
export function tierBests(
  records: RunRecord[],
  metric: Metric,
): Map<number, number> {
  const bests = new Map<number, number>();
  for (const record of records) {
    const moves = excess(record);
    const value = metricValue(record, metric);
    if (moves === undefined || value === undefined) continue;
    const best = bests.get(moves);
    if (best === undefined || value < best) bests.set(moves, value);
  }
  return bests;
}

/** Every solver level with the best: same move count, and a time within measurement noise. */
export function winners(records: RunRecord[], metric: Metric): Map<string, RunRecord[]> {
  const puzzles = new Map<string, RunRecord[]>();
  for (const record of records) {
    if (!isLegal(record)) continue;
    const list = puzzles.get(record.puzzle);
    if (list) list.push(record);
    else puzzles.set(record.puzzle, [record]);
  }

  const best = new Map<string, RunRecord[]>();
  for (const [puzzle, list] of puzzles) {
    const fewest = Math.min(...list.map((record) => excess(record) ?? Number.POSITIVE_INFINITY));
    const contenders = list.filter((record) => (excess(record) ?? Number.POSITIVE_INFINITY) === fewest);
    const fastest = Math.min(...contenders.map((record) => metricValue(record, metric) ?? Number.POSITIVE_INFINITY));
    const margin = Math.max(fastest * TIE_RATIO, TIE_FLOOR_MS);
    best.set(
      puzzle,
      contenders.filter((record) => (metricValue(record, metric) ?? Number.POSITIVE_INFINITY) <= fastest + margin),
    );
  }
  return best;
}

/** Order records by puzzle, then by the ranking rule. */
export function sortByRank(records: RunRecord[], metric: Metric): RunRecord[] {
  const puzzles = new Map<string, number>();
  for (const record of records) if (!puzzles.has(record.puzzle)) puzzles.set(record.puzzle, puzzles.size);

  return [...records].sort(
    (left, right) =>
      (puzzles.get(left.puzzle) ?? 0) - (puzzles.get(right.puzzle) ?? 0) ||
      compare(left, right, metric),
  );
}

/** Geometric mean, which keeps one slow puzzle from drowning out the rest. */
export function geomean(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  const total = values.reduce((sum, value) => sum + Math.log(Math.max(value, FLOOR_MS)), 0);
  return Math.exp(total / values.length);
}

export function median(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}
