import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

/** A scratch folder; the OS clears it. */
export const scratch = (): string => mkdtempSync(join(tmpdir(), "create-pluggie-app-"));

export function writeTree(root: string, files: Record<string, string>): void {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
}

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export const ORIGIN = "https://pluggie.test";

/** The URL a stubbed fetch was asked for. */
export function urlOf(input: Parameters<typeof fetch>[0]): string {
  if (typeof input === "string") return input;
  return input instanceof URL ? input.href : input.url;
}

/** The documents a site serves for two kits, one node and one flutter. */
export function siteFetch(over: Record<string, () => Response> = {}): typeof fetch {
  const routes: Record<string, () => Response> = {
    [`${ORIGIN}/kit/index.json`]: () =>
      json({
        kits: [
          { id: "app", version: "0.1.0", description: "The app kit" },
          { id: "html", version: "0.2.0", description: "Plain HTML" },
          { id: "flutter", version: "0.3.0", description: "Flutter" },
        ],
      }),
    [`${ORIGIN}/kit/latest.json`]: () => json({ filesUrl: `${ORIGIN}/kit/v0.1.0/files.json` }),
    [`${ORIGIN}/kit/html/latest.json`]: () =>
      json({ filesUrl: `${ORIGIN}/kit/html/v0.2.0/files.json` }),
    [`${ORIGIN}/kit/html/v0.2.0/files.json?name=my-app`]: () =>
      json({
        files: [
          { path: "package.json", content: '{"name":"my-app"}' },
          { path: "src/main.js", content: "x" },
        ],
      }),
    [`${ORIGIN}/kit/flutter/latest.json`]: () =>
      json({ filesUrl: `${ORIGIN}/kit/flutter/v0.3.0/files.json` }),
    [`${ORIGIN}/kit/flutter/v0.3.0/files.json?name=my-app`]: () =>
      json({ files: [{ path: "pubspec.yaml", content: "name: my-app\nversion: 1.0.0\n" }] }),
    ...over,
  };
  return (input) => {
    const route = routes[urlOf(input)];
    return Promise.resolve(route ? route() : json({ error: "no such page" }, 404));
  };
}
