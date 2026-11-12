import { declarations, rules } from "./css.ts";
import type { Diagnostic } from "./diagnostic.ts";
import { type ThemeName, themeVariables } from "./theme.ts";

export type Mode = "dynamic" | "static";

export interface Styling {
  mode: Mode;
  /** The palette, keyed by full variable name such as `--pele-bg`. Empty when no palette was given. */
  variables: Map<string, string>;
  /**
   * The CSS file's rules other than palette declarations, joined by newlines, or `null` if there are none.
   * A rule that isn't a palette rule is kept as written. A palette rule's other declarations are
   * rebuilt as `selector { declaration; … }`, without comments. Comments between rules are dropped.
   * Always `null` in static mode.
   */
  extraCss: string | null;
}

/** A CSS file: `name` labels its diagnostics, and `text` is its content. */
export interface CssFile {
  name: string;
  text: string;
}

/** A diagnostic whose position is in the CSS file named `file`. */
export interface CssDiagnostic extends Diagnostic {
  file: string;
}

export interface StylingRequest {
  mode?: Mode;
  theme?: ThemeName;
  css?: CssFile;
}

export type StylingResult =
  | { ok: true; styling: Styling; warnings: CssDiagnostic[] }
  | { ok: false; diagnostic: CssDiagnostic };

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
 * `--pele-*` names it doesn't know but still uses them.
 */
export function resolveStyling(request: StylingRequest): StylingResult {
  const mode = request.mode ?? (request.theme || request.css !== undefined ? "static" : "dynamic");
  const variables = request.theme ? themeVariables(request.theme) : new Map<string, string>();
  const extra: string[] = [];
  const warnings: CssDiagnostic[] = [];
  if (request.css !== undefined) {
    const file = request.css;
    const css = file.text;
    let firstExtra: number | undefined;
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
            diagnostic: at(file, bang, "!important isn't supported on --pele-* variables"),
          };
        }
        if (!knownVariables.includes(name)) {
          warnings.push(
            at(
              file,
              span.start,
              `warning: unknown variable ${name}; known variables: ${knownVariables.join(", ")}`,
            ),
          );
        }
        variables.set(name, value);
      }
      if (others.length) extra.push(`${rule.selector} { ${others.join(" ")} }`);
    }
    if (mode === "static" && firstExtra !== undefined) {
      return {
        ok: false,
        diagnostic: at(file, firstExtra, "only --pele-* variables are supported with --static"),
      };
    }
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

/** A diagnostic pointing at `offset` in `file`, with the source line and a caret under the column. */
function at(file: CssFile, offset: number, message: string): CssDiagnostic {
  const css = file.text;
  const lineStart = css.lastIndexOf("\n", offset - 1) + 1;
  const lineEnd = css.indexOf("\n", offset);
  const sourceLine = css.slice(lineStart, lineEnd < 0 ? css.length : lineEnd);
  const line = css.slice(0, lineStart).split("\n").length;
  const column = offset - lineStart + 1;
  return {
    file: file.name,
    message,
    position: { line, column, snippet: `${sourceLine}\n${"-".repeat(column - 1)}^` },
  };
}
