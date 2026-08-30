export default function Loading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading media spectrum"
      className="mx-auto max-w-[1400px] px-4 pb-32 pt-6 sm:px-6 sm:pb-24 sm:pt-8"
    >
      <span className="sr-only">Loading media spectrum…</span>
      <div className="skeleton h-48 rounded-3xl border border-[var(--card-border)] sm:h-40" aria-hidden="true" />
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]" aria-hidden="true">
        <div className="skeleton min-h-[420px] rounded-2xl border border-[var(--card-border)]" />
        <div className="space-y-3">
          <div className="skeleton h-10 rounded-xl" />
          <div className="skeleton h-10 rounded-xl" />
          <div className="skeleton h-40 rounded-2xl" />
        </div>
      </div>
    </main>
  );
}
