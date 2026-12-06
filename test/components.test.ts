import { describe, expect, it } from "vitest";
import { analyse, type PuzzleGraph } from "../src/model/components";
import { loadPuzzles } from "../src/model/load";
import { slide } from "../src/model/rules";
import { board } from "./helpers";

const cell = (x: number, y: number) => ({ x, y });
const DIRS = ["N", "E", "S", "W"] as const;

const emptyRoom = board({
  width: 6,
  height: 6,
  robots: { red: cell(0, 0) },
  target: { robot: "red", cell: cell(5, 5) },
});

const splitCorridor = board({
  width: 5,
  height: 1,
  robots: { red: cell(0, 0) },
  target: { robot: "red", cell: cell(4, 0) },
  vWalls: [0b1, 0b1, 0b1, 0b1, 0b1, 0b1],
});

describe("slide graph", () => {
  it("knows where a lone robot comes to rest", () => {
    const graph = analyse(emptyRoom);
    expect(graph.slide(cell(0, 0), "E")).toEqual(cell(5, 0));
    expect(graph.slide(cell(0, 0), "N")).toBeNull();
  });

  it("puts cells that can reach each other in one component, and the rest apart", () => {
    const graph = analyse(emptyRoom);
    expect(graph.component(cell(0, 0))).toBe(graph.component(cell(5, 0)));
    expect(graph.component(cell(0, 0))).not.toBe(graph.component(cell(2, 0)));
  });

  it("answers reachability the way a lone robot would", () => {
    const graph = analyse(emptyRoom);
    expect(graph.connected(cell(0, 0), cell(5, 0))).toBe(true);
    expect(graph.connected(cell(0, 0), cell(2, 0))).toBe(false);
    expect(graph.connected(cell(2, 0), cell(5, 0))).toBe(true);
  });

  it("keeps a wall between two halves of a corridor", () => {
    const graph = analyse(splitCorridor);
    expect(graph.component(cell(0, 0))).not.toBe(graph.component(cell(4, 0)));
    expect(graph.connected(cell(0, 0), cell(4, 0))).toBe(false);
  });

  it("reports the components a tile reaches and the ones that reach it", () => {
    const graph = analyse(emptyRoom);
    expect(graph.down(cell(0, 0))).toContain(graph.component(cell(5, 5)));
    expect(graph.up(cell(5, 5))).toContain(graph.component(cell(0, 0)));
    expect(graph.up(cell(0, 0))).toContain(graph.component(cell(0, 0)));
  });
});

describe("transition table", () => {
  it("agrees with the referee on an empty room", () => {
    agree(emptyRoom, analyse(emptyRoom));
  });

  it("agrees with the referee on a photographed board", async () => {
    const puzzle = (await loadPuzzles("corpus")).find((entry) => entry.id === "open-south");
    if (!puzzle) throw new Error("corpus/open-south.json is missing");
    agree(puzzle, analyse(puzzle));
  }, 60_000);

  it("records nothing for a slide a mirror turns", () => {
    const mirrored = board({
      width: 5,
      height: 3,
      robots: { red: cell(0, 1) },
      target: { robot: "red", cell: cell(4, 1) },
      mirrors: [{ cell: cell(3, 1), lean: "left", robot: null }],
    });
    const graph = analyse(mirrored);

    const turned = graph.slide(cell(0, 1), "E");
    expect(turned).not.toEqual(cell(4, 1));
    expect(graph.transitions.filter((entry) => entry.from.x === 0 && entry.from.y === 1 && entry.dir === "E")).toEqual([]);
  });
});

/** Every (start, direction, stop) the table claims must be one a helper really produces, and no others. */
function agree(puzzle: { width: number; height: number } & Parameters<typeof slide>[0], graph: PuzzleGraph): void {
  const listed = new Set(
    graph.transitions.map((entry) => `${entry.from.x},${entry.from.y} ${entry.dir} ${entry.stopsAt.x},${entry.stopsAt.y}`),
  );

  for (let y = 0; y < puzzle.height; y++) {
    for (let x = 0; x < puzzle.width; x++) {
      for (const dir of DIRS) {
        const end = slide(puzzle, { red: { x, y } }, "red", dir);
        if (!end || (end.x !== x && end.y !== y)) continue;

        for (let stopsAt = shift({ x, y }, dir); inside(puzzle, stopsAt) && !same(stopsAt, end); stopsAt = shift(stopsAt, dir)) {
          const support = shift(stopsAt, dir);
          const blocked = inside(puzzle, support) ? slide(puzzle, { red: { x, y }, blue: support }, "red", dir) : null;
          expect(listed.has(`${x},${y} ${dir} ${stopsAt.x},${stopsAt.y}`)).toBe(blocked !== null && same(blocked, stopsAt));
        }
      }
    }
  }
}

function shift(start: { x: number; y: number }, dir: (typeof DIRS)[number]) {
  const delta = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[dir];
  return { x: start.x + delta[0], y: start.y + delta[1] };
}

function inside(puzzle: { width: number; height: number }, at: { x: number; y: number }): boolean {
  return at.x >= 0 && at.y >= 0 && at.x < puzzle.width && at.y < puzzle.height;
}

function same(left: { x: number; y: number }, right: { x: number; y: number }): boolean {
  return left.x === right.x && left.y === right.y;
}
