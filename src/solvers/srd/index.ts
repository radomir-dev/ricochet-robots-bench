import { ROBOT_COLORS, type Puzzle, type RobotColor } from "../../model/puzzle";
import type { Capabilities } from "../capabilities";
import type { SolveOptions, SolveResult, Solver } from "../types";
import { solveSrd } from "./search";
import { WALL, type Dir, type Puzzle as SrdPuzzle } from "./model";

/**
 * The subgoal search from the rrb-new-solvers bundle, one robot arrangement away from our model.
 *
 * It cannot represent mirrors, and it does not prove optimality: the plan it returns is replayed
 * before it is handed back, but nothing more, so `complete` stays false unless the plan matches
 * the relaxed lower bound.
 */
export class SrdSolver implements Solver {
  readonly name: string;
  readonly version = "0.1.0";
  readonly capabilities = { mirrors: "none" } satisfies Capabilities;
  private readonly mode: "fast" | "full";

  constructor(mode: "fast" | "full") {
    this.mode = mode;
    this.name = mode === "fast" ? "srd-fast" : "srd";
  }

  solve(puzzle: Puzzle, options: SolveOptions = {}): Promise<SolveResult> {
    if (puzzle.mirrors.length > 0) {
      return Promise.resolve({ depth: -1, moves: null, complete: false, unsupported: "this solver predates mirrors and cannot express them" });
    }

    const colours = ROBOT_COLORS.filter((colour) => puzzle.robots[colour] !== undefined);
    const started = performance.now();
    const result = solveSrd(converted(puzzle, colours), { timeoutMs: options.timeLimitMs, mode: this.mode });
    const timeMs = performance.now() - started;

    if (!result.moves) return Promise.resolve({ depth: -1, moves: null, complete: false, states: result.nodes, timeMs });

    return Promise.resolve({
      depth: result.moves.length,
      moves: result.moves.map((move) => ({ robot: colours[move.robot], dir: move.dir })),
      complete: result.optimal,
      states: result.nodes,
      timeMs,
    });
  }
}

export function srdSolvers(): Solver[] {
  return [new SrdSolver("full"), new SrdSolver("fast")];
}

function converted(puzzle: Puzzle, colours: RobotColor[]): SrdPuzzle {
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

  return {
    width: puzzle.width,
    height: puzzle.height,
    walls,
    robots: colours.map((colour) => puzzle.robots[colour] as { x: number; y: number }),
    target: {
      ...puzzle.target.cell,
      robot: puzzle.target.robot === null ? null : colours.indexOf(puzzle.target.robot),
    },
  };
}

export type { Dir };
