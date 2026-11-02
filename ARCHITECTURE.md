# Architecture

`pele` is a command-line tool that renders one Mermaid diagram to SVG using the
[pele](https://pele.run) library. It takes diagram text in and writes an SVG out,
nothing more. This document describes the shape of the code as it is intended now.
The reasons behind the decisions are in the [ADRs](docs/adr/README.md).

## Guiding principle

`pele` is a uni-tasker: it does one thing and does it well. On the command line it
behaves like a well-made Unix filter and follows the principle of least astonishment
([ADR 0003](docs/adr/0003-new-interface-not-mmdc-compatible.md)).

## Usage

```sh
pele flow.mmd > flow.svg        # file in, SVG to standard output
pele < flow.mmd -o flow.svg     # standard input in, SVG to a file
pele -t dark flow.mmd           # dark theme written into the SVG
```

- The input is a positional file argument. If it's missing or `-`, `pele` reads standard
  input.
- Output goes to standard output unless `-o <file>` is given; `-o -` also means standard output
  ([ADR 0004](docs/adr/0004-svg-to-stdout-by-default.md)).
- Standard output carries only the SVG. Errors and warnings go to standard error.

## Code map

```
src/
  main.ts        entry point: connects the real process to run()
  run.ts         run(argv, io) → exit code; all of the program's behavior
  args.ts        flags → options, or a usage error
  render.ts      calls pele; turns a PeleError into a diagnostic
  theme.ts       built-in themes; writes a theme into the SVG
  diagnostic.ts  formats "file:line:column: message" plus the source snippet
test/
  run.test.ts    most tests: drive run() with in-memory I/O
  cli.test.ts    a few tests that run the real `pele` command
```

### `run(argv, io)`: the main seam

```ts
interface IO {
  readStdin(): Promise<string>;
  readFile(path: string): Promise<string>;
  writeFile(path: string, data: string): Promise<void>;
  stdout(data: string): void;
  stderr(data: string): void;
}

function run(argv: string[], io: IO): Promise<number>; // resolves to the exit code
```

All of the program's behavior lives behind this function: reading flags, reading input,
rendering, theming, writing output and reporting errors. It has two adapters:

- `main.ts` supplies the real one, built on Bun's file APIs and `process`. It calls
  `run(Bun.argv.slice(2), io)` and exits with the result. Nothing else touches
  `process` or calls `exit`.
- The tests supply an in-memory fake.

### Internal modules

These are private to `run`. Each is a pure function that returns a result instead of
throwing, so `run` is the only place that decides what to print and which exit code to
use.

| Module          | Responsibility                                                                                                                                                                         |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `args.ts`       | Parses flags with `node:util` `parseArgs` into a typed options object, or returns a usage error.                                                                                       |
| `render.ts`     | Calls pele's `render()` and returns `{ ok: true, svg }` or `{ ok: false, diagnostic }`.                                                                                                |
| `theme.ts`      | Defines the built-in themes as sets of `--pele-*` values, sets them in the root `<svg>` element's `style` attribute so they apply to that SVG only, and paints the theme's background. |
| `diagnostic.ts` | Formats an error as `flow.mmd:2:6: message` followed by the snippet. Standard input is named `<stdin>`.                                                                                |

There is deliberately no renderer interface or plugin system. pele is the only
renderer, and a seam with one adapter adds nothing.

## Behavior rules

- **Exit codes:** `0` on success, `1` if the diagram fails to render, `2` for a usage
  error such as an unknown flag.
- **Never damage an existing file:** with `-o`, `pele` writes only after a successful
  render, so an error leaves the existing file untouched. It writes a temporary file in
  the same directory and renames it into place, so a failed write can't truncate the file.
- **Themes:** with no `-t`, the SVG is pele's output, unchanged. `-t light` and
  `-t dark` write fixed colors into it
  ([ADR 0005](docs/adr/0005-no-theme-flag-leaves-svg-unthemed.md)).

## Command-line conventions

- Long flags use lowercase words joined by dashes, never camelCase: `--output-format`,
  not `--outputFormat`.
- Flag names don't end in `-file` when they're clear without it: `--config` and
  `--css`, not `--config-file` and `--css-file`. The value is still a path.

## Testing

- Most tests drive `run()` with in-memory I/O and check what a user would see:
  standard output, standard error and the exit code.
- pele isn't mocked. It is fast, has no side effects and runs in-process, so tests use
  the real library.
- `cli.test.ts` runs the real command for a few end-to-end cases, such as reading
  standard input and checking exit codes.

## Build and install

- Runtime: Bun, with TypeScript ([ADR 0001](docs/adr/0001-bun-and-typescript.md)).
- `package.json` maps the `pele` command to `src/main.ts`, which starts with
  `#!/usr/bin/env bun`. During development, `bun link` puts `pele` on your PATH.
- `bun build --compile src/main.ts --outfile dist/pele` builds a standalone executable
  that needs neither Bun nor Node installed.

## Out of scope

- Markdown input. Whether to support it, and where, is an open question. A separate
  companion tool that calls `pele` fits the uni-tasker principle better than adding it
  to `pele` itself.
- Output formats other than SVG.
