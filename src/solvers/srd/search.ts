import { DIRS, Geometry, Move, Puzzle, applyMove, isSolved, robotCells } from "./model";
import { RELAXED_INF, relaxedDistanceTo } from "./model";

/**
 * Fast, non-optimal solver after Hůla, Adamczyk & Janota, "Fast Heuristic for
 * Ricochet Robots" (ICAART 2023).
 *
 * The paper searches only "simple reverse dependency" (SRD) plans: the robots
 * form a help tree, every robot helps at most once, and a helper first parks
 * on a supporting cell so the robot it helps can stop where it needs to.
 * The authors report ~94% of optimal solutions on random 16x16 boards have
 * this shape. They do not publish code and leave out their realizability
 * check, so this is an independent reconstruction of the idea:
 *
 *   plan(R -> goal, frozen robots):
 *     - R alone: single-robot BFS, every other robot standing still;
 *     - or, for each unused helper H and supporting cell s:
 *         plan(H -> s, frozen + R), then R alone from the new configuration.
 *
 * Branch and bound keeps the best plan found so far; relaxed distances
 * ("stop anywhere") are the lower bounds. Every candidate is replayed on the
 * real board, so returned plans are always valid. The result is optimal
 * *within the SRD space* only when the search ran to completion.
 */

export interface SrdOptions {
  /** never return plans longer than this */
  maxMoves?: number;
  /** wall-clock budget; on expiry the best plan so far is returned */
  timeoutMs?: number;
  /** max depth of the help tree (1 = target alone, 2 = one helper, ...); default robots count */
  maxHelpDepth?: number;
  /**
   * "fast": helper-first plans only.
   * "full" (default): fast pass, then a refining pass that also tries
   * "target moves part way, helper parks, target finishes" and only looks for
   * strictly shorter plans. ~15-25x slower, noticeably better plans.
   */
  mode?: "fast" | "full";
}

export interface SrdResult {
  moves: Move[] | null;
  /** proven optimal (only when the plan length equals the relaxed lower bound) */
  optimal: boolean;
  /** search finished before the timeout, i.e. best in the SRD space */
  complete: boolean;
  nodes: number;
}

interface Plan {
  moves: Move[];
  cells: number[];
}

class Timeout extends Error {}

