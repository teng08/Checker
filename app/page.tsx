"use client";

import { useEffect, useState } from "react";
import { ArrowRight, LoaderCircle, ShieldCheck } from "lucide-react";
import type { CheckResult, FormattingTemplate } from "@/types";
import { checkBatch } from "@/lib/checker";
import { loadTemplates } from "@/lib/templates/storage";
import { FileUpload } from "@/components/file-upload";
import { ResultsView } from "@/components/results-view";

export default function Home() {
  const [files, setFiles] = useState<File[]>([]);
  const [templates, setTemplates] = useState<FormattingTemplate[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [checking, setChecking] = useState(false);
  const [results, setResults] = useState<CheckResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const values = loadTemplates();
    // Browser-only localStorage is intentionally hydrated after the server render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTemplates(values);
    setTemplateId(values[0]?.id ?? "");
  }, []);

  const runCheck = async () => {
    const template = templates.find((item) => item.id === templateId);
    if (!files.length || !template) return;
    setChecking(true); setError(null);
    try { setResults(await checkBatch(files, template)); }
    catch (problem) { setError(problem instanceof Error ? problem.message : "Checking failed."); }
    finally { setChecking(false); }
  };

  if (results) return <ResultsView results={results} onReset={() => { setResults(null); setFiles([]); setError(null); }} />;

  return (
    <main className="mx-auto max-w-3xl px-5 py-16 sm:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <div className="mx-auto mb-5 flex size-10 items-center justify-center rounded-lg border border-zinc-200"><ShieldCheck size={20} /></div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Check your manuscript.</h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-zinc-600">Automatically check your academic paper against configurable formatting requirements.</p>
      </div>
      <div className="mt-10 rounded-xl border border-zinc-200 p-5 sm:p-7">
        <label htmlFor="template" className="mb-2 block text-sm font-medium">Formatting template</label>
        <select id="template" value={templateId} disabled={checking} onChange={(event) => setTemplateId(event.target.value)} className="focus-ring mb-5 w-full rounded-md border border-zinc-300 bg-white px-3 py-2.5 text-sm">
          {templates.map((template) => <option key={template.id} value={template.id}>{template.name}{template.isDemo ? " — demo only" : ""}</option>)}
        </select>
        {templates.find((item) => item.id === templateId)?.isDemo && <p className="-mt-3 mb-5 rounded-md bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900"><strong>Demonstration data.</strong> These are not official university rules. Customize them under Formatting Rules before institutional use.</p>}
        <FileUpload files={files} onChange={setFiles} disabled={checking} />
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
        <button onClick={runCheck} disabled={!files.length || !templateId || checking} className="focus-ring mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800">
          {checking ? <><LoaderCircle className="animate-spin" size={16} /> Checking {files.length} {files.length === 1 ? "document" : "documents"}…</> : <>Check formatting <ArrowRight size={16} /></>}
        </button>
      </div>
      <div className="mt-5 flex items-center justify-center gap-2 text-xs text-zinc-500"><ShieldCheck size={14} /><span>Documents stay in your browser and are not uploaded or stored.</span></div>
    </main>
  );
}
