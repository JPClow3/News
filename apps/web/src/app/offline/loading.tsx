export default function Loading() {
  return (
    <main
      aria-busy="true"
      aria-label="Loading offline briefings"
      className="mx-auto max-w-4xl px-4 pb-32 pt-12 sm:px-6 sm:pb-24 sm:pt-16"
    >
      <span className="sr-only">Loading offline briefings…</span>
      <div className="mx-auto max-w-2xl space-y-3 text-center" aria-hidden="true">
        <div className="skeleton mx-auto size-14 rounded-2xl" />
        <div className="skeleton mx-auto h-8 w-64 rounded-lg" />
        <div className="skeleton mx-auto h-4 w-full max-w-md rounded-full" />
      </div>
      <div className="mt-10 space-y-4" aria-hidden="true">
        <div className="skeleton h-4 w-40 rounded-full" />
        <div className="skeleton h-44 rounded-2xl border border-[var(--card-border)]" />
        <div className="skeleton h-4 w-44 rounded-full" />
        <div className="skeleton h-32 rounded-2xl border border-[var(--card-border)]" />
      </div>
    </main>
  );
}
