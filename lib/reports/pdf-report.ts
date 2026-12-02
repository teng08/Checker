import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type { CheckResult } from "@/types";

function scoreLabel(result: CheckResult): string {
  return result.summary.score === null ? "Not assessable" : `${result.summary.score}%`;
}

function safeFilename(value: string): string {
  return value.replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]+/gi, "-").replace(/^-|-$/g, "") || "document";
}

export function downloadReport(result: CheckResult): void {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.text("Checker", 14, 18);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.setTextColor(90);
  pdf.text("Formatting compliance report", 14, 24);
  pdf.setTextColor(0);
  const details = [
    ["Document", result.filename],
    ["Checked", new Date(result.checkedAt).toLocaleString()],
    ["Template", `${result.templateName} · v${result.templateVersion}`],
    ["Processing time", `${result.processingTimeMs} ms`],
    ["Compliance score", scoreLabel(result)],
    ["Verification coverage", `${result.summary.coverage}%`],
    ["Results", `${result.summary.passed} passed · ${result.summary.failed} failed · ${result.summary.manualReview} manual review`],
  ];
  autoTable(pdf, { startY: 31, body: details, theme: "plain", styles: { fontSize: 9, cellPadding: 1.5 }, columnStyles: { 0: { fontStyle: "bold", cellWidth: 38 } } });
  autoTable(pdf, {
    startY: (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5,
    head: [["Requirement", "Expected", "Detected", "Status", "Correction"]],
    body: result.results.map((item) => [item.ruleName, item.expectedValue, item.detectedValue, item.status.replace("_", " "), item.recommendedCorrection]),
    styles: { fontSize: 7, cellPadding: 1.5, overflow: "linebreak" },
    headStyles: { fillColor: [24, 24, 27] },
    columnStyles: { 0: { cellWidth: 32 }, 1: { cellWidth: 27 }, 2: { cellWidth: 43 }, 3: { cellWidth: 24 }, 4: { cellWidth: 46 } },
    didDrawPage: (data) => {
      pdf.setFontSize(7);
      pdf.setTextColor(120);
      pdf.text(`Checker · ${result.filename} · Page ${data.pageNumber}`, 14, 290);
    },
  });
  pdf.save(`${safeFilename(result.filename)}-checker-report.pdf`);
}

export function downloadBatchSummary(results: CheckResult[]): void {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.text("Checker · Batch summary", 14, 18);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.text(`Generated ${new Date().toLocaleString()} · ${results.length} documents`, 14, 24);
  autoTable(pdf, {
    startY: 31,
    head: [["Filename", "Score", "Coverage", "Passed", "Failed", "Manual review", "Status"]],
    body: results.map((result) => [result.filename, result.error ? "—" : scoreLabel(result), result.error ? "—" : `${result.summary.coverage}%`, result.summary.passed, result.summary.failed, result.summary.manualReview, result.error ? `Error: ${result.error}` : result.summary.failed ? "Needs correction" : result.summary.manualReview ? "Review needed" : "Compliant"]),
    styles: { fontSize: 8, cellPadding: 2, overflow: "linebreak" },
    headStyles: { fillColor: [24, 24, 27] },
  });
  pdf.save("checker-batch-summary.pdf");
}
