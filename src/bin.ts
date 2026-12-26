#!/usr/bin/env node
import { createInterface } from "node:readline";
import { run } from "./cli";

function ask(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  return new Promise((resolve) => {
    // A closed stdin (no terminal) answers with nothing, which the caller refuses.
    rl.once("close", () => resolve(""));
    rl.question(question, (answer) => {
      resolve(answer);
      rl.close();
    });
  });
}

process.exitCode = await run(process.argv.slice(2), {
  fetch,
  io: {
    out: (line) => console.log(line),
    err: (line) => console.error(line),
    ask,
  },
});
