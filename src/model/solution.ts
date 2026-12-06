import { DIRECTIONS, ROBOT_COLORS, type Move } from "./puzzle";

export interface SolveResult {
  /** Number of moves in an optimal solution, or -1 when no solution exists. */
  depth: number;
  /** Set when the solver cannot represent or accept this puzzle, with the reason. */
  unsupported?: string;
  /** The move list, or null when the solver only reports a depth. */
  moves: Move[] | null;
  /** Distinct states the solver visited, when it counts them. */
  states?: number;
  /** Whether the reported depth is proven optimal: false when a limit cut the search short. */
  complete: boolean;
  /** Milliseconds the solver spent searching, as measured by the solver itself. */
  timeMs?: number;
}

/** Validates a result that came from an adapter or from a solution file. */
export function parseSolution(raw: unknown, label: string): SolveResult {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`${label}: expected an object`);
  const { depth, moves, complete, states, timeMs, unsupported } = raw as Record<string, unknown>;

  const parsedMoves = moves === null || moves === undefined ? null : parseMoves(moves, label);
  if (unsupported !== undefined && (typeof unsupported !== "string" || unsupported.length === 0)) {
    throw new Error(`${label}: unsupported must be a reason, when present`);
  }
  const parsedDepth = depth ?? parsedMoves?.length ?? (unsupported === undefined ? undefined : -1);
  if (typeof parsedDepth !== "number" || !Number.isInteger(parsedDepth) || parsedDepth < -1) {
    throw new Error(`${label}: depth must be an integer >= -1`);
  }
  if (complete !== undefined && typeof complete !== "boolean") throw new Error(`${label}: complete must be a boolean`);
  if (states !== undefined && typeof states !== "number") throw new Error(`${label}: states must be a number`);
  if (timeMs !== undefined && typeof timeMs !== "number") throw new Error(`${label}: timeMs must be a number`);


  return {
    depth: parsedDepth,
    unsupported: unsupported as string | undefined,
    moves: parsedMoves,
    complete: unsupported === undefined ? ((complete as boolean | undefined) ?? true) : false,
    states: states as number | undefined,
    timeMs: timeMs as number | undefined,
  };
}

export function parseMoves(raw: unknown, label: string): Move[] {
  if (!Array.isArray(raw)) throw new Error(`${label}: moves must be an array`);
  return raw.map((move, index) => parseMove(move, `${label}: moves[${index}]`));
}

function parseMove(raw: unknown, label: string): Move {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`${label}: expected an object`);
  const move = raw as Record<string, unknown>;
  if (!(ROBOT_COLORS as readonly unknown[]).includes(move.robot)) throw new Error(`${label}.robot is not a robot colour`);
  if (!(DIRECTIONS as readonly unknown[]).includes(move.dir)) throw new Error(`${label}.dir is not a direction`);
  return { robot: move.robot as Move["robot"], dir: move.dir as Move["dir"] };
}
