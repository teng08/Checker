export type ValidationStatus =
  | "PASSED"
  | "FAILED"
  | "MANUAL_REVIEW"
  | "NOT_APPLICABLE";

export type RuleCategory =
  | "Page setup"
  | "Typography"
  | "Paragraphs"
  | "Headings"
  | "Structure";

export interface ValidationResult {
  ruleId: string;
  ruleName: string;
  category: RuleCategory;
  expectedValue: string;
  detectedValue: string;
  status: ValidationStatus;
  documentLocation: string | null;
  recommendedCorrection: string;
  inspectionLimitations: string | null;
}

export interface HeadingRule {
  level: number;
  fontFamily: string;
  fontSizePt: number;
  bold: boolean;
  alignment: ParagraphAlignment;
}

export type ParagraphAlignment = "left" | "center" | "right" | "both";

export interface FormattingTemplate {
  id: string;
  name: string;
  version: string;
  description: string;
  isDemo: boolean;
  page: {
    widthMm: number;
    heightMm: number;
    orientation: "portrait" | "landscape";
    marginTopMm: number;
    marginBottomMm: number;
    marginLeftMm: number;
    marginRightMm: number;
  };
  body: {
    fontFamily: string;
    fontSizePt: number;
    lineSpacing: number;
    alignment: ParagraphAlignment;
    firstLineIndentMm: number;
    spacingBeforePt: number;
    spacingAfterPt: number;
  };
  headings: HeadingRule[];
  requiredSections: string[];
}

export interface ScoreSummary {
  score: number | null;
  coverage: number;
  passed: number;
  failed: number;
  manualReview: number;
  notApplicable: number;
  verified: number;
  totalApplicable: number;
}

export interface CheckResult {
  id: string;
  filename: string;
  fileType: "DOCX" | "PDF";
  templateId: string;
  templateName: string;
  templateVersion: string;
  checkedAt: string;
  processingTimeMs: number;
  results: ValidationResult[];
  summary: ScoreSummary;
  error?: string;
}
