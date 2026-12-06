import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { JohnnoelSolver } from "./johnnoel/solver";
import { NaiveBfsSolver } from "./naive";
import { AspSolver } from "./asp/solver";
import { PddlSolver } from "./pddl/solver";
import { srdSolvers } from "./srd";
import { SubgoalSolver } from "./subgoals";
import type { Capabilities } from "./capabilities";
import { asCapabilities } from "./capabilities_manifest";
import { SubprocessSolver } from "./subprocess";
import type { Solver } from "./types";

export interface SolverInfo {
  solver: Solver;
  origin: "builtin" | "adapter";
}

interface BaseEntry {
  name: string;
  version: string;
  capabilities: Capabilities;
  /** Absolute directory the adapter lives in, normally the folder holding its manifest. */
  dir: string;
  path: string;
}

type ProcessEntry = BaseEntry & { kind: "process"; command: string[] };
type ModuleEntry = BaseEntry & { kind: "module"; module: string };
type AdapterEntry = ProcessEntry | ModuleEntry;

/**
 * Every solver the harness can run: the in-process built-ins plus every adapter folder under
 * `adaptersDir` that carries a manifest.json. An adapter is either a command to run as a
 * subprocess or a module whose default export is `solve`.
 */
export async function loadSolvers(adaptersDir: string): Promise<Map<string, SolverInfo>> {
  const solvers = new Map<string, SolverInfo>();
  const naive = new NaiveBfsSolver();
  solvers.set(naive.name, { solver: naive, origin: "builtin" });

  const johnnoel = new JohnnoelSolver();
  solvers.set(johnnoel.name, { solver: johnnoel, origin: "builtin" });

  const subgoals = new SubgoalSolver();
  solvers.set(subgoals.name, { solver: subgoals, origin: "builtin" });

  for (const entry of await readManifests(adaptersDir)) {
    const solver = entry.kind === "process" ? new SubprocessSolver(entry) : await loadModuleSolver(entry);
    if (solvers.has(solver.name)) throw new Error(`adapter ${entry.path}: solver name "${solver.name}" is already taken`);
    solvers.set(solver.name, { solver, origin: "adapter" });
  }

  for (const solver of srdSolvers()) solvers.set(solver.name, { solver, origin: "builtin" });

  const asp = new AspSolver();
  solvers.set(asp.name, { solver: asp, origin: "builtin" });
  const pddl = new PddlSolver();
  solvers.set(pddl.name, { solver: pddl, origin: "builtin" });
  return solvers;
}

async function loadModuleSolver(entry: ModuleEntry): Promise<Solver> {
  const file = resolve(entry.dir, entry.module);
  let imported: { default?: unknown };
  try {
    imported = await import(pathToFileURL(file).href);
  } catch (error) {
    throw new Error(`${entry.path}: cannot load ${entry.module}: ${(error as Error).message}`);
  }
  if (typeof imported.default !== "function") {
    throw new Error(`${entry.path}: ${entry.module} must default-export the solve function`);
  }
  return {
    name: entry.name,
    version: entry.version,
    capabilities: entry.capabilities,
    solve: imported.default as Solver["solve"],
  };
}

async function readManifests(adaptersDir: string): Promise<AdapterEntry[]> {
  let entries: string[];
  try {
    entries = await readdir(adaptersDir);
  } catch {
    return [];
  }

  const manifests: AdapterEntry[] = [];
  for (const entry of entries.sort()) {
    const path = join(adaptersDir, entry, "manifest.json");
    let text: string;
    try {
      text = await readFile(path, "utf8");
    } catch {
      continue;
    }
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch (error) {
      throw new Error(`${path}: ${(error as Error).message}`);
    }
    manifests.push(asManifest(raw, resolve(adaptersDir, entry), path));
  }
  return manifests;
}

function asManifest(raw: unknown, dir: string, path: string): AdapterEntry {
  if (raw === null || typeof raw !== "object") throw new Error(`${path}: expected an object`);
  const manifest = raw as Record<string, unknown>;
  const { name, version, command, module } = manifest;

  if (typeof name !== "string" || name.length === 0) throw new Error(`${path}: name must be a non-empty string`);
  if (version !== undefined && typeof version !== "string") throw new Error(`${path}: version must be a string`);
  if ((command === undefined) === (module === undefined)) {
    throw new Error(`${path}: needs exactly one of command (a subprocess) or module (an in-process solver)`);
  }

  const capabilities: Capabilities = asCapabilities(manifest.capabilities, `${path}: capabilities`);
  const base = { name, version: (version as string | undefined) ?? "0.0.0", capabilities, dir, path };

  if (module !== undefined) {
    if (typeof module !== "string" || module.length === 0) throw new Error(`${path}: module must be a non-empty string`);
    return { ...base, kind: "module", module };
  }
  if (!Array.isArray(command) || command.length === 0 || !command.every((part) => typeof part === "string")) {
    throw new Error(`${path}: command must be a non-empty array of strings`);
  }
  return { ...base, kind: "process", command };
}
