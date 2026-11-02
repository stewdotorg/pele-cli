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
  return { message: reasonOnly(error.message, snippet), position: { line, column, snippet } };
}

/**
 * Reduce a positioned pele message to its reason. pele embeds the snippet and a header such as
 * "Parse error on line N:" or "Lexical error on line N." in the message, in varying order;
 * the diagnostic prints the position and snippet itself, so both are removed here.
 */
function reasonOnly(message: string, snippet: string): string {
  const snippetLines = new Set(snippet.split("\n").map((l) => l.trimEnd()));
  const reason = message
    .split("\n")
    .filter((l) => !snippetLines.has(l.trimEnd()))
    .join("\n")
    .replace(/^\s*\w+ error on line \d+\s*[:.]?\s*/i, "")
    .trim();
  return reason || "Syntax error";
}
