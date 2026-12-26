import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { KitError } from "./errors";
import { type KitEntry, projectNameSchema } from "./schema";
import type { KitSource } from "./source";

/** The project name for a folder: lowercase letters, digits and dashes (also the npm package name). */
export function projectName(folder: string): string {
  const name = folder
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63)
    .replace(/-+$/, "");
  const parsed = projectNameSchema.safeParse(name);
  if (!parsed.success)
    throw new KitError(
      `"${folder}" gives no usable project name; pick a folder name with letters or digits`,
    );
  return parsed.data;
}

/** Dart package names are snake_case and do not start with a digit. */
export function dartPackageName(name: string): string {
  const snake = name.replaceAll("-", "_");
  return /^\d/.test(snake) ? `app_${snake}` : snake;
}

/** Files named like a secret never come from a kit: this tool never writes a key. */
const SECRET_FILE = /(^|\/)\.env(\.(?!example$)[^/]*)?$/;

export interface Scaffolded {
  dir: string;
  name: string;
  kit: KitEntry;
  files: number;
  runtime: "node" | "flutter";
}

/** Writes the kit into `target` (missing or empty); throws on anything else, writing nothing. */
export async function scaffold(
  source: KitSource,
  template: string,
  target: string,
): Promise<Scaffolded> {
  const dir = resolve(target);
  const name = projectName(basename(dir));
  const kits = await source.list();
  const kit = kits.find((k) => k.id === template);
  if (!kit) {
    throw new KitError(
      `unknown template "${template}"; known templates: ${kits.map((k) => k.id).join(", ")}`,
    );
  }
  if (existsSync(dir) && readdirSync(dir).length > 0) {
    throw new KitError(`${dir} is not empty; pick a new folder or empty it first`);
  }
  const files = await source.files(kit.id, name);
  const secret = files.find((f) => SECRET_FILE.test(f.path));
  if (secret) throw new KitError(`kit "${kit.id}" ships ${secret.path}, which a kit must never do`);

  const flutter = files.some((f) => f.path === "pubspec.yaml");
  for (const file of files) {
    const path = join(dir, file.path);
    mkdirSync(dirname(path), { recursive: true });
    const content =
      file.path === "pubspec.yaml"
        ? file.content.replace(/^name:.*$/m, `name: ${dartPackageName(name)}`)
        : file.content;
    writeFileSync(path, content);
  }
  return { dir, name, kit, files: files.length, runtime: flutter ? "flutter" : "node" };
}
