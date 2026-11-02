import { parseArgs } from "node:util";

/** Help text for `--help`. Keep the option list in step with the options `parse` accepts. */
export const usage = `Usage: pele [options] [file]

Render a Mermaid diagram to SVG on standard output.
Reads the diagram from file, or from standard input when file is - or missing.

Options:
  -o, --output <file>  Write the SVG to file instead of standard output
  -h, --help           Show this help and exit
  -V, --version        Show the version and exit
`;

export interface Options {
  help: boolean;
  version: boolean;
  /** Path of the diagram to read; `undefined` means standard input, which `-` also selects. */
  input: string | undefined;
  /** File to write the SVG to; `undefined` means standard output. */
  output: string | undefined;
}

export type ArgsResult = { ok: true; options: Options } | { ok: false; message: string };

/**
 * Parse the user's arguments into options.
 *
 * Accepts at most one positional argument, the input file. Unknown options and an option
 * missing its value are errors. On error, `message` describes the usage error, and `run`
 * shows it to the user as is.
 */
export function parse(argv: string[]): ArgsResult {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      options: {
        output: { type: "string", short: "o" },
        help: { type: "boolean", short: "h", default: false },
        version: { type: "boolean", short: "V", default: false },
      },
      allowPositionals: true,
      strict: true,
    });
    const [input, extra] = positionals;
    if (extra !== undefined) {
      return { ok: false, message: `Unexpected argument '${extra}': pele renders one diagram` };
    }
    return {
      ok: true,
      options: {
        help: values.help,
        version: values.version,
        input: input === "-" ? undefined : input,
        output: values.output,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // With positionals allowed, parseArgs appends advice about `--` that buries the error.
    return {
      ok: false,
      message: message.replace(/\. To specify a positional argument[\s\S]*$/, ""),
    };
  }
}
