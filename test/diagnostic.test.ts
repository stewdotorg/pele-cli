import { expect, test } from "bun:test";
import { formatDiagnostic } from "../src/diagnostic.ts";

test("names the given input path, with or without a position", () => {
  const positioned = formatDiagnostic("diagrams/flow.mmd", {
    message: "Expecting 'ACTOR', got 'NEWLINE'",
    position: { line: 2, column: 7, snippet: "  A->>\n------^" },
  });
  const unpositioned = formatDiagnostic("flow.mmd", {
    message: "No diagram type detected for the given text.",
  });

  expect(positioned).toBe(
    "diagrams/flow.mmd:2:7: Expecting 'ACTOR', got 'NEWLINE'\n  A->>\n------^\n",
  );
  expect(unpositioned).toBe("flow.mmd: No diagram type detected for the given text.\n");
});
