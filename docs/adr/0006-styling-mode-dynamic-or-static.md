---
status: accepted
date: 2026-11-06
---

# Every render is either dynamic or static, chosen separately from the colors

`pele` makes two independent choices about styling: **which colors** it uses, and
**whether a page can still restyle the SVG**.

- **Palette:** pele's own default colors, a built-in theme (`-t light`, `-t dark`), or
  a user's CSS file of `--pele-*` variables (`--css <file>`).
- **Mode:**
  - **Dynamic.** The SVG keeps pele's CSS variables. A web page can restyle it, the way
    Obsidian restyles pele diagrams to match the user's theme without re-rendering. It
    targets browsers.
  - **Static.** Every `var()` is replaced by its literal value, so the SVG looks the
    same in any renderer, including ones without CSS variable support such as
    `rsvg-convert`.

The mode is set with `--dynamic` or `--static`. When neither is given, it follows from
the palette:

| Command                           | Mode                                     |
| --------------------------------- | ---------------------------------------- |
| `pele flow.mmd`                   | dynamic                                  |
| `pele -t dark flow.mmd`           | static                                   |
| `pele --css brand.css flow.mmd`   | static                                   |
| `pele -t dark --dynamic flow.mmd` | dynamic, with dark as the default colors |
| `pele --static flow.mmd`          | static, with pele's default colors       |

In dynamic mode a chosen palette becomes the **default** colors: it replaces the
fallback value inside each `var(--pele-…, fallback)`, so the colors show on their own
but page CSS that sets `--pele-*` variables still takes precedence. With no palette,
dynamic output is pele's SVG byte for byte, as ADR 0005 requires.

In static mode the output contains no `var()` at all. A CSS file may only set
`--pele-*` variables there. Any other CSS rule is an error, because it can't be turned
into a literal value. In dynamic mode, other rules are embedded in a `<style>` element.

## Why

Each run already decides this, even when nobody asks. Before this ADR the choice was
tied to `-t`: no `-t` meant restylable and `-t` meant fixed. So there was no way to get
a custom palette that a page can still restyle, or pele's plain colors in a file that
renders correctly everywhere.

"Fixed" also turned out to be weaker than it sounded. `-t` set the theme's values as
CSS variables on the root `<svg>`, but pele reads every color through `var()`.
Renderers without CSS variable support treat those values as invalid and draw them
black. Static mode makes the promise of looking the same everywhere actually hold.

The defaults keep existing commands meaning what they meant: `pele` alone stays
restylable, and `-t` stays fixed, so most people never need the mode flags.

## Considered options

- **Keep tying the mode to `-t`.** No new flags, but the two missing combinations above
  stay impossible, and adding `--css` would force the same coupling on it.
- **Always static when any styling option is given, with no override.** Simpler, but
  then a custom palette can't be shipped as overridable defaults for a web page.
- **One flag with a value, `--mode dynamic|static`.** Equivalent, but `--static` and
  `--dynamic` read better on a command line and have no value to mistype.
- **Link an external `.css` file from the SVG** (`<?xml-stylesheet?>` or `@import`).
  Browsers ignore external resources in SVGs shown through `<img>` or as CSS
  backgrounds, which is how Markdown renderers show them, and many non-browser
  renderers don't fetch them. The output would look different depending on the viewer,
  which is the problem this ADR solves. `pele` reads the CSS file when it renders.

## Consequences

- ADR 0005 still holds: with no styling options, the output is pele's SVG unchanged.
  This ADR replaces ADR 0005's description of how `-t` writes colors. ADR 0005 says
  they go in a `<style>` element, and with this ADR, `-t` without `--dynamic` writes
  literal values instead.
- Static output can't be restyled by page CSS. Users who want that pass `--dynamic` or
  no styling options.
- Dynamic output still depends on CSS variable support, so it is for browsers.
- A future option could ship light and dark together in dynamic output, switching with
  `@media (prefers-color-scheme: dark)` the way pele's documentation shows. Static
  output can't do that.
- `--static` and `--dynamic` together are a usage error (exit 2).
