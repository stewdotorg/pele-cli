import { version } from "../package.json";
import { parse, usage } from "./args.ts";
import { formatDiagnostic } from "./diagnostic.ts";
import { render } from "./render.ts";
import { applyTheme } from "./theme.ts";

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
 *
 * Exits 0 on success, 1 when the input can't be read or rendered, and 2 on a usage error.
 * `--help` and `--version` print and exit before any input is read.
 */
export async function run(argv: string[], io: IO): Promise<number> {
  const args = parse(argv);
  if (!args.ok) {
    io.stderr(`pele: ${args.message}\nTry 'pele --help' for more information.\n`);
    return 2;
  }
  if (args.options.help) {
    io.stdout(usage);
    return 0;
  }
  if (args.options.version) {
    io.stdout(`pele ${version}\n`);
    return 0;
  }

  const { input, output } = args.options;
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
    io.stderr(formatDiagnostic(input ?? "<stdin>", result.diagnostic));
    return 1;
  }
  const { theme } = args.options;
  // With no theme, pele's SVG must pass through byte-for-byte (ADR 0005).
  const svg = theme ? applyTheme(result.svg, theme) : result.svg;
  if (output !== undefined) {
    try {
      await io.writeFile(output, svg);
    } catch (error) {
      io.stderr(`pele: ${output}: ${describeFileError(error)}\n`);
      return 1;
    }
    return 0;
  }
  io.stdout(svg);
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
