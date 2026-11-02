import { expect, test } from "bun:test";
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
