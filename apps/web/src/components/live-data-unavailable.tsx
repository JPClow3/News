export function LiveDataUnavailable({ topicName }: { topicName: string }) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-3xl items-center px-6 py-16">
      <section
        aria-labelledby="live-data-unavailable-title"
        className="w-full rounded-2xl border border-[var(--card-border)] bg-[var(--card)] p-8 shadow-[0_12px_32px_rgba(40,32,24,0.08)] sm:p-10"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent-deep)]">
          Live reporting unavailable
        </p>
        <h1 id="live-data-unavailable-title" className="mt-3 text-3xl font-semibold tracking-tight text-[var(--ink)]">
          {topicName} is not connected yet.
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--muted)]">
          Signal Ledger cannot load durable articles for this topic because its
          database is not configured. No fixture or inferred briefing is shown
          here. Configure the collection pipeline, then refresh this page.
        </p>
      </section>
    </main>
  );
}
