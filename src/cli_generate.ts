import { relative } from "node:path";
import { DEFAULT_PUZZLES } from "./model/load";
import { generate, type Tally } from "./generate/generate";
import { flag, numberFlag, parseFlags } from "./cli_args";

const DEFAULT_OUT = "corpus/tournament";

/** Stock boards with random positions, proven optimal, written as puzzles the rest of the harness reads. */
export async function generateBoards(args: string[]): Promise<number> {
  const started = Date.now();
  const flags = parseFlags(args);
  const tally = await generate({
    puzzles: flag(flags, "puzzles") ?? DEFAULT_PUZZLES,
    count: numberFlag(flags, "count") ?? 5,
    minDepth: numberFlag(flags, "depth-min") ?? 4,
    maxDepth: numberFlag(flags, "depth-max") ?? 10,
    seed: numberFlag(flags, "seed") ?? 1,
    out: flag(flags, "out") ?? DEFAULT_OUT,
    maxStates: numberFlag(flags, "max-states") ?? 2_000_000,
    timeLimitMs: numberFlag(flags, "time-limit") ?? 10_000,
    attempts: numberFlag(flags, "attempts") ?? 40,
  });

  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`wrote ${tally.reduce((sum, one) => sum + one.made * 2, 0)} puzzles to ${relative(process.cwd(), flag(flags, "out") ?? DEFAULT_OUT)} in ${seconds} s`);
  console.log(line(["class", "boards", "tried", "too short", "too long", "unsolved"]));
  console.log(line(["-----", "------", "-----", "---------", "--------", "--------"]));
  for (const one of tally) console.log(line(counts(one)));
  return 0;
}

function counts(one: Tally): string[] {
  return [one.label, String(one.made), String(one.tries), String(one.short), String(one.long), String(one.unsolved)];
}

function line(cells: string[]): string {
  return [cells[0].padEnd(10), cells[1].padStart(6), cells[2].padStart(5), cells[3].padStart(9), cells[4].padStart(8), cells[5].padStart(8)].join("  ");
}
