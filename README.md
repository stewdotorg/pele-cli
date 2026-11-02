# pele-cli

`pele` is a command-line tool that renders a Mermaid diagram to SVG.

## Why

[pele](https://pele.run) is a Mermaid renderer from the makers of Obsidian. It renders without a browser, is fast, and lets you theme colors through CSS variables. The pele library doesn't come with a command-line tool. The usual Mermaid command-line tool, `mmdc`, runs a headless Chrome browser, which makes it slow.

pele understands Mermaid syntax but uses its own layout and styling, so its output won't look identical to Mermaid.js. `pele` isn't a drop-in replacement for `mmdc`: it has its own, smaller interface. It does one job and behaves like a standard Unix filter.

## Install

There is no published package or release download yet. To install from source, you need [Bun](https://bun.sh). In a clone of this repo, run:

```sh
bun install
bun link          # puts the pele command on your PATH
```

Or build a standalone executable that needs neither Bun nor Node:

```sh
bun run build     # writes dist/pele
```

Copy `dist/pele` to any directory on your PATH.

## Usage

```sh
pele [options] [file]
```

```sh
pele flow.mmd > flow.svg        # read a file, write SVG to standard output
pele < flow.mmd -o flow.svg     # read standard input, write SVG to a file
pele -t dark flow.mmd           # write dark theme colors into the SVG
```

`pele` reads `file`, or standard input when `file` is `-` or missing. It renders one diagram per run. The SVG goes to standard output, and nothing else does.

| Option                | Effect                                                                                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-o, --output <file>` | Write the SVG to `file` instead, or to standard output when `file` is `-`. The file is written only after a successful render, so an error leaves an existing file untouched.   |
| `-t, --theme <name>`  | `light` or `dark`. Writes fixed colors, including a background, into the SVG. Without `-t`, the SVG keeps pele's default colors as CSS variables, which a web page can restyle. |
| `-h, --help`          | Show help.                                                                                                                                                                      |
| `-V, --version`       | Show the version.                                                                                                                                                               |

Syntax errors go to standard error as `flow.mmd:2:14: message`, followed by the source line and a caret under the error. Standard input is named `<stdin>`.

Exit codes: `0` success, `1` render or file error, `2` usage error, such as an unknown option.

`pele` doesn't read Markdown files or produce formats other than SVG.

## More

- [ARCHITECTURE.md](ARCHITECTURE.md) explains how the code is organized.
- [docs/adr/](docs/adr/) records why key decisions were made.

Built with Bun and TypeScript, using the [pele library](https://github.com/obsidianmd/pele).
