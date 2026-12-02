import type { CheckResult, FormattingTemplate, ValidationResult } from "@/types";
import { validateDocx } from "./parsers/docx-parser";
import { validatePdf } from "./parsers/pdf-parser";
import { calculateScore } from "./scoring/calculate-score";

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_BATCH_FILES = 20;

function extension(name: string): string {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

export async function checkFile(
  file: Pick<File, "name" | "size" | "arrayBuffer">,
  template: FormattingTemplate,
): Promise<CheckResult> {
  const started = performance.now();
  const ext = extension(file.name);
  if (!['docx', 'pdf'].includes(ext)) throw new Error("Only DOCX and PDF files are supported.");
  if (file.size > MAX_FILE_BYTES) throw new Error("The file exceeds the 25 MB limit.");
  if (file.size === 0) throw new Error("The file is empty.");
  const data = await file.arrayBuffer();
  let results: ValidationResult[];
  if (ext === "docx") results = await validateDocx(data, template);
  else results = await validatePdf(data, template);
  return {
    id: crypto.randomUUID(),
    filename: file.name,
    fileType: ext.toUpperCase() as "DOCX" | "PDF",
    templateId: template.id,
    templateName: template.name,
    templateVersion: template.version,
    checkedAt: new Date().toISOString(),
    processingTimeMs: Math.round(performance.now() - started),
    results,
    summary: calculateScore(results),
  };
}

export async function checkBatch(
  files: Array<Pick<File, "name" | "size" | "arrayBuffer">>,
  template: FormattingTemplate,
): Promise<CheckResult[]> {
  if (files.length > MAX_BATCH_FILES) throw new Error(`Select no more than ${MAX_BATCH_FILES} files per batch.`);
  return Promise.all(files.map(async (file) => {
    const started = performance.now();
    try {
      return await checkFile(file, template);
    } catch (error) {
      return {
        id: crypto.randomUUID(),
        filename: file.name,
        fileType: extension(file.name) === "pdf" ? "PDF" : "DOCX",
        templateId: template.id,
        templateName: template.name,
        templateVersion: template.version,
        checkedAt: new Date().toISOString(),
        processingTimeMs: Math.round(performance.now() - started),
        results: [],
        summary: calculateScore([]),
        error: error instanceof Error ? error.message : "The document could not be processed.",
      } satisfies CheckResult;
    }
  }));
}
