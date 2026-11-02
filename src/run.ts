import { parseOptions } from "./args.ts";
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
 */
export async function run(argv: string[], io: IO): Promise<number> {
  const args = parseOptions(argv);
  if (!args.ok) {
    io.stderr(`${args.message}\n`);
    return 2;
  }
  const { output } = args.options;
  const source = await io.readStdin();
  const result = render(source);
  if (!result.ok) {
    io.stderr(`${result.message}\n`);
    return 1;
  }
  if (output !== undefined) {
    try {
      await io.writeFile(output, result.svg);
    } catch (error) {
      io.stderr(`${(error as Error).message}\n`);
      return 1;
    }
    return 0;
  }
  io.stdout(result.svg);
  return 0;
}
