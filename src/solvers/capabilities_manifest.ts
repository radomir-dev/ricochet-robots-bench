import { ROBOT_COLORS, type RobotColor } from "../model/puzzle";
import type { Capabilities, RobotCounts } from "./capabilities";

/** Reads the `capabilities` block of a manifest, rejecting anything the harness cannot act on. */
export function asCapabilities(raw: unknown, path: string): Capabilities {
  if (raw === undefined) return {};
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`${path}: expected an object`);
  const value = raw as Record<string, unknown>;
  for (const key of Object.keys(value)) {
    if (!Object.hasOwn(PARSERS, key)) {
      throw new Error(`${path}.${key}: unknown capability; known are ${Object.keys(PARSERS).join(", ")}`);
    }
  }

  const capabilities: Capabilities = {};
  for (const [key, parse] of Object.entries(PARSERS)) {
    if (value[key] !== undefined) parse(value[key], `${path}.${key}`, capabilities);
  }
  return capabilities;
}

type Parser = (raw: unknown, path: string, into: Capabilities) => void;

const PARSERS: Record<string, Parser> = {
  robots(raw, path, into) {
    into.robots = asRobotCounts(raw, path);
  },
  colors(raw, path, into) {
    if (!Array.isArray(raw) || raw.length === 0) throw new Error(`${path}: expected a non-empty array of robot colours`);
    if (!raw.every(isRobotColor)) throw new Error(`${path}: expected robot colours such as "red"`);
    if (new Set(raw).size !== raw.length) throw new Error(`${path}: a colour is listed twice`);
    into.colors = raw as RobotColor[];
  },
  mirrors(raw, path, into) {
    if (raw === true) {
      into.mirrors = "any";
      return;
    }
    if (raw === false) {
      into.mirrors = "none";
      return;
    }
    if (raw !== "none" && raw !== "colorless" && raw !== "colored" && raw !== "any") {
      throw new Error(`${path}: expected "none", "colorless", "colored", "any" or a boolean`);
    }
    into.mirrors = raw;
  },
  maxSize(raw, path, into) {
    if (typeof raw !== "string" || !/^[1-9]\d*x[1-9]\d*$/.test(raw)) {
      throw new Error(`${path}: expected a size such as "16x16"`);
    }
    into.maxSize = raw;
  },
  anyTarget(raw, path, into) {
    if (typeof raw !== "boolean") throw new Error(`${path}: expected a boolean`);
    into.anyTarget = raw;
  },
};

function asRobotCounts(raw: unknown, path: string): RobotCounts {
  if (Array.isArray(raw)) {
    if (raw.length === 0) throw new Error(`${path}: expected at least one robot count`);
    if (!raw.every((entry) => Number.isInteger(entry) && entry > 0)) {
      throw new Error(`${path}: expected positive integers`);
    }
    if (new Set(raw).size !== raw.length) throw new Error(`${path}: a count is listed twice`);
    return raw as number[];
  }
  if (raw === null || typeof raw !== "object") throw new Error(`${path}: expected an array of counts or { min, max }`);

  const { min, max } = raw as Record<string, unknown>;
  for (const key of Object.keys(raw)) {
    if (key !== "min" && key !== "max") throw new Error(`${path}.${key}: unknown bound; expected min or max`);
  }
  if (min === undefined && max === undefined) throw new Error(`${path}: needs min, max or both`);
  for (const [name, bound] of Object.entries({ min, max })) {
    if (bound !== undefined && (typeof bound !== "number" || !Number.isInteger(bound) || bound < 1)) {
      throw new Error(`${path}.${name}: expected a positive integer`);
    }
  }
  if (typeof min === "number" && typeof max === "number" && min > max) {
    throw new Error(`${path}: min ${min} is greater than max ${max}`);
  }
  return { min: min as number | undefined, max: max as number | undefined };
}

function isRobotColor(value: unknown): value is RobotColor {
  return (ROBOT_COLORS as readonly unknown[]).includes(value);
}
