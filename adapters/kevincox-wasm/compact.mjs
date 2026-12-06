// The compact format Kevin Cox's solver reads, built from a harness puzzle.
//
// Its board is fixed at 16 by 16 with five robots, so a smaller puzzle is placed in the
// top-left corner and sealed off: walls on its south and east edges, spare robots parked in
// the leftover L-shaped area. Nothing can reach the padding, so the depth is unchanged.

const SIZE = 16;
const COLOURS = ["black", "red", "green", "yellow", "blue"];
const ANY_ROBOT = 255;
const MIRROR_TAG = 0b0100_0000;
const LEAN_LEFT = 0b1000_0000;

export function encodeGame(puzzle) {
  if (puzzle.width > SIZE || puzzle.height > SIZE) {
    throw new Error(`kevincox-wasm: boards are at most ${SIZE} by ${SIZE}, this one is ${puzzle.width} by ${puzzle.height}`);
  }
  const { hWalls, vWalls } = sealedWalls(puzzle);
  const { cells, parked, intruders } = placeRobots(puzzle);

  const bytes = [SIZE, SIZE];
  pushWallColumns(bytes, hWalls);
  pushWallRows(bytes, vWalls);

  const mirrors = puzzle.mirrors ?? [];
  bytes.push(mirrors.length);
  for (const mirror of mirrors) {
    const robot = mirror.robot ?? spareColour(parked);
    bytes.push(positionByte(mirror.cell.x, mirror.cell.y));
    bytes.push(MIRROR_TAG | (mirror.lean === "left" ? LEAN_LEFT : 0) | COLOURS.indexOf(robot));
  }

  bytes.push(5);
  for (const [x, y] of cells) bytes.push(positionByte(x, y));
  bytes.push(positionByte(puzzle.target.cell.x, puzzle.target.cell.y));
  bytes.push(puzzle.target.robot === null ? ANY_ROBOT : COLOURS.indexOf(puzzle.target.robot));

  return { bytes, intruders };
}

/** Robots in colour order, with the missing ones parked outside the playable region. */
function placeRobots(puzzle) {
  const { width, height } = puzzle;
  const cells = COLOURS.map((colour) => {
    const cell = puzzle.robots[colour];
    return cell ? [cell.x, cell.y] : null;
  });
  const parked = new Set();
  const intruders = new Set();
  if (cells.every((cell) => cell !== null)) return { cells, parked, intruders: 0 };

  const taken = new Set(cells.filter(Boolean).map(([x, y]) => `${x},${y}`));
  for (const mirror of puzzle.mirrors ?? []) taken.add(`${mirror.cell.x},${mirror.cell.y}`);
  taken.add(`${puzzle.target.cell.x},${puzzle.target.cell.y}`);

  const spare = [];
  for (let y = SIZE - 1; y >= height; y--) for (let x = SIZE - 1; x >= 0; x--) spare.push([x, y, false]);
  for (let y = height - 1; y >= 0; y--) for (let x = SIZE - 1; x >= width; x--) spare.push([x, y, false]);
  for (let y = SIZE - 1; y >= 0; y--) for (let x = SIZE - 1; x >= 0; x--) spare.push([x, y, true]);

  let next = 0;
  for (let index = 0; index < cells.length; index++) {
    if (cells[index]) continue;
    for (;;) {
      const [x, y, live] = spare[next++];
      if (taken.has(`${x},${y}`)) continue;
      cells[index] = [x, y];
      taken.add(`${x},${y}`);
      if (live) intruders.add(index);
      else parked.add(index);
      break;
    }
  }
  return { cells, parked, intruders: intruders.size };
}

/** A colour whose robot cannot reach a mirror, so the mirror bounces everything that can. */
function spareColour(parked) {
  const index = [...parked][0];
  if (index === undefined) {
    throw new Error("kevincox-wasm: a mirror that bounces every robot cannot be expressed with five robots on the board");
  }
  return COLOURS[index];
}

function sealedWalls(puzzle) {
  const { width, height } = puzzle;
  const hWalls = Array.from({ length: SIZE + 1 }, (_, y) => puzzle.hWalls[y] ?? 0);
  const vWalls = Array.from({ length: SIZE + 1 }, (_, x) => puzzle.vWalls[x] ?? 0);

  hWalls[0] = 0xffff;
  vWalls[0] = 0xffff;
  hWalls[SIZE] = 0xffff;
  vWalls[SIZE] = 0xffff;
  if (height < SIZE) hWalls[height] |= (1 << width) - 1;
  if (width < SIZE) vWalls[width] |= (1 << height) - 1;
  return { hWalls, vWalls };
}

function pushWallColumns(bytes, hWalls) {
  for (let x = 0; x < SIZE; x++) {
    let mask = 1; // the last row shares bit 0 with the first
    for (let y = 0; y < SIZE; y++) if ((hWalls[y] >> x) & 1) mask |= 1 << y;
    pushWord(bytes, mask);
  }
}

function pushWallRows(bytes, vWalls) {
  for (let y = 0; y < SIZE; y++) {
    let mask = 1;
    for (let x = 0; x < SIZE; x++) if ((vWalls[x] >> y) & 1) mask |= 1 << x;
    pushWord(bytes, mask);
  }
}

function pushWord(bytes, value) {
  bytes.push(value & 0xff, (value >> 8) & 0xff);
}

function positionByte(x, y) {
  return (x << 4) | y;
}

export { COLOURS };
