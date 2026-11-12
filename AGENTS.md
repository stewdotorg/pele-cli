# Agent instructions

- Before changing code, read `ARCHITECTURE.md` and the ADRs in `docs/adr/` that touch the area. If a change would contradict an ADR, say so instead of overriding it.
- Build behavior test-first. Most tests drive `run()` with in-memory I/O and the real pele library; don't mock pele.
- Record a decision as a new ADR only when it's hard to reverse, would surprise a future reader, and came from a real trade-off. See `docs/adr/README.md`.
- Commit messages describe the change itself. Don't reference issue or ticket IDs, or the tool that tracks them, in commit messages, code or comments.
- `README.md` is for someone seeing the repo for the first time. Edit it only through a separate subagent whose brief is limited to the audience, the goal (clarity, usually through brevity) and the facts a newcomer needs. Don't invent features or steps; report gaps instead. A formatter's changes to it, such as a Biome run, are mechanical: apply those directly.
- Read lint findings as code-smell signals, not just style. Run `bun run check` before finishing. Fix a finding that falls within your current task; flag any other to the user with the file, the rule and the smell it suggests.
- Suppress a lint finding inline, with `// biome-ignore <rule>: <reason>`, only as a last resort: when the flagged code is correct and as clear as it can be, the finding is a false positive, and no change would improve the code. The reason states why the code is right. A finding that points at a smell, a workaround or a possible bug is never suppressed; fix it or flag it.

## Commands

- Test: `bun test` (one file: `bun test test/run.test.ts`)
- Build the standalone executable: `bun run build` (writes `dist/pele`; `bun test` also builds it: `test/executable.test.ts` runs `bun run build` before testing the executable end to end. `test/cli.test.ts` is the other end-to-end test; it runs `src/main.ts` directly)
- Type check: `bun run typecheck` (runs `tsc --noEmit`; Bun does not check types)
- Lint, formatting and import order: `bun run check` (`bun run format` rewrites files in place)
- Put `pele` on your PATH during development: `bun link`
