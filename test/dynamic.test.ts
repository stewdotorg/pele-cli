import { expect, test } from "bun:test";
import { applyDefaults } from "../src/dynamic.ts";

const dark = new Map([
  ["--pele-bg", "#100f0f"],
  ["--pele-fg", "#cecdc3"],
]);

test("a palette variable referenced without a fallback gets the palette value as one", () => {
  const svg = '<svg><text fill="var(--pele-fg)"/></svg>';

  expect(applyDefaults(svg, dark, null)).toBe(
    '<svg><rect x="0" y="0" width="100%" height="100%" fill="var(--pele-bg,#100f0f)"/><text fill="var(--pele-fg,#cecdc3)"/></svg>',
  );
});

test("a palette variable nested in another variable's fallback is rewritten, leaving the outer variable as written", () => {
  const svg = '<svg><text fill="var(--pele-fg-on-dark, var(--pele-fg, #1f1f1f))"/></svg>';

  expect(applyDefaults(svg, dark, null)).toContain(
    '<text fill="var(--pele-fg-on-dark,var(--pele-fg,#cecdc3))"/>',
  );
});

test("an attribute with no palette variable keeps its character references as written", () => {
  const svg =
    '<svg><text font-family="var(--pele-font,&#39;Lato&#39;)" fill="var(--pele-fg,#000)"/></svg>';

  expect(applyDefaults(svg, dark, null)).toContain(
    '<text font-family="var(--pele-font,&#39;Lato&#39;)" fill="var(--pele-fg,#cecdc3)"/>',
  );
});
