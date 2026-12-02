import Link from "next/link";

export default function ResultsPage() {
  return <main className="mx-auto max-w-xl px-5 py-24 text-center"><h1 className="text-2xl font-semibold">Results are private to this browser session.</h1><p className="mt-3 text-sm leading-6 text-zinc-600">Run a check to view detailed results. Checker does not upload or permanently store manuscripts or reports.</p><Link href="/" className="focus-ring mt-6 inline-flex rounded-md bg-zinc-950 px-4 py-2 text-sm font-medium text-white">Open Checker</Link></main>;
}
