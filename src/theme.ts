// Colors come from https://pele.run/theming. Light is pele's documented defaults.
// Dark is the dark block of that page's "Setting variables" example; the variables
// the example leaves out (fg-on-light, fg-on-dark, error, series) were chosen and
// approved by a human.
const series = {
  "series-1": "#4c78a8",
  "series-2": "#f58518",
  "series-3": "#54a24b",
  "series-4": "#e45756",
  "series-5": "#72b7b2",
  "series-6": "#eeca3b",
  "series-7": "#b279a2",
  "series-8": "#9d755d",
};

const themes = {
  light: {
    bg: "#ffffff",
    fg: "#1f1f1f",
    "fg-on-light": "#1f1f1f",
    "fg-on-dark": "#ffffff",
    muted: "#6e6e6e",
    line: "#1f1f1f",
    surface: "#f3f3f3",
    "surface-alt": "#e6e6e6",
    border: "#8a8a8a",
    accent: "#5b7bd5",
    critical: "#e45756",
    error: "#e45756",
    ...series,
  },
  dark: {
    bg: "#100f0f",
    fg: "#cecdc3",
    "fg-on-light": "#1f1f1f",
    "fg-on-dark": "#ffffff",
    muted: "#878580",
    line: "#cecdc3",
    surface: "#1c1b1a",
    "surface-alt": "#282726",
    border: "#403e3c",
    accent: "#4385be",
    critical: "#d14d41",
    error: "#d14d41",
    ...series,
  },
};

export type ThemeName = keyof typeof themes;

export const themeNames = Object.keys(themes) as ThemeName[];

export function isThemeName(name: string): name is ThemeName {
  return Object.hasOwn(themes, name);
}

/** The theme's colors, keyed by full variable name such as `--pele-bg`. Returns a new map each call, so callers may change it. */
export function themeVariables(name: ThemeName): Map<string, string> {
  return new Map(
    Object.entries(themes[name]).map(([variable, value]) => [`--pele-${variable}`, value]),
  );
}

/**
 * Set every `--pele-*` variable in `variables` in the root `<svg>` element's `style` attribute,
 * so the colors apply to this SVG only, even when it is inlined in a page with other SVGs.
 * Also paint a `--pele-bg` background (white when unset) behind the diagram, which pele leaves transparent.
 * Expects pele's output: the first `>` in `svg` must close the root `<svg>` tag.
 */
export function applyPalette(svg: string, variables: Map<string, string>): string {
  const declarations = [...variables]
    .map(([variable, value]) => `${variable}:${escapeAttribute(value)};`)
    .join("");
  const rootEnd = svg.indexOf(">");
  const rootTag = svg.slice(0, rootEnd);
  const styled = /\sstyle="/.test(rootTag)
    ? rootTag.replace(/(\sstyle=")/, `$1${declarations}`)
    : `${rootTag} style="${declarations}"`;
  return `${styled}>${background(rootTag)}${svg.slice(rootEnd + 1)}`;
}

/** Escape `text` for use inside a double-quoted XML attribute. */
function escapeAttribute(text: string): string {
  return text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
}

function background(rootTag: string): string {
  const viewBox = /\sviewBox="([^"]*)"/
    .exec(rootTag)?.[1]
    ?.trim()
    .split(/[\s,]+/);
  const [x, y, width, height] = viewBox?.length === 4 ? viewBox : ["0", "0", "100%", "100%"];
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="var(--pele-bg,#fff)"/>`;
}
