import type { Puzzle } from "../model/puzzle";

/** What a solver promises to handle. A missing field means it makes no promise to the contrary. */
export interface Capabilities {
  robots?: number[];
  mirrors?: boolean;
  sizes?: string[];
}

export function supports(capabilities: Capabilities | undefined, puzzle: Puzzle): boolean {
  if (!capabilities) return true;
  const { robots, mirrors, sizes } = capabilities;
  if (robots && !robots.includes(Object.keys(puzzle.robots).length)) return false;
  if (mirrors === false && (puzzle.mirrors?.length ?? 0) > 0) return false;
  if (sizes && !sizes.includes(`${puzzle.width}x${puzzle.height}`)) return false;
  return true;
}

export function describeCapabilities(capabilities: Capabilities | undefined): string {
  if (!capabilities) return "anything";
  const parts: string[] = [];
  if (capabilities.robots) parts.push(`${capabilities.robots.join(" or ")} robots`);
  if (capabilities.mirrors === false) parts.push("no mirrors");
  if (capabilities.sizes) parts.push(capabilities.sizes.join(" or "));
  return parts.length === 0 ? "anything" : parts.join(", ");
}

export function asCapabilities(raw: unknown, path: string): Capabilities {
  if (raw === undefined) return {};
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`${path}: expected an object`);
  const value = raw as Record<string, unknown>;
  const capabilities: Capabilities = {};

  if (value.robots !== undefined) {
    if (!Array.isArray(value.robots) || !value.robots.every((entry) => Number.isInteger(entry) && entry > 0)) {
      throw new Error(`${path}.robots: expected an array of positive integers`);
    }
    capabilities.robots = value.robots as number[];
  }
  if (value.mirrors !== undefined) {
    if (typeof value.mirrors !== "boolean") throw new Error(`${path}.mirrors: expected a boolean`);
    capabilities.mirrors = value.mirrors;
  }
  if (value.sizes !== undefined) {
    if (!Array.isArray(value.sizes) || !value.sizes.every((entry) => typeof entry === "string")) {
      throw new Error(`${path}.sizes: expected an array of strings such as "16x16"`);
    }
    capabilities.sizes = value.sizes as string[];
  }
  return capabilities;
}
