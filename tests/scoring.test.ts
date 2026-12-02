import { describe, expect, it } from "vitest";
import { calculateScore } from "@/lib/scoring/calculate-score";
import type { ValidationResult, ValidationStatus } from "@/types";

const item = (status: ValidationStatus): ValidationResult => ({ ruleId: crypto.randomUUID(), ruleName: "Rule", category: "Page setup", expectedValue: "A", detectedValue: "A", status, documentLocation: null, recommendedCorrection: "", inspectionLimitations: null });

describe("compliance scoring", () => {
  it("excludes manual review and not-applicable checks from the score", () => {
    const summary = calculateScore([item("PASSED"), item("FAILED"), item("MANUAL_REVIEW"), item("NOT_APPLICABLE")]);
    expect(summary.score).toBe(50);
    expect(summary.coverage).toBe(67);
  });

  it("reports not assessable when no check is verified", () => {
    expect(calculateScore([item("MANUAL_REVIEW")]).score).toBeNull();
  });
});
