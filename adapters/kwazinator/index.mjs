// Kwazinator/RobotSolver, a C solver written for robotreboot.com, behind the adapter protocol.
//
// Its arrays are fixed: a 16 by 16 board and exactly four robots, with slot 0 holding the robot
// that must reach the target. A smaller puzzle is sealed into the corner with spare robots
// parked outside it, which changes nothing. Anything else is out of scope: dropping a robot
// from a five-robot board is not a relaxation, because a robot is also a tool.
//
// It predates mirrors, and its win test only looks at slot 0, so the puzzle's target robot is
// always the one put there. That is also why the Turku25 fork, whose one change is letting any
// of the four robots reach the target, would answer this adapter's requests identically.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const BINARY = join(HERE, "bin", "kwazinator");
const SIZE = 16;
const COLOURS = ["black", "red", "green", "yellow", "blue"];
const NORTH = 1;
const EAST = 2;
const SOUTH = 4;
const WEST = 8;

let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  try {
    const request = JSON.parse(input);
    process.stdout.write(`${JSON.stringify(solve(request.puzzle, request.options ?? {}))}\n`);
  } catch (error) {
    process.stderr.write(`${error?.stack ?? error}\n`);
    process.exitCode = 1;
  }
});

function solve(puzzle, options) {
  const unsupported = unsupportedReason(puzzle);
  if (unsupported) return { unsupported };

  build();
  const { hWalls, vWalls } = sealedWalls(puzzle);
  const colours = [puzzle.target.robot, ...COLOURS.filter((colour) => colour !== puzzle.target.robot && puzzle.robots[colour])];
  const cells = colours.map((colour) => puzzle.robots[colour]);
  const taken = new Set(cells.map((cell) => `${cell.x},${cell.y}`));
  taken.add(`${puzzle.target.cell.x},${puzzle.target.cell.y}`);
  while (cells.length < 4) {
    const { x, y } = freePadding(puzzle, taken);
    cells.push({ x, y });
    taken.add(`${x},${y}`);
  }

  const budget = options.timeLimitMs ?? 60_000;
  const request = `${grid(hWalls, vWalls)}\n${cells.map(cellOf).join(" ")}\n${cellOf(puzzle.target.cell)}\n${budget}\n`;
  const started = performance.now();
  const board = spawnSync(BINARY, { input: request, encoding: "utf8" });
  const timeMs = performance.now() - started;
  if (board.status === 3) return { depth: -1, moves: null, complete: false, states: 0, timeMs };
  if (board.status !== 0) throw new Error(`kwazinator: the solver exited with ${board.status}\n${board.stderr}`);

  const [depth, states, ...packed] = board.stdout.trim().split(/\s+/);
  if (Number(depth) === 0 && !alreadySolved(puzzle)) {
    return { depth: -1, moves: null, complete: false, states: Number(states), timeMs };
  }

  return {
    depth: Number(depth),
    moves: packed.map((move) => ({ robot: colours[Number(move[0])], dir: move[1] })),
    complete: true,
    states: Number(states),
    timeMs,
  };
}

function unsupportedReason(puzzle) {
  if (puzzle.width > SIZE || puzzle.height > SIZE) return `boards are at most ${SIZE} by ${SIZE}`;
  if (puzzle.mirrors?.length) return "this solver predates mirrors and cannot express them";
  if (puzzle.target.robot === null) return "a target that accepts any robot cannot be expressed";

  const robots = Object.keys(puzzle.robots).length;
  if (robots > 4) return `this solver has four robots and the puzzle has ${robots}`;
  if (robots < 4 && puzzle.width === SIZE && puzzle.height === SIZE) {
    return `${robots} robots on a full board leaves nowhere safe to park the spare ${4 - robots}`;
  }
  return undefined;
}

/** A cell outside the sealed playable region, where a parked robot can never be reached. */
function freePadding(puzzle, taken) {
  const { width, height } = puzzle;
  for (let y = SIZE - 1; y >= height; y--) for (let x = SIZE - 1; x >= 0; x--) if (!taken.has(`${x},${y}`)) return { x, y };
  for (let y = height - 1; y >= 0; y--) for (let x = SIZE - 1; x >= width; x--) if (!taken.has(`${x},${y}`)) return { x, y };
  throw new Error("kwazinator: no padding left to park a spare robot");
}

function sealedWalls(puzzle) {
  const { width, height } = puzzle;
  const hWalls = Array.from({ length: SIZE + 1 }, (_, y) => puzzle.hWalls[y] ?? 0);
  const vWalls = Array.from({ length: SIZE + 1 }, (_, x) => puzzle.vWalls[x] ?? 0);

  hWalls[0] = 0xffff;
  vWalls[0] = 0xffff;
  hWalls[SIZE] = 0xffff;
  vWalls[SIZE] = 0xffff;
  if (height < SIZE) hWalls[height] |= (1 << width) - 1;
  if (width < SIZE) vWalls[width] |= (1 << height) - 1;
  return { hWalls, vWalls };
}

function grid(hWalls, vWalls) {
  let out = "";
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const nibble =
        ((hWalls[y] >> x) & 1 ? NORTH : 0) |
        ((vWalls[x + 1] >> y) & 1 ? EAST : 0) |
        ((hWalls[y + 1] >> x) & 1 ? SOUTH : 0) |
        ((vWalls[x] >> y) & 1 ? WEST : 0);
      out += nibble.toString(16);
    }
  }
  return out;
}

function cellOf({ x, y }) {
  return y * SIZE + x;
}

function build() {
  if (existsSync(BINARY)) return;
  const build = spawnSync("sh", ["build.sh"], { cwd: HERE, encoding: "utf8" });
  if (build.status !== 0) throw new Error(`kwazinator: build failed\n${build.stdout}${build.stderr}`);
}

function alreadySolved(puzzle) {
  const { x, y } = puzzle.target.cell;
  const cell = puzzle.robots[puzzle.target.robot];
  return cell?.x === x && cell?.y === y;
}
