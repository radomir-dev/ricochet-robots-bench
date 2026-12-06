import { ROBOT_COLORS, type Puzzle, type RobotColor } from "../model/puzzle";

/** Which mirrors a solver understands: none, only uncoloured, only coloured, or both. */
export type MirrorSupport = "none" | "colorless" | "colored" | "any";

/** Exact robot counts, or an inclusive range. */
export type RobotCounts = number[] | { min?: number; max?: number };

/**
 * What a solver promises to handle. Every field is a constraint the harness checks before the
 * solver is asked; a missing field means no constraint. The declaration is an advertisement,
 * not a guarantee: a solver may still decline a puzzle inside it when a limit depends on the
 * board, such as having nowhere to park an unused robot.
 */
export interface Capabilities {
  robots?: RobotCounts;
  /** Robot colours the solver can put on the board. Undefined accepts all five. */
  colors?: RobotColor[];
  mirrors?: MirrorSupport;
  /** Largest board accepted, such as "16x16". Undefined accepts any size. */
  maxSize?: string;
  /** Whether a target that accepts any robot is understood. Undefined means yes. */
  anyTarget?: boolean;
}

/** Why a puzzle is outside a solver's declared scope, or undefined when it is inside. */
export function incompatibility(capabilities: Capabilities | undefined, puzzle: Puzzle): string | undefined {
  if (!capabilities) return undefined;

  const count = ROBOT_COLORS.filter((color) => puzzle.robots[color] !== undefined).length;
  if (capabilities.robots && !acceptsCount(capabilities.robots, count)) {
    return `${count} robots, but this solver accepts ${describeRobotCounts(capabilities.robots)}`;
  }

  if (capabilities.colors) {
    const accepted = new Set(capabilities.colors);
    const stranger = ROBOT_COLORS.find((color) => puzzle.robots[color] !== undefined && !accepted.has(color));
    if (stranger) return `a ${stranger} robot, which this solver does not have`;
  }

  const mirrorReason = rejectsMirrors(capabilities.mirrors, puzzle);
  if (mirrorReason) return mirrorReason;

  if (capabilities.maxSize) {
    const { width, height } = size(capabilities.maxSize);
    if (puzzle.width > width || puzzle.height > height) {
      return `a ${puzzle.width}x${puzzle.height} board, but this solver accepts up to ${capabilities.maxSize}`;
    }
  }

  if (capabilities.anyTarget === false && puzzle.target.robot === null) {
    return "an any-robot target, but this solver needs a named target robot";
  }
  return undefined;
}

export function supports(capabilities: Capabilities | undefined, puzzle: Puzzle): boolean {
  return incompatibility(capabilities, puzzle) === undefined;
}

export function describeCapabilities(capabilities: Capabilities | undefined): string {
  if (!capabilities) return "anything";
  const parts: string[] = [];
  if (capabilities.robots) parts.push(describeRobotCounts(capabilities.robots));
  if (capabilities.colors && capabilities.colors.length < ROBOT_COLORS.length) {
    parts.push(`only ${list(capabilities.colors)} robots`);
  }
  if (capabilities.mirrors === "none") parts.push("no mirrors");
  if (capabilities.mirrors === "colorless") parts.push("uncoloured mirrors only");
  if (capabilities.mirrors === "colored") parts.push("coloured mirrors only");
  if (capabilities.maxSize) parts.push(`boards up to ${capabilities.maxSize}`);
  if (capabilities.anyTarget === false) parts.push("named target robot only");
  return parts.length === 0 ? "anything" : parts.join(", ");
}

function acceptsCount(counts: RobotCounts, count: number): boolean {
  if (Array.isArray(counts)) return counts.includes(count);
  if (counts.min !== undefined && count < counts.min) return false;
  if (counts.max !== undefined && count > counts.max) return false;
  return true;
}

function describeRobotCounts(counts: RobotCounts): string {
  if (Array.isArray(counts)) {
    return counts.length === 1 ? robots(counts[0]) : `${list(counts.map(String))} robots`;
  }
  const { min, max } = counts;
  if (min !== undefined && max !== undefined) return min === max ? robots(min) : `${min} to ${max} robots`;
  if (min !== undefined) return `at least ${robots(min)}`;
  return `at most ${robots(max as number)}`;
}

function rejectsMirrors(support: MirrorSupport | undefined, puzzle: Puzzle): string | undefined {
  if (support === undefined || support === "any") return undefined;
  const mirrors = puzzle.mirrors ?? [];
  if (mirrors.length === 0) return undefined;
  if (support === "none") return "mirrors, but this solver accepts none";

  const colored = mirrors.filter((mirror) => mirror.robot !== null);
  if (support === "colorless" && colored.length > 0) {
    return "coloured mirrors, but this solver accepts only mirrors that bounce every robot";
  }
  if (support === "colored" && colored.length < mirrors.length) {
    return "mirrors that bounce every robot, but this solver accepts only coloured mirrors";
  }
  return undefined;
}

function size(maxSize: string): { width: number; height: number } {
  const [width, height] = maxSize.split("x").map(Number);
  return { width, height };
}

function robots(count: number): string {
  return `${count} ${count === 1 ? "robot" : "robots"}`;
}

function list(values: string[]): string {
  if (values.length === 1) return values[0];
  return `${values.slice(0, -1).join(", ")} and ${values[values.length - 1]}`;
}
