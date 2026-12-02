import Link from "next/link";
import { Check } from "lucide-react";

export function Navbar() {
  return (
    <header className="border-b border-zinc-200">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
        <Link href="/" className="focus-ring flex items-center gap-2 rounded-sm text-sm font-semibold">
          <span className="flex size-6 items-center justify-center rounded-md bg-zinc-950 text-white"><Check size={14} strokeWidth={2.5} /></span>
          Checker
        </Link>
        <nav aria-label="Primary navigation" className="flex items-center gap-1 text-sm text-zinc-600">
          <Link className="focus-ring rounded-md px-3 py-2 hover:bg-zinc-100 hover:text-zinc-950" href="/">Checker</Link>
          <Link className="focus-ring rounded-md px-3 py-2 hover:bg-zinc-100 hover:text-zinc-950" href="/rules">Formatting Rules</Link>
          <Link className="focus-ring rounded-md px-3 py-2 hover:bg-zinc-100 hover:text-zinc-950" href="/about">About</Link>
        </nav>
      </div>
    </header>
  );
}
