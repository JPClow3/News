"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <section className="ledger-sheet rounded-xl p-6 sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-deep)]">Something went wrong</p>
        <h1 className="mt-3 font-serif text-3xl font-bold">We couldn’t load this page.</h1>
        <p className="mt-4 text-sm leading-7 text-[var(--muted)]">Try again, or read briefings already saved in this browser.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button onClick={reset} className="min-h-11 rounded-lg bg-[var(--accent-deep)] px-4 text-sm font-medium text-white">Try again</button>
          <Link href="/offline" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--card-border)] px-4 text-sm text-[var(--accent-deep)]">Open offline library</Link>
        </div>
      </section>
    </main>
  );
}
