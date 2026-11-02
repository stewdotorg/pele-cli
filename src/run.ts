import { parseArgs } from "./args.ts";
import { render } from "./render.ts";

/** All process I/O available to `run`; `stdout` and `stderr` write `data` verbatim, adding no newline. */
export interface IO {
  readStdin(): Promise<string>;
  readFile(path: string): Promise<string>;
  writeFile(path: string, data: string): Promise<void>;
  stdout(data: string): void;
  stderr(data: string): void;
}

/**
 * Run the CLI and resolve to its exit code. Touches the process only through `io`.
 *
 * `argv` holds only the user's arguments, without the runtime and script paths.
 * Exits 2 on a usage error, and 1 when the input can't be read or rendered.
 */
export async function run(argv: string[], io: IO): Promise<number> {
  const args = parseArgs(argv);
  if (!args.ok) {
    io.stderr(`pele: ${args.message}\n`);
    return 2;
  }
  const { input } = args.options;
  let source: string;
  if (input === undefined) {
    source = await io.readStdin();
  } else {
    try {
      source = await io.readFile(input);
    } catch (error) {
      io.stderr(`pele: ${input}: ${describeFileError(error)}\n`);
      return 1;
    }
  }
  const result = render(source);
  if (!result.ok) {
    io.stderr(`${result.message}\n`);
    return 1;
  }
  io.stdout(result.svg);
  return 0;
}

const fileErrorMessages: Record<string, string> = {
  ENOENT: "No such file or directory",
  EACCES: "Permission denied",
  EISDIR: "Is a directory",
};

/** Describe a file error with the `strerror` text Unix tools print, or the error's own message for unlisted codes. */
function describeFileError(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === "string" && code in fileErrorMessages) return fileErrorMessages[code]!;
  return error instanceof Error ? error.message : String(error);
}
