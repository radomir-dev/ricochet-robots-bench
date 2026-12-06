import { ROBOT_COLORS, type Cell, type Direction, type Move, type Puzzle, type RobotColor, type Robots } from "../model/puzzle";
import { analyse, type PuzzleGraph, type Transition } from "../model/components";
import { isSolved, slide } from "../model/rules";
import type { SolveOptions, SolveResult, Solver } from "./types";

const DIRECTIONS: Direction[] = ["N", "E", "S", "W"];
const DEFAULT_MAX_STATES = 200_000;
const MOVE_BUDGET = 256;

interface Step {
  robot: RobotColor;
  dir: Direction;
  /** Where the step is expected to leave the robot; a shorter slide means the plan was stale. */
  to: Cell;
}

/**
 * Subgoal decomposition, after Hůla, Adamczyk and Janota (ICAART 2023): where the target robot
 * cannot reach the goal unaided, look for a transition the component graph says a helper can
 * create, plan that helper into place, and slide onto the goal.
 *
 * The paper proves optimality only within a restricted space, so the depth here is a found
 * solution rather than a bound. Plans are executed one move at a time and rebuilt whenever a
 * slide stops short of where the plan expected, which is how a plan survives the other robots.
 */
export class SubgoalSolver implements Solver {
  readonly name = "subgoal-decomposition";
  readonly version = "0.1.0";
  readonly capabilities = { robots: { max: 5 }, mirrors: "none" as const, maxSize: "16x16" };

  async solve(puzzle: Puzzle, options: SolveOptions = {}): Promise<SolveResult> {
    const started = performance.now();
    const maxStates = options.maxStates ?? DEFAULT_MAX_STATES;
    const deadline = options.timeLimitMs === undefined ? Infinity : started + options.timeLimitMs;
    const elapsed = () => performance.now() - started;

    const target = puzzle.target.robot;
    if (target === null) {
      return { depth: -1, moves: null, complete: false, unsupported: "a target that accepts any robot", timeMs: elapsed() };
    }

    const graph = analyse(puzzle);
    let robots: Robots = { ...puzzle.robots };
    let plan: Step[] = [];
    const moves: Move[] = [];
    let states = 0;

    while (!isSolved(puzzle, robots)) {
      if (moves.length >= MOVE_BUDGET || states >= maxStates || performance.now() > deadline) {
        return { depth: -1, moves: null, complete: false, states, timeMs: elapsed() };
      }

      if (plan.length === 0) {
        plan = nextPlan(puzzle, graph, robots, target);
        if (plan.length === 0) return { depth: -1, moves: null, complete: false, states, timeMs: elapsed() };
      }

      const step = plan.shift() as Step;
      const landed = slide(puzzle, robots, step.robot, step.dir);
      if (!landed) return { depth: -1, moves: null, complete: false, states, timeMs: elapsed() };

      robots = { ...robots, [step.robot]: landed };
      moves.push({ robot: step.robot, dir: step.dir });
      states++;
      if (landed.x !== step.to.x || landed.y !== step.to.y) plan = [];
    }

    return { depth: moves.length, moves, complete: false, states, timeMs: elapsed() };
  }
}

function nextPlan(puzzle: Puzzle, graph: PuzzleGraph, robots: Robots, target: RobotColor): Step[] {
  const here = robots[target];
  if (!here) return [];

  const helpers = ROBOT_COLORS.filter((colour) => colour !== target && robots[colour]);
  return planTo(graph, robots, target, here, puzzle.target.cell, helpers, 0);
}

const MAX_DEPTH = 3;

/**
 * The paper's recursion: a robot that cannot reach its tile alone borrows a helper, which is
 * itself planned the same way with one fewer helper available. Each robot helps at most once.
 *
 * Options are ranked by their estimated length — placement, approach, the assisted slide, and
 * what is left to the goal — because the paper expands subgoals by an estimated cost.
 */
function planTo(
  graph: PuzzleGraph,
  robots: Robots,
  robot: RobotColor,
  from: Cell,
  to: Cell,
  helpers: RobotColor[],
  depth: number,
): Step[] {
  if (same(from, to)) return [];
  if (depth > MAX_DEPTH) return [];

  if (graph.connected(from, to)) {
    const direct = route(graph, from, to, robot);
    if (direct.length > 0) return direct;
    return [];
  }

  const options: { steps: Step[]; cost: number }[] = [];
  for (const helper of helpers) {
    const at = robots[helper];
    if (!at) continue;

    for (const transition of transitionsTowards(graph, from, to)) {
      if (!graph.connected(at, transition.support)) continue;

      const rest = helpers.filter((one) => one !== helper);
      const approach = route(graph, from, transition.from, robot);
      const placement = planTo(graph, robots, helper, at, transition.support, rest, depth + 1);

      const steps = [...placement, ...approach, { robot, dir: transition.dir, to: transition.stopsAt }];
      options.push({ steps, cost: steps.length + graphDistance(graph, transition.stopsAt, to) });
    }
  }

  if (options.length === 0) return [];
  options.sort((left, right) => left.cost - right.cost || left.steps.length - right.steps.length);
  return options[0].steps;
}

function graphDistance(graph: PuzzleGraph, from: Cell, to: Cell): number {
  return route(graph, from, to, "red").length;
}

function same(left: Cell, right: Cell): boolean {
  return left.x === right.x && left.y === right.y;
}

/** Transitions the target can reach the start of, and whose stop leads on to the goal unaided. */
function transitionsTowards(graph: PuzzleGraph, from: Cell, goal: Cell): Transition[] {
  return graph.transitions.filter(
    (transition) => graph.connected(from, transition.from) && graph.connected(transition.stopsAt, goal),
  );
}

/** Shortest sequence of lone-robot slides between two tiles. */
function route(graph: PuzzleGraph, from: Cell, to: Cell, robot: RobotColor): Step[] {
  if (from.x === to.x && from.y === to.y) return [];

  const parent = new Map<string, { from: Cell; step: Step }>();
  const seen = new Set([key(from)]);
  const queue: Cell[] = [from];

  while (queue.length > 0) {
    const current = queue.shift() as Cell;
    for (const dir of DIRECTIONS) {
      const end = graph.slide(current, dir);
      if (!end || seen.has(key(end))) continue;

      seen.add(key(end));
      parent.set(key(end), { from: current, step: { robot, dir, to: end } });
      if (end.x === to.x && end.y === to.y) return unwind(parent, from, to);
      queue.push(end);
    }
  }
  return [];
}

function unwind(parent: Map<string, { from: Cell; step: Step }>, from: Cell, to: Cell): Step[] {
  const steps: Step[] = [];
  for (let at = to; at.x !== from.x || at.y !== from.y; ) {
    const entry = parent.get(key(at));
    if (!entry) return [];
    steps.push(entry.step);
    at = entry.from;
  }
  return steps.toReversed();
}

function key(cell: Cell): string {
  return `${cell.x},${cell.y}`;
}
