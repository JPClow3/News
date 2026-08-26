"use client";

import * as React from "react";
import { useState } from "react";
import { ArticleList } from "@/components/article-list";
import { DeltasList } from "@/components/deltas-list";
import { EventsTable } from "@/components/events-table";
import { LiveIndicator, TopicHero } from "@/components/topic-hero";
import { SituationBriefing } from "@/components/situation-briefing";
import { TopicSwitcher } from "@/components/topic-switcher";
import { ExploreModal } from "@/components/explore-modal";
import {
  getTopicBySlug,
  getArticlesForTopic,
} from "@/lib/mock-data";
import { relativeTime } from "@/lib/utils";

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
      <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function TopicView({ slug = "russia-ukraine-war" }: { slug?: string }) {
  const topic = getTopicBySlug(slug) || getTopicBySlug("russia-ukraine-war")!;
  const articles = getArticlesForTopic(topic.slug);

  const [selectedEventFilter, setSelectedEventFilter] = useState<string | null>(null);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date>(new Date());

  const handleRefresh = () => {
    setLastRefreshed(new Date());
  };

  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6 pb-24 pt-4 sm:pt-6">
      {/* Top Topic Switcher Carousel */}
      <div className="mb-4">
        <TopicSwitcher
          currentSlug={topic.slug}
          onOpenExplore={() => setExploreOpen(true)}
        />
      </div>

      {/* Hero Header */}
      <TopicHero
        title={topic.displayName}
        icon={topic.icon}
        slug={topic.slug}
        category={topic.category}
        description={topic.description}
      />

      {/* Live Status Indicator Bar */}
      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs font-medium text-[var(--muted)]">
          {topic.provenance.articlesAnalyzed} sources synthesized today
        </span>
        <LiveIndicator
          updatedAt={relativeTime(lastRefreshed.toISOString())}
          onRefresh={handleRefresh}
        />
      </div>

      {/* Main Grid: Situation + Articles vs Sidebar Deltas + Events */}
      <div className="grid gap-10 lg:grid-cols-[1fr_370px]">
        <div className="min-w-0">
          {/* Situation Section */}
          <Section title="Today's situation">
            <SituationBriefing topic={topic} />
          </Section>

          {/* Articles Section */}
          <Section title="Articles & Bias Analyses">
            <ArticleList
              articles={articles}
              selectedEventFilter={selectedEventFilter}
              onClearEventFilter={() => setSelectedEventFilter(null)}
            />
          </Section>
        </div>

        {/* Sidebar */}
        <aside className="min-w-0 space-y-10 lg:sticky lg:top-20 lg:self-start">
          {/* Deltas Section */}
          <Section title="What's changed since yesterday" className="mt-0">
            <DeltasList
              deltas={topic.deltas}
              articles={articles}
            />
          </Section>

          {/* Events Section */}
          <Section title="Today's major developments" className="mt-0">
            <EventsTable
              events={topic.events}
              articles={articles}
              onFilterByEvent={(eventId) => setSelectedEventFilter(eventId)}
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
