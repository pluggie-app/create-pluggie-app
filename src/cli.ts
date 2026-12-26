import { parseArgs } from "node:util";
import { KitError } from "./errors";
import { localSource } from "./local";
import { remoteSource } from "./remote";
import { scaffold } from "./scaffold";
import type { KitEntry } from "./schema";
import type { KitSource } from "./source";

/** The public site the kits are served from; `--origin` points at another (a local stack, staging). */
export const DEFAULT_ORIGIN = "https://pluggie.app";

export interface Io {
  out(line: string): void;
  err(line: string): void;
  ask(question: string): Promise<string>;
}

export interface Deps {
  io: Io;
  fetch: typeof fetch;
}

const USAGE = `Usage:
  create-pluggie-app <dir> [--template <kit>]   create an app from a starter kit
  create-pluggie-app --list                     list the kits

Options:
  --template, -t <kit>   the kit to use (asked for when omitted)
  --list                 list the kits and exit
  --origin <url>         the Pluggie site that serves the kits (default ${DEFAULT_ORIGIN})
  --from <dir>           read kits from a local kits/ folder instead (CI, offline)
  --help, -h             show this help`;

const OPTIONS = {
  template: { type: "string", short: "t" },
  list: { type: "boolean" },
  origin: { type: "string" },
  from: { type: "string" },
  help: { type: "boolean", short: "h" },
} as const;

function originOf(raw: string | undefined): string {
  let url: URL;
  try {
    url = new URL(raw ?? DEFAULT_ORIGIN);
  } catch {
    throw new KitError(`--origin ${raw} is not a URL`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new KitError(`--origin must be an http or https URL`);
  }
  return url.origin;
}

const table = (kits: KitEntry[]): string[] =>
  kits.map((k, i) => `  ${i + 1}. ${k.id.padEnd(18)} ${k.description}`);

async function chooseTemplate(io: Io, source: KitSource): Promise<string> {
  const kits = await source.list();
  io.out("Pick a starter kit:");
  for (const line of table(kits)) io.out(line);
  const answer = (await io.ask("Kit number or name: ")).trim();
  const byNumber = kits[Number(answer) - 1];
  const chosen = byNumber?.id ?? kits.find((k) => k.id === answer)?.id;
  if (!chosen)
    throw new KitError(`"${answer}" is not one of the kits above; pass --template <kit>`);
  return chosen;
}

function nextSteps(dir: string, runtime: "node" | "flutter"): string[] {
  return [
    "",
    "Next:",
    `  cd ${dir}`,
    "  pluggie config apply -f pluggie.yaml     create the collections",
    "  mint a publishable key (plg_pk_...):     pluggie tokens create --scope delivery",
    "  cp .env.example .env                     then fill in the environment id and the key",
    runtime === "flutter" ? "  flutter pub get" : "  npm install",
    "  then run it as README.md says",
  ];
}

/** Runs the command and returns its exit code; every failure the user can fix is one line on stderr. */
export async function run(argv: readonly string[], deps: Deps): Promise<number> {
  const { io } = deps;
  try {
    const { values, positionals } = parseArgs({
      args: [...argv],
      options: OPTIONS,
      allowPositionals: true,
    });
    if (values.help) {
      io.out(USAGE);
      return 0;
    }
    const origin = originOf(values.origin);
    const source = values.from
      ? localSource(values.from, origin)
      : remoteSource(origin, deps.fetch);
    if (values.list) {
      for (const line of table(await source.list())) io.out(line);
      return 0;
    }
    const [dir, ...extra] = positionals;
    if (dir === undefined || extra.length > 0)
      throw new KitError(`expected one folder name\n\n${USAGE}`);
    const template = values.template ?? (await chooseTemplate(io, source));
    const done = await scaffold(source, template, dir);
    io.out(
      `Created ${done.name} from the ${done.kit.id} kit (v${done.kit.version}), ${done.files} files.`,
    );
    for (const line of nextSteps(dir, done.runtime)) io.out(line);
    return 0;
  } catch (error) {
    if (error instanceof KitError || (error instanceof TypeError && "code" in error)) {
      io.err(`create-pluggie-app: ${error.message}`);
      return 1;
    }
    throw error;
  }
}
