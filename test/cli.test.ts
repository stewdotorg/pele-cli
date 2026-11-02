import { expect, test } from "bun:test";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const main = new URL("../src/main.ts", import.meta.url).pathname;

// Executes main.ts directly, as the installed `pele` bin does, so it depends on the file's shebang and executable bit.
async function pele(stdin: string, args: string[] = [], cwd?: string) {
  const proc = Bun.spawn([main, ...args], {
    cwd,
    stdin: new Blob([stdin]),
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout, stderr, code };
}

test("pele renders standard input to standard output", async () => {
  const { stdout, stderr, code } = await pele("flowchart LR\n  A --> B\n");

  expect(code).toBe(0);
  expect(stdout).toStartWith("<svg");
  expect(stdout).toEndWith("</svg>");
  expect(stderr).toBe("");
});

test("pele -o writes the SVG to the named file", async () => {
  const dir = await mkdtemp(join(tmpdir(), "pele-"));
  const path = join(dir, "flow.svg");
  try {
    const { stdout, stderr, code } = await pele("flowchart LR\n  A --> B\n", ["-o", path]);

    expect(code).toBe(0);
    expect(stdout).toBe("");
    expect(stderr).toBe("");
    const svg = await Bun.file(path).text();
    expect(svg).toStartWith("<svg");
    expect(svg).toEndWith("</svg>");
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("pele -o into a missing directory fails without creating it", async () => {
  const dir = await mkdtemp(join(tmpdir(), "pele-"));
  try {
    const { stdout, stderr, code } = await pele(
      "flowchart LR\n  A --> B\n",
      ["-o", "typo/x.svg"],
      dir,
    );

    expect(code).toBe(1);
    expect(stdout).toBe("");
    expect(stderr).toBe("pele: typo/x.svg: No such file or directory\n");
    expect(await readdir(dir)).toEqual([]);
  } finally {
    await rm(dir, { recursive: true });
  }
});

test("pele exits 1 with the error on standard error when rendering fails", async () => {
  const { stdout, stderr, code } = await pele("not a diagram\n");

  expect(code).toBe(1);
  expect(stdout).toBe("");
  expect(stderr).toBe("<stdin>: No diagram type detected for the given text.\n");
});

test("pele reports a missing file on standard error and exits 1", async () => {
  const { stdout, stderr, code } = await pele("", ["does-not-exist.mmd"]);

  expect(code).toBe(1);
  expect(stdout).toBe("");
  expect(stderr).toBe("pele: does-not-exist.mmd: No such file or directory\n");
});
