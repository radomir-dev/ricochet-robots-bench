import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { arch, cpus, platform } from "node:os";
import { dirname, relative, resolve } from "node:path";
import type { Capabilities } from "../solvers/capabilities";
import type { RunOptions, RunRecord } from "./run";

export const SCHEMA_VERSION = 1;
export const DEFAULT_DIR = "results";
const LATEST = "latest.json";

export interface SolverSummary {
  name: string;
  version: string;
  origin: "builtin" | "adapter";
  capabilities?: Capabilities;
}

export interface RunMeta {
  schemaVersion: number;
  createdAt: string;
  environment: { node: string; platform: string; arch: string; cpu: string; cores: number };
  options: RunOptions;
  solvers: SolverSummary[];
}

export interface RunFile {
  meta: RunMeta;
  records: RunRecord[];
  path: string;
}

/** Writes the run and points latest.json at it, so a later `--from latest` finds it. */
export function saveRun(
  records: RunRecord[],
  options: RunOptions,
  solvers: SolverSummary[],
  target?: string,
): RunFile {
  const path = resolve(target ?? `${DEFAULT_DIR}/${timestamp(new Date())}.json`);
  mkdirSync(dirname(path), { recursive: true });

  const meta: RunMeta = {
    schemaVersion: SCHEMA_VERSION,
    createdAt: new Date().toISOString(),
    environment: {
      node: process.version,
      platform: platform(),
      arch: arch(),
      cpu: cpus()[0]?.model ?? "unknown",
      cores: cpus().length,
    },
    options,
    solvers,
  };
  writeFileSync(path, `${JSON.stringify({ meta, records }, null, 2)}\n`);

  const pointer = resolve(DEFAULT_DIR, LATEST);
  mkdirSync(dirname(pointer), { recursive: true });
  writeFileSync(pointer, `${JSON.stringify({ file: path }, null, 2)}\n`);
  return { meta, records, path };
}

export interface SavedRun {
  path: string;
  meta: RunMeta;
  answers: number;
}

/** Every saved run in a directory, newest first, without loading the answers. */
export function listRuns(dir = DEFAULT_DIR): SavedRun[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }

  const runs: SavedRun[] = [];
  for (const name of entries.filter((entry) => entry.endsWith(".json") && entry !== LATEST).sort().reverse()) {
    const path = resolve(dir, name);
    try {
      const parsed = JSON.parse(readFileSync(path, "utf8")) as { meta: RunMeta; records: unknown[] };
      runs.push({ path, meta: parsed.meta, answers: parsed.records.length });
    } catch {
      continue;
    }
  }
  return runs;
}

/** Reads a run file, or the newest one when given "latest". */
export function loadRun(target: string): RunFile {
  const path = target === "latest" ? latestPath() : resolve(target);
  const parsed = asObject(JSON.parse(readFileSync(path, "utf8")), path);
  const meta = asMeta(parsed.meta, path);
  const records = parsed.records;
  if (!Array.isArray(records)) throw new Error(`${path}: records must be an array`);

  return { meta, records: records as RunRecord[], path };
}

export function describeRun(run: RunFile): string {
  const { environment } = run.meta;
  const path = relative(process.cwd(), run.path) || run.path;
  return `${path} · ${age(run.meta.createdAt)} · ${environment.cpu}, ${environment.cores} cores`;
}

function latestPath(): string {
  const pointer = resolve(DEFAULT_DIR, LATEST);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(pointer, "utf8"));
  } catch {
    throw new Error(`no saved results yet: run \`rrb harvest\` first`);
  }
  const file = asObject(raw, pointer).file;
  if (typeof file !== "string") throw new Error(`${pointer}: expected a "file" entry`);
  return resolve(file);
}

function asMeta(raw: unknown, path: string): RunMeta {
  const meta = asObject(raw, `${path}: meta`);
  const version = meta.schemaVersion;
  if (typeof version !== "number") throw new Error(`${path}: meta.schemaVersion must be a number`);
  if (version > SCHEMA_VERSION) {
    throw new Error(`${path}: written by a newer version of the harness (schema ${version}, this build reads ${SCHEMA_VERSION})`);
  }
  if (typeof meta.createdAt !== "string") throw new Error(`${path}: meta.createdAt must be a string`);

  const environment = asObject(meta.environment, `${path}: meta.environment`);
  return {
    schemaVersion: version,
    createdAt: meta.createdAt,
    environment: {
      node: String(environment.node ?? "unknown"),
      platform: String(environment.platform ?? "unknown"),
      arch: String(environment.arch ?? "unknown"),
      cpu: String(environment.cpu ?? "unknown"),
      cores: Number(environment.cores ?? 0),
    },
    options: (meta.options ?? {}) as RunOptions,
    solvers: Array.isArray(meta.solvers) ? (meta.solvers as SolverSummary[]) : [],
  };
}

function asObject(raw: unknown, path: string): Record<string, unknown> {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new Error(`${path}: expected an object`);
  return raw as Record<string, unknown>;
}

/** `2026-12-06T19-30-12-345`, which is safe on every filesystem, sorts by date and cannot collide. */
function timestamp(at: Date): string {
  return at.toISOString().replace(/[:.]/g, "-");
}

function age(createdAt: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(createdAt)) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min old`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h old`;
  return `${Math.round(hours / 24)} d old`;
}
