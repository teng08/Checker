"use client";

import { useRef, useState } from "react";
import { FileText, Upload, X } from "lucide-react";
import { MAX_BATCH_FILES, MAX_FILE_BYTES } from "@/lib/checker";

interface FileUploadProps {
  files: File[];
  onChange: (files: File[]) => void;
  disabled?: boolean;
}

export function FileUpload({ files, onChange, disabled }: FileUploadProps) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addFiles = (incoming: FileList | File[]) => {
    const combined = [...files];
    for (const file of Array.from(incoming)) {
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (!ext || !["docx", "pdf"].includes(ext)) {
        setError(`${file.name}: only DOCX and PDF files are supported.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setError(`${file.name}: exceeds the 25 MB limit.`);
        continue;
      }
      if (!combined.some((item) => item.name === file.name && item.size === file.size)) combined.push(file);
    }
    if (combined.length > MAX_BATCH_FILES) {
      setError(`Select no more than ${MAX_BATCH_FILES} files per batch.`);
      return;
    }
    if (combined.length !== files.length) setError(null);
    onChange(combined);
  };

  return (
    <div className="space-y-3">
      <div
        className={`rounded-xl border border-dashed p-10 text-center transition-colors ${dragging ? "border-zinc-950 bg-zinc-50" : "border-zinc-300"}`}
        onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => { event.preventDefault(); setDragging(false); }}
        onDrop={(event) => { event.preventDefault(); setDragging(false); if (!disabled) addFiles(event.dataTransfer.files); }}
      >
        <Upload className="mx-auto mb-4 text-zinc-400" size={24} />
        <p className="text-sm font-medium">Drop DOCX or PDF files here</p>
        <p className="mt-1 text-xs text-zinc-500">Up to {MAX_BATCH_FILES} files, 25 MB each · processed in this browser</p>
        <input ref={input} className="sr-only" type="file" accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" multiple disabled={disabled} onChange={(event) => { if (event.target.files) addFiles(event.target.files); event.target.value = ""; }} />
        <button type="button" disabled={disabled} onClick={() => input.current?.click()} className="focus-ring mt-5 rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-medium hover:bg-zinc-50">Browse files</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {files.length > 0 && (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200">
          {files.map((file, index) => (
            <li key={`${file.name}-${file.size}`} className="flex items-center gap-3 px-3 py-2.5 text-sm">
              <FileText size={17} className="shrink-0 text-zinc-500" />
              <span className="min-w-0 flex-1 truncate">{file.name}</span>
              <span className="text-xs text-zinc-500">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
              <button type="button" aria-label={`Remove ${file.name}`} disabled={disabled} onClick={() => onChange(files.filter((_, itemIndex) => itemIndex !== index))} className="focus-ring rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950"><X size={15} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
