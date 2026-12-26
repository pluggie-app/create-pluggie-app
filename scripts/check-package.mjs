import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Runs the packed tarball through npx, as a person would, against a local kits folder.
const dir = mkdtempSync(join(tmpdir(), "create-pluggie-app-"));
try {
  const [packed] = JSON.parse(
    execFileSync("npm", ["pack", "--json", "--pack-destination", dir], { encoding: "utf8" }),
  );
  mkdirSync(join(dir, "kits/html"), { recursive: true });
  writeFileSync(join(dir, "kits/html/package.json"), '{"version":"0.1.0","description":"HTML"}');
  execFileSync(
    "npx",
    [
      "--yes",
      `--package=${join(dir, packed.filename)}`,
      "create-pluggie-app",
      ...["my-app", "--template", "html", "--from", "kits"],
    ],
    { cwd: dir, stdio: "inherit" },
  );
  if (!existsSync(join(dir, "my-app/package.json"))) throw new Error("no app was written");
  console.log(`${packed.filename} runs (${packed.size} bytes)`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
