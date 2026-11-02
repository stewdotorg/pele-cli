---
status: accepted
date: 2026-11-02
---

# Bun and TypeScript

`pele` is written in TypeScript and runs on Bun, not Node. The main reason is that
`bun build --compile` produces one standalone executable that needs no runtime
installed, which makes `pele` easy to install as a command. Bun also runs, tests and
builds TypeScript with a single tool, and supports all TypeScript syntax, whereas
Node's built-in TypeScript support only removes type annotations.

## Considered options

- **Node:** would also have worked. A test on 2026-11-02 found that pele 1.13.0 gives
  byte-identical SVG and identical errors under Bun 1.3.14 and Node 22.23. Startup
  time was also the same, about 50 ms per run, so speed was not a reason to choose
  Bun.

## Consequences

- Type checking still needs `typescript` and `tsc --noEmit`, because Bun doesn't check
  types.
- Publishing to npm for people without Bun would need a Node-compatible build
  (`bun build --target=node`). Publishing is not a goal yet.
- The standalone executable is about 61 MB, because it contains the Bun runtime.
