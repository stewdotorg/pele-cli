import { expect, test } from "bun:test";

const main = new URL("../src/main.ts", import.meta.url).pathname;

// Executes main.ts directly, as the installed `pele` bin does, so it depends on the file's shebang and executable bit.
async function pele(stdin: string, args: string[] = []) {
  const proc = Bun.spawn([main, ...args], {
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
