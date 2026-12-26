import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { localSource } from "./local";
import { scratch, writeTree } from "./testing";

describe("localSource", () => {
  const root = scratch();
  writeTree(root, {
    "html/package.json": '{"name":"{{name}}","version":"0.1.0","description":"Plain HTML"}',
    "html/.env.example": "PLUGGIE_URL={{PLUGGIE_API_URL}}\n",
    "html/.env": "SECRET=1",
    "html/node_modules/x/index.js": "x",
    "bare/package.json": '{"version":"1.2.3"}',
    "flutter/pubspec.yaml": "name: {{name}}\ndescription: Flutter app\nversion: 1.4.0+7\n",
    "html/src/main.js": "x",
    "dart/pubspec.yaml": "version: 2.0.0\n",
    "notakit/readme.txt": "x",
    "Not-A-Kit-Id/package.json": '{"version":"1.0.0"}',
  });
  const source = localSource(root, "https://pluggie.test");

  it("lists node and flutter kits and skips other folders", async () => {
    expect(await source.list()).toEqual([
      { id: "bare", version: "1.2.3", description: "" },
      { id: "dart", version: "2.0.0", description: "" },
      { id: "flutter", version: "1.4.0", description: "Flutter app" },
      { id: "html", version: "0.1.0", description: "Plain HTML" },
    ]);
  });

  it("fills in the name and the origin and leaves out secrets and dependencies", async () => {
    const files = await source.files("html", "my-app");
    expect(files.map((f) => f.path)).toEqual([".env.example", "package.json", "src/main.js"]);
    expect(files[0]?.content).toBe("PLUGGIE_URL=https://pluggie.test\n");
    expect(files[1]?.content).toContain('"name":"my-app"');
  });

  it("refuses a folder with no kits", async () => {
    await expect(localSource(join(root, "notakit"), "https://pluggie.test").list()).rejects.toThrow(
      /no kits found/,
    );
  });
});
