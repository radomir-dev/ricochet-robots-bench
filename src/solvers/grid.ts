// Vendored from the rrb-new-solvers bundle: its own minimal board model, kept so the search
// runs unchanged. Our Puzzle is converted into this one in ./index.ts.

/**
 * Minimal board model shared by the new solvers.
 *
 * Coordinates: x grows east, y grows south, cell index = y * width + x.
 * Walls are a per-cell bitmask (N=1, E=2, S=4, W=8). The board edge is always
 * a wall. `normalizeWalls` mirrors every wall onto the neighbouring cell so
 * either side may be specified.
 */

export type Dir = "N" | "E" | "S" | "W";
export const DIRS: readonly Dir[] = ["N", "E", "S", "W"];

export const WALL: Record<Dir, number> = { N: 1, E: 2, S: 4, W: 8 };
export const DX: Record<Dir, number> = { N: 0, E: 1, S: 0, W: -1 };
export const DY: Record<Dir, number> = { N: -1, E: 0, S: 1, W: 0 };
export const OPPOSITE: Record<Dir, Dir> = { N: "S", E: "W", S: "N", W: "E" };

export interface Point {
  x: number;
  y: number;
}

export interface Puzzle {
  width: number;
  height: number;
  /** length width*height, bitmask of WALL flags */
  walls: number[];
  /** robot positions; the array index is the robot id */
  robots: Point[];
  /** robot === null means "any robot may reach the target" */
  target: Point & { robot: number | null };
}

export interface Move {
  robot: number;
  dir: Dir;
}

export const idx = (p: Puzzle, x: number, y: number) => y * p.width + x;
export const pt = (p: Puzzle, i: number): Point => ({ x: i % p.width, y: Math.floor(i / p.width) });

export function normalizeWalls(p: Puzzle): Puzzle {
  const walls = p.walls.slice();
  for (let y = 0; y < p.height; y++) {
    for (let x = 0; x < p.width; x++) {
      const i = y * p.width + x;
      if (y === 0) walls[i] |= WALL.N;
      if (y === p.height - 1) walls[i] |= WALL.S;
      if (x === 0) walls[i] |= WALL.W;
      if (x === p.width - 1) walls[i] |= WALL.E;
      for (const d of DIRS) {
        if (walls[i] & WALL[d]) {
          const nx = x + DX[d];
          const ny = y + DY[d];
          if (nx >= 0 && ny >= 0 && nx < p.width && ny < p.height) {
            walls[ny * p.width + nx] |= WALL[OPPOSITE[d]];
          }
        }
      }
    }
  }
  return { ...p, walls };
}

/**
 * Precomputed geometry: for each cell and direction, the neighbour index or -1
 * when a wall/edge blocks the way.
 */
export class Geometry {
  readonly n: number;
  readonly next: Int32Array; // [cell * 4 + dirIndex]
  constructor(readonly puzzle: Puzzle) {
    const p = puzzle;
    this.n = p.width * p.height;
    this.next = new Int32Array(this.n * 4).fill(-1);
    for (let i = 0; i < this.n; i++) {
      const x = i % p.width;
      const y = (i / p.width) | 0;
      DIRS.forEach((d, k) => {
        if (!(p.walls[i] & WALL[d])) this.next[i * 4 + k] = (y + DY[d]) * p.width + (x + DX[d]);
      });
    }
  }

  /** Slide from `from` in direction k until a wall or an occupied cell. */
  slide(from: number, k: number, occupied: (cell: number) => boolean): number {
    let c = from;
    for (;;) {
      const nx = this.next[c * 4 + k];
      if (nx < 0 || occupied(nx)) return c;
      c = nx;
    }
  }
}

/** Apply a move to a list of robot cell indices (returns a new array). */
export function applyMove(g: Geometry, cells: number[], m: Move): number[] {
  const k = DIRS.indexOf(m.dir);
  const out = cells.slice();
  out[m.robot] = g.slide(cells[m.robot], k, (c) => cells.some((o, j) => j !== m.robot && o === c));
  return out;
}

export function robotCells(p: Puzzle): number[] {
  return p.robots.map((r) => idx(p, r.x, r.y));
}

export function isSolved(p: Puzzle, cells: number[]): boolean {
  const t = idx(p, p.target.x, p.target.y);
  return p.target.robot === null ? cells.includes(t) : cells[p.target.robot] === t;
}

/** Replays a solution and reports whether it reaches the target (and is non-trivial per move). */
export function verify(p: Puzzle, moves: Move[]): { ok: boolean; reason?: string } {
  const g = new Geometry(p);
  let cells = robotCells(p);
  for (const [i, m] of moves.entries()) {
    if (m.robot < 0 || m.robot >= cells.length) return { ok: false, reason: `move ${i}: bad robot ${m.robot}` };
    cells = applyMove(g, cells, m);
  }
  return isSolved(p, cells) ? { ok: true } : { ok: false, reason: "target not reached" };
}

export function render(p: Puzzle): string {
  const cells = robotCells(p);
  const t = idx(p, p.target.x, p.target.y);
  const rows: string[] = [];
  for (let y = 0; y < p.height; y++) {
    let top = "";
    let mid = "";
    for (let x = 0; x < p.width; x++) {
      const i = y * p.width + x;
      top += "+" + (p.walls[i] & WALL.N ? "--" : "  ");
      const r = cells.indexOf(i);
      const ch = r >= 0 ? String(r) + (i === t ? "*" : " ") : i === t ? " *" : "  ";
      mid += (p.walls[i] & WALL.W ? "|" : " ") + ch;
    }
    rows.push(top + "+", mid + "|");
  }
  rows.push("+--".repeat(p.width) + "+");
  return rows.join("\n");
}

/**
 * Relaxed distance from every cell to `target`: the robot may stop on any cell
 * of its line, walls still block and other robots are ignored. This is a lower
 * bound on the real number of moves the robot itself needs (Infinity = can
 * never get there). Lines are symmetric, so a BFS from the target suffices.
 */
export function relaxedDistanceTo(g: Geometry, target: number): Int32Array {
  const INF = 0x3fffffff;
  const dist = new Int32Array(g.n).fill(INF);
  dist[target] = 0;
  let frontier = [target];
  for (let d = 1; frontier.length; d++) {
    const next: number[] = [];
    for (const c of frontier) {
      for (let k = 0; k < 4; k++) {
        let x = g.next[c * 4 + k];
        while (x >= 0) {
          if (dist[x] === INF) {
            dist[x] = d;
            next.push(x);
          }
          x = g.next[x * 4 + k];
        }
      }
    }
    frontier = next;
  }
  return dist;
}

export const RELAXED_INF = 0x3fffffff;
