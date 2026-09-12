"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function LiveDataUnavailable({ topicName }: { topicName: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-3xl items-center px-6 py-16">
      <section
        aria-labelledby="live-data-unavailable-title"
        className="ledger-sheet w-full rounded-xl p-6 sm:p-10"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
          Live reporting unavailable
        </p>
        <h1 id="live-data-unavailable-title" className="mt-3 break-words font-serif text-3xl font-bold tracking-tight text-[var(--foreground)]">
          This briefing is unavailable.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--muted)]">
          Reporting for {topicName} is not available right now. No fixture or inferred
          briefing is shown here. Try again later, or visit your offline library to
          read briefings saved in this browser.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" disabled={isPending} onClick={() => startTransition(() => router.refresh())} className="inline-flex min-h-11 items-center rounded-lg bg-[var(--accent-deep)] px-4 text-sm font-medium text-white disabled:opacity-60">{isPending ? "Checking…" : "Try again"}</button>
          <Link href="/offline" className="inline-flex min-h-11 items-center rounded-lg border border-[var(--card-border)] px-4 text-sm text-[var(--accent-deep)]">Open offline library</Link>
        </div>
      </section>
    </main>
  );
}
