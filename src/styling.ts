import type { Diagnostic } from "./diagnostic.ts";
import { type ThemeName, themeVariables } from "./theme.ts";

export type Mode = "dynamic" | "static";

export interface Styling {
  mode: Mode;
  /** The palette, keyed by full variable name such as `--pele-bg`. Empty when no palette was given. */
  variables: Map<string, string>;
  /** The CSS file's rules other than palette declarations, or `null` if there are none. Always `null` in static mode. */
  extraCss: string | null;
}

export interface StylingRequest {
  mode?: Mode;
  theme?: ThemeName;
  /** The text of the CSS file, not its path. */
  css?: string;
}

export type StylingResult =
  | { ok: true; styling: Styling; warnings: Diagnostic[] }
  | { ok: false; diagnostic: Diagnostic };

const knownVariables = [
  ...themeVariables("light").keys(),
  "--pele-font",
  "--pele-font-mono",
  "--pele-title-weight",
  "--pele-heading-weight",
  "--pele-bold-weight",
  "--pele-radius",
];

/**
 * Choose the mode and build the palette. The palette starts as the theme's variables, and each
 * `--pele-*` declaration in a palette rule of `css` overrides one, the last declaration winning.
 * With no `mode`, it's static when a theme or CSS file is given and dynamic otherwise.
 *
 * Fails on `!important` on a `--pele-*` variable, and on any extra CSS in static mode. Warns on
 * `--pele-*` names it doesn't know but still uses them. Diagnostic positions are in `css`.
 */
export function resolveStyling(request: StylingRequest): StylingResult {
  const variables = request.theme ? themeVariables(request.theme) : new Map<string, string>();
  const extra: string[] = [];
  let firstExtra: number | undefined;
  const warnings: Diagnostic[] = [];
  if (request.css !== undefined) {
    const css = request.css;
    for (const rule of rules(css)) {
      if (rule.body === undefined || !isPaletteSelector(rule.selector)) {
        firstExtra ??= rule.start;
        extra.push(rule.text);
        continue;
      }
      const others: string[] = [];
      for (const { text: declaration, span } of declarations(css, rule.body)) {
        const colon = declaration.indexOf(":");
        const name = colon < 0 ? "" : declaration.slice(0, colon).trim();
        if (!name.startsWith("--pele-")) {
          firstExtra ??= span.start;
          // A nested rule keeps its own `}`; a declaration needs back the `;` it was split on.
          others.push(declaration.endsWith("}") ? declaration : `${declaration};`);
          continue;
        }
        const value = declaration.slice(colon + 1).trim();
        if (/!\s*important$/i.test(value)) {
          const bang = css.lastIndexOf("!", span.end);
          return {
            ok: false,
            diagnostic: at(css, bang, "!important isn't supported on --pele-* variables"),
          };
        }
        if (!knownVariables.includes(name)) {
          warnings.push(
            at(
              css,
              span.start,
              `warning: unknown variable ${name}; known variables: ${knownVariables.join(", ")}`,
            ),
          );
        }
        variables.set(name, value);
      }
      if (others.length) extra.push(`${rule.selector} { ${others.join(" ")} }`);
    }
  }
  const mode = request.mode ?? (request.theme || request.css !== undefined ? "static" : "dynamic");
  if (mode === "static" && firstExtra !== undefined) {
    return {
      ok: false,
      diagnostic: at(
        request.css!,
        firstExtra,
        "only --pele-* variables are supported with --static",
      ),
    };
  }
  return {
    ok: true,
    styling: { mode, variables, extraCss: extra.length ? extra.join("\n") : null },
    warnings,
  };
}

const diagramTypes = [
  "flowchart",
  "sequence",
  "class",
  "state",
  "er",
  "pie",
  "gantt",
  "gitGraph",
  "mindmap",
  "timeline",
  "journey",
  "xychart",
  "quadrantChart",
  "requirement",
  "c4",
  "sankey",
  "block",
  "packet",
  "kanban",
  "architecture",
  "radar",
  "treemap",
  "info",
  "agentflow",
  "usecase",
  "railroad",
  "treeView",
  "venn",
  "cynefin",
  "wardley",
  "swimlane",
  "ishikawa",
  "eventmodeling",
];

// pele puts `pele-<type>` on the root `<svg>` of each diagram. Declarations under any of these
// selectors join the one palette, whichever type of diagram is rendered.
const paletteSelectors = new Set([
  ":root",
  "svg",
  ".pele",
  ...diagramTypes.map((type) => `.pele-${type}`),
]);

/** Only an exact match counts, so a selector list or compound selector such as `svg, .x` is extra CSS. */
function isPaletteSelector(selector: string): boolean {
  return paletteSelectors.has(selector);
}

