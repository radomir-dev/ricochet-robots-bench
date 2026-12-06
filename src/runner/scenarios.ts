import { FLOOR_MS, geomean, isOptimal, metricValue, type Metric } from "./rank";
import { WORTH_SHOWING, formatRatio } from "./format";
import type { RunRecord } from "./run";

/**
 * Where solvers separate: one row per scenario a declared scope admits, one column per solver.
 * A cell is the solver's time against the best optimal answer on the same boards, so the numbers
 * compare across rows as well as within one, which raw milliseconds cannot.
 */
export function scenarios(records: RunRecord[], metric: Metric): string {
  const solvers = [...new Set(records.map((record) => record.solver))];
  const buckets = new Map<string, { mirrors: boolean; robots: number; records: RunRecord[] }>();

  for (const record of records) {
    const key = `${record.tags.robots}:${record.tags.mirrors}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.records.push(record);
    else buckets.set(key, { mirrors: record.tags.mirrors, robots: record.tags.robots, records: [record] });
  }

  const rows = [...buckets.values()]
    .sort((left, right) => left.robots - right.robots || Number(left.mirrors) - Number(right.mirrors))
    .map((bucket) => {
      const puzzles = new Set(bucket.records.map((record) => record.puzzle)).size;
      const entrants = solvers.filter((solver) => plays(bucket.records, solver)).length;
      const label = [
        bucket.mirrors ? "mirrors" : "open",
        `${bucket.robots} ${bucket.robots === 1 ? "robot" : "robots"}`,
        `${puzzles} ${puzzles === 1 ? "puzzle" : "puzzles"}`,
        `${entrants}/${solvers.length} entered`,
      ].join(" · ");
      return { label, cells: solvers.map((solver) => scenarioCell(bucket.records, solver, metric)) };
    });

  const columns = solvers
    .map((solver, column) => {
      const own = rows.map((row) => row.cells[column].ratio).filter((ratio): ratio is number => ratio !== undefined);
      const won = rows.filter((row) => {
        const best = Math.min(...row.cells.map((cell) => cell.ratio ?? Number.POSITIVE_INFINITY));
        const ratio = row.cells[column].ratio;
        return ratio !== undefined && ratio <= best * WORTH_SHOWING;
      }).length;
      return { solver, column, won, overall: geomean(own) ?? Number.POSITIVE_INFINITY };
    })
    .sort((left, right) => right.won - left.won || left.overall - right.overall || left.solver.localeCompare(right.solver));

  const labelWidth = Math.max("scenario".length, ...rows.map((row) => row.label.length));
  const widths = columns.map((column) =>
    Math.max(column.solver.length, ...rows.map((row) => row.cells[column.column].text.length)),
  );
  const line = (label: string, cells: string[]) =>
    [label.padEnd(labelWidth), ...cells.map((text, index) => text.padEnd(widths[index]))].join("  ").trimEnd();

  return [
    line("scenario", columns.map((column) => column.solver)),
    line("-".repeat("scenario".length), columns.map((column) => "-".repeat(column.solver.length))),
    ...rows.map((row) => line(row.label, columns.map((column) => row.cells[column.column].text))),
  ].join("\n");
}

interface ScenarioCell {
  text: string;
  ratio?: number;
}

/** Present in the scenario, whatever it answered: a refusal belongs to the scope, not the result. */
function plays(records: RunRecord[], solver: string): boolean {
  return records.some(
    (record) => record.solver === solver && record.verdict !== "unsupported" && record.verdict !== "declined",
  );
}

function scenarioCell(records: RunRecord[], solver: string, metric: Metric): ScenarioCell {
  if (!plays(records, solver)) return { text: "–" };

  const ratios = records
    .filter((record) => record.solver === solver && isOptimal(record))
    .map((record) => ({ record, value: metricValue(record, metric) }))
    .filter((entry): entry is { record: RunRecord; value: number } => entry.value !== undefined)
    .map(({ record, value }) => Math.max(value, FLOOR_MS) / fastestOptimal(records, record.puzzle, metric));

  const ratio = geomean(ratios);
  return ratio === undefined ? { text: "·" } : { text: formatRatio(ratio), ratio };
}

function fastestOptimal(records: RunRecord[], puzzle: string, metric: Metric): number {
  const values = records
    .filter((record) => record.puzzle === puzzle && isOptimal(record))
    .map((record) => metricValue(record, metric))
    .filter((value): value is number => value !== undefined)
    .map((value) => Math.max(value, FLOOR_MS));
  return Math.min(...values);
}
