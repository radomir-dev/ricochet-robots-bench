export type Flags = Map<string, string> & { positional: string[] };

export function parseFlags(argv: string[]): Flags {
  const flags = new Map<string, string>() as Flags;
  flags.positional = [];
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    if (!argument.startsWith("--")) {
      flags.positional.push(argument);
      continue;
    }
    const [name, inline] = argument.slice(2).split("=");
    if (inline !== undefined) {
      flags.set(name, inline);
      continue;
    }
    const value = argv[index + 1];
    if (value === undefined || value.startsWith("--")) throw new Error(`--${name} needs a value`);
    flags.set(name, value);
    index++;
  }
  return flags;
}

export function required(flags: Flags, name: string): string {
  const value = flags.get(name);
  if (value === undefined) throw new Error(`--${name} is required`);
  return value;
}

export function flag(flags: Flags, name: string): string | undefined {
  return flags.get(name);
}

export function numberFlag(flags: Flags, name: string): number | undefined {
  const raw = flags.get(name);
  if (raw === undefined) return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) throw new Error(`--${name} must be a positive number`);
  return value;
}

export function adaptersOf(flags: Flags): string {
  return flag(flags, "adapters") ?? "adapters";
}
