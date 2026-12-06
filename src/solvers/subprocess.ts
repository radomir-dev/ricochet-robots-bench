import { spawn } from "node:child_process";
import type { Puzzle } from "../model/puzzle";
import { parseSolution } from "../model/solution";
import type { Capabilities } from "./capabilities";
import type { SolveOptions, SolveResult, Solver } from "./types";

export interface AdapterManifest {
  name: string;
  version: string;
  command: string[];
  capabilities: Capabilities;
  /** Absolute directory the command runs in, normally the adapter's own folder. */
  dir: string;
}

/**
 * Runs an adapter as a throwaway child process: one request in on stdin, one result out on
 * stdout. A fresh process per puzzle keeps a crash, a hang or a memory blow-up contained,
 * and lets an adapter be written in any language.
 */
export class SubprocessSolver implements Solver {
  readonly name: string;
  readonly version: string;
  readonly capabilities: Capabilities;
  private readonly manifest: AdapterManifest;
  private readonly timeoutMs: number;

  constructor(manifest: AdapterManifest, timeoutMs = 60_000) {
    this.manifest = manifest;
    this.name = manifest.name;
    this.version = manifest.version;
    this.capabilities = manifest.capabilities;
    this.timeoutMs = timeoutMs;
  }

  solve(puzzle: Puzzle, options: SolveOptions = {}): Promise<SolveResult> {
    const [command, ...args] = this.manifest.command;
    return new Promise<SolveResult>((resolve, reject) => {
      const child = spawn(command, args, { cwd: this.manifest.dir, stdio: ["pipe", "pipe", "pipe"] });
      let stdout = "";
      let stderr = "";
      let settled = false;
      let timer: NodeJS.Timeout | undefined;

      const finish = (settle: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        settle();
      };

      timer = setTimeout(() => {
        child.kill("SIGKILL");
        finish(() => reject(new Error(`${this.name}: no answer within ${this.timeoutMs} ms`)));
      }, this.timeoutMs);

      child.stdout.setEncoding("utf8").on("data", (chunk: string) => (stdout += chunk));
      child.stderr.setEncoding("utf8").on("data", (chunk: string) => (stderr += chunk));
      child.on("error", (error) => finish(() => reject(new Error(`${this.name}: ${error.message}`))));
      child.on("close", () =>
        finish(() => {
          try {
            resolve(readResult(this.name, stdout));
          } catch (error) {
            const detail = stderr.trim();
            reject(new Error(`${(error as Error).message}${detail ? `\n${detail}` : ""}`));
          }
        }),
      );

      child.stdin.end(`${JSON.stringify({ type: "solve", puzzle, options })}\n`);
    });
  }
}

function readResult(name: string, stdout: string): SolveResult {
  const line = stdout.trim().split("\n").filter(Boolean).at(-1);
  if (!line) throw new Error(`${name}: wrote nothing to stdout`);
  let raw: unknown;
  try {
    raw = JSON.parse(line);
  } catch {
    throw new Error(`${name}: stdout is not JSON: ${line.slice(0, 120)}`);
  }
  return parseSolution(raw, name);
}
