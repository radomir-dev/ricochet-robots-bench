// Kevin Cox's solver, compiled to WebAssembly, speaking the adapter protocol.
//
// Installed from npm as `ricochetrobots`, published by its author from
// https://gitlab.com/kevincox/ricochetrobots (Apache-2.0). Nothing of his is kept in this repo.
// The package instantiates its own wasm on import, so there is nothing to initialise here.

import { execute } from "ricochetrobots";
import { encodeGame, COLOURS } from "./compact.mjs";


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
  const { bytes, intruders } = encodeGame(puzzle);
  if (intruders > 0) {
    const robots = intruders === 1 ? "robot" : "robots";
    return {
      unsupported: `no room to park ${intruders} spare ${robots} on a ${puzzle.width} by ${puzzle.height} board`,
    };
  }

  const started = performance.now();
  const { Solve: solution } = execute({ Solve: Buffer.from(bytes).toString("base64url") });
  const timeMs = performance.now() - started;
  const steps = solution.steps ?? [];

  // It answers with an empty move list both for a solved board and for one it cannot solve,
  // so the difference has to come from the puzzle we handed it.
  if (steps.length === 0 && !alreadySolved(puzzle)) {
    return { depth: -1, moves: null, complete: true, states: solution.visited_states, timeMs };
  }

  return {
    depth: steps.length,
    moves: steps.map((step) => ({ robot: COLOURS[step.robot], dir: step.direction })),
    complete: true,
    states: solution.visited_states,
    timeMs,
  };
}

function alreadySolved(puzzle) {
  const { x, y } = puzzle.target.cell;
  const robots = puzzle.target.robot === null
    ? Object.values(puzzle.robots)
    : [puzzle.robots[puzzle.target.robot]];
  return robots.some((cell) => cell?.x === x && cell?.y === y);
}
