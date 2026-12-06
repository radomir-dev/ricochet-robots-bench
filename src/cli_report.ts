import { parseTags, parseWhere, tagsMatch } from "./model/tags";
import { failed, type RunRecord } from "./runner/run";
import { notes, table } from "./runner/report";
import { METRICS, sortByRank, type Metric } from "./runner/rank";
import { describeRun, loadRun } from "./runner/results";
import { leaderboard, pivot } from "./runner/summary";
import { grouped } from "./runner/grouped";
import { scenarios } from "./runner/scenarios";
import { best } from "./runner/best";
import { flag, parseFlags, required, type Flags } from "./cli_args";

const VIEWS = ["pivot", "leaderboard", "best", "scenarios", "table", "grouped"] as const;
type View = (typeof VIEWS)[number];

const METRIC_LABELS: Record<Metric, string> = { solve: "solve ms", wall: "wall ms", states: "states" };

/** Reads a saved run and renders it. Never solves, so it is safe to call often. */
export async function report(args: string[]): Promise<number> {
  const flags = parseFlags(args);
  const metric = metricOf(flags);
  const run = loadRun(flag(flags, "from") ?? "latest");
  const visible = narrow(run.records, flags);

  console.log(`results: ${describeRun(run)}`);
  console.log(`metric:  ${METRIC_LABELS[metric]}`);
  for (const view of viewsOf(flags)) console.log(`\n${render(view, visible, metric, flags)}`);
  console.log(`\n${notes(visible)}`);
  return failed(visible) ? 1 : 0;
}

/** `--where` keeps the puzzles a bucket is made of, `--solvers` the columns worth showing. */
function narrow(records: RunRecord[], flags: Flags): RunRecord[] {
  const where = flag(flags, "where");
  const solvers = flag(flags, "solvers");
  const wanted = solvers === undefined ? undefined : solvers.split(",").map((name) => name.trim());

  const visible = records.filter((record) => {
    if (wanted && !wanted.includes(record.solver)) return false;
    return where === undefined || tagsMatch(record.tags, parseWhere(where));
  });
  if (visible.length === 0) throw new Error(`nothing matches ${describe(flags)}`);
  return visible;
}

function describe(flags: Flags): string {
  const parts: string[] = [];
  if (flag(flags, "where")) parts.push(`--where ${flag(flags, "where")}`);
  if (flag(flags, "solvers")) parts.push(`--solvers ${flag(flags, "solvers")}`);
  return parts.join(" ");
}

function viewsOf(flags: Flags): View[] {
  const raw = flag(flags, "view");
  if (raw === undefined) return flag(flags, "group-by") === undefined ? ["pivot", "leaderboard"] : ["grouped"];

  return raw.split(",").map((name) => {
    const view = name.trim();
    if (!(VIEWS as readonly string[]).includes(view)) throw new Error(`--view must be ${VIEWS.join(", ")}`);
    return view as View;
  });
}

function render(view: View, records: RunRecord[], metric: Metric, flags: Flags): string {
  if (view === "pivot") return pivot(records, metric);
  if (view === "leaderboard") return leaderboard(records, metric);
  if (view === "best") return best(records, metric);
  if (view === "scenarios") return scenarios(records, metric);
  if (view === "table") return table(sortByRank(records, metric));
  return grouped(records, metric, parseTags(required(flags, "group-by")));
}

function metricOf(flags: Flags): Metric {
  const raw = flag(flags, "metric") ?? "solve";
  if (!(METRICS as readonly string[]).includes(raw)) {
    throw new Error(`--metric must be one of ${METRICS.join(", ")}`);
  }
  return raw as Metric;
}
