import type { Direction, Mirror } from "../model/puzzle";
import { QUARTERS } from "./quarters";

export const BOARD = 16;

/** The walls and mirrors of a whole board, with no robots on it. */
export interface Layout {
  id: string;
  hWalls: number[];
  vWalls: number[];
  mirrors: Mirror[];
}

/** One 8 by 8 quarter in one corner of the board, turned `rotation` quarter turns clockwise. */
export interface Slot {
  quarter: number;
  slot: 0 | 1 | 2 | 3;
  rotation: 0 | 1 | 2 | 3;
}

const ORIGIN: readonly (readonly [number, number])[] = [
  [0, 0],
  [8, 0],
  [8, 8],
  [0, 8],
];
const TURNS: readonly Direction[] = ["N", "E", "S", "W"];

export function assemble(id: string, slots: readonly Slot[]): Layout {
  const hWalls = new Array<number>(BOARD + 1).fill(0);
  const vWalls = new Array<number>(BOARD + 1).fill(0);
  const mirrors: Mirror[] = [];

  for (const { quarter, slot, rotation } of slots) {
    const tile = QUARTERS[quarter];
    if (!tile) throw new Error(`no quarter "${quarter}"`);

    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        for (const [dir, walled] of edges(tile, x, y)) {
          if (!walled) continue;
          const at = place(x, y, slot, rotation);
          const turned = TURNS[(TURNS.indexOf(dir) + rotation) % TURNS.length];
          addWall(hWalls, vWalls, at.x, at.y, turned);
        }
      }
    }

    for (const mirror of tile.mirrors) {
      const at = place(mirror.cell.x, mirror.cell.y, slot, rotation);
      mirrors.push({
        cell: at,
        lean: rotation % 2 === 0 ? mirror.lean : flipped(mirror.lean),
        robot: mirror.robot,
      });
    }
  }

  hWalls[0] = border();
  hWalls[BOARD] = border();
  vWalls[0] = border();
  vWalls[BOARD] = border();
  return { id, hWalls, vWalls, mirrors };
}

function edges(tile: (typeof QUARTERS)[number], x: number, y: number): [Direction, boolean][] {
  return [
    ["N", y > 0 && (tile.h[x] & (1 << (8 - y))) !== 0],
    ["E", (tile.v[y] & (1 << (7 - x))) !== 0],
    ["S", (tile.h[x] & (1 << (7 - y))) !== 0],
    ["W", x > 0 && (tile.v[y] & (1 << (8 - x))) !== 0],
  ];
}

/** A cell of the quarter's own 8 by 8 frame in board coordinates. */
function place(x: number, y: number, slot: number, rotation: number): { x: number; y: number } {
  let turned = { x, y };
  for (let turn = 0; turn < rotation; turn++) turned = { x: 7 - turned.y, y: turned.x };
  const [originX, originY] = ORIGIN[slot];
  return { x: turned.x + originX, y: turned.y + originY };
}

function addWall(hWalls: number[], vWalls: number[], x: number, y: number, dir: Direction): void {
  if (dir === "N") hWalls[y] |= 1 << x;
  else if (dir === "S") hWalls[y + 1] |= 1 << x;
  else if (dir === "W") vWalls[x] |= 1 << y;
  else vWalls[x + 1] |= 1 << y;
}

function border(): number {
  return (1 << BOARD) - 1;
}

function flipped(lean: Mirror["lean"]): Mirror["lean"] {
  return lean === "left" ? "right" : "left";
}
