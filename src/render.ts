import { render as peleRender } from "pele";

export type RenderResult =
  | { ok: true; svg: string }
  | { ok: false; message: string };

/** Render diagram source to SVG. Never throws; whatever pele throws becomes a failed result with its message. */
export function render(source: string): RenderResult {
  try {
    return { ok: true, svg: peleRender(source).svg };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}
