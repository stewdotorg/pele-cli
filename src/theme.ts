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

/**
 * Write the theme into `svg` as a `<style>` that sets every `--pele-*` variable on `.pele`,
 * and paint the theme's background behind the diagram, which pele leaves transparent.
 * Expects pele's output: the first `>` in `svg` must close the root `<svg>` tag.
 */
export function applyTheme(svg: string, name: ThemeName): string {
  const declarations = Object.entries(themes[name])
    .map(([variable, value]) => `--pele-${variable}:${value};`)
    .join("");
  const style = `<style>.pele{${declarations}}</style>`;
  const rootEnd = svg.indexOf(">") + 1;
  return svg.slice(0, rootEnd) + style + background(svg.slice(0, rootEnd)) + svg.slice(rootEnd);
}

function background(rootTag: string): string {
  const viewBox = /\sviewBox="([^"]*)"/
    .exec(rootTag)?.[1]
    ?.trim()
    .split(/[\s,]+/);
  const [x, y, width, height] = viewBox?.length === 4 ? viewBox : ["0", "0", "100%", "100%"];
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="var(--pele-bg)"/>`;
}