export function solveSrd(p: Puzzle, opts: SrdOptions = {}): SrdResult {
  const g = new Geometry(p);
  const start = robotCells(p);
  if (isSolved(p, start)) return { moves: [], optimal: true, complete: true, nodes: 0 };

  const maxMoves = opts.maxMoves ?? 30;
  const deadline = opts.timeoutMs !== undefined ? Date.now() + opts.timeoutMs : Infinity;
  const maxDepth = opts.maxHelpDepth ?? p.robots.length;
  let targetFirst = false;
  const goal = p.target.y * p.width + p.target.x;
  let nodes = 0;
  let best: Plan | null = null;

  // relaxed distance maps are reused across the search
  const relaxedCache = new Map<number, Int32Array>();
  const relaxed = (cell: number) => {
    let d = relaxedCache.get(cell);
    if (!d) relaxedCache.set(cell, (d = relaxedDistanceTo(g, cell)));
    return d;
  };

  const tick = () => {
    if ((++nodes & 255) === 0 && Date.now() > deadline) throw new Timeout();
  };

  /** Single-robot BFS (others frozen). Returns distance and parent maps. */
  const bfs = (cells: number[], robot: number) => {
    const occ = new Uint8Array(g.n);
    cells.forEach((c, j) => j !== robot && (occ[c] = 1));
    const dist = new Int32Array(g.n).fill(-1);
    const prev = new Int32Array(g.n).fill(-1);
    const pdir = new Int8Array(g.n).fill(-1);
    const src = cells[robot];
    dist[src] = 0;
    const queue = [src];
    for (let qi = 0; qi < queue.length; qi++) {
      const c = queue[qi];
      for (let k = 0; k < 4; k++) {
        const to = g.slide(c, k, (x) => occ[x] === 1);
        if (to !== c && dist[to] < 0) {
          dist[to] = dist[c] + 1;
          prev[to] = c;
          pdir[to] = k;
          queue.push(to);
        }
      }
    }
    const path = (to: number): Move[] | null => {
      if (dist[to] < 0) return null;
      const out: Move[] = [];
      for (let c = to; c !== src; c = prev[c]) out.push({ robot, dir: DIRS[pdir[c]] });
      return out.reverse();
    };
    return { dist, path };
  };

  const replay = (cells: number[], moves: Move[]) => moves.reduce((cs, m) => applyMove(g, cs, m), cells);

  /**
   * Cells `robot` slides across when `without` is lifted off the board. A
   * helper parked at s can only change the robot's options if s is in this
   * set: the first slide it affects starts from a cell reachable without it
   * and would otherwise have passed over s.
   */
  const swept = (cells: number[], robot: number, without: number) => {
    const occ = new Uint8Array(g.n);
    cells.forEach((c, j) => j !== robot && j !== without && (occ[c] = 1));
    const seen = new Uint8Array(g.n);
    const out = new Uint8Array(g.n);
    const queue = [cells[robot]];
    seen[cells[robot]] = 1;
    for (let qi = 0; qi < queue.length; qi++) {
      const c = queue[qi];
      for (let k = 0; k < 4; k++) {
        let x = c;
        for (let nx = g.next[x * 4 + k]; nx >= 0 && !occ[nx]; nx = g.next[x * 4 + k]) {
          out[nx] = 1;
          x = nx;
        }
        if (!seen[x]) {
          seen[x] = 1;
          queue.push(x);
        }
      }
    }
    return out;
  };

  /**
   * Best plan (≤ budget moves) that brings `robot` to `target`, moving only
   * `robot` and robots not in `frozen`. Returns null if none found.
   */
  const plan = (cells: number[], robot: number, target: number, frozen: Set<number>, budget: number, depth: number): Plan | null => {
    tick();
    if (budget <= 0) return null;
    const lbMap = relaxed(target);
    if (lbMap[cells[robot]] > budget) return null;

    let bestLocal: Plan | null = null;
    const accept = (moves: Move[], endCells: number[]) => {
      if (moves.length <= budget && (!bestLocal || moves.length < bestLocal.moves.length) && endCells[robot] === target) {
        bestLocal = { moves, cells: endCells };
        budget = moves.length - 1; // only strictly better plans from here on
        // root level: publish right away so a timeout keeps the incumbent
        if (frozen.size === 0 && (!best || moves.length < best.moves.length)) best = bestLocal;
      }
    };

    // 1. robot alone
    const alone = bfs(cells, robot);
    const direct = alone.path(target);
    if (direct) accept(direct, replay(cells, direct));
    if (depth <= 1 || budget < 2) return bestLocal;

    // 2. a helper parks on a supporting cell first
    const frozenNext = new Set(frozen).add(robot);
    const helpers = cells.map((_, j) => j).filter((j) => j !== robot && !frozen.has(j));
    const free = (c: number, cs: number[]) => !cs.includes(c);

    const tryHelpers = (base: number[], prefix: Move[]) => {
      for (const h of helpers) {
        // candidate supporting cells, scored by how short the robot's own path becomes
        const hRelaxed = relaxed(base[h]);
        const useful = swept(base, robot, h);
        const cands: { s: number; dR: number; lbH: number }[] = [];
        for (let s = 0; s < g.n; s++) {
          if (!useful[s] || !free(s, base) || hRelaxed[s] >= RELAXED_INF) continue;
          const lbH = Math.max(1, hRelaxed[s]);
          if (prefix.length + lbH + Math.max(1, lbMap[base[robot]]) > budget) continue;
          tick();
          const parked = base.slice();
          parked[h] = s;
          const d = bfs(parked, robot).dist[target];
          if (d < 0 || prefix.length + lbH + d > budget) continue;
          cands.push({ s, dR: d, lbH });
        }
        cands.sort((a, b) => a.lbH + a.dR - (b.lbH + b.dR));
        const hAlone = bfs(base, h);
        for (const { s, dR, lbH } of cands) {
          if (prefix.length + lbH + dR > budget) continue;
          // helper's way to s: alone if possible, else recursively with help
          const hBudget = budget - prefix.length - dR;
          let sub: Plan | null = null;
          const hDirect = hAlone.path(s);
          if (hDirect && hDirect.length <= hBudget) sub = { moves: hDirect, cells: replay(base, hDirect) };
          if (depth > 2 && (!sub || sub.moves.length > lbH)) {
            const rec = plan(base, h, s, frozenNext, sub ? sub.moves.length - 1 : hBudget, depth - 1);
            if (rec) sub = rec;
          }
          if (!sub) continue;
          // robot finishes from the new configuration (recomputed exactly)
          const finish = bfs(sub.cells, robot).path(target);
          if (!finish) continue;
          const moves = [...prefix, ...sub.moves, ...finish];
          if (moves.length <= budget) accept(moves, replay(cells, moves));
        }
      }
    };

    tryHelpers(cells, []);

    // 3. robot first moves part way, then a helper parks, then the robot finishes
    if (targetFirst && budget >= 3) {
      const order: number[] = [];
      for (let c = 0; c < g.n; c++) if (alone.dist[c] > 0 && c !== target) order.push(c);
      order.sort((a, b) => alone.dist[a] + lbMap[a] - (alone.dist[b] + lbMap[b]));
      for (const q of order) {
        if (alone.dist[q] + Math.max(1, lbMap[q]) + 1 > budget) continue;
        const pre = alone.path(q)!;
        tryHelpers(replay(cells, pre), pre);
      }
    }
    return bestLocal;
  };

  const robotsToTry = p.target.robot === null ? start.map((_, j) => j) : [p.target.robot];
  let complete = true;
  const lowerBound = Math.min(...robotsToTry.map((r) => relaxed(goal)[start[r]]));
  const phases = (opts.mode ?? "full") === "full" ? [false, true] : [false];
  try {
    for (const phase of phases) {
      targetFirst = phase;
      for (const r of robotsToTry) {
        const cur = best as Plan | null;
        if (cur && cur.moves.length <= lowerBound) break; // provably optimal already
        const budget = cur ? cur.moves.length - 1 : maxMoves;
        const found = plan(start, r, goal, new Set(), budget, maxDepth);
        if (found && (!best || found.moves.length < (best as Plan).moves.length)) best = found;
      }
    }
  } catch (e) {
    if (!(e instanceof Timeout)) throw e;
    complete = false;
  }

  const finalBest = best as Plan | null;
  return {
    moves: finalBest ? finalBest.moves : null,
    optimal: !!finalBest && finalBest.moves.length === lowerBound,
    complete,
    nodes,
  };
}
