import { beforeAll, expect, test } from "bun:test";

const root = new URL("..", import.meta.url).pathname;
const executable = `${root}dist/pele`;
const noRuntimePath = "/usr/bin:/bin";

beforeAll(async () => {
  const build = Bun.spawn([process.execPath, "run", "build"], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
  });
  if ((await build.exited) !== 0) throw new Error(await new Response(build.stderr).text());
}, 60_000);

async function pele(stdin: string) {
  const proc = Bun.spawn([executable], {
    stdin: new Blob([stdin]),
    stdout: "pipe",
    stderr: "pipe",
    env: { PATH: noRuntimePath },
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  return { stdout, stderr, code };
}

test("the executable renders standard input to standard output with no runtime on PATH", async () => {
  expect(Bun.which("bun", { PATH: noRuntimePath })).toBeNull();
  expect(Bun.which("node", { PATH: noRuntimePath })).toBeNull();

  const { stdout, stderr, code } = await pele("flowchart LR\n  A --> B\n");

  expect(code).toBe(0);
  expect(stdout).toStartWith("<svg");
  expect(stdout).toEndWith("</svg>");
  expect(stderr).toBe("");
});

test("the executable exits 1 with the error on standard error when rendering fails", async () => {
  const { stdout, stderr, code } = await pele("not a diagram\n");

  expect(code).toBe(1);
  expect(stdout).toBe("");
  expect(stderr).toBe("<stdin>: No diagram type detected for the given text.\n");
});
