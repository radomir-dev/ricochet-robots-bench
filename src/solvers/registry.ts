import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { NaiveBfsSolver } from "./naive";
import { asCapabilities, type Capabilities } from "./capabilities";
import { SubprocessSolver, type AdapterManifest } from "./subprocess";
import type { Solver } from "./types";

export interface SolverInfo {
  solver: Solver;
  origin: "builtin" | "adapter";
}

/**
 * Every solver the harness can run: the in-process built-ins plus every adapter folder under
 * `adaptersDir` that carries a manifest.json. Dropping a folder there is all it takes to add
 * a solver.
 */
export async function loadSolvers(adaptersDir: string): Promise<Map<string, SolverInfo>> {
  const solvers = new Map<string, SolverInfo>();
  const naive = new NaiveBfsSolver();
  solvers.set(naive.name, { solver: naive, origin: "builtin" });

  for (const manifest of await readManifests(adaptersDir)) {
    if (solvers.has(manifest.name)) throw new Error(`adapter ${manifest.dir}: solver name "${manifest.name}" is already taken`);
    solvers.set(manifest.name, { solver: new SubprocessSolver(manifest), origin: "adapter" });
  }
  return solvers;
}

async function readManifests(adaptersDir: string): Promise<AdapterManifest[]> {
  let entries: string[];
  try {
    entries = await readdir(adaptersDir);
  } catch {
    return [];
  }

  const manifests: AdapterManifest[] = [];
  for (const entry of entries.sort()) {
    const path = join(adaptersDir, entry, "manifest.json");
    let text: string;
    try {
      text = await readFile(path, "utf8");
    } catch {
      continue;
    }
    manifests.push(asManifest(JSON.parse(text), resolve(adaptersDir, entry), path));
  }
  return manifests;
}

function asManifest(raw: unknown, dir: string, path: string): AdapterManifest {
  if (raw === null || typeof raw !== "object") throw new Error(`${path}: expected an object`);
  const manifest = raw as Record<string, unknown>;
  const { name, version, command } = manifest;

  if (typeof name !== "string" || name.length === 0) throw new Error(`${path}: name must be a non-empty string`);
  if (version !== undefined && typeof version !== "string") throw new Error(`${path}: version must be a string`);
  if (!Array.isArray(command) || command.length === 0 || !command.every((part) => typeof part === "string")) {
    throw new Error(`${path}: command must be a non-empty array of strings`);
  }
  const capabilities: Capabilities = asCapabilities(manifest.capabilities, `${path}: capabilities`);
  return { name, version: (version as string | undefined) ?? "0.0.0", command, dir, capabilities };
}
