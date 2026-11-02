import { parseArgs } from "node:util";
import { isThemeName, type ThemeName, themeNames } from "./theme.ts";

/** Help text for `--help`. Keep the option list in step with the options `parse` accepts. */
export const usage = `Usage: pele [options] [file]

Render a Mermaid diagram to SVG on standard output.
Reads the diagram from file, or from standard input when file is - or missing.

Options:
  -o, --output <file>  Write the SVG to file, or to standard output when file is -
  -t, --theme <name>   Write a built-in theme into the SVG: ${themeNames.join(", ")}
  -h, --help           Show this help and exit
  -V, --version        Show the version and exit
`;

export interface Options {
  help: boolean;
  version: boolean;
  /** Path of the diagram to read; `undefined` means standard input, which `-` also selects. */
  input: string | undefined;
  /** File to write the SVG to; `undefined` means standard output, which `-` also selects. */
  output: string | undefined;
  theme?: ThemeName;
}

export type ArgsResult = { ok: true; options: Options } | { ok: false; message: string };

/**
 * Parse the user's arguments into options.
 *
 * Accepts at most one positional argument, the input file. Unknown options, an option
 * missing its value and an unknown theme are errors. On error, `message` is ready to
 * show to the user as is.
 */
export function parse(argv: string[]): ArgsResult {
  let values;
  let positionals;
  try {
    ({ values, positionals } = parseArgs({
      args: argv,
      options: {
        output: { type: "string", short: "o" },
        theme: { type: "string", short: "t" },
        help: { type: "boolean", short: "h", default: false },
        version: { type: "boolean", short: "V", default: false },
      },
      allowPositionals: true,
      strict: true,
    }));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // With positionals allowed, parseArgs appends advice about `--` that buries the error.
    return {
      ok: false,
      message: message.replace(/\. To specify a positional argument[\s\S]*$/, ""),
    };
  }
  const [input, extra] = positionals;
  if (extra !== undefined) {
    return { ok: false, message: `Unexpected argument '${extra}': pele renders one diagram` };
  }
  const { theme, help, version, output } = values;
  if (theme !== undefined && !isThemeName(theme)) {
    return {
      ok: false,
      message: `unknown theme '${theme}'; valid themes: ${themeNames.join(", ")}`,
    };
  }
  return {
    ok: true,
    options: {
      help,
      version,
      input: input === "-" ? undefined : input,
      output: output === "-" ? undefined : output,
      theme,
    },
  };
}
