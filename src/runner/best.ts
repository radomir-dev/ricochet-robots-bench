import { recordedDepth, winners, type Metric } from "./rank";
import type { RunRecord } from "./run";

/** One line per puzzle: who won it, every solver level with the best named too. */
export function best(records: RunRecord[], metric: Metric): string {
  const stars = winners(records, metric);
  const puzzles = new Map<string, RunRecord[]>();
  for (const record of records) {
    const list = puzzles.get(record.puzzle);
    if (list) list.push(record);
    else puzzles.set(record.puzzle, [record]);
  }

  const rows = [...puzzles.entries()]
    .sort(([leftId, left], [rightId, right]) => recordedDepth(left) - recordedDepth(right) || leftId.localeCompare(rightId))
    .map(([id]) => {
      const names = (stars.get(id) ?? []).map((record) => record.solver).sort();
      return { id, winner: names.length === 0 ? "-" : names.join(", ") };
    });

  const puzzleWidth = Math.max("puzzle".length, ...rows.map((row) => row.id.length));
  const winnerWidth = Math.max("best".length, ...rows.map((row) => row.winner.length));
  const line = (puzzle: string, winner: string) =>
    `${puzzle.padEnd(puzzleWidth)}  ${winner.padEnd(winnerWidth)}`.trimEnd();

  return [
    line("puzzle", "best"),
    line("-".repeat("puzzle".length), "-".repeat("best".length)),
    ...rows.map((row) => line(row.id, row.winner)),
  ].join("\n");
}
