"use client";

import { useEffect, useMemo, useState } from "react";
import {
  getAllTopics,
  getExactTopicBySlug,
  type RichTopic,
} from "./mock-data";
import { useUserStore } from "./user-store";

type CatalogTopic = {
  slug: string;
  displayName: string;
  icon: string;
  status: "active" | "paused";
};

function pendingTopic(topic: CatalogTopic): RichTopic {
  const known = getExactTopicBySlug(topic.slug);
  return {
    slug: topic.slug,
    displayName: topic.displayName,
    category: known?.category ?? "Geopolitics",
    icon: topic.icon,
    description: known?.description ?? "Live topic feed; a briefing has not been generated yet.",
    isFollowedDefault: known?.isFollowedDefault ?? false,
    situationMd: "Live reporting is connected. No briefing has been generated for this topic yet.",
    keyTakeaways: [],
    provenance: {
      articlesAnalyzed: 0,
      outletsScanned: 0,
      model: "Not generated",
      lastUpdated: "Not generated",
      factCheckScore: null,
      briefingStatus: "pending",
      confidenceLabel: "Briefing pending",
    },
    historical: [],
    deltas: [],
    events: [],
    articleIds: [],
  };
}

export function useTopicCatalog(): RichTopic[] {
  const { customTopics } = useUserStore();
  const [databaseTopics, setDatabaseTopics] = useState<CatalogTopic[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/catalog")
      .then((response) => response.ok ? response.json() as Promise<{ topics?: CatalogTopic[] }> : null)
      .then((payload: { topics?: CatalogTopic[] } | null) => {
        if (!cancelled && payload?.topics) setDatabaseTopics(payload.topics);
      })
      .catch(() => {
        // The fixture catalog remains available when the database is offline.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return useMemo(() => {
    const merged = new Map<string, RichTopic>();
    for (const topic of getAllTopics()) merged.set(topic.slug, topic);
    for (const topic of databaseTopics) {
      if (topic.status === "active") merged.set(topic.slug, pendingTopic(topic));
    }
    for (const topic of customTopics) merged.set(topic.slug, topic);
    return [...merged.values()];
  }, [customTopics, databaseTopics]);
}
