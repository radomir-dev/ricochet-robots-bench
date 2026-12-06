import type { Mirror } from "../model/puzzle";

export interface Quarter {
  id: string;
  /** north walls, one per row, bit 8 - y the north edge of cell (x, y). */
  h: readonly number[];
  /** west walls, one per column, bit 7 - x the west edge of cell (x, y). */
  v: readonly number[];
  mirrors: readonly Mirror[];
}

/**
 * The four 8 by 8 quarter tiles of one physical board, transcribed from
 * ricochet-robots-vision/src/cv/quarters.ts. The catalogue also holds three further
 * sets of quarters, but their mirrors were never recorded, so a board built from them
 * would not be a board that exists.
 */
export const QUARTERS: readonly Quarter[] = [
  {
    id: "red-0",
    h: [0b00100000, 0b00000000, 0b00010000, 0b00001000, 0b00000000, 0b00000100, 0b00100000, 0b00000011],
    v: [0b00001000, 0b00000000, 0b00000010, 0b00000000, 0b00100000, 0b00000000, 0b00001000, 0b00000011],
    mirrors: [
      { cell: { x: 4, y: 1 }, lean: "left", robot: "blue" },
      { cell: { x: 6, y: 3 }, lean: "left", robot: "yellow" },
    ],
  },
  {
    id: "green-0",
    h: [0b00000100, 0b00100000, 0b00000100, 0b00000010, 0b00000000, 0b00000000, 0b00001000, 0b00000011],
    v: [0b00000100, 0b00000000, 0b00000000, 0b10000000, 0b00000010, 0b00000000, 0b00100000, 0b00000011],
    mirrors: [
      { cell: { x: 4, y: 1 }, lean: "right", robot: "green" },
      { cell: { x: 5, y: 7 }, lean: "left", robot: "yellow" },
    ],
  },
  {
    id: "yellow-0",
    h: [0b00000010, 0b00000100, 0b00100000, 0b00010000, 0b00000000, 0b00000001, 0b01000000, 0b00000011],
    v: [0b00001000, 0b00000000, 0b00000100, 0b00100000, 0b00000000, 0b01000000, 0b00000000, 0b00000111],
    mirrors: [
      { cell: { x: 2, y: 1 }, lean: "left", robot: "red" },
      { cell: { x: 3, y: 6 }, lean: "left", robot: "green" },
    ],
  },
  {
    id: "blue-0",
    h: [0b00000010, 0b00000100, 0b00000000, 0b00000000, 0b00000010, 0b00100000, 0b01000000, 0b00000011],
    v: [0b00100000, 0b00000000, 0b00000100, 0b00000000, 0b00000000, 0b10000000, 0b00000000, 0b00001011],
    mirrors: [
      { cell: { x: 2, y: 1 }, lean: "right", robot: "blue" },
      { cell: { x: 7, y: 4 }, lean: "left", robot: "red" },
    ],
  },
];
