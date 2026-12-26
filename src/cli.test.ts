import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { type Deps, run } from "./cli";
import { kitIndexSchema, kitLatestSchema } from "./schema";
import { json, ORIGIN, scratch, siteFetch, urlOf, writeTree } from "./testing";

function setup(answers: string[] = [], fetchFn: typeof fetch = siteFetch()) {
  const out: string[] = [];
  const err: string[] = [];
  const asked: string[] = [];
  const deps: Deps = {
    fetch: fetchFn,
    io: {
      out: (l) => out.push(l),
      err: (l) => err.push(l),
      ask: (q) => {
        asked.push(q);
        return Promise.resolve(answers.shift() ?? "");
      },
    },
  };
  return { deps, out, err, asked };
}

const site = ["--origin", ORIGIN];

describe("run", () => {
  it("prints usage", async () => {
    const t = setup();
    expect(await run(["--help"], t.deps)).toBe(0);
    expect(t.out.join("\n")).toContain("create-pluggie-app <dir>");
  });

  it("lists the kits", async () => {
    const t = setup();
    expect(await run(["--list", ...site], t.deps)).toBe(0);
    expect(t.out).toHaveLength(3);
    expect(t.out[1]).toContain("html");
    expect(t.out[1]).toContain("Plain HTML");
  });

  it("creates an app from --template and prints the next steps", async () => {
    const dir = join(scratch(), "my-app");
    const t = setup();
    expect(await run([dir, "--template", "html", ...site], t.deps)).toBe(0);
    expect(readFileSync(join(dir, "package.json"), "utf8")).toContain("my-app");
    const text = t.out.join("\n");
    expect(text).toContain("Created my-app from the html kit (v0.2.0), 2 files.");
    expect(text).toContain("pluggie config apply -f pluggie.yaml");
    expect(text).toContain("npm install");
  });

  it("prints the Flutter step for a Flutter kit", async () => {
    const t = setup();
    expect(await run([join(scratch(), "my-app"), "-t", "flutter", ...site], t.deps)).toBe(0);
    expect(t.out.join("\n")).toContain("flutter pub get");
  });

  it("asks for the kit by number or by name when --template is missing", async () => {
    for (const answer of ["2", "html"]) {
      const t = setup([answer]);
      expect(await run([join(scratch(), "my-app"), ...site], t.deps)).toBe(0);
      expect(t.asked).toEqual(["Kit number or name: "]);
      expect(t.out.join("\n")).toContain("Pick a starter kit:");
      expect(t.out.join("\n")).toContain("from the html kit");
    }
  });

  it("refuses an answer that is no kit", async () => {
    const t = setup(["9"]);
    expect(await run([join(scratch(), "my-app"), ...site], t.deps)).toBe(1);
    expect(t.err[0]).toContain('"9" is not one of the kits above');
  });

  it("reads kits from a local folder with --from", async () => {
    const kits = scratch();
    writeTree(kits, { "html/package.json": '{"version":"0.1.0","description":"Plain HTML"}' });
    const t = setup();
    expect(await run(["--list", "--from", kits], t.deps)).toBe(0);
    expect(t.out[0]).toContain("html");
    const dir = join(scratch(), "my-app");
    expect(await run([dir, "--template", "html", "--from", kits], t.deps)).toBe(0);
    expect(readFileSync(join(dir, "package.json"), "utf8")).toContain("0.1.0");
  });

  it("fails fast with one line", async () => {
    const dir = join(scratch(), "my-app");
    const cases: [string[], RegExp][] = [
      [[], /expected one folder name/],
      [["a", "b"], /expected one folder name/],
      [[dir, "--template", "nope", ...site], /unknown template "nope"/],
      [[dir, "--bogus"], /Unknown option/],
      [[dir, "--origin", "not a url"], /is not a URL/],
      [[dir, "--origin", "ftp://x.test"], /http or https/],
    ];
    for (const [argv, message] of cases) {
      const t = setup();
      expect(await run(argv, t.deps)).toBe(1);
      expect(t.err[0]).toMatch(message);
      expect(t.err[0]).toMatch(/^create-pluggie-app: /);
    }
  });

  it("does not hide a bug", async () => {
    const t = setup();
    const io = {
      ...t.deps.io,
      out: () => {
        throw new RangeError("bug");
      },
    };
    await expect(run(["--help"], { ...t.deps, io })).rejects.toThrow("bug");
  });

  it("defaults to the public site", async () => {
    const seen: string[] = [];
    const t = setup([], (input) => {
      seen.push(urlOf(input));
      return Promise.resolve(json({ error: "x" }, 404));
    });
    expect(await run(["--list"], t.deps)).toBe(1);
    expect(seen).toEqual(["https://pluggie.app/kit/index.json"]);
  });
});

describe("the site's documents", () => {
  it("are read for the part this package needs", () => {
    const index = { kits: [{ id: "html", version: "0.1.0", description: "x" }] };
    expect(kitIndexSchema.parse(index)).toEqual(index);
    const latest = {
      version: "0.1.0",
      filesUrl: `${ORIGIN}/f`,
      zipUrl: `${ORIGIN}/z`,
      docsUrl: `${ORIGIN}/d`,
    };
    expect(kitLatestSchema.parse(latest)).toEqual({ filesUrl: latest.filesUrl });
  });
});
