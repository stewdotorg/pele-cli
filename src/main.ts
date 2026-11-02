#!/usr/bin/env bun
import { writeFile } from "node:fs/promises";
import { run, type IO } from "./run.ts";

const io: IO = {
  readStdin: () => Bun.stdin.text(),
  readFile: (path) => Bun.file(path).text(),
  writeFile: (path, data) => writeFile(path, data),
  stdout: (data) => {
    process.stdout.write(data);
  },
  stderr: (data) => {
    process.stderr.write(data);
  },
};

// Setting exitCode lets pending stdout and stderr writes flush; calling process.exit() here can truncate piped output.
process.exitCode = await run(Bun.argv.slice(2), io);
