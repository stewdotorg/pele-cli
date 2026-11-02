import { expect, test } from "bun:test";
import { type IO, run } from "../src/run.ts";

function memoryIO(stdin = "", files: Record<string, string> = {}) {
  const out = { stdout: "", stderr: "" };
  const io: IO = {
    readStdin: async () => stdin,
    readFile: async (path) => {
      const contents = files[path];
      if (contents === undefined) throw new Error(`unexpected readFile(${path})`);
      return contents;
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

test("reports a syntax error as <stdin>:line:column with the source snippet and exits 1", async () => {
  const { io, out } = memoryIO("flowchart LR\n  A --> B -->\n");

  const code = await run([], io);

  expect(code).toBe(1);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe(
    "<stdin>:2:14: Expecting 'NODE_STRING', got 'EOF'\n" + "  A --> B -->\n" + "-------------^\n",
  );
});

test("reports an error without a position as one line naming <stdin> and exits 1", async () => {
  const { io, out } = memoryIO("not a diagram\n");

  const code = await run([], io);

  expect(code).toBe(1);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe("<stdin>: No diagram type detected for the given text.\n");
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

test("renders the diagram in the file named by the argument", async () => {
  const { io, out } = memoryIO("not a diagram\n", { "flow.mmd": "flowchart LR\n  A --> B\n" });

  const code = await run(["flow.mmd"], io);

  expect(code).toBe(0);
  expect(out.stdout).toStartWith("<svg");
  expect(out.stderr).toBe("");
});

test("a render error in a file argument names the file's path", async () => {
  const { io, out } = memoryIO("", { "diagrams/flow.mmd": "flowchart LR\n  A --> B -->\n" });

  const code = await run(["diagrams/flow.mmd"], io);

  expect(code).toBe(1);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe(
    "diagrams/flow.mmd:2:14: Expecting 'NODE_STRING', got 'EOF'\n" +
      "  A --> B -->\n" +
      "-------------^\n",
  );
});

test("reads standard input when the argument is -", async () => {
  const { io, out } = memoryIO("flowchart LR\n  A --> B\n");

  const code = await run(["-"], io);

  expect(code).toBe(0);
  expect(out.stdout).toStartWith("<svg");
  expect(out.stderr).toBe("");
});

test("more than one file argument is a usage error, with a hint to run pele --help", async () => {
  const diagram = "flowchart LR\n  A --> B\n";
  const { io, out } = memoryIO("", { "a.mmd": diagram, "b.mmd": diagram });

  const code = await run(["a.mmd", "b.mmd"], io);

  expect(code).toBe(2);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe(
    "pele: Unexpected argument 'b.mmd': pele renders one diagram\nTry 'pele --help' for more information.\n",
  );
});
