# Architecture decision records

Each ADR records one decision and why it was made. ADRs aren't edited after they're
accepted. To change a decision, add a new ADR and mark the old one
`superseded by ADR NNNN`.

## Current decisions

The decisions in effect now.

| ADR                                               | Decision                                                             | Status                                                                  |
| ------------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [0001](0001-bun-and-typescript.md)                | Bun and TypeScript                                                   | accepted                                                                |
| [0002](0002-command-name-pele.md)                 | The command is named `pele`                                          | accepted                                                                |
| [0003](0003-new-interface-not-mmdc-compatible.md) | A new interface, not a drop-in replacement for `mmdc`                | accepted                                                                |
| [0004](0004-svg-to-stdout-by-default.md)          | SVG goes to standard output by default                               | accepted                                                                |
| [0005](0005-no-theme-flag-leaves-svg-unthemed.md) | Without `-t`, the SVG is pele's output, unchanged                    | accepted; its description of how `-t` writes colors is replaced by 0006 |
| [0006](0006-styling-mode-dynamic-or-static.md)    | Every render is dynamic or static, chosen separately from the colors | accepted                                                                |

## Superseded or deprecated

None yet.

## Adding an ADR

Write an ADR only when a decision is hard to reverse, would surprise a future reader,
and came from a real trade-off. Number it one higher than the highest existing ADR
(`0006-short-slug.md`), and add it to the table above.
