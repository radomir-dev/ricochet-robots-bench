import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { parsePuzzle, type Puzzle } from "./puzzle";

export async function readJsonFile(path: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    throw new Error(`${path}: ${(error as Error).message}`);
  }
}

/**
 * Everything a default harvest should cover: the photographed boards and the four-robot
 * reductions, which are the only boards some solvers can enter.
 */
export const DEFAULT_PUZZLES = "corpus,corpus/quad";

/** One or more directories, comma separated, each puzzle id appearing once. */
export async function loadPuzzleDirs(value: string): Promise<Puzzle[]> {
  const puzzles: Puzzle[] = [];
  const origin = new Map<string, string>();

  for (const dir of value.split(",").map((part) => part.trim()).filter(Boolean)) {
    for (const puzzle of await loadPuzzles(dir)) {
      const seen = origin.get(puzzle.id);
      if (seen !== undefined) throw new Error(`${puzzle.id}: found in both ${seen} and ${dir}`);
      origin.set(puzzle.id, dir);
      puzzles.push(puzzle);
    }
  }
  return puzzles;
}

export async function loadPuzzles(dir: string): Promise<Puzzle[]> {
  let files: string[];
  try {
    files = await readdir(dir);
  } catch {
    throw new Error(`${dir}: no such puzzle directory`);
  }

  const puzzles: Puzzle[] = [];
  for (const file of files.filter((name) => name.endsWith(".json")).sort()) {
    const path = join(dir, file);
    try {
      puzzles.push(parsePuzzle(await readJsonFile(path)));
    } catch (error) {
      throw new Error(`${path}: ${(error as Error).message}`);
    }
  }
  if (puzzles.length === 0) throw new Error(`${dir}: no puzzles (*.json) found`);
  return puzzles;
}
