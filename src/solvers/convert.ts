import { ROBOT_COLORS, type Puzzle, type RobotColor } from "../model/puzzle";
import { WALL, type Puzzle as GridPuzzle } from "./grid";

/** One of our puzzles as the grid model the vendored search solvers share. */
export interface GridView {
  puzzle: GridPuzzle;
  /** The colours of the robots, in the order the grid model indexes them. */
  colours: RobotColor[];
}

export function toGrid(puzzle: Puzzle): GridView {
  const walls = new Array<number>(puzzle.width * puzzle.height).fill(0);
  for (let y = 0; y < puzzle.height; y++) {
    for (let x = 0; x < puzzle.width; x++) {
      const at = y * puzzle.width + x;
      if ((puzzle.hWalls[y] >> x) & 1) walls[at] |= WALL.N;
      if ((puzzle.hWalls[y + 1] >> x) & 1) walls[at] |= WALL.S;
      if ((puzzle.vWalls[x] >> y) & 1) walls[at] |= WALL.W;
      if ((puzzle.vWalls[x + 1] >> y) & 1) walls[at] |= WALL.E;
    }
  }

  const colours = ROBOT_COLORS.filter((colour) => puzzle.robots[colour] !== undefined);
  return {
    colours,
    puzzle: {
      width: puzzle.width,
      height: puzzle.height,
      walls,
      robots: colours.map((colour) => puzzle.robots[colour] as { x: number; y: number }),
      target: {
        ...puzzle.target.cell,
        robot: puzzle.target.robot === null ? null : colours.indexOf(puzzle.target.robot),
      },
    },
  };
}
