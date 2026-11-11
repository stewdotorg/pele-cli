import { replaceVars } from "./var.ts";
import { decodeAttribute, escapeAttribute } from "./xml.ts";

export type StaticResult = { ok: true; svg: string } | { ok: false; message: string };

class Unresolvable extends Error {}

/**
 * Replace every `var()` in `svg`'s double-quoted attribute values with its literal value, and remove the
 * custom-property declarations from the root `<svg>` element's `style`. Text content, including
 * `<style>` elements, is left as it is.
 *
 * A variable's value comes from `palette`, else from the root's `style`; custom properties set on any
 * other element are ignored. A `var()` whose variable has neither uses its fallback. Fails when a
 * `var()` has no value and no fallback, or when a variable's value refers back to itself, even if the
 * `var()` has a fallback.
 *
 * Expects pele's output: `svg` starts with the root `<svg>` tag, and the first `>` closes it.
 */
export function resolveStatic(svg: string, palette: Map<string, string>): StaticResult {
  const rootEnd = svg.indexOf(">");
  const rootStyle = decodeAttribute(/\sstyle="([^"]*)"/.exec(svg.slice(0, rootEnd))?.[1] ?? "");
  const scope = new Map<string, string>();
  for (const declaration of rootStyle.split(";")) {
    const colon = declaration.indexOf(":");
    const name = declaration.slice(0, colon).trim();
    if (name.startsWith("--")) scope.set(name, declaration.slice(colon + 1).trim());
  }
  for (const [name, value] of palette) scope.set(name, value);

  const resolve = (text: string, chain: string[]): string =>
    replaceVars(text, (name, fallback) => {
      const value = scope.get(name);
      if (value !== undefined) {
        if (chain.includes(name)) {
          const cycle = [...chain.slice(chain.indexOf(name)), name].join(", ");
          throw new Unresolvable(
            `can't resolve var(${chain[0]}): its value refers to itself through ${cycle}`,
          );
        }
        return resolve(value, [...chain, name]);
      }
      if (fallback !== undefined) return resolve(fallback, chain);
      throw new Unresolvable(`can't resolve var(${name}): it has no value and no fallback`);
    });

  try {
    // The tag at offset 0 is the root `<svg>`. Its style is rewritten even with no `var()` in it,
    // to remove the custom-property declarations.
    const output = svg.replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, (tag, offset: number) =>
      tag.replace(
        /(\s[\w:-]+=")([^"]*)(")/g,
        (attribute, open: string, value: string, close: string) => {
          const rootStyle = offset === 0 && open.trimStart() === 'style="';
          if (!value.includes("var(") && !rootStyle) return attribute;
          let decoded = decodeAttribute(value);
          if (rootStyle) {
            decoded = decoded
              .split(";")
              .filter((declaration) => !declaration.trim().startsWith("--"))
              .join(";");
          }
          return `${open}${escapeAttribute(resolve(decoded, []))}${close}`;
        },
      ),
    );
    return { ok: true, svg: output };
  } catch (error) {
    if (error instanceof Unresolvable) return { ok: false, message: error.message };
    throw error;
  }
}
