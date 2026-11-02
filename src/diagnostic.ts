/** A render failure. `message` is the reason alone, with no location; `snippet` may span several lines and is printed verbatim. */
export interface Diagnostic {
  message: string;
  position?: { line: number; column: number; snippet: string };
}

/** Format as `inputName: message`, or `inputName:line:column: message` followed by the snippet. Always ends with a newline. */
export function formatDiagnostic(inputName: string, diagnostic: Diagnostic): string {
  const { message, position } = diagnostic;
  if (!position) return `${inputName}: ${message}\n`;
  return `${inputName}:${position.line}:${position.column}: ${message}\n${position.snippet}\n`;
}
