import { expect, test } from "bun:test";
import { render } from "pele";
import { resolveStatic } from "../src/static.ts";

function resolved(svg: string, palette = new Map<string, string>()): string {
  const result = resolveStatic(svg, palette);
  if (!result.ok) throw new Error(`expected an SVG, got: ${result.message}`);
  return result.svg;
}

test("a root custom property is substituted into child attributes, and its definition removed", () => {
  const svg = '<svg style="max-width:100%;--_s:#f3f3f3"><rect fill="var(--_s)"/></svg>';

  expect(resolved(svg)).toBe('<svg style="max-width:100%"><rect fill="#f3f3f3"/></svg>');
});

test("an undefined variable takes the fallback after the first top-level comma", () => {
  const svg =
    '<svg><text style="font-family:var(--pele-font,Lato, &quot;Helvetica Neue&quot;, sans-serif)"/></svg>';

  expect(resolved(svg)).toBe(
    '<svg><text style="font-family:Lato, &quot;Helvetica Neue&quot;, sans-serif"/></svg>',
  );
});

test("a cycle of variables is an error naming the cycle", () => {
  const svg = '<svg style="--_a:var(--_b);--_b:var(--_a)"><rect fill="var(--_a)"/></svg>';

  expect(resolveStatic(svg, new Map())).toEqual({
    ok: false,
    message: "can't resolve var(--_a): its value refers to itself through --_a, --_b, --_a",
  });
});

test("a chain of aliases resolves through to the palette value", () => {
  const svg =
    '<svg style="--_fg:var(--pele-fg,#1f1f1f);color:var(--_fg)"><text fill="var(--_fg)"/></svg>';

  expect(resolved(svg, new Map([["--pele-fg", "#cecdc3"]]))).toBe(
    '<svg style="color:#cecdc3"><text fill="#cecdc3"/></svg>',
  );
});

test("var() nested in a larger value resolves in place", () => {
  const svg =
    '<svg style="--_r:4px"><rect style="font:16px var(--pele-font,sans-serif);rx:calc(var(--_r) * 2)"/></svg>';

  expect(resolved(svg)).toBe(
    '<svg style=""><rect style="font:16px sans-serif;rx:calc(4px * 2)"/></svg>',
  );
});

test("text that looks like var() is left alone", () => {
  const svg = '<svg><text fill="#000">var(--pele-fg)</text></svg>';

  expect(resolved(svg)).toBe(svg);
});

const fixtureDir = new URL("fixtures/diagrams/", import.meta.url);
const fixtures = Array.from(new Bun.Glob("*.mmd").scanSync(fixtureDir.pathname)).sort();

function elementsDefiningCustomProperties(svg: string): string[] {
  const tags = svg.match(/<[^!?/][^>]*>/g) ?? [];
  return tags.slice(1).filter((tag) => /\sstyle="(?:[^"]*;)?\s*--[\w-]+\s*:/.test(tag));
}

test.each(fixtures)(
  "pele defines custom properties only on the root <svg> in %s",
  async (fixture) => {
    const svg = render(await Bun.file(new URL(fixture, fixtureDir)).text()).svg;

    expect(elementsDefiningCustomProperties(svg)).toEqual([]);
  },
);

test("the custom-property check catches a definition below the root", () => {
  const svg = '<svg style="--_s:#fff"><g style="fill:red;--_x:1px"><rect/></g></svg>';

  expect(elementsDefiningCustomProperties(svg)).toEqual(['<g style="fill:red;--_x:1px">']);
});

test("a > inside an earlier attribute value doesn't hide later attributes from resolution", () => {
  const svg = '<svg><g aria-label="A > B" fill="var(--pele-fg,#1f1f1f)"/></svg>';

  expect(resolved(svg)).toBe('<svg><g aria-label="A > B" fill="#1f1f1f"/></svg>');
});

test("the root's custom properties are read when an earlier root attribute value contains a >", () => {
  const svg = '<svg aria-label="A > B" style="--_s:#f3f3f3"><rect fill="var(--_s)"/></svg>';

  expect(resolved(svg)).toBe('<svg aria-label="A > B" style=""><rect fill="#f3f3f3"/></svg>');
});

test("the root's custom properties are removed whatever whitespace precedes its style attribute", () => {
  const svg = '<svg\tstyle="max-width:100%;--_s:#fff"><rect fill="var(--_s)"/></svg>';

  expect(resolved(svg)).toBe('<svg\tstyle="max-width:100%"><rect fill="#fff"/></svg>');
});
