"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import { Download, Save, Trash2, Upload } from "lucide-react";
import type { FormattingTemplate } from "@/types";
import { demoTemplate } from "@/lib/templates/default-template";
import { deleteTemplate, importTemplate, loadTemplates, saveTemplate } from "@/lib/templates/storage";

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export default function RulesPage() {
  const [templates, setTemplates] = useState<FormattingTemplate[]>([]);
  const [draft, setDraft] = useState<FormattingTemplate>(() => clone(demoTemplate));
  const [message, setMessage] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const refresh = () => setTemplates(loadTemplates());
  useEffect(() => {
    // Browser-only localStorage is intentionally hydrated after the server render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, []);

  const select = (id: string) => {
    const selected = templates.find((item) => item.id === id);
    if (selected) { setDraft(clone(selected)); setMessage(null); }
  };
  const setPage = (key: keyof FormattingTemplate["page"], value: string | number) => setDraft((current) => ({ ...current, page: { ...current.page, [key]: value } }));
  const setBody = (key: keyof FormattingTemplate["body"], value: string | number) => setDraft((current) => ({ ...current, body: { ...current.body, [key]: value } }));
  const save = () => {
    const prepared = { ...draft, id: draft.isDemo ? `custom-${Date.now()}` : draft.id, name: draft.isDemo ? `Custom ${draft.name.replace("Demo ", "")}` : draft.name, isDemo: false };
    saveTemplate(prepared); setDraft(prepared); refresh(); setMessage("Template saved locally in this browser.");
  };
  const remove = () => { if (draft.isDemo) return; deleteTemplate(draft.id); setDraft(clone(demoTemplate)); refresh(); setMessage("Template deleted."); };
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" });
    const anchor = document.createElement("a"); anchor.href = URL.createObjectURL(blob); anchor.download = `${draft.id}.json`; anchor.click(); URL.revokeObjectURL(anchor.href);
  };
  const loadJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; if (!file) return;
    try { const imported = importTemplate(await file.text()); saveTemplate(imported); setDraft(imported); refresh(); setMessage("Template imported and saved locally."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Invalid template file."); }
    event.target.value = "";
  };

  return (
    <main className="mx-auto max-w-5xl px-5 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight">Formatting Rules</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">Create local JSON templates without changing source code. Replace every demo value with rules from your university’s official handbook.</p></div><div className="flex gap-2"><input ref={input} type="file" accept="application/json,.json" onChange={loadJson} className="sr-only" /><button onClick={() => input.current?.click()} className="focus-ring inline-flex items-center gap-2 rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50"><Upload size={15} /> Import JSON</button><button onClick={exportJson} className="focus-ring inline-flex items-center gap-2 rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium hover:bg-zinc-50"><Download size={15} /> Export JSON</button></div></div>
      <div className="mt-8 grid gap-8 md:grid-cols-[220px_1fr]">
        <aside><p className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">Templates</p><div className="space-y-1">{templates.map((template) => <button key={template.id} onClick={() => select(template.id)} className={`focus-ring w-full rounded-md px-3 py-2 text-left text-sm ${draft.id === template.id ? "bg-zinc-950 text-white" : "hover:bg-zinc-100"}`}>{template.name}<span className={`mt-0.5 block text-xs ${draft.id === template.id ? "text-zinc-300" : "text-zinc-500"}`}>v{template.version}{template.isDemo ? " · demo" : ""}</span></button>)}</div></aside>
        <div className="space-y-8">
          {draft.isDemo && <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><strong>Demonstration template.</strong> Saving creates an editable custom copy. No value is presented as an official university requirement.</div>}
          <Section title="Template details"><div className="grid gap-4 sm:grid-cols-2"><Field label="Name"><input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="input" /></Field><Field label="Version"><input value={draft.version} onChange={(e) => setDraft({ ...draft, version: e.target.value })} className="input" /></Field></div><Field label="Description"><textarea rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="input resize-y" /></Field></Section>
          <Section title="Page setup"><div className="grid gap-4 sm:grid-cols-3"><NumberField label="Width (mm)" value={draft.page.widthMm} onChange={(v) => setPage("widthMm", v)} /><NumberField label="Height (mm)" value={draft.page.heightMm} onChange={(v) => setPage("heightMm", v)} /><Field label="Orientation"><select value={draft.page.orientation} onChange={(e) => setPage("orientation", e.target.value)} className="input"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></Field><NumberField label="Top margin (mm)" value={draft.page.marginTopMm} onChange={(v) => setPage("marginTopMm", v)} /><NumberField label="Bottom margin (mm)" value={draft.page.marginBottomMm} onChange={(v) => setPage("marginBottomMm", v)} /><NumberField label="Left margin (mm)" value={draft.page.marginLeftMm} onChange={(v) => setPage("marginLeftMm", v)} /><NumberField label="Right margin (mm)" value={draft.page.marginRightMm} onChange={(v) => setPage("marginRightMm", v)} /></div></Section>
          <Section title="Body paragraphs"><div className="grid gap-4 sm:grid-cols-3"><Field label="Font family"><input value={draft.body.fontFamily} onChange={(e) => setBody("fontFamily", e.target.value)} className="input" /></Field><NumberField label="Font size (pt)" value={draft.body.fontSizePt} onChange={(v) => setBody("fontSizePt", v)} /><NumberField label="Line spacing (×)" value={draft.body.lineSpacing} step="0.1" onChange={(v) => setBody("lineSpacing", v)} /><Field label="Alignment"><select value={draft.body.alignment} onChange={(e) => setBody("alignment", e.target.value)} className="input"><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option><option value="both">Justified</option></select></Field><NumberField label="First-line indent (mm)" value={draft.body.firstLineIndentMm} onChange={(v) => setBody("firstLineIndentMm", v)} /><NumberField label="Spacing before (pt)" value={draft.body.spacingBeforePt} onChange={(v) => setBody("spacingBeforePt", v)} /><NumberField label="Spacing after (pt)" value={draft.body.spacingAfterPt} onChange={(v) => setBody("spacingAfterPt", v)} /></div></Section>
          <Section title="Heading formatting"><div className="space-y-4">{draft.headings.map((heading, index) => <div key={heading.level} className="grid gap-3 rounded-md border border-zinc-200 p-3 sm:grid-cols-5"><NumberField label="Level" value={heading.level} onChange={(v) => setDraft({ ...draft, headings: draft.headings.map((item, i) => i === index ? { ...item, level: v } : item) })} /><Field label="Font"><input value={heading.fontFamily} onChange={(e) => setDraft({ ...draft, headings: draft.headings.map((item, i) => i === index ? { ...item, fontFamily: e.target.value } : item) })} className="input" /></Field><NumberField label="Size (pt)" value={heading.fontSizePt} onChange={(v) => setDraft({ ...draft, headings: draft.headings.map((item, i) => i === index ? { ...item, fontSizePt: v } : item) })} /><Field label="Alignment"><select value={heading.alignment} onChange={(e) => setDraft({ ...draft, headings: draft.headings.map((item, i) => i === index ? { ...item, alignment: e.target.value as typeof item.alignment } : item) })} className="input"><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option><option value="both">Justified</option></select></Field><Field label="Weight"><select value={heading.bold ? "bold" : "regular"} onChange={(e) => setDraft({ ...draft, headings: draft.headings.map((item, i) => i === index ? { ...item, bold: e.target.value === "bold" } : item) })} className="input"><option value="bold">Bold</option><option value="regular">Regular</option></select></Field></div>)}</div></Section>
          <Section title="Required manuscript sections"><Field label="One section per line"><textarea rows={7} value={draft.requiredSections.join("\n")} onChange={(e) => setDraft({ ...draft, requiredSections: e.target.value.split("\n").map((item) => item.trim()).filter(Boolean) })} className="input resize-y" /></Field></Section>
          {message && <p role="status" className="text-sm text-zinc-700">{message}</p>}
          <div className="flex items-center justify-between border-t border-zinc-200 pt-5"><button disabled={draft.isDemo} onClick={remove} className="focus-ring inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:hidden"><Trash2 size={15} /> Delete</button><button onClick={save} className="focus-ring ml-auto inline-flex items-center gap-2 rounded-md bg-zinc-950 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"><Save size={15} /> {draft.isDemo ? "Save custom copy" : "Save template"}</button></div>
        </div>
      </div>
      <style jsx>{`.input{width:100%;border:1px solid #d4d4d8;border-radius:.375rem;background:white;padding:.55rem .7rem;font-size:.875rem;outline:none}.input:focus{border-color:#18181b;box-shadow:0 0 0 1px #18181b}`}</style>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) { return <section><h2 className="mb-4 border-b border-zinc-200 pb-2 text-sm font-semibold">{title}</h2><div className="space-y-4">{children}</div></section>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="block"><span className="mb-1.5 block text-xs font-medium text-zinc-600">{label}</span>{children}</label>; }
function NumberField({ label, value, onChange, step = "0.1" }: { label: string; value: number; onChange: (value: number) => void; step?: string }) { return <Field label={label}><input type="number" step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="input" /></Field>; }
