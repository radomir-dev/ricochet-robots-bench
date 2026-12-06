// Lireer/ricochet-robot-solver, a Rust solver, behind the adapter protocol.
//
// Its board is 16 by 16 with exactly four robots and no mirrors, and it has no concept of a
// colour outside red, blue, green and yellow. A smaller puzzle is sealed into the corner and its
// spare robots are parked in the padding; a full-size puzzle with fewer than four robots has
// nowhere safe to park them. JSON stops here: the Rust program reads a wall grid, four cells and
// a target.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const BINARY = join(HERE, "target", "release", "rrb-lireer");
const SIZE = 16;
const ROBOTS = ["red", "blue", "green", "yellow"];
const NORTH = 1;
const EAST = 2;
const SOUTH = 4;
const WEST = 8;

let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  try {
    process.stdout.write(`${JSON.stringify(solve(JSON.parse(input).puzzle))}\n`);
  } catch (error) {
    process.stderr.write(`${error?.stack ?? error}\n`);
    process.exitCode = 1;
  }
});

function solve(puzzle) {
  const unsupported = unsupportedReason(puzzle);
  if (unsupported) return { unsupported };

  build();
  const request = `${grid(puzzle)}\n${placeRobots(puzzle).map(cellOf).join(" ")}\n${cellOf(puzzle.target.cell)} ${puzzle.target.robot ?? "any"}\n`;
  const board = spawnSync(BINARY, { input: request, encoding: "utf8" });
  if (board.status !== 0) throw new Error(`lireer: the solver exited with ${board.status}\n${board.stderr}`);

  const [depth, timeMs, ...moves] = board.stdout.trim().split(/\s+/);
  if (Number(depth) < 0) return { depth: -1, moves: null, complete: true, timeMs: Number(timeMs) };

  return {
    depth: Number(depth),
    moves: moves.map((move) => ({ robot: ROBOTS[Number(move[0])], dir: move[1] })),
    complete: true,
    timeMs: Number(timeMs),
  };
}

function unsupportedReason(puzzle) {
  if (puzzle.mirrors?.length) return "this solver predates mirrors and cannot express them";
  if (puzzle.width > SIZE || puzzle.height > SIZE) return `boards are at most ${SIZE} by ${SIZE}`;
  for (const colour of Object.keys(puzzle.robots)) {
    if (!ROBOTS.includes(colour)) return `this solver has no ${colour} robot`;
  }

  const spares = ROBOTS.filter((colour) => !puzzle.robots[colour]).length;
  if (spares > 0 && puzzle.width === SIZE && puzzle.height === SIZE) {
    return `${ROBOTS.length - spares} robots on a full board leaves nowhere safe to park the spare ${spares}`;
  }
  return undefined;
}

/** Four cells in red, blue, green, yellow order, with missing robots parked outside the board. */
function placeRobots(puzzle) {
  const cells = ROBOTS.map((colour) => puzzle.robots[colour] ?? null);
  const taken = new Set(cells.filter(Boolean).map((cell) => `${cell.x},${cell.y}`));
  for (let y = SIZE - 1; y >= 0; y--) {
    for (let x = SIZE - 1; x >= 0; x--) {
      const empty = cells.indexOf(null);
      if (empty < 0) return cells;
      if (x < puzzle.width && y < puzzle.height) continue;
      if (taken.has(`${x},${y}`)) continue;
      cells[empty] = { x, y };
      taken.add(`${x},${y}`);
    }
  }
  throw new Error("lireer: no padding left to park a spare robot");
}

function grid(puzzle) {
  const cells = Array.from({ length: SIZE * SIZE }, () => 0);
  const wall = (x, y, bit) => (cells[y * SIZE + x] |= bit);

  for (let y = 0; y < puzzle.height; y++) {
    for (let x = 0; x < puzzle.width; x++) {
      if ((puzzle.hWalls[y] >> x) & 1) wall(x, y, NORTH);
      if ((puzzle.hWalls[y + 1] >> x) & 1) wall(x, y, SOUTH);
      if ((puzzle.vWalls[x] >> y) & 1) wall(x, y, WEST);
      if ((puzzle.vWalls[x + 1] >> y) & 1) wall(x, y, EAST);
    }
  }

  for (let x = 0; x < puzzle.width; x++) if (puzzle.height < SIZE) wall(x, puzzle.height - 1, SOUTH);
  for (let y = 0; y < puzzle.height; y++) if (puzzle.width < SIZE) wall(puzzle.width - 1, y, EAST);
  for (let x = 0; x < SIZE; x++) {
    wall(x, 0, NORTH);
    wall(x, SIZE - 1, SOUTH);
  }
  for (let y = 0; y < SIZE; y++) {
    wall(0, y, WEST);
    wall(SIZE - 1, y, EAST);
  }

  return cells.map((bits) => bits.toString(16)).join("");
}

function cellOf({ x, y }) {
  return y * SIZE + x;
}

function build() {
  if (existsSync(BINARY)) return;
  const build = spawnSync("sh", ["build.sh"], { cwd: HERE, encoding: "utf8" });
  if (build.status !== 0) throw new Error(`lireer: build failed\n${build.stdout}${build.stderr}`);
}
