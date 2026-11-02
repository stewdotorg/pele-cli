import { parseArgs as parseNodeArgs } from "node:util";

export interface Options {
  /** Path of the diagram to read; `undefined` means standard input, which `-` also selects. */
  input: string | undefined;
}

export type ArgsResult = { ok: true; options: Options } | { ok: false; message: string };

/** Parse the user's arguments; a failure's `message` describes the usage error for display. */
export function parseArgs(argv: string[]): ArgsResult {
  try {
    const { positionals } = parseNodeArgs({
      args: argv,
      options: {},
      allowPositionals: true,
      strict: true,
    });
    const input = positionals[0];
    return { ok: true, options: { input: input === "-" ? undefined : input } };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}
