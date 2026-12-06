import type { Cell, Direction, Puzzle } from "./puzzle";
import { slide } from "./rules";

const DIRECTIONS: Direction[] = ["N", "E", "S", "W"];
const STEPS: Record<Direction, Cell> = {
  N: { x: 0, y: -1 },
  E: { x: 1, y: 0 },
  S: { x: 0, y: 1 },
  W: { x: -1, y: 0 },
};

/** A slide a helper can cut short: it starts at `from`, stops at `stopsAt` because of `support`. */
export interface Transition {
  from: Cell;
  dir: Direction;
  stopsAt: Cell;
  support: Cell;
}

/**
 * The slide graph of a board with no robots on it, and what follows from it: components,
 * reachability between tiles, and the transitions a helper robot can create.
 *
 * The transition argument assumes a slide keeps its heading, so a slide a mirror turns yields
 * no transitions.
 */
export interface PuzzleGraph {
  /** Where a lone robot comes to rest, or null when it cannot move. */
  slide(cell: Cell, dir: Direction): Cell | null;
  /** Identifier of the strongly connected component the cell belongs to. */
  component(cell: Cell): number;
  /** Components reachable from the cell without help. */
  down(cell: Cell): Set<number>;
  /** Components that can reach the cell without help. */
  up(cell: Cell): Set<number>;
  /** Whether a lone robot can get from one tile to the other. */
  connected(from: Cell, to: Cell): boolean;
  readonly transitions: readonly Transition[];
}

export function analyse(puzzle: Puzzle): PuzzleGraph {
  const { width, height } = puzzle;
  const size = width * height;
  const indexOf = (cell: Cell): number => cell.y * width + cell.x;
  const cellAt = (index: number): Cell => ({ x: index % width, y: Math.floor(index / width) });
  const inside = (cell: Cell): boolean => cell.x >= 0 && cell.y >= 0 && cell.x < width && cell.y < height;

  const slides: number[][] = [];
  for (let index = 0; index < size; index++) {
    const cell = cellAt(index);
    slides.push(DIRECTIONS.map((dir) => {
      const end = slide(puzzle, { red: cell }, "red", dir);
      return end ? indexOf(end) : -1;
    }));
  }

  const reach: boolean[][] = [];
  for (let start = 0; start < size; start++) reach.push(closure(start, size, slides));

  const component: number[] = new Array<number>(size).fill(-1);
  for (let cell = 0; cell < size; cell++) {
    if (component[cell] >= 0) continue;
    for (let other = 0; other < size; other++) {
      if (component[other] < 0 && reach[cell][other] && reach[other][cell]) component[other] = cell;
    }
  }

  return {
    slide: (cell, dir) => {
      const end = slides[indexOf(cell)][DIRECTIONS.indexOf(dir)];
      return end < 0 ? null : cellAt(end);
    },
    component: (cell) => component[indexOf(cell)],
    down: (cell) => componentsOf(reach[indexOf(cell)], component),
    up: (cell) => {
      const column = indexOf(cell);
      return componentsOf(reach.map((row) => row[column]), component);
    },
    connected: (from, to) => reach[indexOf(from)][indexOf(to)],
    transitions: transitions(slides, cellAt, indexOf, inside),
  };
}

/** Every cell reachable from `start`, itself included. */
function closure(start: number, size: number, slides: number[][]): boolean[] {
  const seen = new Array<boolean>(size).fill(false);
  const frontier = [start];
  seen[start] = true;

  while (frontier.length > 0) {
    const current = frontier.pop() as number;
    for (const end of slides[current]) {
      if (end < 0 || seen[end]) continue;
      seen[end] = true;
      frontier.push(end);
    }
  }
  return seen;
}

function componentsOf(reached: boolean[], component: number[]): Set<number> {
  const found = new Set<number>();
  for (let index = 0; index < reached.length; index++) if (reached[index]) found.add(component[index]);
  return found;
}

function transitions(
  slides: number[][],
  cellAt: (index: number) => Cell,
  indexOf: (cell: Cell) => number,
  inside: (cell: Cell) => boolean,
): Transition[] {
  const found: Transition[] = [];

  for (let index = 0; index < slides.length; index++) {
    const from = cellAt(index);
    for (let direction = 0; direction < DIRECTIONS.length; direction++) {
      const endIndex = slides[index][direction];
      if (endIndex < 0) continue;

      const dir = DIRECTIONS[direction];
      const end = cellAt(endIndex);
      if (from.x !== end.x && from.y !== end.y) continue; // a mirror turned the slide

      const step = STEPS[dir];
      for (let cell = { x: from.x + step.x, y: from.y + step.y }; inside(cell) && indexOf(cell) !== endIndex; ) {
        const support = { x: cell.x + step.x, y: cell.y + step.y };
        if (inside(support)) found.push({ from, dir, stopsAt: { ...cell }, support });
        cell = { x: cell.x + step.x, y: cell.y + step.y };
      }
    }
  }
  return found;
}
