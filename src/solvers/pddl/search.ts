import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DIRS, Dir, Geometry, Move, Puzzle, isSolved, robotCells } from "../grid";
import { run, splitCommand } from "../proc";
import { DOMAIN } from "./domain";

export interface PddlOptions {
  /**
   * Planner command; default $RRB_PDDL_PLANNER or "fast-downward.py".
   * It is called as: <command> [...args] domain.pddl problem.pddl
   * and must write a plan file (Fast Downward writes sas_plan[.N]) into the
   * working directory, or print the plan on stdout.
   */
  command?: string;
  /**
   * Planner arguments for Fast Downward-style CLIs; default is optimal A*
   * with the CEGAR heuristic (fastest of blind / LM-cut / hmax / iPDB / CEGAR
   * on 16x16 test boards; LM-cut does poorly with the zero-cost step actions).
   * Use e.g. ["--alias", "lama-first"] for a fast satisficing (non-optimal) run.
   */
  args?: string[];
  /** set when `args` describe an optimal configuration (default: true for the default args) */
  optimalConfig?: boolean;
  timeoutMs?: number;
  /** keep the temp directory for debugging */
  keepFiles?: boolean;
}

export const DEFAULT_FD_ARGS = ["--search", "astar(cegar())"];

export interface SolveResult {
  moves: Move[] | null;
  optimal: boolean;
  detail?: string;
}

const cellName = (p: Puzzle, i: number) => `c${i % p.width}_${Math.floor(i / p.width)}`;

export function puzzleToProblem(p: Puzzle): string {
  const g = new Geometry(p);
  const cells = Array.from({ length: g.n }, (_, i) => cellName(p, i));
  const robots = p.robots.map((_, i) => `r${i}`);
  const occ = robotCells(p);
  const init: string[] = ["(idle)", "(= (total-cost) 0)"];
  occ.forEach((c, i) => init.push(`(at r${i} ${cellName(p, c)})`, `(occupied ${cellName(p, c)})`));
  for (let i = 0; i < g.n; i++) {
    DIRS.forEach((d, k) => {
      const nx = g.next[i * 4 + k];
      init.push(nx >= 0 ? `(next ${cells[i]} ${cells[nx]} ${d})` : `(blocked ${cells[i]} ${d})`);
    });
  }
  const goalRobots = p.target.robot === null ? robots : [`r${p.target.robot}`];
  goalRobots.forEach((r) => init.push(`(goal-robot ${r})`));
  init.push(`(goal-cell ${cellName(p, p.target.y * p.width + p.target.x)})`);

  return `(define (problem rr) (:domain ricochet-robots)
  (:objects ${robots.join(" ")} - robot
            ${cells.join(" ")} - cell
            N E S W - dir)
  (:init
    ${init.join("\n    ")})
  (:goal (done))
  (:metric minimize (total-cost)))
`;
}

/** Turn a plan (one action per line) into robot moves: only start-move matters. */
export function parsePlan(text: string): Move[] {
  const moves: Move[] = [];
  for (const line of text.split("\n")) {
    const m = /\(\s*start-move\s+r(\d+)\s+([nesw])\s*\)/i.exec(line);
    if (m) moves.push({ robot: +m[1], dir: m[2].toUpperCase() as Dir });
  }
  return moves;
}

export async function solvePddl(p: Puzzle, opts: PddlOptions = {}): Promise<SolveResult> {
  if (isSolved(p, robotCells(p))) return { moves: [], optimal: true };
  const [cmd, baseArgs] = splitCommand(opts.command ?? process.env.RRB_PDDL_PLANNER ?? "fast-downward.py");
  const args = opts.args ?? DEFAULT_FD_ARGS;
  const optimalConfig = opts.optimalConfig ?? opts.args === undefined;

  const dir = await mkdtemp(join(tmpdir(), "rrb-pddl-"));
  try {
    await writeFile(join(dir, "domain.pddl"), DOMAIN);
    await writeFile(join(dir, "problem.pddl"), puzzleToProblem(p));
    // Fast Downward style: options that start with "--alias"/"--portfolio" go before the files,
    // "--search ..." goes after. Anything else is passed through in place.
    const before = args[0]?.startsWith("--alias") || args[0]?.startsWith("--portfolio") ? args.slice() : [];
    // FD portfolios refuse to run without a time limit
    if (before.length && opts.timeoutMs !== undefined && !before.some((a) => a.includes("time-limit"))) {
      before.unshift("--overall-time-limit", `${Math.max(1, Math.floor(opts.timeoutMs / 1000))}s`);
    }
    const after = before.length ? [] : args;
    const res = await run(cmd, [...baseArgs, ...before, "domain.pddl", "problem.pddl", ...after], {
      cwd: dir,
      timeoutMs: opts.timeoutMs,
    });
    if (res.timedOut) return { moves: null, optimal: false, detail: "timeout" };

    // newest plan file wins (anytime planners write sas_plan.1, .2, ...)
    const files = (await readdir(dir)).filter((f) => f.startsWith("sas_plan")).sort((a, b) => {
      const n = (f: string) => Number(f.split(".")[1] ?? 0);
      return n(a) - n(b);
    });
    const text = files.length ? await readFile(join(dir, files[files.length - 1]), "utf8") : res.stdout;
    const moves = parsePlan(text);
    if (!moves.length) {
      const unsolvable = /unsolvable|no solution|search stopped without finding a solution/i.test(res.stdout);
      return {
        moves: null,
        optimal: unsolvable && optimalConfig,
        detail: unsolvable ? "planner: unsolvable" : `planner exit ${res.code}: ${res.stderr.slice(-300) || res.stdout.slice(-300)}`,
      };
    }
    return { moves, optimal: optimalConfig };
  } finally {
    if (!opts.keepFiles) await rm(dir, { recursive: true, force: true });
  }
}
