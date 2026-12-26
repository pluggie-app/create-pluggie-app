import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { KitError } from "./errors";
import { dartPackageName, projectName, scaffold } from "./scaffold";
import type { KitFile } from "./schema";
import type { KitSource } from "./source";
import { scratch } from "./testing";

const sourceOf = (files: KitFile[]): KitSource => ({
  list: () =>
    Promise.resolve([
      { id: "html", version: "0.1.0", description: "Plain HTML" },
      { id: "flutter", version: "0.1.0", description: "Flutter" },
    ]),
  files: () => Promise.resolve(files),
});

describe("projectName", () => {
  it("makes a package name from a folder name", () => {
    expect(projectName("My App_2")).toBe("my-app-2");
    expect(projectName("-x-".padEnd(80, "y"))).toHaveLength(63);
    expect(projectName(`${"a".repeat(62)}-b`)).toBe("a".repeat(62));
  });

  it("refuses a folder name with no letter or digit", () => {
    expect(() => projectName("___")).toThrow(KitError);
  });
});

describe("dartPackageName", () => {
  it("is snake_case and never starts with a digit", () => {
    expect(dartPackageName("my-app")).toBe("my_app");
    expect(dartPackageName("2fast")).toBe("app_2fast");
  });
});

describe("scaffold", () => {
  it("writes the kit into a new folder", async () => {
    const dir = join(scratch(), "my-app");
    const done = await scaffold(
      sourceOf([
        { path: "package.json", content: "{}" },
        { path: ".env.example", content: "A=\n" },
        { path: "src/a/b.js", content: "x" },
      ]),
      "html",
      dir,
    );
    expect(done).toMatchObject({ dir, name: "my-app", files: 3, runtime: "node" });
    expect(readFileSync(join(dir, "src/a/b.js"), "utf8")).toBe("x");
    expect(existsSync(join(dir, ".env"))).toBe(false);
  });

  it("writes into an existing empty folder and fixes a Flutter package name", async () => {
    const dir = join(scratch(), "my-app");
    mkdirSync(dir);
    const done = await scaffold(
      sourceOf([{ path: "pubspec.yaml", content: "name: placeholder\nversion: 1.0.0\n" }]),
      "flutter",
      dir,
    );
    expect(done.runtime).toBe("flutter");
    expect(readFileSync(join(dir, "pubspec.yaml"), "utf8")).toBe("name: my_app\nversion: 1.0.0\n");
  });

  it("names the known templates when the template is unknown", async () => {
    await expect(scaffold(sourceOf([]), "nope", join(scratch(), "x"))).rejects.toThrow(
      /unknown template "nope"; known templates: html, flutter/,
    );
  });

  it("refuses a folder that is not empty and writes nothing", async () => {
    const dir = scratch();
    writeFileSync(join(dir, "keep.txt"), "x");
    await expect(
      scaffold(sourceOf([{ path: "package.json", content: "{}" }]), "html", dir),
    ).rejects.toThrow(/is not empty/);
    expect(existsSync(join(dir, "package.json"))).toBe(false);
  });

  it("refuses a kit that ships a secret file but allows .env.example", async () => {
    const dir = join(scratch(), "my-app");
    for (const path of [".env", "app/.env", ".env.local"]) {
      await expect(scaffold(sourceOf([{ path, content: "KEY=1" }]), "html", dir)).rejects.toThrow(
        /must never do/,
      );
    }
    await expect(
      scaffold(sourceOf([{ path: ".env.example", content: "KEY=\n" }]), "html", dir),
    ).resolves.toMatchObject({ files: 1 });
  });
});