/** A diagnostic pointing at `offset` in `css`, with the source line and a caret under the column. */
function at(css: string, offset: number, message: string): Diagnostic {
  const lineStart = css.lastIndexOf("\n", offset - 1) + 1;
  const lineEnd = css.indexOf("\n", offset);
  const sourceLine = css.slice(lineStart, lineEnd < 0 ? css.length : lineEnd);
  const line = css.slice(0, lineStart).split("\n").length;
  const column = offset - lineStart + 1;
  return {
    message,
    position: { line, column, snippet: `${sourceLine}\n${"-".repeat(column - 1)}^` },
  };
}

/** Offsets into the CSS text; `end` is exclusive. */
interface Span {
  start: number;
  end: number;
}

interface Rule {
  start: number;
  /** The selector or at-rule prelude, without comments. */
  selector: string;
  /** Between the braces; `undefined` for a statement at-rule such as `@import …;`. */
  body?: Span;
  /** The whole rule as written. */
  text: string;
}

/** Split `css` into its top-level rules. An unclosed block runs to the end of `css`. */
function* rules(css: string): Generator<Rule> {
  let i = skipTrivia(css, 0, css.length);
  while (i < css.length) {
    const start = i;
    const stop = scan(css, i, css.length, css[i] === "@" ? ";{" : "{");
    let end: number;
    let body: Span | undefined;
    if (css[stop] === "{") {
      const close = scan(css, stop + 1, css.length, "}");
      body = { start: stop + 1, end: close };
      end = Math.min(close + 1, css.length);
    } else {
      end = Math.min(stop + 1, css.length);
    }
    const selector = stripComments(css.slice(start, body ? stop : end)).trim();
    yield { start, selector, body, text: css.slice(start, end).trim() };
    i = skipTrivia(css, end, css.length);
  }
}

/**
 * Split a rule body at its top-level `;`. A nested rule comes out as one item, braces included.
 * `text` has comments removed; `span` covers the source text, without the `;`.
 */
function* declarations(css: string, body: Span): Generator<{ text: string; span: Span }> {
  let i = skipTrivia(css, body.start, body.end);
  while (i < body.end) {
    if (css[i] === ";") {
      i = skipTrivia(css, i + 1, body.end);
      continue;
    }
    const start = i;
    let end = scan(css, i, body.end, ";{");
    if (css[end] === "{") end = Math.min(scan(css, end + 1, body.end, "}") + 1, body.end);
    yield { text: stripComments(css.slice(start, end)).trim(), span: { start, end } };
    i = skipTrivia(css, end, body.end);
  }
}

/**
 * Return the offset of the first character of `stops` that is outside comments, strings, braces
 * and parentheses, or `to` if there is none.
 */
function scan(css: string, from: number, to: number, stops: string): number {
  let braces = 0;
  let parens = 0;
  let i = from;
  while (i < to) {
    const c = css[i]!;
    if (c === "/" && css[i + 1] === "*") {
      i = commentEnd(css, i, to);
      continue;
    }
    if (c === '"' || c === "'") {
      i = stringEnd(css, i, to);
      continue;
    }
    if (braces === 0 && parens === 0 && stops.includes(c)) return i;
    if (c === "{") braces++;
    else if (c === "}") braces--;
    else if (c === "(") parens++;
    else if (c === ")" && parens > 0) parens--;
    i++;
  }
  return to;
}

/** Return the offset just past the string at `start`. An unterminated string ends with its line. */
function stringEnd(css: string, start: number, to: number): number {
  const quote = css[start];
  let i = start + 1;
  while (i < to && css[i] !== quote && css[i] !== "\n") i += css[i] === "\\" ? 2 : 1;
  return Math.min(i + 1, to);
}

function commentEnd(css: string, start: number, to: number): number {
  const close = css.indexOf("*/", start + 2);
  return close < 0 || close + 2 > to ? to : close + 2;
}

function skipTrivia(css: string, from: number, to: number): number {
  let i = from;
  while (i < to) {
    if (/\s/.test(css[i]!)) i++;
    else if (css[i] === "/" && css[i + 1] === "*") i = commentEnd(css, i, to);
    else break;
  }
  return i;
}

/** Remove comments, keeping any `/*` inside a string. */
function stripComments(text: string): string {
  let result = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] === "/" && text[i + 1] === "*") {
      i = commentEnd(text, i, text.length);
    } else if (text[i] === '"' || text[i] === "'") {
      const end = stringEnd(text, i, text.length);
      result += text.slice(i, end);
      i = end;
    } else {
      result += text[i++];
    }
  }
  return result;
}
