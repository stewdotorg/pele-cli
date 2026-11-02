---
status: accepted
date: 2026-11-02
---

# The command is named `pele`

The command matches the library's name. The pele library ships no command, so the name
is free on the PATH. The package and repo are named `pele-cli`, so they don't clash with
the library on npm.

## Considered options

- **`mmd`:** rejected. Homebrew's `mtools` and `multimarkdown` packages both install an
  `mmd` command, and `.mmd` is also MultiMarkdown's old file extension.
