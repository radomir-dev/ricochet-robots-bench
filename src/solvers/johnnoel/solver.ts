import {
  ROBOT_COLORS,
  type Cell,
  type Direction,
  type Move,
  type Puzzle,
  type Robots,
} from "../../model/puzzle";
import { isSolved, slide } from "../../model/rules";
import type { SolveOptions, SolveResult, Solver } from "../types";

const DIRECTIONS: Direction[] = ["N", "E", "S", "W"];
const DEFAULT_MAX_STATES = 1_000_000;

interface Node {
  robots: Robots;
  depth: number;
  parent: Node | null;
  move: Move | null;
}

/**
 * johnnoel/ricochet-robots-solver: A* over robot arrangements with a lower bound taken from a
 * precomputed slide distance to the target. Credit and licence: LICENSE beside this file.
 *
 * The search is theirs, not ours: a state seen once is never revisited, so the first path that
 * reaches it wins even when a shorter one exists. That leaves the returned depth unproven, which
 * is what `complete: false` reports.
 */
export class JohnnoelSolver implements Solver {
  readonly name = "johnnoel";
  readonly version = "0.1.0";
  readonly capabilities = { robots: { max: 5 }, mirrors: "none" as const, maxSize: "16x16" };

  async solve(puzzle: Puzzle, options: SolveOptions = {}): Promise<SolveResult> {
    const started = performance.now();
    const maxStates = options.maxStates ?? DEFAULT_MAX_STATES;
    const deadline = options.timeLimitMs === undefined ? Infinity : started + options.timeLimitMs;
    const root = { ...puzzle.robots };
    const elapsed = () => performance.now() - started;

    if (isSolved(puzzle, root)) return { depth: 0, moves: [], complete: true, states: 0, timeMs: elapsed() };

    const distance = distances(puzzle);
    const seen = new Set<string>([stateKey(puzzle, root)]);
    const queue = new Queue();
    const rootEstimate = heuristic(distance, root);
    if (rootEstimate === undefined) return { depth: -1, moves: null, complete: true, states: 0, timeMs: elapsed() };
    queue.push({ robots: root, depth: 0, parent: null, move: null }, rootEstimate);

    let states = 0;
    while (queue.size > 0) {
      if (states > maxStates || performance.now() > deadline) {
        return { depth: -1, moves: null, complete: false, states, timeMs: elapsed() };
      }

      const node = queue.pop();
      states++;

      for (const move of movesFor(puzzle, node)) {
        const to = slide(puzzle, node.robots, move.robot, move.dir);
        if (!to) continue;

        const next = { ...node.robots, [move.robot]: to };
        const key = stateKey(puzzle, next);
        if (seen.has(key)) continue;
        seen.add(key);

        const child: Node = { robots: next, depth: node.depth + 1, parent: node, move };
        if (isSolved(puzzle, next)) {
          return { depth: child.depth, moves: path(child), complete: false, states, timeMs: elapsed() };
        }

        const estimate = heuristic(distance, next);
        if (estimate !== undefined) queue.push(child, child.depth + estimate);
      }
    }

    return { depth: -1, moves: null, complete: true, states, timeMs: elapsed() };
  }
}

/** Target robot first, as upstream does, because that ordering is part of its answer. */
function movesFor(puzzle: Puzzle, node: Node): Move[] {
  const target = puzzle.target.robot;
  const order = target === null ? ROBOT_COLORS : [target, ...ROBOT_COLORS.filter((colour) => colour !== target)];

  const moves: Move[] = [];
  for (const robot of order) {
    if (!node.robots[robot]) continue;
    for (const dir of DIRECTIONS) moves.push({ robot, dir });
  }
  return moves;
}

/** Slide distance to the target for a lone robot, which ignores other robots and so never overestimates. */
function distances(puzzle: Puzzle): Map<number, number> {
  const distance = new Map<number, number>();
  const start = puzzle.target.cell;
  distance.set(index(start), 0);

  let frontier: Cell[] = [start];
  let depth = 0;
  while (frontier.length > 0) {
    depth++;
    const next: Cell[] = [];

    for (const cell of frontier) {
      for (const dir of DIRECTIONS) {
        const end = slide(puzzle, { red: cell }, "red", dir);
        if (!end) continue;

        for (const reached of along(cell, end)) {
          const key = index(reached);
          if (distance.has(key)) continue;
          distance.set(key, depth);
          next.push(reached);
        }
      }
    }
    frontier = next;
  }

  return distance;
}

function along(start: Cell, end: Cell): Cell[] {
  const cells: Cell[] = [];
  const stepX = Math.sign(end.x - start.x);
  const stepY = Math.sign(end.y - start.y);
  const length = Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y));

  for (let step = 1; step <= length; step++) cells.push({ x: start.x + step * stepX, y: start.y + step * stepY });
  return cells;
}

function heuristic(distance: Map<number, number>, robots: Robots): number | undefined {
  let best: number | undefined;
  for (const colour of ROBOT_COLORS) {
    const cell = robots[colour];
    if (!cell) continue;
    const value = distance.get(index(cell));
    if (value !== undefined && (best === undefined || value < best)) best = value;
  }
  return best;
}

function index(cell: Cell): number {
  return cell.y * 32 + cell.x;
}

/** The target robot keeps its identity; the rest are interchangeable. */
function stateKey(puzzle: Puzzle, robots: Robots): string {
  const target = puzzle.target.robot;
  const cells = ROBOT_COLORS.filter((colour) => robots[colour]).map(
    (colour) => `${colour}:${robots[colour]!.x},${robots[colour]!.y}`,
  );

  if (target === null) return cells.sort().join("|");
  const mine = `${robots[target]?.x},${robots[target]?.y}`;
  const rest = ROBOT_COLORS.filter((colour) => robots[colour] && colour !== target).map(
    (colour) => `${robots[colour]!.y},${robots[colour]!.x}`,
  );
  return `${mine}|${rest.sort().join("|")}`;
}

function path(node: Node): Move[] {
  const moves: Move[] = [];
  for (let current: Node | null = node; current?.move; current = current.parent) moves.push(current.move);
  return moves.toReversed();
}

/** Binary min-heap, standing in for the flatqueue dependency upstream uses. */
class Queue {
  private readonly items: Node[] = [];
  private readonly priorities: number[] = [];

  get size(): number {
    return this.items.length;
  }

  push(node: Node, priority: number): void {
    this.items.push(node);
    this.priorities.push(priority);

    let child = this.items.length - 1;
    while (child > 0) {
      const parent = (child - 1) >> 1;
      if (this.priorities[parent] <= this.priorities[child]) break;
      this.swap(parent, child);
      child = parent;
    }
  }

  pop(): Node {
    const top = this.items[0];
    const last = this.items.length - 1;
    this.swap(0, last);
    this.items.pop();
    this.priorities.pop();

    let parent = 0;
    for (;;) {
      const left = parent * 2 + 1;
      const right = left + 1;
      let smallest = parent;
      if (left < this.items.length && this.priorities[left] < this.priorities[smallest]) smallest = left;
      if (right < this.items.length && this.priorities[right] < this.priorities[smallest]) smallest = right;
      if (smallest === parent) break;
      this.swap(parent, smallest);
      parent = smallest;
    }
    return top;
  }

  private swap(left: number, right: number): void {
    [this.items[left], this.items[right]] = [this.items[right], this.items[left]];
    [this.priorities[left], this.priorities[right]] = [this.priorities[right], this.priorities[left]];
  }
}
