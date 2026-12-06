export const ROBOT_COLORS = ["red", "green", "yellow", "blue", "black"] as const;
export type RobotColor = (typeof ROBOT_COLORS)[number];

export const DIRECTIONS = ["N", "E", "S", "W"] as const;
export type Direction = (typeof DIRECTIONS)[number];

export interface Cell {
  x: number;
  y: number;
}

export interface Move {
  robot: RobotColor;
  dir: Direction;
}

export type Robots = Partial<Record<RobotColor, Cell>>;

export interface Mirror {
  cell: Cell;
  lean: "left" | "right";
  /** null bounces every robot, a colour lets that same colour pass through. */
  robot: RobotColor | null;
}

export interface Target {
  /** null accepts any robot. */
  robot: RobotColor | null;
  cell: Cell;
}

export interface Puzzle {
  id: string;
  width: number;
  height: number;
  /** bit x of hWalls[row] walls the north edge of cell (x, row); height + 1 rows. */
  hWalls: number[];
  /** bit y of vWalls[col] walls the west edge of cell (col, y); width + 1 columns. */
  vWalls: number[];
  robots: Robots;
  target: Target;
  mirrors: Mirror[];
  /** Optimal depth established elsewhere, when one is known. */
  expected?: number;
}

export function parsePuzzle(input: unknown): Puzzle {
  const raw = asRecord(input, "puzzle");
  const width = asInteger(raw.width, "width", 1, 16);
  const height = asInteger(raw.height, "height", 1, 16);
  const puzzle: Puzzle = {
    id: asString(raw.id, "id"),
    width,
    height,
    hWalls: withBorders(asWalls(raw.hWalls, "hWalls", height + 1, width), height, width),
    vWalls: withBorders(asWalls(raw.vWalls, "vWalls", width + 1, height), width, height),
    robots: asRobots(raw.robots, width, height),
    target: asTarget(raw.target, width, height),
    mirrors: asMirrors(raw.mirrors, width, height),
    expected: raw.expected === undefined ? undefined : asInteger(raw.expected, "expected", 0, 500),
  };

  if (puzzle.target.robot !== null && !puzzle.robots[puzzle.target.robot]) {
    throw new Error(`target.robot: "${puzzle.target.robot}" is not on the board`);
  }
  for (const [color, cell] of Object.entries(puzzle.robots)) {
    if (puzzle.mirrors.some((mirror) => sameCell(mirror.cell, cell))) {
      throw new Error(`robots.${color}: starts on a mirror at (${cell.x}, ${cell.y})`);
    }
  }
  return puzzle;
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.x === b.x && a.y === b.y;
}

function mask(bits: number): number {
  return (1 << bits) - 1;
}

function withBorders(rows: number[], lastIndex: number, bits: number): number[] {
  rows[0] |= mask(bits);
  rows[lastIndex] |= mask(bits);
  return rows;
}

function asWalls(value: unknown, path: string, count: number, bits: number): number[] {
  if (!Array.isArray(value)) throw new Error(`${path}: expected ${count} rows`);
  if (value.length !== count) throw new Error(`${path}: expected ${count} rows, got ${value.length}`);
  return value.map((row, index) => {
    const number = typeof row === "string" ? Number(row) : row;
    if (typeof number !== "number" || !Number.isInteger(number) || number < 0) {
      throw new Error(`${path}[${index}]: expected a non-negative integer`);
    }
    if ((number & ~mask(bits)) !== 0) throw new Error(`${path}[${index}]: only ${bits} bits fit this board`);
    return number;
  });
}

function asRobots(value: unknown, width: number, height: number): Robots {
  const raw = asRecord(value, "robots");
  const robots: Robots = {};
  const taken = new Set<string>();
  for (const [color, at] of Object.entries(raw)) {
    if (!isRobotColor(color)) throw new Error(`robots.${color}: unknown robot`);
    const cell = asCell(at, `robots.${color}`, width, height);
    const id = `${cell.x},${cell.y}`;
    if (taken.has(id)) throw new Error(`robots.${color}: another robot already stands on (${id})`);
    taken.add(id);
    robots[color] = cell;
  }
  if (taken.size === 0) throw new Error("robots: at least one robot is required");
  return robots;
}

function asTarget(value: unknown, width: number, height: number): Target {
  const raw = asRecord(value, "target");
  const robot = raw.robot;
  if (robot !== null && !isRobotColor(robot)) throw new Error("target.robot: expected a robot or null");
  return { robot, cell: asCell(raw.cell, "target.cell", width, height) };
}

function asMirrors(value: unknown, width: number, height: number): Mirror[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error("mirrors: expected an array");
  const mirrors = value.map((entry, index) => {
    const path = `mirrors[${index}]`;
    const raw = asRecord(entry, path);
    const robot = raw.robot ?? null;
    if (robot !== null && !isRobotColor(robot)) throw new Error(`${path}.robot: expected a robot or null`);
    if (raw.lean !== "left" && raw.lean !== "right") throw new Error(`${path}.lean: expected "left" or "right"`);
    const lean: Mirror["lean"] = raw.lean;
    return { cell: asCell(raw.cell, `${path}.cell`, width, height), lean, robot };
  });
  for (let i = 0; i < mirrors.length; i++) {
    for (let j = i + 1; j < mirrors.length; j++) {
      if (sameCell(mirrors[i].cell, mirrors[j].cell)) throw new Error(`mirrors[${j}]: duplicate of mirrors[${i}]`);
    }
  }
  return mirrors;
}

function asCell(value: unknown, path: string, width: number, height: number): Cell {
  if (!Array.isArray(value) || value.length !== 2) throw new Error(`${path}: expected [x, y]`);
  return { x: asInteger(value[0], `${path}[0]`, 0, width - 1), y: asInteger(value[1], `${path}[1]`, 0, height - 1) };
}

function asInteger(value: unknown, path: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${path}: expected an integer in [${min}, ${max}]`);
  }
  return value;
}

function asString(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) throw new Error(`${path}: expected a non-empty string`);
  return value;
}

function asRecord(value: unknown, path: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error(`${path}: expected an object`);
  return value as Record<string, unknown>;
}

function isRobotColor(value: unknown): value is RobotColor {
  return (ROBOT_COLORS as readonly unknown[]).includes(value);
}
