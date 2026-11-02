import { expect, test } from "bun:test";
import { render as peleRender } from "pele";
import { type IO, run } from "../src/run.ts";

function memoryIO(stdin = "") {
  const out = { stdout: "", stderr: "" };
  const io: IO = {
    readStdin: async () => stdin,
    readFile: async (path) => {
      throw new Error(`unexpected readFile(${path})`);
    },
    writeFile: async (path) => {
      throw new Error(`unexpected writeFile(${path})`);
    },
    stdout: (data) => {
      out.stdout += data;
    },
    stderr: (data) => {
      out.stderr += data;
    },
  };
  return { io, out };
}

test("renders a flowchart from standard input to standard output", async () => {
  const { io, out } = memoryIO("flowchart LR\n  A --> B\n");

  const code = await run([], io);

  expect(code).toBe(0);
  expect(out.stdout).toStartWith("<svg");
  expect(out.stdout).toEndWith("</svg>");
  expect(out.stderr).toBe("");
});

test("reports pele's error on standard error and exits 1 when the diagram is invalid", async () => {
  const { io, out } = memoryIO("not a diagram\n");

  const code = await run([], io);

  expect(code).toBe(1);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe("No diagram type detected for the given text.\n");
});

test("an unknown option is a usage error naming it, with a hint to run pele --help", async () => {
  const { io, out } = memoryIO();

  const code = await run(["--bogus"], io);

  expect(code).toBe(2);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe(
    "pele: Unknown option '--bogus'\nTry 'pele --help' for more information.\n",
  );
});

test.each(["--help", "-h"])(
  "%s prints usage listing every option to standard output and exits 0",
  async (flag) => {
    const { io, out } = memoryIO();

    const code = await run([flag], io);

    expect(code).toBe(0);
    expect(out.stdout).toStartWith("Usage: pele");
    expect(out.stdout).toContain("-h, --help");
    expect(out.stdout).toContain("-V, --version");
    expect(out.stdout).toContain("-t, --theme");
    expect(out.stderr).toBe("");
  },
);

test.each(["--version", "-V"])(
  "%s prints the package version to standard output and exits 0",
  async (flag) => {
    const { version } = await Bun.file(new URL("../package.json", import.meta.url)).json();
    const { io, out } = memoryIO();

    const code = await run([flag], io);

    expect(code).toBe(0);
    expect(out.stdout).toBe(`pele ${version}\n`);
    expect(out.stderr).toBe("");
  },
);

const flowchart = "flowchart LR\n  A --> B\n";

test("-t dark writes the dark colors into the SVG", async () => {
  const { io, out } = memoryIO(flowchart);

  const code = await run(["-t", "dark"], io);

  expect(code).toBe(0);
  expect(out.stdout).toStartWith("<svg");
  expect(out.stdout).toMatch(/<style>[^<]*--pele-bg:#100f0f;[^<]*--pele-fg:#cecdc3;[^<]*<\/style>/);
});

test("--theme light writes pele's default light colors explicitly", async () => {
  const { io, out } = memoryIO(flowchart);

  const code = await run(["--theme", "light"], io);

  expect(code).toBe(0);
  expect(out.stdout).toMatch(/<style>[^<]*--pele-bg:#ffffff;[^<]*--pele-fg:#1f1f1f;[^<]*<\/style>/);
});

test("without -t the SVG is byte-identical to pele's own render", async () => {
  const { io, out } = memoryIO(flowchart);

  const code = await run([], io);

  expect(code).toBe(0);
  expect(out.stdout).toBe(peleRender(flowchart).svg);
});

test("an unknown theme lists the valid themes on standard error and exits 2", async () => {
  const { io, out } = memoryIO(flowchart);

  const code = await run(["-t", "solarized"], io);

  expect(code).toBe(2);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe(
    "pele: unknown theme 'solarized'; valid themes: light, dark\nTry 'pele --help' for more information.\n",
  );
});
