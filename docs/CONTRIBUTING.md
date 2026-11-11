# Contributing

## Commands

- `bun test`: run the tests. It also builds `dist/pele`, for the test that runs the built executable.
- `bun run typecheck`: check types with `tsc`. Bun runs TypeScript without checking types.
- `bun run check`: check formatting, lint rules and import order with [Biome](https://biomejs.dev).
- `bun run format`: rewrite files in Biome's format.
- `bun link`: put your development copy of `pele` on your PATH.

## Formatting and linting

Biome is pinned to an exact version in `package.json` and configured in `biome.jsonc`. It covers
the TypeScript, JSON, CSS and Markdown files.

Hidden folders, whose names start with `.`, are skipped, because some of them are local tooling
or links to folders outside the repo. To format and lint one, add it to `files.includes` in
`biome.jsonc`, after the `"!.*/**"` pattern that skips them. For example, to cover GitHub Actions
workflows in `.github/`:

```jsonc
"includes": ["**", "!.*/**", ".github/**", "!!CLAUDE.local.md", "!docs/examples/*.svg"]
```

A pattern placed before `"!.*/**"` is overridden by it, so order matters.
