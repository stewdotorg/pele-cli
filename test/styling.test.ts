import { expect, test } from "bun:test";
import { type CssDiagnostic, resolveStyling, type Styling } from "../src/styling.ts";

function resolved(request: Parameters<typeof resolveStyling>[0]): Styling {
  const result = resolveStyling(request);
  if (!result.ok) throw new Error(`expected styling, got diagnostic: ${result.diagnostic.message}`);
  return result.styling;
}

function rejected(request: Parameters<typeof resolveStyling>[0]): CssDiagnostic {
  const result = resolveStyling(request);
  if (result.ok) throw new Error("expected a diagnostic, got styling");
  return result.diagnostic;
}

test("--css values override the -t theme per variable, keeping the theme's other values", () => {
  const styling = resolved({
    theme: "dark",
    css: { name: "brand.css", text: ":root { --pele-bg: #000000; }" },
  });

  expect(styling.variables.get("--pele-bg")).toBe("#000000");
  expect(styling.variables.get("--pele-fg")).toBe("#cecdc3");
  expect(styling.variables.get("--pele-series-8")).toBe("#9d755d");
});

test("a rule under another selector is kept as extra CSS, not read into the palette", () => {
  const styling = resolved({
    mode: "dynamic",
    css: {
      name: "brand.css",
      text: ":root { --pele-bg: #fffcf0; }\n.pele-node { --pele-fg: red; }\n",
    },
  });

  expect(styling.variables).toEqual(new Map([["--pele-bg", "#fffcf0"]]));
  expect(styling.extraCss).toBe(".pele-node { --pele-fg: red; }");
});

test.each([":root", "svg", ".pele", ".pele-sequence", ".pele-gitGraph"])(
  "%s is a palette selector",
  (selector) => {
    const styling = resolved({
      css: { name: "brand.css", text: `${selector} { --pele-accent: #205ea6; }` },
    });

    expect(styling.variables).toEqual(new Map([["--pele-accent", "#205ea6"]]));
    expect(styling.extraCss).toBeNull();
  },
);

test("a palette rule inside @media is extra CSS, kept whole", () => {
  const media = "@media (prefers-color-scheme: dark) {\n  .pele { --pele-bg: #100f0f; }\n}";
  const styling = resolved({
    mode: "dynamic",
    css: { name: "brand.css", text: `.pele { --pele-bg: #fffcf0; }\n${media}\n` },
  });

  expect(styling.variables).toEqual(new Map([["--pele-bg", "#fffcf0"]]));
  expect(styling.extraCss).toBe(media);
});

test("other declarations in a palette rule are extra CSS under the same selector", () => {
  const styling = resolved({
    mode: "dynamic",
    css: {
      name: "brand.css",
      text: ":root {\n  --text-primary: #2a2d32;\n  --pele-bg: #fffcf0;\n  color: red;\n}\n",
    },
  });

  expect(styling.variables).toEqual(new Map([["--pele-bg", "#fffcf0"]]));
  expect(styling.extraCss).toBe(":root { --text-primary: #2a2d32; color: red; }");
});

test("comments are ignored, even when they contain braces, colons and semicolons", () => {
  const css =
    "/* brand { colors: here; } */\n:root {\n  /* --pele-fg: red; */\n  --pele-bg: #fffcf0; /* paper } */\n}\n";
  const styling = resolved({ css: { name: "brand.css", text: css } });

  expect(styling.variables).toEqual(new Map([["--pele-bg", "#fffcf0"]]));
  expect(styling.extraCss).toBeNull();
});

test("semicolons and braces inside strings and parentheses stay part of the value", () => {
  const css = `.pele {\n  --pele-font: "Brand; Sans}", sans-serif;\n  --pele-bg: url(data:image/png;base64,AAAA);\n  --pele-fg: color-mix(in srgb, var(--ink, rgb(0 0 0)) 80%, white);\n}\n`;
  const styling = resolved({ css: { name: "brand.css", text: css } });

  expect(styling.variables).toEqual(
    new Map([
      ["--pele-font", `"Brand; Sans}", sans-serif`],
      ["--pele-bg", "url(data:image/png;base64,AAAA)"],
      ["--pele-fg", "color-mix(in srgb, var(--ink, rgb(0 0 0)) 80%, white)"],
    ]),
  );
});

test("!important on a --pele-* variable is an error pointing at it", () => {
  const diagnostic = rejected({
    css: { name: "brand.css", text: ":root {\n  --pele-bg: #fff !important;\n}\n" },
  });

  expect(diagnostic).toEqual({
    file: "brand.css",
    message: "!important isn't supported on --pele-* variables",
    position: {
      line: 2,
      column: 19,
      snippet: "  --pele-bg: #fff !important;\n------------------^",
    },
  });
});

test("in static mode, extra CSS is an error pointing at the first rule or declaration that isn't a --pele-* variable", () => {
  const css =
    ":root {\n  --pele-bg: #fffcf0;\n  color: red;\n}\n@media print { .pele { --pele-bg: white; } }\n";

  expect(rejected({ mode: "static", css: { name: "brand.css", text: css } })).toEqual({
    file: "brand.css",
    message: "only --pele-* variables are supported with --static",
    position: { line: 3, column: 3, snippet: "  color: red;\n--^" },
  });
});

test("an unknown --pele-* name warns with the known names, and is still used", () => {
  const result = resolveStyling({
    css: {
      name: "brand.css",
      text: ":root {\n  --pele-backgrond: #fff;\n  --pele-radius: 0;\n  --pele-title-weight: 600;\n}\n",
    },
  });

  if (!result.ok) throw new Error(result.diagnostic.message);
  expect(result.styling.variables.get("--pele-backgrond")).toBe("#fff");
  expect(result.warnings).toHaveLength(1);
  const [warning] = result.warnings;
  expect(warning!.position).toEqual({
    line: 2,
    column: 3,
    snippet: "  --pele-backgrond: #fff;\n--^",
  });
  expect(warning!.message).toStartWith(
    "warning: unknown variable --pele-backgrond; known variables: --pele-bg, --pele-fg,",
  );
  expect(warning!.message).toContain(
    "--pele-series-8, --pele-font, --pele-font-mono, --pele-title-weight, --pele-heading-weight, --pele-bold-weight, --pele-radius",
  );
});

test.each([
  [{}, "dynamic"],
  [{ theme: "dark" }, "static"],
  [{ css: { name: "brand.css", text: "" } }, "static"],
  [{ theme: "dark", mode: "dynamic" }, "dynamic"],
  [{ mode: "static" }, "static"],
] as const)("%p resolves to %s mode", (request, mode) => {
  expect(resolved(request).mode).toBe(mode);
});
