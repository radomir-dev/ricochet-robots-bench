import type { RunRecord } from "./run";

const HEADERS = ["puzzle", "solver", "depth", "expected", "moves", "verdict", "states", "wall ms", "solve ms"];

export function table(records: RunRecord[]): string {
  const rows = records.map(toRow);
  const widths = HEADERS.map((header, column) => Math.max(header.length, ...rows.map((row) => row[column].length)));
  const render = (cells: string[]) => cells.map((cell, column) => cell.padEnd(widths[column])).join("  ").trimEnd();

  return [
    render(HEADERS),
    render(HEADERS.map((header) => "-".repeat(header.length))),
    ...rows.map(render),
  ].join("\n");
}

export function notes(records: RunRecord[]): string {
  const flagged = records.filter((record) => record.verdict !== "legal" || record.detail !== "ok");
  if (flagged.length === 0) return "all results replayed cleanly";
  return flagged.map((record) => `${record.puzzle} / ${record.solver}: ${record.verdict} — ${record.detail}`).join("\n");
}

function toRow(record: RunRecord): string[] {
  return [
    record.puzzle,
    record.solver,
    record.depth < 0 ? "none" : String(record.depth),
    record.expected === undefined ? "-" : String(record.expected),
    String(record.moves),
    record.verdict,
    record.states === undefined ? "-" : String(record.states),
    Number.isFinite(record.wallMs) ? record.wallMs.toFixed(1) : "-",
    record.solveMs === undefined ? "-" : record.solveMs.toFixed(1),
  ];
}
