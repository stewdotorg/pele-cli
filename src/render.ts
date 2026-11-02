import { PeleError, render as peleRender } from "pele";
import type { Diagnostic } from "./diagnostic.ts";

export type RenderResult =
  | { ok: true; svg: string }
  | { ok: false; diagnostic: Diagnostic };

/** Render diagram source to SVG. Never throws; whatever pele throws becomes a failed result with a diagnostic. */
export function render(source: string): RenderResult {
  try {
    return { ok: true, svg: peleRender(source).svg };
  } catch (error) {
    return { ok: false, diagnostic: toDiagnostic(error) };
  }
}

function toDiagnostic(error: unknown): Diagnostic {
  if (!(error instanceof Error)) return { message: String(error) };
  // A PeleError with line 0 has no position.
  if (!(error instanceof PeleError) || error.line < 1) return { message: error.message };
  const { line, column, snippet } = error;
  // pele's message for a syntax error is "Parse error on line N:\n", the snippet, then the reason; keep only the reason.
  const embedded = `\n${snippet}\n`;
  const at = error.message.indexOf(embedded);
  const message = at === -1 ? error.message : error.message.slice(at + embedded.length);
  return { message, position: { line, column, snippet } };
}
