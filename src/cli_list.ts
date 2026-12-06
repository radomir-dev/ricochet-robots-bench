import { DEFAULT_PUZZLES, loadPuzzleDirs } from "./model/load";
import { listRuns } from "./runner/results";
import { describeCapabilities } from "./solvers/capabilities";
import { loadSolvers } from "./solvers/registry";
import { adaptersOf, flag, parseFlags } from "./cli_args";

export async function listSolvers(args: string[]): Promise<number> {
  const flags = parseFlags(args);
  const solvers = await loadSolvers(adaptersOf(flags));
  const rows = [...solvers].map(([name, info]) => [
    name,
    info.solver.version,
    info.origin,
    describeCapabilities(info.solver.capabilities),
  ]);
  const headers = ["solver", "version", "origin", "scope"];
  const widths = headers.map((header, column) => Math.max(header.length, ...rows.map((row) => row[column].length)));
  const line = (cells: string[]) => cells.map((cell, column) => cell.padEnd(widths[column])).join("  ").trimEnd();

  console.log(line(headers));
  console.log(line(headers.map((header) => "-".repeat(header.length))));
  for (const row of rows) console.log(line(row));
  return 0;
}

export async function listPuzzles(args: string[]): Promise<number> {
  const flags = parseFlags(args);
  const puzzles = await loadPuzzleDirs(flags.positional[0] ?? flag(flags, "puzzles") ?? DEFAULT_PUZZLES);
  for (const puzzle of puzzles) {
    const target = puzzle.target.robot ?? "any robot";
    const robots = Object.keys(puzzle.robots).length;
    console.log(`${puzzle.id.padEnd(16)} ${puzzle.width}x${puzzle.height}  ${robots} robots  ${target} at (${puzzle.target.cell.x}, ${puzzle.target.cell.y})`);
  }
  return 0;
}

export async function listSavedRuns(args: string[]): Promise<number> {
  const flags = parseFlags(args);
  const runs = listRuns(flag(flags, "dir") ?? undefined);
  if (runs.length === 0) {
    console.log("no saved runs yet; `rrb harvest` writes one");
    return 0;
  }

  const rows = runs.map((run) => [
    run.path.split("/").slice(-1)[0],
    run.meta.createdAt.slice(0, 16).replace("T", " "),
    String(new Set(run.meta.solvers.map((solver) => solver.name)).size),
    String(run.answers),
    run.meta.environment.cpu,
  ]);
  const headers = ["file", "when", "solvers", "answers", "machine"];
  const widths = headers.map((header, column) => Math.max(header.length, ...rows.map((row) => row[column].length)));
  const line = (cells: string[]) => cells.map((cell, column) => cell.padEnd(widths[column])).join("  ").trimEnd();

  console.log(line(headers));
  console.log(line(headers.map((header) => "-".repeat(header.length))));
  for (const row of rows) console.log(line(row));
  return 0;
}
