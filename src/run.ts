import { parse, usage } from "./args.ts";
import { formatDiagnostic } from "./diagnostic.ts";
import { render } from "./render.ts";
import { resolveStyling } from "./styling.ts";
import { resolveStatic } from "./static.ts";
import { applyPalette, paintBackground } from "./theme.ts";
import { version } from "../package.json";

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
 * Exits 0 on success, 1 when a file can't be read, the CSS file is rejected or the diagram can't be
 * rendered, and 2 on a usage error.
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

  const { input, output, theme, mode, css } = args.options;
  let cssText: string | undefined;
  if (css !== undefined) {
    try {
      cssText = await io.readFile(css);
    } catch (error) {
      io.stderr(`pele: ${css}: ${describeFileError(error)}\n`);
      return 1;
    }
  }
  const styling = resolveStyling({ mode, theme, css: cssText });
  if (!styling.ok) {
    io.stderr(formatDiagnostic(css!, styling.diagnostic));
    return 1;
  }
  for (const warning of styling.warnings) io.stderr(formatDiagnostic(css!, warning));
  let source: string;
  try {
    source = input === undefined ? await io.readStdin() : await io.readFile(input);
  } catch (error) {
    io.stderr(`pele: ${input ?? "<stdin>"}: ${describeFileError(error)}\n`);
    return 1;
  }
  const result = render(source);
  if (!result.ok) {
    io.stderr(formatDiagnostic(input ?? "<stdin>", result.diagnostic));
    return 1;
  }
  const { variables } = styling.styling;
  let svg: string;
  if (styling.styling.mode === "static") {
    // The background's fill is a var(), so it's painted before resolving.
    const resolved = resolveStatic(paintBackground(result.svg), variables);
    if (!resolved.ok) {
      io.stderr(`pele: ${resolved.message}\n`);
      return 1;
    }
    svg = resolved.svg;
  } else {
    // With no palette, pele's SVG must pass through byte-for-byte (ADR 0005).
    svg = variables.size ? applyPalette(result.svg, variables) : result.svg;
  }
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
  EPERM: "Operation not permitted",
  EISDIR: "Is a directory",
  ENOTDIR: "Not a directory",
  EEXIST: "File exists",
  EROFS: "Read-only file system",
  ENOSPC: "No space left on device",
  EDQUOT: "Disk quota exceeded",
  EMFILE: "Too many open files",
  ENAMETOOLONG: "File name too long",
  ELOOP: "Too many levels of symbolic links",
  EBUSY: "Resource busy",
  EXDEV: "Cross-device link",
  EIO: "Input/output error",
};

/**
 * Describe a file error with the `strerror` text Unix tools print. For unlisted codes, use the
 * reason from the error's message, dropping the code, system call and path that Bun adds.
 */
function describeFileError(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code === "string" && code in fileErrorMessages) return fileErrorMessages[code]!;
  const message = error instanceof Error ? error.message : String(error);
  const reason = /^[A-Z0-9]+: (.+?)(?:, \w+ '.*')?$/s.exec(message)?.[1] ?? message;
  return reason.charAt(0).toUpperCase() + reason.slice(1);
}
