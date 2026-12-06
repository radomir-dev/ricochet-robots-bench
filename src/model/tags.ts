import { ROBOT_COLORS, type Puzzle } from "./puzzle";

/** What a puzzle is, read off the board rather than written down beside it. */
export interface PuzzleTags {
  robots: number;
  mirrors: boolean;
  size: string;
  depth?: number;
}

export const TAG_KEYS = ["robots", "mirrors", "size"] as const;
export type TagKey = (typeof TAG_KEYS)[number];

export function puzzleTags(puzzle: Puzzle): PuzzleTags {
  return {
    robots: ROBOT_COLORS.filter((colour) => puzzle.robots[colour]).length,
    mirrors: (puzzle.mirrors?.length ?? 0) > 0,
    size: `${puzzle.width}x${puzzle.height}`,
    depth: puzzle.expected,
  };
}

/** How a tag reads in a heading and on the command line. */
export function tagValue(tags: PuzzleTags, key: TagKey): string {
  if (key === "mirrors") return String(tags.mirrors);
  return String(tags[key]);
}

export function parseTags(value: string): TagKey[] {
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      if (!(TAG_KEYS as readonly string[]).includes(part)) {
        throw new Error(`unknown tag "${part}"; known tags are ${TAG_KEYS.join(", ")}`);
      }
      return part as TagKey;
    });
}

export type Wanted = Array<readonly [TagKey, string]>;

/** `--where robots=5,mirrors=true`, compared as text so numbers and booleans behave alike. */
export function parseWhere(value: string): Wanted {
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [key, expected] = part.split("=");
      if (!(TAG_KEYS as readonly string[]).includes(key) || expected === undefined) {
        throw new Error(`--where expects tag=value pairs such as robots=5,mirrors=true`);
      }
      return [key as TagKey, expected] as const;
    });
}

export function tagsMatch(tags: PuzzleTags, wanted: Wanted): boolean {
  return wanted.every(([key, expected]) => tagValue(tags, key) === expected);
}

export function tagFilter(value: string): (puzzle: Puzzle) => boolean {
  const wanted = parseWhere(value);
  return (puzzle) => tagsMatch(puzzleTags(puzzle), wanted);
}
