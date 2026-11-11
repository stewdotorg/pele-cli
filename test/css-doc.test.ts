import { expect, test } from "bun:test";
import { type IO, run } from "../src/run.ts";

// Each example CSS file in docs/css.md starts with a `/* name.css */` comment. This lists the
// modes each one claims to work in; the others must reject it.
const claims: Record<string, { static: boolean; dynamic: boolean }> = {
  "highlight.css": { static: false, dynamic: true },
  "brand.css": { static: true, dynamic: true },
  "page.css": { static: false, dynamic: true },
};

const doc = await Bun.file(new URL("../docs/css.md", import.meta.url)).text();
const examples = new Map(
  [...doc.matchAll(/```css\n\/\* (\S+\.css) \*\/\n([\s\S]*?)```/g)].map(([, name, css]) => [
    name!,
    css!,
  ]),
);

// A flowchart with a node whose source id is `start`, which the examples target.
const diagram = "flowchart LR\n  start --> stop\n";

async function pele(argv: string[], cssPath: string, css: string) {
  const out = { stdout: "", stderr: "" };
  const io: IO = {
    readStdin: async () => diagram,
    readFile: async (path) => {
      if (path !== cssPath) throw new Error(`unexpected readFile(${path})`);
      return css;
    },
    writeFile: async () => {
      throw new Error("unexpected writeFile");
    },
    stdout: (data) => {
      out.stdout += data;
    },
    stderr: (data) => {
      out.stderr += data;
    },
  };
  const code = await run([...argv, "--css", cssPath], io);
  return { code, ...out };
}

test("every CSS example in docs/css.md has a claim, and every claim an example", () => {
  expect([...examples.keys()].sort()).toEqual(Object.keys(claims).sort());
});

for (const [name, claim] of Object.entries(claims)) {
  test(`${name} from docs/css.md ${claim.static ? "renders" : "is rejected"} in static mode`, async () => {
    const result = await pele([], name, examples.get(name) ?? "");

    if (claim.static) {
      expect(result).toMatchObject({ code: 0, stderr: "" });
      expect(result.stdout).not.toContain("var(");
    } else {
      expect(result.code).toBe(1);
      expect(result.stderr).toStartWith(`${name}:`);
    }
  });

  test(`${name} from docs/css.md ${claim.dynamic ? "renders" : "is rejected"} with --dynamic`, async () => {
    const result = await pele(["--dynamic"], name, examples.get(name) ?? "");

    expect(result.code).toBe(claim.dynamic ? 0 : 1);
    if (claim.dynamic) expect(result.stderr).toBe("");
  });
}
