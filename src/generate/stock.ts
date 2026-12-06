import { DEFAULT_PUZZLES, loadPuzzleDirs } from "../model/load";
import type { Mirror } from "../model/puzzle";
import { BOARD, assemble, type Layout } from "./assemble";
import { QUARTERS } from "./quarters";

/** Every distinct 16 by 16 board in the corpus: walls and mirrors, robots ignored. */
export async function corpusLayouts(dirs = DEFAULT_PUZZLES): Promise<Layout[]> {
  const puzzles = await loadPuzzleDirs(dirs);
  const seen = new Set<string>();
  const layouts: Layout[] = [];

  for (const puzzle of puzzles) {
    if (puzzle.width !== BOARD || puzzle.height !== BOARD) continue;
    const layout: Layout = {
      id: puzzle.id,
      hWalls: puzzle.hWalls,
      vWalls: puzzle.vWalls,
      mirrors: ordered(puzzle.mirrors),
    };
    const key = signature(layout);
    if (seen.has(key)) continue;
    seen.add(key);
    layouts.push(layout);
  }
  return layouts;
}

/** A board assembled from the four quarter tiles: random corners, random quarter turns. */
export function quarterLayout(rng: () => number): Layout {
  const quarters = shuffle(
    QUARTERS.map((_, index) => index),
    rng,
  );
  const slots = quarters.map((quarter, slot) => ({
    quarter,
    slot: slot as 0 | 1 | 2 | 3,
    rotation: Math.floor(rng() * 4) as 0 | 1 | 2 | 3,
  }));
  return assemble(`stock-${digest(slots.map((entry) => `${entry.quarter}${entry.slot}${entry.rotation}`).join(""))}`, slots);
}

export function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(rng() * (index + 1));
    [copy[index], copy[other]] = [copy[other], copy[index]];
  }
  return copy;
}

function signature(layout: Layout): string {
  return `${layout.hWalls.join(",")}|${layout.vWalls.join(",")}|${layout.mirrors.map(cellKey).join(";")}`;
}

function ordered(mirrors: Mirror[]): Mirror[] {
  return [...mirrors].sort((left, right) => cellKey(left).localeCompare(cellKey(right)));
}

function cellKey(mirror: Mirror): string {
  return `${mirror.cell.x},${mirror.cell.y},${mirror.lean},${mirror.robot ?? "any"}`;
}

function digest(text: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0").slice(0, 6);
}
