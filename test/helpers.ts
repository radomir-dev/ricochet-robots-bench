import { parsePuzzle, ROBOT_COLORS, type Cell, type Mirror, type Puzzle, type Robots } from "../src/model/puzzle";

interface Options {
  width: number;
  height: number;
  robots: Robots;
  target: { robot: "red" | null; cell: Cell };
  mirrors?: Mirror[];
  hWalls?: number[];
  vWalls?: number[];
}

/** Builds a puzzle from objects, so tests can read as coordinates rather than arrays. */
export function board({ width, height, robots, target, mirrors = [], hWalls, vWalls }: Options): Puzzle {
  const placed: Record<string, [number, number]> = {};
  for (const color of ROBOT_COLORS) {
    const cell = robots[color];
    if (cell) placed[color] = [cell.x, cell.y];
  }

  return parsePuzzle({
    id: "test",
    width,
    height,
    hWalls: hWalls ?? Array.from({ length: height + 1 }, () => 0),
    vWalls: vWalls ?? Array.from({ length: width + 1 }, () => 0),
    robots: placed,
    target: { robot: target.robot, cell: [target.cell.x, target.cell.y] },
    mirrors: mirrors.map((mirror) => ({
      cell: [mirror.cell.x, mirror.cell.y],
      lean: mirror.lean,
      robot: mirror.robot,
    })),
  });
}
