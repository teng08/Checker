"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, RotateCcw, XCircle } from "lucide-react";
import type { CheckResult, ValidationStatus } from "@/types";
import { downloadBatchSummary, downloadReport } from "@/lib/reports/pdf-report";

const filters: Array<{ label: string; value: "ALL" | ValidationStatus }> = [
  { label: "All", value: "ALL" },
  { label: "Passed", value: "PASSED" },
  { label: "Failed", value: "FAILED" },
  { label: "Manual review", value: "MANUAL_REVIEW" },
];

function StatusBadge({ status }: { status: ValidationStatus }) {
  const styles = status === "PASSED" ? "bg-emerald-50 text-emerald-700" : status === "FAILED" ? "bg-red-50 text-red-700" : status === "MANUAL_REVIEW" ? "bg-amber-50 text-amber-800" : "bg-zinc-100 text-zinc-600";
  return <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${styles}`}>{status.replace("_", " ")}</span>;
}

export function ResultsView({ results, onReset }: { results: CheckResult[]; onReset: () => void }) {
  const [selectedId, setSelectedId] = useState(results.find((item) => !item.error)?.id ?? results[0]?.id);
  const [filter, setFilter] = useState<"ALL" | ValidationStatus>("ALL");
  const selected = results.find((item) => item.id === selectedId);
  const checks = useMemo(() => selected?.results.filter((item) => filter === "ALL" || item.status === filter) ?? [], [selected, filter]);

  return (
    <section className="mx-auto max-w-6xl px-5 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm text-zinc-500">Checking results</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">{results.length === 1 ? results[0].filename : `${results.length} documents checked`}</h1></div>
        <div className="flex gap-2">
          {results.length > 1 && <button onClick={() => downloadBatchSummary(results)} className="focus-ring inline-flex items-center gap-2 rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50"><Download size={15} /> Batch summary</button>}
          <button onClick={onReset} className="focus-ring inline-flex items-center gap-2 rounded-md bg-zinc-950 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800"><RotateCcw size={15} /> Check another file</button>
        </div>
      </div>

      {results.length > 1 && (
        <div className="mt-8 overflow-x-auto rounded-lg border border-zinc-200">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500"><tr>{["Filename", "Score", "Coverage", "Passed", "Failed", "Manual", "Status", ""].map((label) => <th className="px-3 py-2.5 font-medium" key={label}>{label}</th>)}</tr></thead>
            <tbody className="divide-y divide-zinc-200">{results.map((result) => <tr key={result.id} className={selectedId === result.id ? "bg-zinc-50" : ""}><td className="max-w-56 truncate px-3 py-3 font-medium">{result.filename}</td><td className="px-3 py-3">{result.error ? "—" : result.summary.score === null ? "N/A" : `${result.summary.score}%`}</td><td className="px-3 py-3">{result.error ? "—" : `${result.summary.coverage}%`}</td><td className="px-3 py-3 text-emerald-700">{result.summary.passed}</td><td className="px-3 py-3 text-red-700">{result.summary.failed}</td><td className="px-3 py-3 text-amber-800">{result.summary.manualReview}</td><td className="max-w-48 px-3 py-3 text-xs">{result.error ?? (result.summary.failed ? "Needs correction" : result.summary.manualReview ? "Review needed" : "Compliant")}</td><td className="px-3 py-3"><button disabled={Boolean(result.error)} onClick={() => { setSelectedId(result.id); setFilter("ALL"); }} className="focus-ring rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs font-medium hover:bg-white">View results</button></td></tr>)}</tbody>
          </table>
        </div>
      )}

      {selected?.error && <div className="mt-8 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"><strong>Could not process {selected.filename}.</strong> {selected.error}</div>}
      {selected && !selected.error && (
        <>
          <div className="mt-8 grid gap-px overflow-hidden rounded-lg border border-zinc-200 bg-zinc-200 sm:grid-cols-5">
            <Summary label="Compliance" value={selected.summary.score === null ? "Not assessable" : `${selected.summary.score}%`} />
            <Summary label="Coverage" value={`${selected.summary.coverage}%`} />
            <Summary label="Passed" value={String(selected.summary.passed)} tone="green" />
            <Summary label="Failed" value={String(selected.summary.failed)} tone="red" />
            <Summary label="Manual review" value={String(selected.summary.manualReview)} tone="amber" />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500"><p>{selected.templateName} · v{selected.templateVersion} · {selected.processingTimeMs} ms</p><button onClick={() => downloadReport(selected)} className="focus-ring inline-flex items-center gap-2 rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-50"><Download size={15} /> Download report</button></div>
          <div className="mt-8 flex gap-1 border-b border-zinc-200 pb-2">{filters.map((item) => <button key={item.value} onClick={() => setFilter(item.value)} className={`focus-ring rounded-md px-3 py-1.5 text-sm ${filter === item.value ? "bg-zinc-950 text-white" : "text-zinc-600 hover:bg-zinc-100"}`}>{item.label}</button>)}</div>
          <div className="divide-y divide-zinc-200">{checks.map((item) => <article key={item.ruleId} className="grid gap-3 py-5 md:grid-cols-[1.1fr_1fr_1fr_auto]"><div><div className="flex items-center gap-2">{item.status === "PASSED" ? <CheckCircle2 size={16} className="text-emerald-600" /> : item.status === "FAILED" ? <XCircle size={16} className="text-red-600" /> : <AlertTriangle size={16} className="text-amber-600" />}<h2 className="text-sm font-semibold">{item.ruleName}</h2></div><p className="mt-1 pl-6 text-xs text-zinc-500">{item.category}{item.documentLocation ? ` · ${item.documentLocation}` : ""}</p></div><div><p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">Expected</p><p className="mt-1 text-sm">{item.expectedValue}</p></div><div><p className="text-[11px] font-medium uppercase tracking-wide text-zinc-500">Detected</p><p className="mt-1 text-sm text-zinc-700">{item.detectedValue}</p><p className="mt-2 text-xs text-zinc-500">{item.recommendedCorrection}</p>{item.inspectionLimitations && <p className="mt-1 text-xs text-amber-800">Limit: {item.inspectionLimitations}</p>}</div><div><StatusBadge status={item.status} /></div></article>)}</div>
        </>
      )}
    </section>
  );
}

function Summary({ label, value, tone }: { label: string; value: string; tone?: "green" | "red" | "amber" }) {
  const color = tone === "green" ? "text-emerald-700" : tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-800" : "text-zinc-950";
  return <div className="bg-white p-4"><p className="text-xs text-zinc-500">{label}</p><p className={`mt-1 text-xl font-semibold ${color}`}>{value}</p></div>;
}
