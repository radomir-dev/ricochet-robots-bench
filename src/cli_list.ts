import { loadPuzzles } from "./model/load";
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
  const puzzles = await loadPuzzles(flags.positional[0] ?? flag(flags, "puzzles") ?? "corpus");
  for (const puzzle of puzzles) {
    const target = puzzle.target.robot ?? "any robot";
    const robots = Object.keys(puzzle.robots).length;
    console.log(`${puzzle.id.padEnd(16)} ${puzzle.width}x${puzzle.height}  ${robots} robots  ${target} at (${puzzle.target.cell.x}, ${puzzle.target.cell.y})`);
  }
  return 0;
}
