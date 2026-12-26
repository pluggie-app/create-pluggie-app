import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { z } from "zod";
import { KitError } from "./errors";
import type { KitEntry, KitFile } from "./schema";
import { kitEntrySchema, kitIdSchema } from "./schema";
import type { KitSource } from "./source";

/** Never part of a kit, even when present in a working copy (the generator skips the same). */
const SKIP = new Set([
  "node_modules",
  ".env",
  ".dev.vars",
  ".wrangler",
  "dist",
  ".git",
  "coverage",
]);

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) return [];
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const packageJsonSchema = z.looseObject({
  version: z.string(),
  description: z.string().default(""),
});

function readText(file: string): string | null {
  return existsSync(file) ? readFileSync(file, "utf8") : null;
}

/** Version and description from the kit's package.json, or its pubspec.yaml for Flutter; null for neither. */
function describeKit(id: string, dir: string): KitEntry | null {
  const pkg = readText(join(dir, "package.json"));
  if (pkg !== null) {
    const { version, description } = packageJsonSchema.parse(JSON.parse(pkg));
    return kitEntrySchema.parse({ id, version, description });
  }
  const pubspec = readText(join(dir, "pubspec.yaml"));
  if (pubspec === null) return null;
  const field = (key: string): string =>
    new RegExp(`^${key}:\\s*(.+)$`, "m").exec(pubspec)?.[1]?.replace(/\+.*$/, "").trim() ?? "";
  return kitEntrySchema.parse({ id, version: field("version"), description: field("description") });
}

/** A local folder with one kit per folder: for CI and offline use. Same fill-in as the site. */
export function localSource(root: string, origin: string): KitSource {
  return {
    list(): Promise<KitEntry[]> {
      return new Promise((resolve) => {
        const kits = readdirSync(root, { withFileTypes: true })
          .filter((e) => e.isDirectory() && kitIdSchema.safeParse(e.name).success)
          .sort((a, b) => a.name.localeCompare(b.name))
          .flatMap((e) => describeKit(e.name, join(root, e.name)) ?? []);
        if (kits.length === 0) throw new KitError(`no kits found in ${root}`);
        resolve(kits);
      });
    },
    files(id: string, name: string): Promise<KitFile[]> {
      const dir = join(root, id);
      const fill = (text: string): string =>
        text.replaceAll("{{name}}", name).replaceAll("{{PLUGGIE_API_URL}}", origin);
      return Promise.resolve(
        walk(dir)
          .sort()
          .map((file) => ({
            path: relative(dir, file).split(sep).join("/"),
            content: fill(readFileSync(file, "utf8")),
          })),
      );
    },
  };
}
