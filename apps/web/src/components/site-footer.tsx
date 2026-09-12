import Link from "next/link";
import { BrandMark } from "./brand-lockup";

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border-strong)] bg-[var(--card)] pb-24 sm:pb-8">
      <div className="mx-auto grid max-w-[1400px] gap-8 px-4 py-8 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-6">
        <div>
          <div className="flex items-center gap-2.5">
            <BrandMark className="size-6" />
            <span className="font-serif text-lg font-bold text-[var(--foreground)]">Signal Ledger</span>
          </div>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--muted)]">
            Follow the story. Understand what changed. Compare the reporting behind each briefing.
          </p>
          <p className="mt-3 text-xs text-[var(--muted)]">Saved articles and preferences stay in this browser.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-col items-start text-sm text-[var(--accent-deep)]">
          <Link href="/" className="inline-flex min-h-11 items-center hover:underline">Latest briefings</Link>
          <Link href="/outlets" className="inline-flex min-h-11 items-center hover:underline">Media bias &amp; reliability</Link>
          <Link href="/offline" className="inline-flex min-h-11 items-center hover:underline">Offline library</Link>
        </nav>
      </div>
    </footer>
  );
}
