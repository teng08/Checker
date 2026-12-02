import type { FormattingTemplate } from "@/types";

/** Demonstration data only. It is not an official university standard. */
export const demoTemplate: FormattingTemplate = {
  id: "demo-academic-a4",
  name: "Demo Academic Manuscript (A4)",
  version: "1.0.0",
  description:
    "Demonstration values only. Replace every value with your university's official thesis rules before institutional use.",
  isDemo: true,
  page: {
    widthMm: 210,
    heightMm: 297,
    orientation: "portrait",
    marginTopMm: 25.4,
    marginBottomMm: 25.4,
    marginLeftMm: 38.1,
    marginRightMm: 25.4,
  },
  body: {
    fontFamily: "Times New Roman",
    fontSizePt: 12,
    lineSpacing: 2,
    alignment: "both",
    firstLineIndentMm: 12.7,
    spacingBeforePt: 0,
    spacingAfterPt: 0,
  },
  headings: [
    {
      level: 1,
      fontFamily: "Times New Roman",
      fontSizePt: 14,
      bold: true,
      alignment: "center",
    },
    {
      level: 2,
      fontFamily: "Times New Roman",
      fontSizePt: 12,
      bold: true,
      alignment: "left",
    },
  ],
  requiredSections: [
    "Introduction",
    "Review of Related Literature",
    "Methodology",
    "Results and Discussion",
    "Conclusion",
    "References",
  ],
};

export function assertTemplate(value: unknown): asserts value is FormattingTemplate {
  if (!value || typeof value !== "object") throw new Error("Template must be a JSON object.");
  const candidate = value as Partial<FormattingTemplate>;
  if (!candidate.id || !candidate.name || !candidate.version) {
    throw new Error("Template id, name, and version are required.");
  }
  if (!candidate.page || !candidate.body || !Array.isArray(candidate.headings)) {
    throw new Error("Template page, body, and headings settings are required.");
  }
  if (!Array.isArray(candidate.requiredSections)) {
    throw new Error("requiredSections must be an array.");
  }
}
