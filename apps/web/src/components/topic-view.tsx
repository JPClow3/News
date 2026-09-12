"use client";

import * as React from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArticleList } from "@/components/article-list";
import { EventsTable } from "@/components/events-table";
import { TopicHero } from "@/components/topic-hero";
import { SituationBriefing } from "@/components/situation-briefing";
import { TopicSwitcher } from "@/components/topic-switcher";
import { ExploreModal } from "@/components/explore-modal";
import {
  getTopicBySlug,
  getArticlesForTopic,
} from "@/lib/mock-data";
import type { MockArticle, RichTopic } from "@/lib/mock-data";
import { useUserStore } from "@/lib/user-store";

function Section({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`mt-10 ${className ?? ""}`}>
      <div className="ledger-rule flex items-center gap-3 pl-10">
        <h2 className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent-deep)]">
          {title}
        </h2>
        <span className="h-px flex-1 bg-[var(--card-border)]" />
      </div>
      <div className="mt-4.5">{children}</div>
    </section>
  );
}

export function TopicView({
  slug = "russia-ukraine-war",
  initialTopic,
  initialArticles,
}: {
  slug?: string;
  initialTopic?: RichTopic;
  initialArticles?: MockArticle[];
}) {
  const topic = initialTopic ?? getTopicBySlug(slug) ?? getTopicBySlug("russia-ukraine-war")!;
  const articles = React.useMemo(
    () => initialArticles ?? getArticlesForTopic(topic.slug),
    [initialArticles, topic.slug],
  );
  const router = useRouter();
  const { isLoaded, preferences, rememberTopic } = useUserStore();

  const [selectedEventFilter, setSelectedEventFilter] = useState<string | null>(null);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [isRefreshing, startRefresh] = React.useTransition();

  const handleRefresh = () => {
    startRefresh(() => router.refresh());
  };

  React.useEffect(() => {
    if (isLoaded && preferences.offlineEnabled) rememberTopic(topic, articles);
    // The store method is stable for the lifetime of the provider. The topic
    // and article references are the meaningful cache invalidation keys.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, topic, articles, preferences.offlineEnabled]);

  return (
    <main aria-busy={isRefreshing} className="mx-auto max-w-[1400px] px-4 pb-32 pt-5 sm:px-6 sm:pb-24 sm:pt-8">
      {/* Top Topic Switcher Carousel */}
      <div className="mb-7 border-b border-[var(--card-border)] pb-3">
        <TopicSwitcher
          currentSlug={topic.slug}
          onOpenExplore={() => setExploreOpen(true)}
        />
      </div>

      {/* Hero Header */}
      {!initialTopic && <p className="mb-4 rounded-lg border border-[var(--card-border)] bg-[var(--surface-warning)] px-4 py-3 text-xs leading-relaxed text-[var(--warning)]">Sample briefing · Demonstration data for exploring Signal Ledger. These reports and timestamps are not live news.</p>}
      <TopicHero
        title={topic.displayName}
        slug={topic.slug}
        category={topic.category}
        description={topic.description}
        updatedAt={isRefreshing ? "Refreshing…" : topic.provenance.lastUpdated}
        briefingStatus={topic.provenance.briefingStatus}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        dataWindow={initialArticles !== undefined ? "last 7 days" : "last 24 hours"}
      />

      {/* Main Grid: Briefing + Reports vs Development Context */}
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_370px]">
        <div className="min-w-0">
          <Section title="Briefing" className="mt-0">
            <SituationBriefing
              topic={topic}
              articles={articles}
              autoPlayAudio={preferences.autoPlayAudio}
            />
          </Section>

          <Section title="Top reports" className="mt-10">
            <ArticleList
              articles={articles}
              selectedEventFilter={selectedEventFilter}
              onClearEventFilter={() => setSelectedEventFilter(null)}
              compactView={preferences.compactView}
              spectrumStyle={preferences.spectrumStyle}
            />
          </Section>
        </div>

        {/* Sidebar */}
        <aside className="min-w-0 space-y-10 lg:sticky lg:top-20 lg:self-start">
          <Section title="Major developments" className="mt-0">
            <EventsTable
              events={topic.events}
              articles={articles}
              onFilterByEvent={(eventId) => {
                setSelectedEventFilter(eventId);
                document.getElementById("article-reports")?.scrollIntoView({ block: "start" });
              }}
              selectedEventFilter={selectedEventFilter}
            />
          </Section>
        </aside>
      </div>

      {/* Explore Dialog */}
      <ExploreModal open={exploreOpen} onOpenChange={setExploreOpen} />
    </main>
  );
}
