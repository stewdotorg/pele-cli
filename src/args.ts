import { parseArgs } from "node:util";
import { isThemeName, type ThemeName, themeNames } from "./theme.ts";

/** Help text for `--help`. Keep the option list in step with the options `parse` accepts. */
export const usage = `Usage: pele [options] < input.mmd > output.svg

Render a Mermaid diagram from standard input to SVG on standard output.

Options:
  -t, --theme <name>  Write a built-in theme into the SVG: ${themeNames.join(", ")}
  -h, --help          Show this help and exit
  -V, --version       Show the version and exit
`;

export interface Options {
  help: boolean;
  version: boolean;
  theme?: ThemeName;
}

export type ArgsResult = { ok: true; options: Options } | { ok: false; message: string };

/**
 * Parse the user's arguments into options.
 *
 * Unknown options, an unknown theme and any positional argument are errors. On error,
 * `message` is ready to show to the user as is; for flag errors it is `node:util`
 * `parseArgs`'s text.
 */
export function parse(argv: string[]): ArgsResult {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: {
        theme: { type: "string", short: "t" },
        help: { type: "boolean", short: "h", default: false },
        version: { type: "boolean", short: "V", default: false },
      },
      strict: true,
    }));
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
  const { theme, help, version } = values;
  if (theme !== undefined && !isThemeName(theme)) {
    return {
      ok: false,
      message: `unknown theme '${theme}'; valid themes: ${themeNames.join(", ")}`,
    };
  }
  return { ok: true, options: { help, version, theme } };
}
