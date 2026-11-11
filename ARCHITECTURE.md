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
pele --css brand.css flow.mmd   # colors from a CSS file of --pele-* variables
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
  styling.ts     options and CSS file → mode, palette and extra CSS, or a diagnostic
  theme.ts       built-in themes; paints the background behind the diagram
  dynamic.ts     dynamic mode: makes the palette the var() fallbacks; embeds extra CSS
  static.ts      static mode: replaces every var() in the SVG with its literal value
  css.ts         CSS scanning: rules, declarations, and each var(name, fallback) in a value
  xml.ts         escapes and decodes XML attribute values
  diagnostic.ts  formats "file:line:column: message" plus the source snippet
test/
  run.test.ts    most tests: drive run() with in-memory I/O
  styling.test.ts  CSS file rules and palette layering, on resolveStyling()
  dynamic.test.ts  fallback rewriting edge cases, on applyDefaults()
  static.test.ts   var() resolution, on resolveStatic(); checks where pele defines variables
  rasterize.test.ts  draws static output with rsvg-convert; skipped without it
  fixtures/diagrams/ one small diagram per type pele supports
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

| Module          | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `args.ts`       | Parses flags with `node:util` `parseArgs` into a typed options object, or returns a usage error.                                                                                                                                                                                                                                                                                                                                                                                                          |
| `render.ts`     | Calls pele's `render()` and returns `{ ok: true, svg }` or `{ ok: false, diagnostic }`.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `styling.ts`    | Turns the styling options and the CSS file's text into one value, `{ mode, variables, extraCss }`, plus warnings, or a diagnostic. It chooses the mode, layers the palette (the `-t` theme, then the CSS file, per variable) and sorts the file into `--pele-*` variables and extra CSS.                                                                                                                                                                                                                  |
| `theme.ts`      | Defines the built-in themes as sets of `--pele-*` values. Paints the `--pele-bg` background behind the diagram.                                                                                                                                                                                                                                                                                                                                                                                           |
| `dynamic.ts`    | `applyDefaults(svg, palette, extraCss)` writes each palette value as the fallback of every `var()` of that variable in the SVG's attributes, including pele's private aliases on the root, and never declares `--pele-*` variables itself, so page CSS that sets them still wins. It paints the background, and embeds extra CSS verbatim in one `<style>` element, in CDATA, as the root's first child. It edits text in place, so everything else stays byte-identical to pele's output.                |
| `static.ts`     | `resolveStatic(svg, palette)` replaces every `var()` in the SVG's attributes with its literal value, following CSS rules: the variable's value if the palette or the root `<svg>` defines it, otherwise the fallback. It resolves chains and removes the custom-property declarations from the root. It's stricter than CSS in one way: a cycle, or a defined variable whose value can't be resolved, is an error rather than a silent fallback, so a typo in a CSS file can't quietly change the colors. |
| `css.ts`        | CSS scanning, aware of comments, strings, braces and parentheses: splits a stylesheet into rules and declarations for `styling.ts`, and finds each `var(name, fallback)` in a value for `static.ts` and `dynamic.ts`. Any other CSS processing belongs here too.                                                                                                                                                                                                                                          |
| `diagnostic.ts` | Formats an error as `flow.mmd:2:6: message` followed by the snippet. Standard input is named `<stdin>`.                                                                                                                                                                                                                                                                                                                                                                                                   |

There is deliberately no renderer interface or plugin system. pele is the only
renderer, and a seam with one adapter adds nothing.

## Behavior rules

- **Exit codes:** `0` on success, `1` if a file can't be read, the CSS file is rejected or
  the diagram fails to render, `2` for a usage error such as an unknown flag.
- **Never damage an existing file:** with `-o`, `pele` writes only after a successful
  render, so an error leaves the existing file untouched. It writes a temporary file in
  the same directory and renames it into place, so a failed write can't truncate the file.
- **Styling:** the palette and the mode are chosen separately
  ([ADR 0006](docs/adr/0006-styling-mode-dynamic-or-static.md)). The palette comes from
  `-t` and `--css`; the mode from `--static` or `--dynamic`, defaulting to static when a
  palette is given and dynamic otherwise. With no styling options, the SVG is pele's
  output, unchanged ([ADR 0005](docs/adr/0005-no-theme-flag-leaves-svg-unthemed.md)).
- **Dynamic output with a palette stays restylable:** the palette becomes the fallback in
  each `var(--pele-…, fallback)`, so its colors show on their own, but page CSS that
  sets `--pele-*` variables still takes precedence. The `--pele-bg` background is painted
  as `var(--pele-bg, <palette bg>)`, or `#fff` when the palette has no `--pele-bg`. Extra
  CSS from `--css` goes into one `<style>` element; with extra CSS but no palette, there
  is no background.
- **Static output contains no `var()`:** every color, weight, font and radius is a literal
  value, and the background is painted (white with no palette), so renderers without CSS
  variable support draw what a browser draws. It relies on pele defining custom
  properties only on the root `<svg>`; a test over every diagram type checks that. A
  `var()` that can't be resolved exits 1 rather than drawing black.
- **CSS files:** `--pele-*` declarations in top-level rules for `:root`, `svg`, `.pele` or
  `.pele-<diagram type>` form the palette. Everything else is extra CSS, which static mode
  rejects with a `file:line:column` diagnostic. Unknown `--pele-*` names warn and are
  still used, since pele may add variables first.
- **The CSS file is trusted input:** it comes from the person running `pele`. Its values
  are escaped so they can't break the SVG's markup, but they aren't otherwise filtered:
  a value such as `url(…)` is passed through, so a viewer may fetch it.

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
- `rasterize.test.ts` draws `-t dark` output with `rsvg-convert` and reads pixels with
  ImageMagick's `magick`, to catch colors that only a browser would show. It's skipped
  when either tool is missing.

## Build and install

- Runtime: Bun, with TypeScript ([ADR 0001](docs/adr/0001-bun-and-typescript.md)).
- `package.json` maps the `pele` command to `src/main.ts`, which starts with
  `#!/usr/bin/env bun`. During development, `bun link` puts `pele` on your PATH.
- `bun build --compile src/main.ts --outfile dist/pele` builds a standalone executable
  that needs neither Bun nor Node installed.
- Formatting and linting: [Biome](https://biomejs.dev), pinned in `package.json` and
  configured in `biome.jsonc`, covering the TypeScript, JSON, CSS and Markdown files.
  `bun run check` checks both; `bun run format` rewrites files in place.

## Out of scope

- Markdown input. Whether to support it, and where, is an open question. A separate
  companion tool that calls `pele` fits the uni-tasker principle better than adding it
  to `pele` itself.
- Output formats other than SVG.
