import { describe, expect, test } from "bun:test";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { render as peleRender } from "pele";
import { type IO, run } from "../src/run.ts";

function memoryIO(stdin = "", files: Record<string, string> = {}) {
  const out = { stdout: "", stderr: "", files };
  const io: IO = {
    readStdin: async () => stdin,
    readFile: async (path) => {
      const contents = files[path];
      if (contents === undefined) throw new Error(`unexpected readFile(${path})`);
      return contents;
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

test("reports a syntax error as <stdin>:line:column with the source snippet and exits 1", async () => {
  const { io, out } = memoryIO("flowchart LR\n  A --> B -->\n");

  const code = await run([], io);

  expect(code).toBe(1);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe(
    "<stdin>:2:14: Expecting 'NODE_STRING', got 'EOF'\n" + "  A --> B -->\n" + "-------------^\n",
  );
});

test("reports a lexical error with its reason alone, printing the snippet once", async () => {
  const { io, out } = memoryIO("pie\n x\n");

  const code = await run([], io);

  expect(code).toBe(1);
  expect(out.stderr).toBe("<stdin>:2:2: Unrecognized text.\n x\n-^\n");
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
    expect(out.stdout).toStartWith("Usage: pele [options] [file]");
    expect(out.stdout).toContain("standard input when file is - or missing");
    expect(out.stdout).toContain("-o, --output <file>");
    expect(out.stdout).toContain("-h, --help");
    expect(out.stdout).toContain("-V, --version");
    expect(out.stdout).toContain("-t, --theme");
    expect(out.stdout).toContain("-c, --css <file>");
    expect(out.stdout).toContain("--static");
    expect(out.stdout).toContain("--dynamic");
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

test("-o - writes the SVG to standard output, not a file named -", async () => {
  const { io, out } = memoryIO("flowchart LR\n  A --> B\n");

  const code = await run(["-o", "-"], io);

  expect(code).toBe(0);
  expect(out.stdout).toStartWith("<svg");
  expect(out.files).toEqual({});
});

test("usage says - means standard output for -o", async () => {
  const { io, out } = memoryIO();

  await run(["--help"], io);

  expect(out.stdout).toContain("standard output when file is -");
});

test("a failed render with -o exits 1 and leaves the existing file unchanged", async () => {
  const { io, out } = memoryIO("not a diagram\n", { "flow.svg": "<svg>old</svg>" });

  const code = await run(["-o", "flow.svg"], io);

  expect(code).toBe(1);
  expect(out.files["flow.svg"]).toBe("<svg>old</svg>");
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe("<stdin>: No diagram type detected for the given text.\n");
});

test("reports a file that can't be written as pele: <path>: <reason> and exits 1", async () => {
  const { io, out } = memoryIO("flowchart LR\n  A --> B\n");
  io.writeFile = async (path) => {
    throw Object.assign(new Error(`EACCES: permission denied, open '${path}'`), { code: "EACCES" });
  };

  const code = await run(["-o", "locked.svg"], io);

  expect(code).toBe(1);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe("pele: locked.svg: Permission denied\n");
});

test("reports standard input that can't be read as pele: <stdin>: <reason> and exits 1", async () => {
  const { io, out } = memoryIO();
  io.readStdin = async () => {
    throw Object.assign(new Error("EIO: i/o error, read"), { code: "EIO" });
  };

  const code = await run([], io);

  expect(code).toBe(1);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe("pele: <stdin>: Input/output error\n");
});

test.each([
  ["ENOTDIR", "not a directory", "Not a directory"],
  ["EROFS", "read-only file system", "Read-only file system"],
  ["ENOSPC", "no space left on device", "No space left on device"],
  ["EEXIST", "file already exists", "File exists"],
  ["EPERM", "operation not permitted", "Operation not permitted"],
])("reports %s on write with the strerror wording", async (code, bunReason, expected) => {
  const { io, out } = memoryIO("flowchart LR\n  A --> B\n");
  io.writeFile = async (path) => {
    throw Object.assign(new Error(`${code}: ${bunReason}, open '${path}'`), { code });
  };

  expect(await run(["-o", "out/flow.svg"], io)).toBe(1);
  expect(out.stderr).toBe(`pele: out/flow.svg: ${expected}\n`);
});

test("reports an unlisted file error by its reason alone, without repeating the path", async () => {
  const { io, out } = memoryIO("flowchart LR\n  A --> B\n");
  io.writeFile = async (path) => {
    throw Object.assign(new Error(`EUNLISTED: something unusual happened, open '${path}'`), {
      code: "EUNLISTED",
    });
  };

  expect(await run(["-o", "flow.svg"], io)).toBe(1);
  expect(out.stderr).toBe("pele: flow.svg: Something unusual happened\n");
});

test("reports a file error whose code names an inherited object property by its reason", async () => {
  const { io, out } = memoryIO();
  io.readFile = async () => {
    throw Object.assign(new Error("odd failure"), { code: "constructor" });
  };

  expect(await run(["flow.mmd"], io)).toBe(1);
  expect(out.stderr).toBe("pele: flow.mmd: Odd failure\n");
});

const flowchart = "flowchart LR\n  A --> B\n";

test("-t dark bakes the dark colors into a sequence diagram's participant boxes and background", async () => {
  const source = await Bun.file(new URL("fixtures/diagrams/sequence.mmd", import.meta.url)).text();
  const { io, out } = memoryIO(source);

  const code = await run(["-t", "dark"], io);

  expect(code).toBe(0);
  expect(out.stdout).toMatch(/^<svg [^>]*><rect [^>]*fill="#100f0f"\/>/);
  expect(out.stdout).toMatch(
    /<g class="[^"]*pele-actor-participant[^"]*"[^>]*><rect [^>]*fill="#1c1b1a" stroke="#403e3c"/,
  );
});

test("-t scopes its colors to this SVG, with no stylesheet that would restyle other SVGs on a page", async () => {
  const { io, out } = memoryIO(flowchart);

  const code = await run(["-t", "dark"], io);

  expect(code).toBe(0);
  expect(out.stdout).not.toContain("<style");
});

test("-t paints the theme's background behind the whole diagram, before any of pele's content", async () => {
  const { io, out } = memoryIO(flowchart);

  const code = await run(["-t", "dark"], io);

  expect(code).toBe(0);
  const background = '<rect x="0" y="0" width="160" height="64" fill="#100f0f"/>';
  expect(out.stdout).toContain(background);
  expect(out.stdout.indexOf(background)).toBeLessThan(out.stdout.indexOf("<g"));
});

test("-t with -o writes the themed SVG to the file", async () => {
  const { io, out } = memoryIO(flowchart);

  const code = await run(["-t", "dark", "-o", "flow.svg"], io);

  expect(code).toBe(0);
  expect(out.stdout).toBe("");
  expect(out.files["flow.svg"]).toMatch(/^<svg [^>]*><rect [^>]*fill="#100f0f"\/>/);
});

test("--theme light writes pele's default light colors explicitly", async () => {
  const { io, out } = memoryIO(flowchart);

  const code = await run(["--theme", "light"], io);

  expect(code).toBe(0);
  expect(out.stdout).toMatch(/^<svg [^>]*fill="#1f1f1f"[^>]*><rect [^>]*fill="#ffffff"\/>/);
});

test.each([[[]], [["--dynamic"]]])(
  "%p without a palette is byte-identical to pele's own render",
  async (args) => {
    const { io, out } = memoryIO(flowchart);

    const code = await run(args, io);

    expect(code).toBe(0);
    expect(out.stdout).toBe(peleRender(flowchart).svg);
  },
);

test("an unknown theme lists the valid themes on standard error and exits 2", async () => {
  const { io, out } = memoryIO(flowchart);

  const code = await run(["-t", "solarized"], io);

  expect(code).toBe(2);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe(
    "pele: unknown theme 'solarized'; valid themes: light, dark\nTry 'pele --help' for more information.\n",
  );
});

test("--static and --dynamic together are a usage error", async () => {
  const { io, out } = memoryIO(flowchart);

  const code = await run(["--static", "--dynamic"], io);

  expect(code).toBe(2);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe(
    "pele: --static and --dynamic can't be used together\nTry 'pele --help' for more information.\n",
  );
});

const brandCss = ":root {\n  --pele-bg: #fffcf0;\n  --pele-fg: #100f0f;\n}\n";

test("--css bakes the file's --pele-* colors into the SVG", async () => {
  const { io, out } = memoryIO(flowchart, { "brand.css": brandCss });

  const code = await run(["--css", "brand.css"], io);

  expect(code).toBe(0);
  expect(out.stderr).toBe("");
  expect(out.stdout).toMatch(/^<svg [^>]*fill="#100f0f"[^>]*><rect [^>]*fill="#fffcf0"\/>/);
});

const extraCss = ":root { --pele-bg: #fffcf0; }\n.pele-node rect { rx: 8; }\n";
const staticOnly =
  "extra.css:2:1: only --pele-* variables are supported with --static\n.pele-node rect { rx: 8; }\n^\n";

test.each([
  [["--css", "extra.css"]],
  [["-t", "dark", "--css", "extra.css"]],
  [["--static", "--css", "extra.css"]],
])(
  "%p is static, so CSS beyond --pele-* variables is an error that leaves -o untouched",
  async (args) => {
    const { io, out } = memoryIO(flowchart, {
      "extra.css": extraCss,
      "flow.svg": "<svg>old</svg>",
    });

    const code = await run([...args, "-o", "flow.svg"], io);

    expect(code).toBe(1);
    expect(out.stderr).toBe(staticOnly);
    expect(out.files["flow.svg"]).toBe("<svg>old</svg>");
  },
);

test("--dynamic embeds the CSS file's extra rules verbatim in one <style> and uses its variables as fallbacks", async () => {
  const css =
    ":root { --pele-bg: #fffcf0; --pele-surface: #f2f0e5; }\n" +
    '.pele-node[data-id="A"] .pele-label { font-weight: bold; }\n' +
    "@media (prefers-color-scheme: dark) {\n  .pele { --pele-bg: #100f0f; }\n}\n";
  const { io, out } = memoryIO(flowchart, { "brand.css": css });

  const code = await run(["--dynamic", "--css", "brand.css"], io);

  expect(code).toBe(0);
  expect(out.stderr).toBe("");
  expect(out.stdout.match(/<style/g)).toHaveLength(1);
  expect(out.stdout).toMatch(
    /^<svg [^>]*><style><!\[CDATA\[(.*?)\]\]><\/style><rect [^>]*fill="var\(--pele-bg,#fffcf0\)"\/>/s,
  );
  expect(XMLValidator.validate(out.stdout)).toBe(true);
  const style = new XMLParser().parse(out.stdout).svg.style;
  expect(style).toBe(
    '.pele-node[data-id="A"] .pele-label { font-weight: bold; }\n' +
      "@media (prefers-color-scheme: dark) {\n  .pele { --pele-bg: #100f0f; }\n}",
  );
  expect(out.stdout).toContain("--_s:var(--pele-surface,#f2f0e5)");
});

test("--dynamic keeps the SVG well-formed when extra CSS and palette values contain markup characters", async () => {
  const extra = `.pele-label::after { content: "]]> & <b>"; }`;
  const css = `:root {\n  --pele-font: "A & B", '<C>', serif;\n  --pele-fg: "]]>";\n}\n${extra}\n`;
  const { io, out } = memoryIO(flowchart, { "brand.css": css });

  const code = await run(["--dynamic", "--css", "brand.css"], io);

  expect(code).toBe(0);
  expect(XMLValidator.validate(out.stdout)).toBe(true);
  const root = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@" }).parse(
    out.stdout,
  ).svg;
  expect(root.style).toBe(extra);
  expect(root["@style"]).toContain(`font-family:var(--pele-font,"A & B", '<C>', serif)`);
  expect(root["@fill"]).toBe("var(--_fg)");
  expect(root["@style"]).toContain(`--_fg:var(--pele-fg,"]]>")`);
});

test("--css - is a usage error, because standard input may be the diagram", async () => {
  const { io, out } = memoryIO(flowchart);

  const code = await run(["--css", "-"], io);

  expect(code).toBe(2);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe(
    "pele: --css can't read standard input; give it a file\nTry 'pele --help' for more information.\n",
  );
});

test("--css without a file is a usage error", async () => {
  const { io, out } = memoryIO(flowchart);

  const code = await run(["--css"], io);

  expect(code).toBe(2);
  expect(out.stderr).toStartWith("pele: Option '-c, --css <value>' argument missing\n");
});

test("a --css file that can't be read is reported as pele: <path>: <reason> and exits 1", async () => {
  const { io, out } = memoryIO(flowchart);
  io.readFile = async (path) => {
    throw Object.assign(new Error(`ENOENT: no such file or directory, open '${path}'`), {
      code: "ENOENT",
    });
  };

  const code = await run(["--css", "brand.css"], io);

  expect(code).toBe(1);
  expect(out.stdout).toBe("");
  expect(out.stderr).toBe("pele: brand.css: No such file or directory\n");
});

test("an unknown --pele-* variable in --css warns on standard error and still renders", async () => {
  const { io, out } = memoryIO(flowchart, { "brand.css": ":root { --pele-backgrond: #fff; }\n" });

  const code = await run(["--css", "brand.css"], io);

  expect(code).toBe(0);
  expect(out.stdout).toStartWith("<svg");
  expect(out.stderr).toStartWith(
    "brand.css:1:9: warning: unknown variable --pele-backgrond; known variables: --pele-bg,",
  );
});

test("--css without --pele-bg paints pele's default white background, not black", async () => {
  const { io, out } = memoryIO(flowchart, { "brand.css": ":root { --pele-fg: #100f0f; }\n" });

  const code = await run(["--css", "brand.css"], io);

  expect(code).toBe(0);
  expect(out.stdout).toContain('<rect x="0" y="0" width="160" height="64" fill="#fff"/>');
});

test.each([[["--css", "brand.css"]], [["-t", "dark", "--css", "brand.css"]]])(
  "%p gives well-formed XML even when palette values contain markup characters",
  async (args) => {
    const css = `:root {\n  --pele-font: "A & B", '<C>', serif;\n  --pele-fg: "]]>";\n}\n`;
    const { io, out } = memoryIO(flowchart, { "brand.css": css });

    const code = await run(args, io);

    expect(code).toBe(0);
    expect(XMLValidator.validate(out.stdout)).toBe(true);
    const root = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "" }).parse(
      out.stdout,
    ).svg;
    expect(root.style).toContain(`font-family:"A & B", '<C>', serif`);
    expect(root.fill).toBe(`"]]>"`);
  },
);

const fixtureDir = new URL("fixtures/diagrams/", import.meta.url);
const fixtures = Array.from(new Bun.Glob("*.mmd").scanSync(fixtureDir.pathname)).sort();

test("there is a fixture for every diagram type", () => {
  expect(fixtures).toHaveLength(33);
});

describe.each([[["-t", "light"]], [["-t", "dark"]], [["--static"]]])(
  "static output with %p",
  (args) => {
    test.each(fixtures)("%s contains no var()", async (fixture) => {
      const source = await Bun.file(new URL(fixture, fixtureDir)).text();
      const { io, out } = memoryIO(source);

      const code = await run(args, io);

      expect(code).toBe(0);
      expect(out.stdout).toStartWith("<svg");
      expect(out.stdout).not.toContain("var(");
    });
  },
);

test("--static alone bakes in pele's default colors and a white background", async () => {
  const { io, out } = memoryIO(flowchart);

  const code = await run(["--static"], io);

  expect(code).toBe(0);
  expect(out.stdout).toMatch(/^<svg [^>]*fill="#1f1f1f"[^>]*><rect [^>]*fill="#fff"\/>/);
});

test("a --css value that refers to an undefined variable exits 1 in static mode and leaves -o untouched", async () => {
  const { io, out } = memoryIO(flowchart, {
    "brand.css": ":root { --pele-bg: var(--brand-paper); }\n",
    "flow.svg": "<svg>old</svg>",
  });

  const code = await run(["--css", "brand.css", "-o", "flow.svg"], io);

  expect(code).toBe(1);
  expect(out.stderr).toBe(
    "pele: can't resolve var(--brand-paper): it has no value and no fallback\n",
  );
  expect(out.files["flow.svg"]).toBe("<svg>old</svg>");
});

const darkPalette: Record<string, string> = {
  "--pele-bg": "#100f0f",
  "--pele-fg": "#cecdc3",
  "--pele-fg-on-light": "#1f1f1f",
  "--pele-fg-on-dark": "#ffffff",
  "--pele-muted": "#878580",
  "--pele-line": "#cecdc3",
  "--pele-surface": "#1c1b1a",
  "--pele-surface-alt": "#282726",
  "--pele-border": "#403e3c",
  "--pele-accent": "#4385be",
  "--pele-critical": "#d14d41",
  "--pele-error": "#d14d41",
  "--pele-series-1": "#4c78a8",
  "--pele-series-2": "#f58518",
  "--pele-series-3": "#54a24b",
  "--pele-series-4": "#e45756",
  "--pele-series-5": "#72b7b2",
  "--pele-series-6": "#eeca3b",
  "--pele-series-7": "#b279a2",
  "--pele-series-8": "#9d755d",
};

/** pele's fixtures only use fallbacks without parentheses, which this pattern relies on. */
const peleVar = /var\((--pele-[\w-]+)(?:,([^()]*))?\)/g;

/** Blank every --pele-* fallback and remove the background rect and <style> pele-cli adds after the root tag. */
function normalizeDynamic(svg: string): string {
  const rootEnd = svg.indexOf(">") + 1;
  const added = /^(?:<style>.*?<\/style>)?(?:<rect [^>]*fill="var\(--pele-bg,[^"]*\)"\/>)?/s.exec(
    svg.slice(rootEnd),
  )![0];
  return (svg.slice(0, rootEnd) + svg.slice(rootEnd + added.length)).replace(peleVar, "var($1,*)");
}

describe("-t dark --dynamic", () => {
  test.each(fixtures)(
    "%s uses the dark colors as fallbacks and otherwise matches pele's output",
    async (fixture) => {
      const source = await Bun.file(new URL(fixture, fixtureDir)).text();
      const { io, out } = memoryIO(source);

      const code = await run(["-t", "dark", "--dynamic"], io);

      expect(code).toBe(0);
      const fallbacks = [...out.stdout.matchAll(peleVar)].filter(
        ([, name]) => name! in darkPalette,
      );
      expect(fallbacks.length).toBeGreaterThan(0);
      for (const [reference, name] of fallbacks)
        expect(reference).toBe(`var(${name},${darkPalette[name!]})`);
      expect(out.stdout).toMatch(/^<svg [^>]*><rect [^>]*fill="var\(--pele-bg,#100f0f\)"\/>/);
      const styleAttributes = [...out.stdout.matchAll(/\sstyle="([^"]*)"/g)].map(
        ([, style]) => style,
      );
      expect(styleAttributes.filter((style) => /(?:^|;)\s*--pele-/.test(style!))).toEqual([]);
      expect(normalizeDynamic(out.stdout)).toBe(normalizeDynamic(peleRender(source).svg));
    },
  );
});
