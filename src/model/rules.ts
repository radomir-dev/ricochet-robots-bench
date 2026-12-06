import {
  ROBOT_COLORS,
  type Cell,
  type Direction,
  type Mirror,
  type Move,
  type Puzzle,
  type RobotColor,
  type Robots,
} from "./puzzle";

const DELTAS: Record<Direction, Cell> = {
  N: { x: 0, y: -1 },
  E: { x: 1, y: 0 },
  S: { x: 0, y: 1 },
  W: { x: -1, y: 0 },
};

const DEFLECT: Record<Direction, Record<Mirror["lean"], Direction>> = {
  N: { left: "W", right: "E" },
  E: { left: "S", right: "N" },
  S: { left: "E", right: "W" },
  W: { left: "N", right: "S" },
};

export function hasWall(puzzle: Puzzle, cell: Cell, dir: Direction): boolean {
  switch (dir) {
    case "N":
      return (puzzle.hWalls[cell.y] & (1 << cell.x)) !== 0;
    case "S":
      return (puzzle.hWalls[cell.y + 1] & (1 << cell.x)) !== 0;
    case "W":
      return (puzzle.vWalls[cell.x] & (1 << cell.y)) !== 0;
    case "E":
      return (puzzle.vWalls[cell.x + 1] & (1 << cell.y)) !== 0;
  }
}

export function mirrorAt(puzzle: Puzzle, cell: Cell): Mirror | undefined {
  return puzzle.mirrors.find((mirror) => mirror.cell.x === cell.x && mirror.cell.y === cell.y);
}

export function robotAt(robots: Robots, cell: Cell, except: RobotColor | null = null): RobotColor | null {
  for (const color of ROBOT_COLORS) {
    if (color === except) continue;
    const at = robots[color];
    if (at && at.x === cell.x && at.y === cell.y) return color;
  }
  return null;
}

export function step(puzzle: Puzzle, cell: Cell, dir: Direction): Cell | null {
  if (hasWall(puzzle, cell, dir)) return null;
  const next = { x: cell.x + DELTAS[dir].x, y: cell.y + DELTAS[dir].y };
  if (next.x < 0 || next.y < 0 || next.x >= puzzle.width || next.y >= puzzle.height) return null;
  return next;
}

/** Where a robot comes to rest after a maximal slide, or null when the move does not move it. */
export function slide(puzzle: Puzzle, robots: Robots, robot: RobotColor, dir: Direction): Cell | null {
  const start = robots[robot];
  if (!start) return null;

  let cell = start;
  let heading = dir;
  const trail = new Set<string>();
  for (;;) {
    const key = `${cell.x},${cell.y},${heading}`;
    if (trail.has(key)) return null; // bouncing between mirrors forever leaves nowhere to rest
    trail.add(key);

    const next = step(puzzle, cell, heading);
    if (!next || robotAt(robots, next, robot)) break; // the moving robot's own cell is not in its way

    const mirror = mirrorAt(puzzle, next);
    if (mirror && bounces(mirror, robot)) heading = DEFLECT[heading][mirror.lean];
    cell = next;
  }

  if (cell.x === start.x && cell.y === start.y) return null;
  return mirrorAt(puzzle, cell) ? null : cell;
}

export function legalMoves(puzzle: Puzzle, robots: Robots): Move[] {
  const moves: Move[] = [];
  for (const robot of ROBOT_COLORS) {
    if (!robots[robot]) continue;
    for (const dir of ["N", "E", "S", "W"] as const) {
      if (slide(puzzle, robots, robot, dir)) moves.push({ robot, dir });
    }
  }
  return moves;
}

export function applyMove(puzzle: Puzzle, robots: Robots, move: Move): Robots | null {
  const to = slide(puzzle, robots, move.robot, move.dir);
  if (!to) return null;
  return { ...robots, [move.robot]: to };
}

export function isSolved(puzzle: Puzzle, robots: Robots): boolean {
  const { robot, cell } = puzzle.target;
  if (robot === null) return robotAt(robots, cell) !== null;
  const at = robots[robot];
  return at !== undefined && at.x === cell.x && at.y === cell.y;
}

function bounces(mirror: Mirror, robot: RobotColor): boolean {
  return mirror.robot === null || mirror.robot !== robot;
}
