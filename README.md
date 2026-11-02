# pele-cli

`pele` is a command-line tool that renders a Mermaid diagram to SVG.

**Status: in design.** Nothing is implemented yet. The tool can't be installed or run, and the usage below is planned, not available.

## Why

[pele](https://pele.run) is a Mermaid renderer from the makers of Obsidian. It renders without a browser, is fast, and lets you theme colors through CSS variables. The pele library doesn't come with a command-line tool. The usual Mermaid command-line tool, `mmdc`, runs a headless Chrome browser, which makes it slow.

pele understands Mermaid syntax but uses its own layout and styling, so its output won't look identical to Mermaid.js. `pele` isn't a drop-in replacement for `mmdc`: it has its own, smaller interface. It does one job and behaves like a standard Unix filter.

## Planned usage

```sh
pele flow.mmd > flow.svg        # read a file, write SVG to standard output
pele < flow.mmd -o flow.svg     # read standard input, write SVG to a file
pele -t dark flow.mmd           # write a dark theme into the SVG
```

- **Input:** a file argument. With no argument, or `-`, `pele` reads standard input.
- **Output:** standard output, unless you give `-o <file>`.
- **Theme:** `-t light` or `-t dark` writes fixed theme colors into the SVG. Without `-t`, the SVG keeps pele's default colors, which a web page can restyle.
- **Errors:** syntax errors are reported as `file:line:column: message`.

The first version won't read Markdown files or produce formats other than SVG.

## More

- [ARCHITECTURE.md](ARCHITECTURE.md) explains how the code is organized.
- [docs/adr/](docs/adr/) records why key decisions were made.

Built with Bun and TypeScript, using the [pele library](https://github.com/obsidianmd/pele).
