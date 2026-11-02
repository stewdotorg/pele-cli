import { parse } from "./args.ts";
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
 * Run the CLI and resolve to its exit code: 0 on success, 1 when pele can't render the
 * diagram, 2 when the arguments are invalid. Touches the process only through `io`.
 *
 * `argv` holds only the user's arguments, without the runtime and script paths.
 */
export async function run(argv: string[], io: IO): Promise<number> {
  const args = parse(argv);
  if (!args.ok) {
    io.stderr(`pele: ${args.message}\n`);
    return 2;
  }
  const { theme } = args.options;
  const source = await io.readStdin();
  const result = render(source);
  if (!result.ok) {
    io.stderr(`${result.message}\n`);
    return 1;
  }
  // With no theme, pele's SVG must pass through byte-for-byte (ADR 0005).
  io.stdout(theme ? applyTheme(result.svg, theme) : result.svg);
  return 0;
}
