import type { RuleCategory, ValidationResult, ValidationStatus } from "@/types";

export const TWIPS_PER_MM = 1440 / 25.4;

export function twipsToMm(value?: string | number): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed / TWIPS_PER_MM : null;
}

export function halfPointsToPt(value?: string | number): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed / 2 : null;
}

export function closeTo(actual: number | null, expected: number, tolerance = 0.6): boolean {
  return actual !== null && Math.abs(actual - expected) <= tolerance;
}

export function rule(
  ruleId: string,
  ruleName: string,
  category: RuleCategory,
  expectedValue: string,
  detectedValue: string,
  status: ValidationStatus,
  recommendedCorrection: string,
  documentLocation: string | null = null,
  inspectionLimitations: string | null = null,
): ValidationResult {
  return {
    ruleId,
    ruleName,
    category,
    expectedValue,
    detectedValue,
    status,
    documentLocation,
    recommendedCorrection,
    inspectionLimitations,
  };
}

export function normalizeFont(value: string): string {
  return value.replace(/^\+mn-|^\+mj-/i, "").trim().toLowerCase();
}

export function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
