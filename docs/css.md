# Styling with a CSS file

`pele --css <file>` takes colors, fonts and other styles from a CSS file. This page explains what
`pele` does with that file. For the `--pele-*` variables themselves, their defaults, the class
names on SVG elements, and how to style pele diagrams in a web page, see
[pele's theming docs](https://pele.run/theming).

## Which rules set colors

`pele` sorts the file into two parts:

- **The palette:** `--pele-*` declarations in top-level rules whose selector is exactly `:root`,
  `svg`, `.pele` or `.pele-<diagram type>`, such as `.pele-flowchart` or `.pele-sequence`.
- **Extra CSS:** everything else. That includes other selectors, selector lists such as
  `svg, .pele`, properties that aren't `--pele-*` variables (even inside a palette rule), and
  at-rules such as `@media`.

Declarations under all the palette selectors join one palette, whichever type of diagram you
render. A `.pele-sequence` rule applies to flowcharts too.

## How the palette is layered

Each variable is set by the last of these that sets it:

1. pele's defaults.
2. The theme from `-t light` or `-t dark`.
3. The CSS file. Within the file, the last declaration of a variable wins.

So `pele -t dark --css brand.css flow.mmd` uses the dark theme, except for the variables that
`brand.css` sets.

## Static mode

Static mode is the default when you pass `--css` or `-t`. The SVG it writes contains no `var()`:
every value is a literal, so the diagram looks the same in any viewer, including ones without
CSS variable support.

- The file can only set `--pele-*` variables. Any extra CSS is an error that names the file, line
  and column of the first extra rule or declaration, and `pele` exits with status 1.
- A value can refer to another variable with `var()`. `pele` resolves it if `-t` or the CSS file
  sets that variable. pele's defaults don't count, so `--pele-line: var(--pele-fg);` needs
  `--pele-fg` in the file or a `-t` theme.
- A `var()` that `pele` can't resolve and that has no fallback is an error, such as
  `--pele-bg: var(--brand-blue);`. Add a fallback, `var(--brand-blue, #1f5fbf)`, or write the
  value itself. The error names the variable but not the line, and only appears when the diagram
  uses the variable that refers to it.

## Dynamic mode

With `--dynamic`, the SVG keeps pele's CSS variables, for web pages:

- The palette becomes the default colors. Each `var(--pele-…)` in the SVG gets the palette's value
  as its fallback, so the SVG shows those colors on its own, and page CSS that sets `--pele-*`
  variables still overrides them. `pele` doesn't declare the variables themselves.
- Extra CSS is embedded in one `<style>` element at the start of the SVG.
- A `var()` that `pele` can't resolve is kept for the page to resolve.

Because the palette isn't declared as variables, a rule in your file that reads one, such as
`fill: var(--pele-accent)`, only gets a value from the page. Give it a fallback:

```css
/* highlight.css */
.pele-node[data-id="start"] .pele-label {
  fill: var(--pele-accent, #b58900);
}
```

This colors the label of the node with source id `start`.

## Warnings and errors

- An unknown `--pele-*` name prints a warning with its file, line and column, and the list of
  known names. The value is still used, in case your version of pele reads that variable.
- `!important` on a `--pele-*` variable is an error.

## Fonts

`--pele-font` sets the font the SVG asks for, but not the one `pele` uses to size labels. Outside
a browser, pele sizes labels with a built-in table of Helvetica and Arial character widths. A font
much wider or narrower than those may not fit its boxes.

## The file is trusted

`pele` treats the CSS file as trusted, because it comes from the person running `pele`. Values are
escaped so they can't break the SVG's markup, but they aren't otherwise filtered. A value such as
`url(…)` is passed through, so a viewer may fetch it. In dynamic mode, extra CSS is embedded
without filtering.

## Examples

This file works in both modes. In static mode the colors are fixed; with `--dynamic` they're
defaults that a page can override.

```css
/* brand.css */
:root {
  --pele-bg: #fdf6e3;
  --pele-fg: #073642;
  --pele-muted: #657b83;
  --pele-line: var(--pele-fg);
  --pele-surface: #eee8d5;
  --pele-border: #93a1a1;
  --pele-accent: #b58900;
  --pele-radius: 8px;
}

.pele-sequence {
  --pele-surface-alt: #e4ddc8;
}
```

This file only works with `--dynamic`. It adds a dark palette for readers whose system prefers
dark mode, and highlights one node. Without `--dynamic`, `pele` rejects the `@media` rule.

```css
/* page.css */
.pele {
  --pele-bg: #fdf6e3;
  --pele-fg: #073642;
  --pele-accent: #b58900;
}

@media (prefers-color-scheme: dark) {
  .pele {
    --pele-bg: #002b36;
    --pele-fg: #93a1a1;
    --pele-accent: #268bd2;
  }
}

.pele-node[data-id="start"] .pele-label {
  font-weight: bold;
}
```
