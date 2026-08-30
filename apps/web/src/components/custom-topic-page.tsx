"use client";

import Link from "next/link";
import { TopicView } from "@/components/topic-view";
import { useUserStore } from "@/lib/user-store";
import { BRAND_NAME } from "@/lib/brand";

export function CustomTopicPage({ slug }: { slug: string }) {
  const { customTopics, isLoaded } = useUserStore();
  const topic = customTopics.find((candidate) => candidate.slug === slug);

  if (!isLoaded) {
    return <main className="mx-auto max-w-2xl px-6 py-20 text-center text-sm text-[var(--muted)]">Loading local topic…</main>;
  }

  if (!topic) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-20 text-center">
        <h1 className="text-2xl font-semibold text-[var(--foreground)]">Local topic unavailable</h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
          This custom topic is stored only on the device where it was created.
          It may have been cleared or created in another browser.
        </p>
        <Link href="/" className="mt-6 inline-flex rounded-xl bg-[var(--accent-deep)] px-4 py-2 text-sm font-medium text-white">
          Return to {BRAND_NAME}
        </Link>
      </main>
    );
  }

  return <TopicView slug={topic.slug} initialTopic={topic} initialArticles={[]} />;
}
