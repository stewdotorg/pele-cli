import { parseArgs } from "node:util";
import type { Mode } from "./styling.ts";
import { isThemeName, type ThemeName, themeNames } from "./theme.ts";

/** Help text for `--help`. Keep the option list in step with the options `parse` accepts. */
export const usage = `Usage: pele [options] [file]

Render a Mermaid diagram to SVG on standard output.
Reads the diagram from file, or from standard input when file is - or missing.

Options:
  -o, --output <file>  Write the SVG to file, or to standard output when file is -
  -t, --theme <name>   Use a built-in color theme: ${themeNames.join(", ")}
  -c, --css <file>     Use the --pele-* variables in a CSS file, over the theme
      --static         Write fixed colors that look the same in any viewer
                       (the default with -t or --css)
      --dynamic        Keep CSS variables so a web page can restyle the SVG
                       (the default otherwise)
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
  /** The mode chosen with `--static` or `--dynamic`; `undefined` when neither is given. */
  mode?: Mode;
  /** Path of the `--css` file; never `-`. */
  css?: string;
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
  let flags: ReturnType<typeof parseFlags>;
  try {
    flags = parseFlags(argv);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // With positionals allowed, parseArgs appends advice about `--` that buries the error.
    return {
      ok: false,
      message: message.replace(/\. To specify a positional argument[\s\S]*$/, ""),
    };
  }
  const { values, positionals } = flags;
  const [input, extra] = positionals;
  if (extra !== undefined) {
    return { ok: false, message: `Unexpected argument '${extra}': pele renders one diagram` };
  }
  const { theme, help, version, output } = values;
  if (values.css === "-") {
    return { ok: false, message: "--css can't read standard input; give it a file" };
  }
  if (values.static && values.dynamic) {
    return { ok: false, message: "--static and --dynamic can't be used together" };
  }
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
      mode: values.static ? "static" : values.dynamic ? "dynamic" : undefined,
      css: values.css,
    },
  };
}

function parseFlags(argv: string[]) {
  return parseArgs({
    args: argv,
    options: {
      output: { type: "string", short: "o" },
      theme: { type: "string", short: "t" },
      css: { type: "string", short: "c" },
      static: { type: "boolean", default: false },
      dynamic: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
      version: { type: "boolean", short: "V", default: false },
    },
    allowPositionals: true,
    strict: true,
  });
}
