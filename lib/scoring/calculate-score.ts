import type { ScoreSummary, ValidationResult } from "@/types";

export function calculateScore(results: ValidationResult[]): ScoreSummary {
  const passed = results.filter((item) => item.status === "PASSED").length;
  const failed = results.filter((item) => item.status === "FAILED").length;
  const manualReview = results.filter((item) => item.status === "MANUAL_REVIEW").length;
  const notApplicable = results.filter((item) => item.status === "NOT_APPLICABLE").length;
  const verified = passed + failed;
  const totalApplicable = verified + manualReview;

  return {
    score: verified === 0 ? null : Math.round((passed / verified) * 100),
    coverage: totalApplicable === 0 ? 0 : Math.round((verified / totalApplicable) * 100),
    passed,
    failed,
    manualReview,
    notApplicable,
    verified,
    totalApplicable,
  };
}
