import { loadPuzzles } from "./model/load";
import { parseTags, parseWhere, tagsMatch } from "./model/tags";
import { failed, benchmark, type RunRecord, type RunOptions } from "./runner/run";
import { notes, table } from "./runner/report";
import { METRICS, sortByRank, type Metric } from "./runner/rank";
import { describeRun, loadRun, saveRun, type RunFile, type SolverSummary } from "./runner/results";
import { grouped, leaderboard, pivot } from "./runner/summary";
import { adaptersOf, flag, numberFlag, parseFlags, required, type Flags } from "./cli_args";
import { loadSolvers, type SolverInfo } from "./solvers/registry";

const DEFAULT_TIME_LIMIT_MS = 5_000;
const VIEWS = ["pivot", "leaderboard", "table", "grouped"] as const;
type View = (typeof VIEWS)[number];

/** Flags that only mean something while solving, and are therefore refused with --from. */
const SOLVING_FLAGS = ["puzzles", "solvers", "repeat", "time-limit", "max-states", "adapters", "out"];

const METRIC_LABELS: Record<Metric, string> = { solve: "solve ms", wall: "wall ms", states: "states" };

/**
 * One command for both producing and presenting results: solve and save, or load a saved run
 * and render it. --from names the source, so the output never leaves you guessing which.
 */
export async function bench(args: string[]): Promise<number> {
  const flags = parseFlags(args);
  const metric = metricOf(flags);
  const from = flag(flags, "from");
  const run = from === undefined ? await solve(flags) : saved(from, flags);
  const visible = narrow(run.records, flags);

  console.log(`results: ${from === undefined ? "fresh · " : ""}${describeRun(run)}`);
  console.log(`metric:  ${METRIC_LABELS[metric]}`);
  for (const view of viewsOf(flags)) console.log(`\n${render(view, visible, metric, flags)}`);
  console.log(`\n${notes(visible)}`);
  return failed(visible) ? 1 : 0;
}

async function solve(flags: Flags): Promise<RunFile> {
  const puzzles = await loadPuzzles(flag(flags, "puzzles") ?? "corpus");
  const available = await loadSolvers(adaptersOf(flags));
  const solvers = choose(available, flag(flags, "solvers"));
  const options: RunOptions = {
    repeat: numberFlag(flags, "repeat") ?? 3,
    maxStates: numberFlag(flags, "max-states"),
    timeLimitMs: numberFlag(flags, "time-limit") ?? DEFAULT_TIME_LIMIT_MS,
  };

  const records = await benchmark(puzzles, solvers, options);
  return saveRun(records, options, summaries(available, solvers), flag(flags, "out"));
}

function saved(from: string, flags: Flags): RunFile {
  const given = SOLVING_FLAGS.filter((name) => flags.has(name));
  if (given.length > 0) throw new Error(`--from reads saved results, so --${given[0]} would do nothing`);
  return loadRun(from);
}

function choose(available: Map<string, SolverInfo>, wanted: string | undefined) {
  const names = (wanted ?? [...available.keys()].join(","))
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);

  return names.map((name) => {
    const info = available.get(name);
    if (!info) throw new Error(`unknown solver "${name}"; available: ${[...available.keys()].join(", ")}`);
    return info.solver;
  });
}

function summaries(available: Map<string, SolverInfo>, solvers: ReturnType<typeof choose>): SolverSummary[] {
  return solvers.map((solver) => ({
    name: solver.name,
    version: solver.version,
    origin: available.get(solver.name)?.origin ?? "adapter",
    capabilities: solver.capabilities,
  }));
}

function narrow(records: RunRecord[], flags: Flags): RunRecord[] {
  const where = flag(flags, "where");
  if (where === undefined) return records;

  const wanted = parseWhere(where);
  const visible = records.filter((record) => tagsMatch(record.tags, wanted));
  if (visible.length === 0) throw new Error(`no results match --where ${where}`);
  return visible;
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
