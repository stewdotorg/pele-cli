#!/usr/bin/env bun
import { randomBytes } from "node:crypto";
import { chmod, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { type IO, run } from "./run.ts";

/** Write `data` to a new file next to `path`, then rename it over `path`, so a failed write never leaves `path` partly written. */
async function replaceFile(path: string, data: string): Promise<void> {
  const target = await realpath(path).catch(() => path);
  const mode = await stat(target).then(
    (s) => s.mode & 0o7777,
    () => undefined,
  );
  const temp = join(dirname(target), `.${basename(target)}.${randomBytes(6).toString("hex")}.tmp`);
  try {
    await writeFile(temp, data, { flag: "wx" });
    if (mode !== undefined) await chmod(temp, mode);
    await rename(temp, target);
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
}

const io: IO = {
  readStdin: () => Bun.stdin.text(),
  readFile: (path) => Bun.file(path).text(),
  writeFile: replaceFile,
  stdout: (data) => {
    process.stdout.write(data);
  },
  stderr: (data) => {
    process.stderr.write(data);
  },
};

// Setting exitCode lets pending stdout and stderr writes flush; calling process.exit() here can truncate piped output.
process.exitCode = await run(Bun.argv.slice(2), io);
