# Contributing

## Commands

- `bun test`: run the tests. It also builds `dist/pele`, for the test that runs the built executable.
- `bun run typecheck`: check types with `tsc`. Bun runs TypeScript without checking types.
- `bun run check`: check formatting, lint rules and import order with [Biome](https://biomejs.dev).
- `bun run format`: rewrite files in Biome's format.
- `bun link`: put your development copy of `pele` on your PATH.

## Git hooks

`bun install` points Git at the hooks in `.githooks/`:

- `pre-commit` runs Biome on the files being committed.
- `pre-push` runs `bun run check`, `bun run typecheck` and `bun test` on the working tree.

## Formatting and linting

Biome is pinned to an exact version in `package.json` and configured in `biome.jsonc`. It covers
the TypeScript, JSON, CSS and Markdown files.

Hidden folders, whose names start with `.`, are skipped by the `"!.*"` pattern in
`files.includes`, because some of them are local tooling or links to folders outside the repo. A
hidden folder that should be formatted and linted has to be included explicitly. For example, a
`.github/` folder of GitHub Actions workflows isn't checked until `files.includes` is changed to
include it.
