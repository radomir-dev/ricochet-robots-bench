#!/usr/bin/env node
import { readJsonFile } from "./model/load";
import { parsePuzzle } from "./model/puzzle";
import { replay } from "./model/referee";
import { parseSolution } from "./model/solution";
import { failing, judge } from "./runner/run";
import { incompatibility } from "./solvers/capabilities";
import { loadSolvers } from "./solvers/registry";
import { harvest } from "./cli_harvest";
import { report } from "./cli_report";
import { generateBoards } from "./cli_generate";
import { listPuzzles, listSavedRuns, listSolvers } from "./cli_list";
import { adaptersOf, flag, numberFlag, parseFlags, required } from "./cli_args";

const DEFAULT_TIME_LIMIT_MS = 5_000;

const USAGE = `ricochet-robots-bench

  rrb solvers [--adapters <dir>]
  rrb puzzles [<dir>[,<dir>]]
  rrb solve --puzzle <file> [--solver <name>] [--max-states <n>] [--time-limit <ms>]
  rrb harvest [--puzzles <dir>[,<dir>]] [--solvers <a,b>] [--repeat <n>] [--time-limit <ms>]
              [--max-states <n>] [--adapters <dir>] [--out <file>]
  rrb report [--from latest|<file>] [--view pivot,leaderboard,best,scenarios,table,grouped]
             [--metric solve|wall|states] [--where robots=5,mirrors=true]
             [--group-by robots,mirrors,size] [--solvers <a,b>]
  rrb generate [--puzzles <dir>[,<dir>]] [--count <n>] [--depth-min <n>] [--depth-max <n>]
               [--seed <n>] [--out <dir>] [--max-states <n>] [--time-limit <ms>] [--attempts <n>]
  rrb runs [--dir <dir>]
  rrb validate --puzzle <file> --solution <file>

Adapters are discovered in <dir>/<name>/manifest.json, default directory "adapters".`;

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  switch (command) {
    case "solvers":
      return listSolvers(rest);
    case "puzzles":
      return listPuzzles(rest);
    case "solve":
      return solveOne(rest);
    case "harvest":
      return harvest(rest);
    case "report":
      return report(rest);
    case "generate":
      return generateBoards(rest);
    case "runs":
      return listSavedRuns(rest);
    case "bench":
    case "run":
      console.error(`"${command}" is now two commands: "harvest" produces results, "report" shows them`);
      return 1;
    case "validate":
      return validateOne(rest);
    case undefined:
    case "help":
    case "--help":
      console.log(USAGE);
      return 0;
    default:
      console.error(`unknown command "${command}"\n\n${USAGE}`);
      return 1;
  }
}

async function solveOne(args: string[]): Promise<number> {
  const flags = parseFlags(args);
  const puzzle = parsePuzzle(await readJsonFile(required(flags, "puzzle")));
  const name = flag(flags, "solver") ?? "naive-bfs";
  const info = (await loadSolvers(adaptersOf(flags))).get(name);
  if (!info) throw new Error(`unknown solver "${name}"`);

  const outside = incompatibility(info.solver.capabilities, puzzle);
  if (outside) {
    console.log(`${puzzle.id} / ${info.solver.name}`);
    console.log(`  skipped   outside its declared scope: ${outside}`);
    return 0;
  }

  const started = performance.now();
  const result = await info.solver.solve(puzzle, {
    maxStates: numberFlag(flags, "max-states"),
    timeLimitMs: numberFlag(flags, "time-limit") ?? DEFAULT_TIME_LIMIT_MS,
  });
  const wallMs = performance.now() - started;
  const { verdict, detail } = judge(puzzle, result);

  console.log(`${puzzle.id} / ${info.solver.name}`);
  console.log(`  depth     ${result.depth < 0 ? "none" : result.depth}`);
  console.log(`  complete  ${result.complete}`);

  if (result.states !== undefined) console.log(`  states    ${result.states}`);
  console.log(`  wall      ${wallMs.toFixed(1)} ms`);
  console.log(`  verdict   ${verdict}${verdict === "legal" ? "" : ` — ${detail}`}`);
  for (const [index, move] of (result.moves ?? []).entries()) {
    console.log(`  ${String(index + 1).padStart(3)}       ${move.robot} ${move.dir}`);
  }
  return failing(verdict) ? 1 : 0;
}

async function validateOne(args: string[]): Promise<number> {
  const flags = parseFlags(args);
  const puzzle = parsePuzzle(await readJsonFile(required(flags, "puzzle")));
  const solution = parseSolution(await readJsonFile(required(flags, "solution")), "solution");
  if (solution.moves === null) throw new Error("solution: no moves to replay");

  if (solution.moves.length !== solution.depth) {
    console.error(`illegal: depth ${solution.depth} but ${solution.moves.length} moves`);
    return 1;
  }

  const { robots, verdict } = replay(puzzle, solution.moves);
  console.log(verdict.legal ? `legal: ${solution.depth} moves, target reached` : `illegal: ${verdict.reason}`);
  for (const [color, cell] of Object.entries(robots)) {
    console.log(`  ${color.padEnd(7)} (${cell.x}, ${cell.y})`);
  }
  return verdict.legal ? 0 : 1;
}

main(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
