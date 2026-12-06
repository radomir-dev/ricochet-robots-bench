#!/usr/bin/env node
import { loadPuzzles, readJsonFile } from "./model/load";
import { parsePuzzle } from "./model/puzzle";
import { replay } from "./model/referee";
import { parseSolution } from "./model/solution";
import { benchmark, judge, type RunRecord, type RunOptions } from "./runner/run";
import { notes, table } from "./runner/report";
import { loadSolvers } from "./solvers/registry";

const DEFAULT_TIME_LIMIT_MS = 5_000;

const USAGE = `ricochet-robots-bench

  rrb solvers [--adapters <dir>]
  rrb puzzles [<dir>]
  rrb solve --puzzle <file> [--solver <name>] [--max-states <n>] [--time-limit <ms>]
  rrb run [--puzzles <dir>] [--solvers <a,b>] [--repeat <n>] [--adapters <dir>]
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
    case "run":
      return runAll(rest);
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

async function listSolvers(args: string[]): Promise<number> {
  const flags = parseFlags(args);
  const solvers = await loadSolvers(adaptersOf(flags));
  const width = Math.max(...[...solvers.keys()].map((name) => name.length));
  for (const [name, info] of solvers) {
    console.log(`${name.padEnd(width)}  ${info.solver.version.padEnd(8)}  ${info.origin}`);
  }
  return 0;
}

async function listPuzzles(args: string[]): Promise<number> {
  const flags = parseFlags(args);
  const puzzles = await loadPuzzles(flags.positional[0] ?? flag(flags, "puzzles") ?? "corpus");
  for (const puzzle of puzzles) {
    const target = puzzle.target.robot ?? "any robot";
    const robots = Object.keys(puzzle.robots).length;
    console.log(`${puzzle.id.padEnd(16)} ${puzzle.width}x${puzzle.height}  ${robots} robots  ${target} at (${puzzle.target.cell.x}, ${puzzle.target.cell.y})`);
  }
  return 0;
}

async function solveOne(args: string[]): Promise<number> {
  const flags = parseFlags(args);
  const puzzle = parsePuzzle(await readJsonFile(required(flags, "puzzle")));
  const name = flag(flags, "solver") ?? "naive-bfs";
  const info = (await loadSolvers(adaptersOf(flags))).get(name);
  if (!info) throw new Error(`unknown solver "${name}"`);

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
  return FAILING.has(verdict) ? 1 : 0;
}

async function runAll(args: string[]): Promise<number> {
  const flags = parseFlags(args);
  const puzzles = await loadPuzzles(flag(flags, "puzzles") ?? "corpus");
  const available = await loadSolvers(adaptersOf(flags));
  const wanted = (flag(flags, "solvers") ?? [...available.keys()].join(","))
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  const solvers = wanted.map((name) => {
    const info = available.get(name);
    if (!info) throw new Error(`unknown solver "${name}"; available: ${[...available.keys()].join(", ")}`);
    return info.solver;
  });

  const options: RunOptions = {
    repeat: numberFlag(flags, "repeat") ?? 3,
    maxStates: numberFlag(flags, "max-states"),
    timeLimitMs: numberFlag(flags, "time-limit") ?? DEFAULT_TIME_LIMIT_MS,
  };
  const records = await benchmark(puzzles, solvers, options);
  console.log(table(records));
  console.log(`\n${notes(records)}`);
  return failed(records) ? 1 : 0;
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

const FAILING: ReadonlySet<RunRecord["verdict"]> = new Set(["illegal", "error", "suboptimal"]);

function failed(records: RunRecord[]): boolean {
  return records.some((record) => FAILING.has(record.verdict));
}

function adaptersOf(flags: Map<string, string>): string {
  return flags.get("adapters") ?? "adapters";
}

function required(flags: Map<string, string>, name: string): string {
  const value = flags.get(name);
  if (value === undefined) throw new Error(`--${name} is required`);
  return value;
}

function flag(flags: Map<string, string>, name: string): string | undefined {
  return flags.get(name);
}

function numberFlag(flags: Map<string, string>, name: string): number | undefined {
  const raw = flags.get(name);
  if (raw === undefined) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`--${name} must be a positive number`);
  return value;
}

function parseFlags(argv: string[]): Map<string, string> & { positional: string[] } {
  const flags = new Map<string, string>() as Map<string, string> & { positional: string[] };
  flags.positional = [];
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (!argument.startsWith("--")) {
      flags.positional.push(argument);
      continue;
    }
    const [name, inline] = argument.slice(2).split("=");
    if (inline !== undefined) {
      flags.set(name, inline);
      continue;
    }
    const value = argv[index + 1];
    if (value === undefined || value.startsWith("--")) throw new Error(`--${name} needs a value`);
    flags.set(name, value);
    index++;
  }
  return flags;
}

main(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
