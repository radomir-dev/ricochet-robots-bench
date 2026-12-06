import type { Move, Puzzle, Robots } from "./puzzle";
import { isSolved, slide } from "./rules";

export interface Verdict {
  legal: boolean;
  reason: string;
}

export function replay(puzzle: Puzzle, moves: Move[]): { robots: Robots; verdict: Verdict } {
  let robots: Robots = { ...puzzle.robots };

  for (let index = 0; index < moves.length; index++) {
    const move = moves[index];
    if (!robots[move.robot]) {
      return { robots, verdict: { legal: false, reason: `move ${index}: ${move.robot} is not on the board` } };
    }
    const to = slide(puzzle, robots, move.robot, move.dir);
    if (!to) {
      return { robots, verdict: { legal: false, reason: `move ${index}: ${move.robot} ${move.dir} does not move` } };
    }
    robots = { ...robots, [move.robot]: to };
  }

  if (!isSolved(puzzle, robots)) {
    return { robots, verdict: { legal: false, reason: "the target cell is not reached" } };
  }
  return { robots, verdict: { legal: true, reason: "ok" } };
}
