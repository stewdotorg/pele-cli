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

| Option                | Effect                                                                                                                                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-o, --output <file>` | Write the SVG to `file` instead, or to standard output when `file` is `-`. The file is written only after a successful render, so an error leaves an existing file untouched.                                                                           |
| `-t, --theme <name>`  | `light` or `dark`. Use that theme's colors instead of pele's defaults.                                                                                                                                                                                  |
| `-c, --css <file>`    | Use the `--pele-*` CSS variables in `file` as the colors. With `-t`, the file's values override the theme's, one variable at a time. Other CSS in the file is an error in static mode and is embedded with `--dynamic`. `file` can't be standard input. |
| `--static`            | Write every style as a literal value, so the SVG looks the same in any viewer.                                                                                                                                                                          |
| `--dynamic`           | Keep CSS variables so a web page can restyle the SVG. Can't be combined with `--static`.                                                                                                                                                                |
| `-h, --help`          | Show help.                                                                                                                                                                                                                                              |
| `-V, --version`       | Show the version.                                                                                                                                                                                                                                       |

Syntax errors go to standard error as `flow.mmd:2:14: message`, followed by the source line and a caret under the error. Standard input is named `<stdin>`.

Exit codes: `0` success, `1` render or file error, `2` usage error, such as an unknown option.

`pele` doesn't read Markdown files or produce formats other than SVG.

### Dynamic or static?

Every render is dynamic or static, chosen separately from the colors. Dynamic output keeps pele's CSS variables, so a web page can restyle it; it's for browsers. Static output contains no CSS variables: every color, weight, font and radius is a literal value. It looks the same in any renderer, including ones without CSS variable support, such as `rsvg-convert`, but page CSS can't restyle it.

Without `--static` or `--dynamic`, the mode follows from the colors:

| Command                         | Mode    |
| ------------------------------- | ------- |
| `pele flow.mmd`                 | dynamic |
| `pele -t dark flow.mmd`         | static  |
| `pele --css brand.css flow.mmd` | static  |

`--static` or `--dynamic` overrides that default either way:

| Command                           | Mode                                     |
| --------------------------------- | ---------------------------------------- |
| `pele -t dark --dynamic flow.mmd` | dynamic, with dark as the default colors |
| `pele --static flow.mmd`          | static, with pele's default colors       |

In dynamic mode, the `-t` or `--css` colors become the default values of pele's CSS variables. The SVG shows those colors on its own, and a page's CSS that sets `--pele-*` variables still overrides them. For example, inline the output of `pele -t dark --dynamic flow.mmd > flow.svg` in a page with this CSS, and the diagram keeps the dark colors except for the surface:

```css
.pele { --pele-surface: #123456; }
```

Static output always has a background, in the `--pele-bg` color, or white when no colors set one. Dynamic output with `-t` or `--css` also paints that background, and pages can override it. Dynamic output without `-t` or `--css` is pele's SVG unchanged, with a transparent background.

### Colors from a CSS file

`--css` reads the variables listed in [pele's theming docs](https://pele.run/theming). The same file can style pele diagrams in a web page.

```css
/* brand.css */
:root {
  --pele-bg: #fdf6e3;
  --pele-fg: #073642;
  --pele-accent: #b58900;
  --pele-line: #586e75;
}
```

Only `--pele-*` declarations inside top-level rules for `:root`, `svg`, `.pele` or `.pele-<diagram type>` (such as `.pele-sequence`) set colors. Anything else in the file, such as other selectors, other properties or `@media`, is an error that names the file, line and column, unless you pass `--dynamic`, which embeds it as written in one `<style>` element in the SVG. An unknown `--pele-*` name prints a warning and is still used. `!important` on a `--pele-*` variable is an error.

In static mode, a value that refers to a variable `pele` can't resolve, such as `--pele-bg: var(--brand-paper);`, is an error, because static output can't contain `var()`. With `--dynamic`, the reference is kept for the page to resolve.

`pele` sizes labels using Helvetica/Arial character widths, whatever `--pele-font` the CSS sets, so a much wider or narrower font may not fit its boxes.

## More

- [ARCHITECTURE.md](ARCHITECTURE.md) explains how the code is organized.
- [docs/adr/](docs/adr/) records why key decisions were made.

Built with Bun and TypeScript, using the [pele library](https://github.com/obsidianmd/pele).
