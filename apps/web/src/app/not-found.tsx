import { ArrowLeft, FileQuestion, Scale } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-2xl items-center justify-center px-4 pb-32 pt-12 sm:px-6 sm:pb-24">
      <div className="w-full rounded-3xl border border-[var(--card-border)] bg-[var(--card)] p-7 text-center shadow-[var(--shadow)] sm:p-10">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-deep)]">
          <FileQuestion className="size-7" aria-hidden />
        </div>
        <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-deep)]">404 · Missing briefing</p>
        <h1 className="mt-3 font-serif text-3xl font-semibold tracking-[-0.04em] text-[var(--foreground)] sm:text-4xl">
          That page is not on the ledger.
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[var(--muted)]">
          The topic may have moved, expired, or only exists on the device where it was created.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
          <Link href="/" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[var(--accent-deep)] px-4 text-sm font-medium text-white transition-[background-color,transform] hover:bg-[var(--accent)] active:scale-[0.98]">
            <ArrowLeft className="size-4" aria-hidden />
            Return to briefings
          </Link>
          <Link href="/outlets" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--card)] px-4 text-sm font-medium text-[var(--foreground)] transition-[background-color,border-color,transform] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] active:scale-[0.98]">
            <Scale className="size-4" aria-hidden />
            Browse media map
          </Link>
        </div>
      </div>
    </main>
  );
}
