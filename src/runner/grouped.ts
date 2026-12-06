import { leaderboard } from "./summary";
import { tagValue, type TagKey } from "../model/tags";
import type { Metric } from "./rank";
import type { RunRecord } from "./run";

const ENOUGH_PUZZLES = 10;

/** A bucket's worth of puzzles is its own competition: solvers that cannot enter it are left out. */
export function grouped(records: RunRecord[], metric: Metric, keys: TagKey[]): string {
  const buckets = new Map<string, RunRecord[]>();
  for (const record of records) {
    const label = keys.map((key) => `${key} = ${tagValue(record.tags, key)}`).join("  ");
    const list = buckets.get(label);
    if (list) list.push(record);
    else buckets.set(label, [record]);
  }

  const sections = [...buckets.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([label, list]) => {
      const size = new Set(list.map((record) => record.puzzle)).size;
      const entered = new Set(
        list
          .filter((record) => record.verdict !== "unsupported" && record.verdict !== "declined")
          .map((record) => record.solver),
      );
      const rows = list.filter((record) => entered.has(record.solver));
      const caveat = size < ENOUGH_PUZZLES ? `, provisional under ${ENOUGH_PUZZLES}` : "";

      return [`${label} · ${size} ${size === 1 ? "puzzle" : "puzzles"}${caveat}`, leaderboard(rows, metric)].join("\n");
    });

  return sections.join("\n\n");
}
