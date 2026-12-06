import { describe, expect, it } from "vitest";
import { parsePuzzle } from "../src/model/puzzle";
import { board } from "./helpers";

describe("parsePuzzle", () => {
  it("fills in the outer border", () => {
    const puzzle = board({ width: 5, height: 4, robots: { red: { x: 0, y: 0 } }, target: { robot: "red", cell: { x: 1, y: 1 } } });
    expect(puzzle.hWalls[0]).toBe(0x1f);
    expect(puzzle.hWalls[4]).toBe(0x1f);
    expect(puzzle.vWalls[0]).toBe(0x0f);
    expect(puzzle.vWalls[5]).toBe(0x0f);
  });

  it("rejects a robot outside the board", () => {
    const raw = { id: "x", width: 5, height: 5, hWalls: Array(6).fill(0), vWalls: Array(6).fill(0), robots: { red: [5, 0] }, target: { robot: "red", cell: [0, 0] } };
    expect(() => parsePuzzle(raw)).toThrow(/robots\.red\[0\]/);
  });

  it("rejects two robots on one cell", () => {
    const raw = { id: "x", width: 5, height: 5, hWalls: Array(6).fill(0), vWalls: Array(6).fill(0), robots: { red: [1, 1], blue: [1, 1] }, target: { robot: "red", cell: [0, 0] } };
    expect(() => parsePuzzle(raw)).toThrow(/already stands/);
  });

  it("rejects a target robot that is not on the board", () => {
    const raw = { id: "x", width: 5, height: 5, hWalls: Array(6).fill(0), vWalls: Array(6).fill(0), robots: { red: [1, 1] }, target: { robot: "blue", cell: [0, 0] } };
    expect(() => parsePuzzle(raw)).toThrow(/not on the board/);
  });

  it("rejects a robot starting on a mirror", () => {    const raw = {
      id: "x",
      width: 5,
      height: 5,
      hWalls: Array(6).fill(0),
      vWalls: Array(6).fill(0),
      robots: { red: [1, 1] },
      target: { robot: "red", cell: [0, 0] },
      mirrors: [{ cell: [1, 1], lean: "left" }],
    };
    expect(() => parsePuzzle(raw)).toThrow(/starts on a mirror/);
  });

  it("rejects a negative recorded depth", () => {
    const raw = {
      id: "x",
      width: 5,
      height: 5,
      hWalls: Array(6).fill(0),
      vWalls: Array(6).fill(0),
      robots: { red: [1, 1] },
      target: { robot: "red", cell: [0, 0] },
      expected: -1,
    };
    expect(() => parsePuzzle(raw)).toThrow(/expected/);
  });
});
