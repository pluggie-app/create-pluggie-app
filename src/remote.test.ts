import { describe, expect, it } from "vitest";
import { remoteSource } from "./remote";
import { json, ORIGIN, siteFetch } from "./testing";

describe("remoteSource", () => {
  it("lists the kits the site serves", async () => {
    const kits = await remoteSource(ORIGIN, siteFetch()).list();
    expect(kits.map((k) => k.id)).toEqual(["app", "html", "flutter"]);
  });

  it("fetches a kit's files with the project name, the app kit from the root", async () => {
    const source = remoteSource(ORIGIN, siteFetch());
    expect((await source.files("html", "my-app")).map((f) => f.path)).toEqual([
      "package.json",
      "src/main.js",
    ]);
    await expect(source.files("app", "my-app")).rejects.toThrow(/no such page/);
  });

  it("reports a site that cannot be reached", async () => {
    const down: typeof fetch = () => Promise.reject(new Error("ECONNREFUSED"));
    await expect(remoteSource(ORIGIN, down).list()).rejects.toThrow(/cannot reach .*ECONNREFUSED/);
  });

  it("reports the site's refusal, or just the status when it gave none", async () => {
    const refused = siteFetch({ [`${ORIGIN}/kit/index.json`]: () => json({ error: "nope" }, 403) });
    await expect(remoteSource(ORIGIN, refused).list()).rejects.toThrow(/403: nope/);
    const bare = siteFetch({
      [`${ORIGIN}/kit/index.json`]: () => new Response("x", { status: 500 }),
    });
    await expect(remoteSource(ORIGIN, bare).list()).rejects.toThrow(/answered 500$/);
  });

  it("refuses an answer that is not a kit document", async () => {
    const wrong = siteFetch({ [`${ORIGIN}/kit/index.json`]: () => json({ kits: [] }) });
    await expect(remoteSource(ORIGIN, wrong).list()).rejects.toThrow(/not a kit document/);
  });

  it("never follows a files link to another host", async () => {
    const evil = siteFetch({
      [`${ORIGIN}/kit/html/latest.json`]: () => json({ filesUrl: "https://evil.test/files.json" }),
    });
    await expect(remoteSource(ORIGIN, evil).files("html", "my-app")).rejects.toThrow(
      /points at https:\/\/evil.test/,
    );
  });
});
