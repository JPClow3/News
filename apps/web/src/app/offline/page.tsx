import Link from "next/link";
import { WifiOff, ArrowLeft } from "lucide-react";
import { getAllTopics } from "@/lib/mock-data";

export default function OfflinePage() {
  const topics = getAllTopics().slice(0, 3);

  return (
    <main className="mx-auto max-w-2xl px-6 py-20 text-center">
      <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-300 shadow-lg mb-6">
        <WifiOff className="size-7" />
      </div>

      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--foreground)]">
        You are currently offline
      </h1>

      <p className="mt-3 text-sm text-[var(--muted)] max-w-md mx-auto leading-relaxed">
        Your internet connection is unavailable. You can still read cached briefings or bookmarked articles saved on your device.
      </p>

      <div className="mt-8 rounded-2xl border border-[var(--card-border)] bg-white/[0.02] p-6 text-left">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--muted)] mb-3">
          Cached Topics Available Offline
        </h2>
        <div className="space-y-2">
          {topics.map((t) => (
            <Link
              key={t.slug}
              href={`/topic/${t.slug}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-black/20 p-3 hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <span className="text-xl" aria-hidden>{t.icon}</span>
                <div>
                  <p className="text-sm font-semibold text-[var(--foreground)]">{t.displayName}</p>
                  <p className="text-xs text-[var(--muted)]">{t.deltas.length} deltas cached</p>
                </div>
              </div>
              <span className="text-xs text-[var(--accent)] font-medium">Read Briefing &rarr;</span>
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-8 flex items-center justify-center gap-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white shadow hover:bg-[var(--accent)]/85"
        >
          <ArrowLeft className="size-3.5" />
          <span>Return Home</span>
        </Link>
      </div>
    </main>
  );
}
