import { replaceVars } from "./css.ts";
import { paintBackground } from "./theme.ts";
import { decodeAttribute, escapeAttribute } from "./xml.ts";

/**
 * Make `palette` the default colors of `svg` while page CSS can still set `--pele-*` variables.
 *
 * Each `var()` in a double-quoted attribute whose variable is in `palette` gets the palette's value as
 * its fallback, added if it had none; this includes pele's aliases on the root, such as
 * `--_bg:var(--pele-bg,#fff)`. Attributes with nothing to rewrite keep their bytes. With a non-empty
 * palette, a `--pele-bg` background is painted behind the diagram. `extraCss`, if not `null`, becomes
 * the text of a CDATA `<style>` element, the root's first child; any `]]>` in it is split across two
 * CDATA sections, so the parsed text is still `extraCss`.
 *
 * With an empty palette and no `extraCss`, returns `svg` unchanged. Expects pele's output: the first
 * `>` in `svg` closes the root `<svg>` tag.
 */
export function applyDefaults(
  svg: string,
  palette: Map<string, string>,
  extraCss: string | null,
): string {
  const rewrite = (text: string): string =>
    replaceVars(text, (name, fallback, source) => {
      const value = palette.get(name);
      if (value !== undefined) return `var(${name},${value})`;
      if (fallback === undefined) return source;
      const rewritten = rewrite(fallback);
      return rewritten === fallback ? source : `var(${name},${rewritten})`;
    });

  let output = svg;
  if (palette.size) {
    output = paintBackground(svg).replace(/<(?:[^>"']|"[^"]*"|'[^']*')*>/g, (tag) =>
      tag.replace(
        /(\s[\w:-]+=")([^"]*)(")/g,
        (attribute, open: string, value: string, close: string) => {
          if (!value.includes("var(")) return attribute;
          const decoded = decodeAttribute(value);
          const rewritten = rewrite(decoded);
          return rewritten === decoded ? attribute : `${open}${escapeAttribute(rewritten)}${close}`;
        },
      ),
    );
  }
  if (extraCss !== null) {
    // biome-ignore lint/style/noNonNullAssertion: output starts with pele's root tag, so this matches.
    const rootEnd = /^<(?:[^>"']|"[^"]*"|'[^']*')*>/.exec(output)![0].length;
    const cdata = extraCss.replaceAll("]]>", "]]]]><![CDATA[>");
    output = `${output.slice(0, rootEnd)}<style><![CDATA[${cdata}]]></style>${output.slice(rootEnd)}`;
  }
  return output;
}
