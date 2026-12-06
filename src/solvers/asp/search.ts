import { DIRS, DX, DY, Dir, Geometry, Move, Puzzle, WALL, isSolved, robotCells } from "../grid";
import { RELAXED_INF, relaxedDistanceTo } from "../grid";
import { run, splitCommand } from "../proc";
import { ENCODING } from "./encoding";

export interface AspOptions {
  /** clingo command line, default $RRB_CLINGO or "clingo" (e.g. "python3 -m clingo") */
  command?: string;
  /** give up beyond this many moves (clingo's imax) */
  maxMoves?: number;
  timeoutMs?: number;
  /** extra clingo flags, e.g. ["--configuration=jumpy"] */
  extraArgs?: string[];
}

export interface SolveResult {
  moves: Move[] | null;
  /** true when the answer is proven to have the fewest moves */
  optimal: boolean;
  detail?: string;
}

export function puzzleToFacts(p: Puzzle): string {
  const out: string[] = [];
  for (let y = 0; y < p.height; y++) {
    for (let x = 0; x < p.width; x++) {
      out.push(`cell(${x},${y}).`);
      const w = p.walls[y * p.width + x];
      for (const d of DIRS) {
        const edge =
          (d === "N" && y === 0) ||
          (d === "S" && y === p.height - 1) ||
          (d === "W" && x === 0) ||
          (d === "E" && x === p.width - 1);
        if (edge || w & WALL[d]) out.push(`barrier(${x},${y},${DX[d]},${DY[d]}).`);
      }
    }
  }
  p.robots.forEach((r, i) => out.push(`robot(${i}).`, `start(${i},${r.x},${r.y}).`));
  const t = p.target;
  out.push(t.robot === null ? `target_any(${t.x},${t.y}).` : `target(${t.robot},${t.x},${t.y}).`);
  const lb = relaxedDistanceTo(new Geometry(p), t.y * p.width + t.x);
  lb.forEach((d, i) => {
    if (d < RELAXED_INF) out.push(`lb(${i % p.width},${Math.floor(i / p.width)},${d}).`);
  });
  return out.join("\n");
}

function dirOf(dx: number, dy: number): Dir {
  const d = DIRS.find((k) => DX[k] === dx && DY[k] === dy);
  if (!d) throw new Error(`bad direction ${dx},${dy}`);
  return d;
}

export async function solveAsp(p: Puzzle, opts: AspOptions = {}): Promise<SolveResult> {
  if (isSolved(p, robotCells(p))) return { moves: [], optimal: true };
  const maxMoves = opts.maxMoves ?? 30;
  const deadline = opts.timeoutMs !== undefined ? Date.now() + opts.timeoutMs : Infinity;
  const [cmd, baseArgs] = splitCommand(opts.command ?? process.env.RRB_CLINGO ?? "clingo");
  const input = ENCODING + "\n" + puzzleToFacts(p);

  // skip horizons the relaxed distance already rules out
  const lb = relaxedDistanceTo(new Geometry(p), p.target.y * p.width + p.target.x);
  const cells = robotCells(p);
  const relevant = p.target.robot === null ? cells : [cells[p.target.robot]];
  const first = Math.max(1, Math.min(...relevant.map((c) => lb[c])));
  if (first >= RELAXED_INF) return { moves: null, optimal: true, detail: "target unreachable" };

  for (let horizon = first; horizon <= maxMoves; horizon++) {
    const left = deadline - Date.now();
    if (left <= 0) return { moves: null, optimal: false, detail: `timeout after horizon ${horizon - 1}` };
    const args = [...baseArgs, "-", "--outf=2", "-c", `horizon=${horizon}`, ...(opts.extraArgs ?? [])];
    const res = await run(cmd, args, { input, timeoutMs: Number.isFinite(left) ? left : undefined });
    if (res.timedOut) return { moves: null, optimal: false, detail: `timeout in horizon ${horizon}` };

    let json: any;
    try {
      json = JSON.parse(res.stdout);
    } catch {
      throw new Error(`clingo produced no JSON (exit ${res.code}): ${res.stderr.slice(0, 500)}`);
    }
    if (json.Result === "UNSATISFIABLE") continue;
    if (json.Result !== "SATISFIABLE") return { moves: null, optimal: false, detail: `clingo: ${json.Result}` };
    const witness = json.Call?.[0]?.Witnesses?.[0];
    if (!witness) throw new Error("clingo reported SATISFIABLE without a witness");
    return { moves: parseMoves(witness.Value as string[]), optimal: true };
  }
  return { moves: null, optimal: false, detail: `no solution within ${maxMoves} moves` };
}

function parseMoves(atoms: string[]): Move[] {
  return atoms
    .map((atom) => {
      const m = /^move\((\d+),(-?\d+),(-?\d+),(\d+)\)$/.exec(atom);
      if (!m) return null;
      return { t: +m[4], move: { robot: +m[1], dir: dirOf(+m[2], +m[3]) } };
    })
    .filter((x): x is { t: number; move: Move } => x !== null)
    .sort((a, b) => a.t - b.t)
    .map((x) => x.move);
}
