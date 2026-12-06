import { relative } from "node:path";
import { DEFAULT_PUZZLES, loadPuzzleDirs } from "./model/load";
import { benchmark, failed, type RunOptions } from "./runner/run";
import { saveRun, type SolverSummary } from "./runner/results";
import { adaptersOf, flag, numberFlag, parseFlags } from "./cli_args";
import { loadSolvers, type SolverInfo } from "./solvers/registry";

const DEFAULT_TIME_LIMIT_MS = 5_000;

/** Produces results and nothing else: run the solvers, write the file, get out of the way. */
export async function harvest(args: string[]): Promise<number> {
  const flags = parseFlags(args);
  const started = Date.now();

  const puzzles = await loadPuzzleDirs(flag(flags, "puzzles") ?? DEFAULT_PUZZLES);
  const available = await loadSolvers(adaptersOf(flags));
  const solvers = choose(available, flag(flags, "solvers"));
  const options: RunOptions = {
    repeat: numberFlag(flags, "repeat") ?? 3,
    maxStates: numberFlag(flags, "max-states"),
    timeLimitMs: numberFlag(flags, "time-limit") ?? DEFAULT_TIME_LIMIT_MS,
  };

  const records = await benchmark(puzzles, solvers, options);
  const run = saveRun(records, options, summaries(available, solvers), flag(flags, "out"));
  const seconds = ((Date.now() - started) / 1000).toFixed(1);

  console.log(`harvested ${records.length} answers from ${puzzles.length} puzzles across ${solvers.length} solvers in ${seconds} s`);
  console.log(`saved    ${relative(process.cwd(), run.path)}`);

  const broken = records.filter((record) => failed([record]));
  if (broken.length > 0) {
    console.log(`\n${broken.length} failed:`);
    for (const record of broken) console.log(`  ${record.puzzle} / ${record.solver}: ${record.verdict} — ${record.detail}`);
  }
  console.log(`\nnext: rrb report`);
  return broken.length > 0 ? 1 : 0;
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
