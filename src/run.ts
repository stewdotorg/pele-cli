import { version } from "../package.json";
import { parse, usage } from "./args.ts";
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
 * Exits 0 on success, 1 when the diagram fails to render, and 2 on a usage error.
 * `--help` and `--version` print and exit before standard input is read.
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

  const source = await io.readStdin();
  const result = render(source);
  if (!result.ok) {
    io.stderr(`${result.message}\n`);
    return 1;
  }
  const { theme } = args.options;
  // With no theme, pele's SVG must pass through byte-for-byte (ADR 0005).
  io.stdout(theme ? applyTheme(result.svg, theme) : result.svg);
  return 0;
}
