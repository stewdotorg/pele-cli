import { parseArgs } from "node:util";
import { isThemeName, type ThemeName, themeNames } from "./theme.ts";

export interface Options {
  theme?: ThemeName;
}

export type ArgsResult = { ok: true; options: Options } | { ok: false; message: string };

/**
 * Parse the user's arguments. Never throws: an unrecognized option or an unknown theme
 * becomes a failed result whose message is ready for standard error. Positionals are accepted and ignored.
 */
export function parse(argv: string[]): ArgsResult {
  let values;
  try {
    ({ values } = parseArgs({
      args: argv,
      options: { theme: { type: "string", short: "t" } },
      allowPositionals: true,
    }));
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
  const { theme } = values;
  if (theme !== undefined && !isThemeName(theme)) {
    return {
      ok: false,
      message: `unknown theme '${theme}'; valid themes: ${themeNames.join(", ")}`,
    };
  }
  return { ok: true, options: { theme } };
}
