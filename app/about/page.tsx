import { FileCheck2, LockKeyhole, SlidersHorizontal } from "lucide-react";

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-16">
      <p className="text-sm text-zinc-500">Less checking. More researching.</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Explainable formatting checks, without uploading your manuscript.</h1>
      <p className="mt-5 text-base leading-7 text-zinc-600">Checker is a deterministic, rule-based MVP for inspecting academic manuscripts. It reads DOCX structure directly, performs deliberately limited PDF checks, and shows exactly what was verified, failed, or left for manual review.</p>
      <div className="mt-12 grid gap-8 sm:grid-cols-3">
        <Feature icon={<FileCheck2 size={20} />} title="Deterministic">No random scores or AI guesses. Results come from parsed document properties and explicit rules.</Feature>
        <Feature icon={<SlidersHorizontal size={20} />} title="Configurable">Rules live in importable JSON templates saved locally in your browser.</Feature>
        <Feature icon={<LockKeyhole size={20} />} title="Local-first">Documents are processed in the browser and are not sent to a server or third-party service.</Feature>
      </div>
      <div className="mt-12 border-t border-zinc-200 pt-8"><h2 className="text-lg font-semibold">Important limitation</h2><p className="mt-2 text-sm leading-6 text-zinc-600">DOCX preserves styles and document structure, so it supports the deepest validation. PDF is a fixed-layout format: page size and orientation are reliable, while margins, semantic headings, line spacing, indentation, and section meaning require manual review. Scanned PDFs may contain no extractable text.</p></div>
    </main>
  );
}

function Feature({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) { return <div><div className="mb-3 flex size-9 items-center justify-center rounded-md border border-zinc-200">{icon}</div><h2 className="text-sm font-semibold">{title}</h2><p className="mt-2 text-sm leading-6 text-zinc-600">{children}</p></div>; }
