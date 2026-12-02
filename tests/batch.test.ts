import { describe, expect, it } from "vitest";
import { checkBatch } from "@/lib/checker";
import { demoTemplate } from "@/lib/templates/default-template";
import { buildDocx, fileLike } from "./fixtures/docx-factory";

describe("batch checking", () => {
  it("isolates a corrupt document from valid documents", async () => {
    const valid = await buildDocx();
    const corrupt = new TextEncoder().encode("broken").buffer;
    const results = await checkBatch([fileLike("valid.docx", valid), fileLike("broken.docx", corrupt)], demoTemplate);
    expect(results).toHaveLength(2);
    expect(results[0].error).toBeUndefined();
    expect(results[1].error).toMatch(/signature/i);
  });
});
