import { parseArgs } from "node:util";

/** Help text for `--help`. Keep the option list in step with the options `parse` accepts. */
export const usage = `Usage: pele [options] < input.mmd > output.svg

Render a Mermaid diagram from standard input to SVG on standard output.

Options:
  -h, --help     Show this help and exit
  -V, --version  Show the version and exit
`;

export interface Options {
  help: boolean;
  version: boolean;
}

export type ArgsResult = { ok: true; options: Options } | { ok: false; message: string };

/**
 * Parse the user's arguments into options.
 *
 * Unknown options and any positional argument are errors. On error, `message` is
 * `node:util` `parseArgs`'s text, which `run` shows to the user as is.
 */
export function parse(argv: string[]): ArgsResult {
  try {
    const { values } = parseArgs({
      args: argv,
      options: {
        help: { type: "boolean", short: "h", default: false },
        version: { type: "boolean", short: "V", default: false },
      },
      strict: true,
    });
    return { ok: true, options: { help: values.help, version: values.version } };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}
