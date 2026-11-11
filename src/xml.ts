/** Escape `text` for use inside a double-quoted XML attribute. */
export function escapeAttribute(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

const entities: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">" };

/**
 * Decode the character references and XML's five predefined entities in an attribute value. Any
 * other entity reference is left as written. A numeric reference above U+10FFFF throws a `RangeError`.
 */
export function decodeAttribute(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (entity, body: string) => {
    if (body[0] !== "#") return entities[body] ?? entity;
    const code =
      body[1] === "x" || body[1] === "X"
        ? parseInt(body.slice(2), 16)
        : parseInt(body.slice(1), 10);
    return String.fromCodePoint(code);
  });
}
