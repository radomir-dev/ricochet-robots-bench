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
