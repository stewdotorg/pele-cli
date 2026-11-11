/** Offsets into the CSS text; `end` is exclusive. */
export interface Span {
  start: number;
  end: number;
}

export interface Rule {
  start: number;
  /** The selector or at-rule prelude, without comments. */
  selector: string;
  /** Between the braces; `undefined` for a statement at-rule such as `@import …;`. */
  body?: Span;
  /** The whole rule as written. */
  text: string;
}

/** Split `css` into its top-level rules. An unclosed block runs to the end of `css`. */
export function* rules(css: string): Generator<Rule> {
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
export function* declarations(css: string, body: Span): Generator<{ text: string; span: Span }> {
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
 * Replace each `var()` in `text` with what `replace` returns for its name and fallback.
 *
 * `fallback` is the trimmed text after the first comma outside parentheses, strings and comments, or
 * `undefined` when there is no such comma. It is passed as written, so it may contain `var()`s of its
 * own, and what `replace` returns is not scanned again. `source` is the whole `var(…)` as written.
 * `var(` is matched anywhere in `text`, including inside strings. A `var(` with no closing `)` runs
 * to the end of `text`.
 */
export function replaceVars(
  text: string,
  replace: (name: string, fallback: string | undefined, source: string) => string,
): string {
  let result = "";
  let i = 0;
  for (;;) {
    const start = text.indexOf("var(", i);
    if (start < 0) return result + text.slice(i);
    const close = scan(text, start + 4, text.length, ")");
    const inner = text.slice(start + 4, close);
    const comma = scan(inner, 0, inner.length, ",");
    const name = inner.slice(0, comma).trim();
    const fallback = comma < inner.length ? inner.slice(comma + 1).trim() : undefined;
    result += text.slice(i, start) + replace(name, fallback, text.slice(start, close + 1));
    i = close + 1;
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
    const c = css.charAt(i);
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
    if (/\s/.test(css.charAt(i))) i++;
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
