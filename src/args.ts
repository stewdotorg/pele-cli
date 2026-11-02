import { parseArgs } from "node:util";

export interface Options {
  /** File to write the SVG to; when absent, the SVG goes to standard output. */
  output?: string;
}

export type ArgsResult = { ok: true; options: Options } | { ok: false; message: string };

/**
 * Parse the CLI flags in `argv`. An unknown flag, or a flag missing its value, yields `ok: false` with a message
 * fit for the user.
 */
export function parseOptions(argv: string[]): ArgsResult {
  try {
    const { values } = parseArgs({
      args: argv,
      options: {
        output: { type: "string", short: "o" },
      },
      allowPositionals: true,
    });
    return { ok: true, options: { output: values.output } };
  } catch (error) {
    return { ok: false, message: (error as Error).message };
  }
}
