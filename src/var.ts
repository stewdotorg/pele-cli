/**
 * Replace each `var()` in `text` with what `replace` returns for its name and fallback.
 *
 * `fallback` is the trimmed text after the first comma outside parentheses and strings, or `undefined`
 * when there is no such comma. It is passed as written, so it may contain `var()`s of its own, and what
 * `replace` returns is not scanned again. `var(` is matched anywhere in `text`, including inside
 * strings. A `var(` with no closing `)` runs to the end of `text`.
 */
export function replaceVars(
  text: string,
  replace: (name: string, fallback: string | undefined) => string,
): string {
  let result = "";
  let i = 0;
  for (;;) {
    const start = text.indexOf("var(", i);
    if (start < 0) return result + text.slice(i);
    const close = closingParen(text, start + 4);
    const inner = text.slice(start + 4, close);
    const comma = topLevelComma(inner);
    const name = (comma < 0 ? inner : inner.slice(0, comma)).trim();
    const fallback = comma < 0 ? undefined : inner.slice(comma + 1).trim();
    result += text.slice(i, start) + replace(name, fallback);
    i = close + 1;
  }
}

/** Return the offset of the `)` closing a group that opens just before `from`, or `text.length` if it's unclosed. */
function closingParen(text: string, from: number): number {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'") i = stringEnd(text, i);
    else if (c === "(") depth++;
    else if (c === ")" && depth-- === 0) return i;
  }
  return text.length;
}

function topLevelComma(text: string): number {
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'") i = stringEnd(text, i);
    else if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "," && depth === 0) return i;
  }
  return -1;
}

/** Return the offset of the quote closing the string at `start`, or `text.length` if it's unterminated. */
function stringEnd(text: string, start: number): number {
  let i = start + 1;
  while (i < text.length && text[i] !== text[start]) i += text[i] === "\\" ? 2 : 1;
  return i;
}
