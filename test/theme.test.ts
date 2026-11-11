import { expect, test } from "bun:test";
import { paintBackground } from "../src/theme.ts";

test("the background goes after the root tag when a root attribute value contains a >", () => {
  const svg = '<svg aria-label="a > b" viewBox="0 0 10 20"><g/></svg>';

  expect(paintBackground(svg)).toBe(
    '<svg aria-label="a > b" viewBox="0 0 10 20"><rect x="0" y="0" width="10" height="20" fill="var(--pele-bg,#fff)"/><g/></svg>',
  );
});
