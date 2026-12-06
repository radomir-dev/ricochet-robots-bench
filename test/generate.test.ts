import { describe, expect, it } from "vitest";
import { assemble, BOARD, type Slot } from "../src/generate/assemble";

import { seeded } from "../src/generate/random";
import { quarterLayout } from "../src/generate/stock";
import { loadPuzzles } from "../src/model/load";
import type { Puzzle } from "../src/model/puzzle";

const ORDERS: number[][] = build(4);

describe("assemble", () => {
  it("rebuilds photographed boards from the catalogue, walls and mirrors alike", async () => {
    const boards = (await loadPuzzles("corpus")).filter((puzzle) => puzzle.width === BOARD);
    const rebuilt = boards.filter((puzzle) => findSlots(puzzle) !== undefined).map((puzzle) => puzzle.id);

    expect(rebuilt).toContain("mirror-tangle");
    expect(rebuilt).toContain("mirror-scatter");
  });

  it("keeps the outer border walled and every quarter's mirrors", () => {
    const layout = quarterLayout(seeded(7));
    expect(layout.hWalls[0]).toBe((1 << BOARD) - 1);
    expect(layout.vWalls[BOARD]).toBe((1 << BOARD) - 1);
    expect(layout.mirrors).toHaveLength(8);
  });
});

describe("seeded", () => {
  it("draws the same boards from the same seed", () => {
    const first = quarterLayout(seeded(42));
    const second = quarterLayout(seeded(42));
    expect(first.id).toBe(second.id);
    expect(first.hWalls).toEqual(second.hWalls);
  });
});

function findSlots(puzzle: Puzzle): Slot[] | undefined {
  for (const order of ORDERS) {
    for (let rotations = 0; rotations < 256; rotations++) {
      const slots = order.map(
        (quarter, slot) => ({ quarter, slot: slot as Slot["slot"], rotation: ((rotations >> (slot * 2)) & 3) as Slot["rotation"] }),
      );
      const layout = assemble("", slots);
      if (same(layout.hWalls, puzzle.hWalls) && same(layout.vWalls, puzzle.vWalls) && sameMirrors(layout.mirrors, puzzle.mirrors)) {
        return slots;
      }
    }
  }
  return undefined;
}

function same(left: number[], right: number[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function sameMirrors(left: Puzzle["mirrors"], right: Puzzle["mirrors"]): boolean {
  const key = (mirror: Puzzle["mirrors"][number]) => `${mirror.cell.x},${mirror.cell.y},${mirror.lean},${mirror.robot}`;
  return left.map(key).sort().join("|") === right.map(key).sort().join("|");
}

function build(count: number): number[][] {
  if (count === 1) return [[0]];
  return build(count - 1).flatMap((prefix) =>
    Array.from({ length: count }, (_, index) => [...prefix.slice(0, index), count - 1, ...prefix.slice(index)]),
  );
}

