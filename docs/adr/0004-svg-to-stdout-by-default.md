---
status: accepted
date: 2026-11-02
---

# SVG goes to standard output by default

Without `-o`, `pele` writes the SVG to standard output, like a Unix filter. This
matches Graphviz's `dot`, the closest existing tool, as well as `rsvg-convert` and
`pandoc`. It makes `pele` easy to combine with other tools through pipes, and it never
writes files the user didn't ask for. SVG is text, so printing it to a terminal is
harmless.

## Considered options

- **Write a file named after the input,** as `mmdc` does (it turns `flow.mmd` into
  `flow.mmd.svg`). That's the more common choice for image tools, but it can silently
  overwrite files and makes `pele` harder to use in pipes.

## Consequences

- If binary output such as PNG is added later, `pele` should refuse to write it to a
  terminal, the way `gzip` does, and ask for `-o` or a redirect.
