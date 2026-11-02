---
status: accepted
date: 2026-11-02
---

# A new interface, not a drop-in replacement for `mmdc`

`pele` has its own interface, designed as a Unix-style uni-tasker. It is not a drop-in
replacement for `mmdc`, the command from `@mermaid-js/mermaid-cli`. It borrows `mmdc`
conventions where they're good (`-o`, `-t`, `-` for standard input) and drops the
rest. It doesn't accept `mmdc`'s flags or copy its behavior.

## Considered options

- **Support the whole `mmdc` interface:** existing scripts could switch by changing only
  the command name. But several `mmdc` options only make sense with a browser
  (`--puppeteerConfigFile`, `--scale`, `--no-font-embed`). Others depend on Mermaid.js
  itself, such as its theme names and config format. And pele's output will never look
  exactly like Mermaid's.

## Consequences

- Whether to offer `mmdc` compatibility as well, for example through a separate
  compatibility mode or alias command, is still an open question. Revisit it once the
  main interface works.
- `mmdc`'s Markdown mode, which renders every diagram in a document and rewrites the
  document to link to the images, is not part of `pele`.
