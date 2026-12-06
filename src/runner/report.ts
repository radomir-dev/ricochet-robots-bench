import type { RunRecord } from "./run";

const HEADERS = ["puzzle", "robots", "solver", "depth", "expected", "moves", "verdict", "states", "wall ms", "solve ms"];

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
  const declined = records.filter((record) => record.verdict === "declined");
  const flagged = records.filter(
    (record) =>
      record.verdict !== "unsupported" &&
      record.verdict !== "declined" &&
      (record.verdict !== "legal" || record.detail !== "ok"),
  );
  const outOfScope = records.filter((record) => record.verdict === "unsupported").length;

  const lines = [
    ...flagged.map((record) => `${record.puzzle} / ${record.solver}: ${record.verdict} — ${record.detail}`),
    ...declined.map((record) => `${record.puzzle} / ${record.solver}: declined — ${record.detail}`),
  ];
  if (outOfScope > 0) lines.push(`${outOfScope} results out of scope for the solver that produced them`);
  return lines.length === 0 ? "all results replayed cleanly" : lines.join("\n");
}

function toRow(record: RunRecord): string[] {
  return [
    record.puzzle,
    String(record.tags.robots),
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
