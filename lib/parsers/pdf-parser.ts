import type { FormattingTemplate, ValidationResult } from "@/types";
import { closeTo, rule } from "./common";

interface PdfPageInspection {
  number: number;
  widthMm: number;
  heightMm: number;
  orientation: "portrait" | "landscape";
  textItems: number;
  fontFamilies: string[];
  inferredMargins: { top: number; bottom: number; left: number; right: number } | null;
}

const PT_TO_MM = 25.4 / 72;

export async function validatePdf(
  data: ArrayBuffer,
  template: FormattingTemplate,
): Promise<ValidationResult[]> {
  const bytes = new Uint8Array(data);
  const signature = new TextDecoder("ascii").decode(bytes.slice(0, 5));
  if (signature !== "%PDF-") throw new Error("The file signature is not a valid PDF document.");

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  const loadingTask = pdfjs.getDocument({ data: bytes });
  const document = await loadingTask.promise;
  const pages: PdfPageInspection[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const text = await page.getTextContent();
      const items = text.items.filter((item): item is typeof item & { str: string; transform: number[]; width: number; height: number; fontName: string } => "str" in item && Boolean(item.str.trim()));
      const styles = text.styles as Record<string, { fontFamily?: string }>;
      const fontFamilies = [...new Set(items.map((item) => styles[item.fontName]?.fontFamily).filter((value): value is string => Boolean(value)))];
      let inferredMargins: PdfPageInspection["inferredMargins"] = null;
      if (items.length) {
        const left = Math.min(...items.map((item) => item.transform[4]));
        const bottom = Math.min(...items.map((item) => item.transform[5]));
        const right = Math.max(...items.map((item) => item.transform[4] + item.width));
        const top = Math.max(...items.map((item) => item.transform[5] + item.height));
        inferredMargins = {
          left: left * PT_TO_MM,
          right: (viewport.width - right) * PT_TO_MM,
          bottom: bottom * PT_TO_MM,
          top: (viewport.height - top) * PT_TO_MM,
        };
      }
      pages.push({
        number: pageNumber,
        widthMm: viewport.width * PT_TO_MM,
        heightMm: viewport.height * PT_TO_MM,
        orientation: viewport.width > viewport.height ? "landscape" : "portrait",
        textItems: items.length,
        fontFamilies,
        inferredMargins,
      });
      page.cleanup();
    }
  } finally {
    await loadingTask.destroy();
  }

  const expectedWidth = template.page.orientation === "portrait" ? template.page.widthMm : template.page.heightMm;
  const expectedHeight = template.page.orientation === "portrait" ? template.page.heightMm : template.page.widthMm;
  const pageSizeFailures = pages.filter((page) => !closeTo(page.widthMm, expectedWidth, 1) || !closeTo(page.heightMm, expectedHeight, 1));
  const orientationFailures = pages.filter((page) => page.orientation !== template.page.orientation);
  const scanned = pages.every((page) => page.textItems === 0);
  const results: ValidationResult[] = [
    rule("page.size", "Paper size", "Page setup", `${expectedWidth} × ${expectedHeight} mm`, pages.map((page) => `Page ${page.number}: ${page.widthMm.toFixed(1)} × ${page.heightMm.toFixed(1)} mm`).join("; "), pageSizeFailures.length ? "FAILED" : "PASSED", "Export the PDF using the required paper size.", pageSizeFailures.length ? `Pages ${pageSizeFailures.map((page) => page.number).join(", ")}` : "All pages"),
    rule("page.orientation", "Page orientation", "Page setup", template.page.orientation, pages.map((page) => `Page ${page.number}: ${page.orientation}`).join("; "), orientationFailures.length ? "FAILED" : "PASSED", `Export every page in ${template.page.orientation} orientation.`, orientationFailures.length ? `Pages ${orientationFailures.map((page) => page.number).join(", ")}` : "All pages"),
  ];

  const inferredMarginText = pages.map((page) => page.inferredMargins
    ? `Page ${page.number}: T ${page.inferredMargins.top.toFixed(1)}, B ${page.inferredMargins.bottom.toFixed(1)}, L ${page.inferredMargins.left.toFixed(1)}, R ${page.inferredMargins.right.toFixed(1)} mm`
    : `Page ${page.number}: no positioned text`).join("; ");
  for (const [id, name, expected] of [
    ["margin.top", "Top margin", template.page.marginTopMm],
    ["margin.bottom", "Bottom margin", template.page.marginBottomMm],
    ["margin.left", "Left margin", template.page.marginLeftMm],
    ["margin.right", "Right margin", template.page.marginRightMm],
  ] as const) {
    results.push(rule(id, name, "Page setup", `${expected} mm`, inferredMarginText, "MANUAL_REVIEW", "Confirm margins in the editable source document.", "All pages", "PDF text bounds are affected by headers, footers, figures, and extraction order, so they are shown only as an inference."));
  }

  const fonts = [...new Set(pages.flatMap((page) => page.fontFamilies))];
  results.push(rule("body.font", "Body font family", "Typography", template.body.fontFamily, scanned ? "No extractable text (possible scanned PDF)" : fonts.length ? fonts.join(", ") : "Font names unavailable", "MANUAL_REVIEW", "Confirm the body font in the editable source document.", null, scanned ? "The PDF appears scanned or contains no extractable text." : "PDF font names may be subset, aliased, or omit semantic body/heading distinctions."));

  const manualRules: Array<[string, string, "Typography" | "Paragraphs" | "Headings" | "Structure", string]> = [
    ["body.fontSize", "Body font size", "Typography", `${template.body.fontSizePt} pt`],
    ["body.alignment", "Paragraph alignment", "Paragraphs", template.body.alignment],
    ["body.lineSpacing", "Line spacing", "Paragraphs", `${template.body.lineSpacing}×`],
    ["body.firstLineIndent", "First-line indentation", "Paragraphs", `${template.body.firstLineIndentMm} mm`],
    ["body.spacingBefore", "Paragraph spacing before", "Paragraphs", `${template.body.spacingBeforePt} pt`],
    ["body.spacingAfter", "Paragraph spacing after", "Paragraphs", `${template.body.spacingAfterPt} pt`],
    ["heading.formatting", "Heading formatting", "Headings", "Template heading rules"],
    ["required.sections", "Required manuscript sections", "Structure", template.requiredSections.join(", ")],
  ];
  for (const [id, name, category, expected] of manualRules) {
    results.push(rule(id, name, category, expected, scanned ? "No extractable text" : "Not reliably recoverable from PDF structure", "MANUAL_REVIEW", "Inspect this requirement in the editable DOCX source.", null, "PDF is a fixed-layout output format and does not preserve all semantic formatting properties reliably."));
  }
  return results;
}
