import { ArrowLeft, FileQuestion, Scale } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-2xl items-center justify-center px-4 pb-32 pt-12 sm:px-6 sm:pb-24">
      <div className="ledger-sheet w-full rounded-xl border border-[var(--card-border)] bg-[var(--card)] p-8 text-center shadow-xl sm:p-12">
        <div className="mx-auto flex size-12 items-center justify-center rounded-lg border border-[var(--card-border)] bg-[var(--accent-soft)] text-[var(--accent-deep)] shadow-xs">
          <FileQuestion className="size-6" aria-hidden />
        </div>
        <div className="mt-5 inline-flex items-center gap-2">
          <span className="ledger-stamp border border-[var(--card-border)] bg-[var(--background)] text-[var(--muted)]">
            ARCHIVAL QUERY 404
          </span>
          <span className="font-mono text-xs text-[var(--muted)]">
            Missing briefing
          </span>
        </div>
        <h1 className="mt-3 font-serif text-2xl font-bold tracking-tight text-[var(--foreground)] sm:text-3xl">
          That page is not on the ledger.
        </h1>
        <p className="mx-auto mt-3 max-w-md font-sans text-xs leading-relaxed text-[var(--muted)] sm:text-sm">
          The requested topic may have moved, expired, or only exists on the local browser where it was drafted.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--accent-deep)] px-4 font-mono text-xs font-semibold text-white shadow-xs transition-all hover:bg-[var(--accent)] active:scale-[0.98]"
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            <span>Return to briefings</span>
          </Link>
          <Link
            href="/outlets"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--card-border)] bg-[var(--background)] px-4 font-mono text-xs font-semibold text-[var(--foreground)] transition-all hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] active:scale-[0.98]"
          >
            <Scale className="size-3.5" aria-hidden />
            <span>Browse media map</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
