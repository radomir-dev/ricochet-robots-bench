import { describe, expect, it } from "vitest";
import { slide } from "../src/model/rules";
import { board } from "./helpers";

const target = { robot: "red" as const, cell: { x: 0, y: 0 } };

describe("slide", () => {
  it("slides until the far wall", () => {
    const puzzle = board({ width: 5, height: 5, robots: { red: { x: 0, y: 0 } }, target });
    expect(slide(puzzle, puzzle.robots, "red", "E")).toEqual({ x: 4, y: 0 });
  });

  it("stops in front of another robot", () => {
    const puzzle = board({ width: 5, height: 5, robots: { red: { x: 0, y: 0 }, blue: { x: 3, y: 0 } }, target });
    expect(slide(puzzle, puzzle.robots, "red", "E")).toEqual({ x: 2, y: 0 });
  });

  it("stops at a wall", () => {
    const puzzle = board({
      width: 5,
      height: 5,
      robots: { red: { x: 0, y: 0 } },
      target,
      vWalls: [0x1f, 0x00, 0x01, 0x00, 0x00, 0x1f],
    });
    expect(slide(puzzle, puzzle.robots, "red", "E")).toEqual({ x: 1, y: 0 });
  });

  it("bounces off a mirror and keeps sliding", () => {
    const puzzle = board({
      width: 4,
      height: 4,
      robots: { red: { x: 1, y: 3 } },
      target,
      mirrors: [{ cell: { x: 1, y: 0 }, lean: "left", robot: null }],
    });
    expect(slide(puzzle, puzzle.robots, "red", "N")).toEqual({ x: 0, y: 0 });
  });

  it("lets its own colour pass straight through a coloured mirror", () => {
    const puzzle = board({
      width: 4,
      height: 4,
      robots: { red: { x: 0, y: 1 } },
      target,
      mirrors: [{ cell: { x: 2, y: 1 }, lean: "left", robot: "red" }],
    });
    expect(slide(puzzle, puzzle.robots, "red", "E")).toEqual({ x: 3, y: 1 });
  });

  it("bounces a robot the mirror does not belong to", () => {
    const puzzle = board({
      width: 4,
      height: 4,
      robots: { red: { x: 0, y: 1 } },
      target,
      mirrors: [{ cell: { x: 2, y: 1 }, lean: "left", robot: "blue" }],
    });
    expect(slide(puzzle, puzzle.robots, "red", "E")).toEqual({ x: 2, y: 3 });
  });

  it("returns null when nothing moves", () => {
    const puzzle = board({ width: 5, height: 5, robots: { red: { x: 0, y: 0 } }, target });
    expect(slide(puzzle, puzzle.robots, "red", "N")).toBeNull();
    expect(slide(puzzle, puzzle.robots, "red", "W")).toBeNull();
  });

  it("refuses to stop on a mirror the robot passes through", () => {
    const puzzle = board({
      width: 4,
      height: 4,
      robots: { red: { x: 0, y: 0 } },
      target,
      mirrors: [{ cell: { x: 3, y: 0 }, lean: "left", robot: "red" }],
    });
    expect(slide(puzzle, puzzle.robots, "red", "E")).toBeNull();
  });

  it("gives up when a mirror circuit never ends", () => {
    const puzzle = board({
      width: 6,
      height: 6,
      robots: { red: { x: 0, y: 1 } },
      target,
      mirrors: [
        { cell: { x: 0, y: 0 }, lean: "right", robot: null },
        { cell: { x: 5, y: 0 }, lean: "left", robot: null },
        { cell: { x: 5, y: 5 }, lean: "right", robot: null },
        { cell: { x: 0, y: 5 }, lean: "left", robot: null },
      ],
    });
    expect(slide(puzzle, puzzle.robots, "red", "N")).toBeNull();
  });
});
