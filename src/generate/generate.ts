import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ROBOT_COLORS, type Cell, type Puzzle, type Robots } from "../model/puzzle";
import { NaiveBfsSolver } from "../solvers/naive";
import { BOARD, type Layout } from "./assemble";
import { seeded } from "./random";
import { corpusLayouts, quarterLayout, shuffle } from "./stock";

export interface GenerateOptions {
  puzzles: string;
  count: number;
  minDepth: number;
  maxDepth: number;
  seed: number;
  out: string;
  maxStates: number;
  timeLimitMs: number;
  attempts: number;
}

export interface Tally {
  label: string;
  made: number;
  tries: number;
  short: number;
  long: number;
  unsolved: number;
}

const CLASSES = [
  { mirrors: false, label: "open" },
  { mirrors: true, label: "mirrors" },
] as const;

/** Positions on stock boards, each proven optimal and paired with its four-robot twin. */
export async function generate(options: GenerateOptions): Promise<Tally[]> {
  const solver = new NaiveBfsSolver();
  const limit = { maxStates: options.maxStates, timeLimitMs: options.timeLimitMs };
  const stock = await corpusLayouts(options.puzzles);
  const rng = seeded(options.seed);
  const tallies: Tally[] = [];

  for (const { mirrors, label } of CLASSES) {
    const pool = stock.filter((layout) => (layout.mirrors.length > 0) === mirrors);
    if (pool.length === 0) throw new Error(`no ${label} board in ${options.puzzles}`);
    const tally: Tally = { label, made: 0, tries: 0, short: 0, long: 0, unsolved: 0 };

    while (tally.made < options.count && tally.tries < options.count * options.attempts) {
      tally.tries++;
      const layout = mirrors && rng() < 0.5 ? quarterLayout(rng) : pool[Math.floor(rng() * pool.length)];
      const five = position(layout, rng);
      const depth = await prove(solver, five, limit);
      if (depth === null) tally.unsolved++;
      else if (depth < options.minDepth) tally.short++;
      else if (depth > options.maxDepth) tally.long++;
      else {
        const four = twinned(five);
        const twin = await prove(solver, four, limit);
        if (twin === null) tally.unsolved++;
        else if (twin < options.minDepth || twin > options.maxDepth) tally.long++;
        else {
          tally.made++;
          const name = `${layout.id}-${options.seed}-${tally.made}`;
          await write(options.out, { ...five, id: `${name}-r5`, expected: depth });
          await write(options.out, { ...four, id: `${name}-r4`, expected: twin });
        }
      }
    }
    tallies.push(tally);
  }
  return tallies;
}

function position(layout: Layout, rng: () => number): Puzzle {
  const busy = new Set(layout.mirrors.map((mirror) => `${mirror.cell.x},${mirror.cell.y}`));
  for (let y = 0; y < BOARD; y++) {
    for (let x = 0; x < BOARD; x++) if (sealed(layout, x, y)) busy.add(`${x},${y}`);
  }
  const cells: Cell[] = [];
  for (let y = 0; y < BOARD; y++) {
    for (let x = 0; x < BOARD; x++) if (!busy.has(`${x},${y}`)) cells.push({ x, y });
  }

  const order = shuffle(cells, rng);
  const robots: Robots = {};
  for (const [index, color] of ROBOT_COLORS.entries()) robots[color] = order[index];
  const target = order[ROBOT_COLORS.length];

  return {
    id: layout.id,
    width: BOARD,
    height: BOARD,
    hWalls: layout.hWalls,
    vWalls: layout.vWalls,
    mirrors: layout.mirrors,
    robots,
    target: { robot: "red", cell: target },
  };
}

/** A cell walled on all four sides holds a robot that can never move, so it is not a position. */
function sealed(layout: Layout, x: number, y: number): boolean {
  return (
    (layout.hWalls[y] & (1 << x)) !== 0 &&
    (layout.hWalls[y + 1] & (1 << x)) !== 0 &&
    (layout.vWalls[x] & (1 << y)) !== 0 &&
    (layout.vWalls[x + 1] & (1 << y)) !== 0
  );
}

function twinned(puzzle: Puzzle): Puzzle {
  const robots = { ...puzzle.robots };
  delete robots.black;
  return { ...puzzle, robots };
}

/** The optimal depth, or null when the search ran out of room before finding any answer. */
async function prove(
  solver: NaiveBfsSolver,
  puzzle: Puzzle,
  limit: { maxStates: number; timeLimitMs: number },
): Promise<number | null> {
  const result = await solver.solve(puzzle, limit);
  return result.depth >= 0 ? result.depth : null;
}

async function write(out: string, puzzle: Puzzle): Promise<void> {
  await mkdir(out, { recursive: true });
  await writeFile(join(out, `${puzzle.id}.json`), `${JSON.stringify(serialised(puzzle), null, 2)}\n`);
}

function serialised(puzzle: Puzzle): unknown {
  return {
    id: `${puzzle.id}`,
    width: puzzle.width,
    height: puzzle.height,
    hWalls: puzzle.hWalls.map(hex),
    vWalls: puzzle.vWalls.map(hex),
    robots: Object.fromEntries(
      Object.entries(puzzle.robots).map(([color, cell]) => [color, [cell?.x, cell?.y]]),
    ),
    target: { robot: puzzle.target.robot, cell: [puzzle.target.cell.x, puzzle.target.cell.y] },
    mirrors: puzzle.mirrors.map((mirror) => ({
      cell: [mirror.cell.x, mirror.cell.y],
      lean: mirror.lean,
      robot: mirror.robot,
    })),
    expected: puzzle.expected,
  };
}

function hex(word: number): string {
  return `0x${word.toString(16)}`;
}
