import { expect, test } from "bun:test";
import { type IO, run } from "../src/run.ts";

function memoryIO(stdin = "", files: Record<string, string> = {}) {
  const out = { stdout: "", stderr: "", files };
  const io: IO = {
    readStdin: async () => stdin,
    readFile: async (path) => {
      throw new Error(`unexpected readFile(${path})`);
    },
    writeFile: async (path, data) => {
      files[path] = data;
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

test.each(["-o", "--output"])(
  "%s writes the SVG to the file and nothing to standard output",
  async (flag) => {
    const { io, out } = memoryIO("flowchart LR\n  A --> B\n");

    const code = await run([flag, "flow.svg"], io);

    expect(code).toBe(0);
    expect(out.files["flow.svg"]).toStartWith("<svg");
    expect(out.files["flow.svg"]).toEndWith("</svg>");
    expect(out.stdout).toBe("");
    expect(out.stderr).toBe("");
  },
);

test("a failed render with -o exits 1 and leaves the existing file unchanged", async () => {
  const { io, out } = memoryIO("not a diagram\n", { "flow.svg": "<svg>old</svg>" });

  const code = await run(["-o", "flow.svg"], io);

  expect(code).toBe(1);
  expect(out.files["flow.svg"]).toBe("<svg>old</svg>");
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe("No diagram type detected for the given text.\n");
});

test("reports a file that can't be written on standard error and exits 1", async () => {
  const { io, out } = memoryIO("flowchart LR\n  A --> B\n");
  io.writeFile = async (path) => {
    throw new Error(`EACCES: permission denied, open '${path}'`);
  };

  const code = await run(["-o", "locked.svg"], io);

  expect(code).toBe(1);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe("EACCES: permission denied, open 'locked.svg'\n");
});
