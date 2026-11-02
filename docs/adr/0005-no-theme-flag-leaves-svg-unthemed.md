---
status: accepted
date: 2026-11-02
---

# Without `-t`, the SVG is pele's output, unchanged

pele's SVG takes its colors from `--pele-*` CSS variables, with built-in light colors as
fallbacks. Without `-t`, `pele` outputs the SVG unchanged, so it shows the light colors
on its own, but a web page that sets `--pele-*` variables can still restyle it. With
`-t light` or `-t dark`, `pele` writes fixed colors into the SVG as a `<style>` element,
so it looks the same everywhere and can't be restyled.

## Considered options

- **Always write a theme into the SVG,** defaulting to light. Output would look the same
  everywhere, but SVGs embedded in a page could no longer pick up the page's theme.
