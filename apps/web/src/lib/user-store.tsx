"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { MockArticle, RichTopic } from "./mock-data";

type UserPreferences = {
  compactView: boolean;
  fontSize: "sm" | "base" | "lg";
  spectrumStyle: "gradient" | "segmented" | "numeric";
  autoPlayAudio: boolean;
  offlineEnabled: boolean;
};

type UserStoreContextType = {
  isLoaded: boolean;
  followedSlugs: string[];
  toggleFollow: (slug: string) => void;
  isFollowing: (slug: string) => boolean;
  savedArticleIds: string[];
  cachedArticles: Record<string, MockArticle>;
  rememberArticles: (articles: MockArticle[]) => void;
  toggleSaveArticle: (id: string) => void;
  isSavedArticle: (id: string) => boolean;
  customTopics: RichTopic[];
  addCustomTopic: (topic: RichTopic) => void;
  cachedTopics: Record<string, { topic: RichTopic; articles: MockArticle[]; cachedAt: string }>;
  rememberTopic: (topic: RichTopic, articles: MockArticle[]) => void;
  preferences: UserPreferences;
  updatePreferences: (updates: Partial<UserPreferences>) => void;
  resetAll: () => void;
};

const DEFAULT_FOLLOWED = ["russia-ukraine-war", "ai-regulation", "clean-energy-transition"];

const DEFAULT_PREFERENCES: UserPreferences = {
  compactView: false,
  fontSize: "base",
  spectrumStyle: "gradient",
  autoPlayAudio: false,
  offlineEnabled: true,
};

const UserStoreContext = createContext<UserStoreContextType | null>(null);

export function resolveSavedArticles(
  savedArticleIds: string[],
  cachedArticles: Record<string, MockArticle>,
  fallbackArticles: MockArticle[],
): MockArticle[] {
  return savedArticleIds
    .map((id) => cachedArticles[id] ?? fallbackArticles.find((article) => article.id === id))
    .filter((article): article is MockArticle => Boolean(article));
}

export function UserStoreProvider({ children }: { children: React.ReactNode }) {
  const [followedSlugs, setFollowedSlugs] = useState<string[]>(DEFAULT_FOLLOWED);
  const [savedArticleIds, setSavedArticleIds] = useState<string[]>([]);
  const [cachedArticles, setCachedArticles] = useState<Record<string, MockArticle>>({});
  const [customTopics, setCustomTopics] = useState<RichTopic[]>([]);
  const [cachedTopics, setCachedTopics] = useState<Record<string, { topic: RichTopic; articles: MockArticle[]; cachedAt: string }>>({});
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const savedFollows = localStorage.getItem("news_followed_topics");
      if (savedFollows) setFollowedSlugs(JSON.parse(savedFollows));

      const savedArticles = localStorage.getItem("news_saved_articles");
      if (savedArticles) setSavedArticleIds(JSON.parse(savedArticles));

      const savedArticleCache = localStorage.getItem("news_article_cache");
      if (savedArticleCache) setCachedArticles(JSON.parse(savedArticleCache));

      const savedCustom = localStorage.getItem("news_custom_topics");
      if (savedCustom) setCustomTopics(JSON.parse(savedCustom));

      const savedTopicCache = localStorage.getItem("news_topic_cache");
      if (savedTopicCache) setCachedTopics(JSON.parse(savedTopicCache));

      const savedPrefs = localStorage.getItem("news_user_prefs");
      if (savedPrefs) setPreferences({ ...DEFAULT_PREFERENCES, ...JSON.parse(savedPrefs) });
    } catch {
      // Ignore localStorage errors in SSR/sandboxed mode
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    try {
      localStorage.setItem("news_followed_topics", JSON.stringify(followedSlugs));
      localStorage.setItem("news_saved_articles", JSON.stringify(savedArticleIds));
      localStorage.setItem("news_article_cache", JSON.stringify(cachedArticles));
      localStorage.setItem("news_custom_topics", JSON.stringify(customTopics));
      localStorage.setItem("news_topic_cache", JSON.stringify(cachedTopics));
      localStorage.setItem("news_user_prefs", JSON.stringify(preferences));
    } catch {
      // Ignore storage errors
    }
  }, [followedSlugs, savedArticleIds, cachedArticles, customTopics, cachedTopics, preferences, isLoaded]);

  const toggleFollow = (slug: string) => {
    setFollowedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
  };

  const isFollowing = (slug: string) => followedSlugs.includes(slug);

  const toggleSaveArticle = (id: string) => {
    setSavedArticleIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const isSavedArticle = (id: string) => savedArticleIds.includes(id);

  const rememberArticles = (articles: MockArticle[]) => {
    if (articles.length === 0) return;
    setCachedArticles((prev) => {
      const next = { ...prev };
      for (const article of articles) next[article.id] = article;
      return next;
    });
  };

  const addCustomTopic = (topic: RichTopic) => {
    setCustomTopics((prev) => [topic, ...prev]);
    if (!followedSlugs.includes(topic.slug)) {
      setFollowedSlugs((prev) => [...prev, topic.slug]);
    }
  };

  const rememberTopic = (topic: RichTopic, articles: MockArticle[]) => {
    if (!preferences.offlineEnabled) return;
    setCachedTopics((prev) => ({
      ...prev,
      [topic.slug]: { topic, articles: articles.slice(0, 100), cachedAt: new Date().toISOString() },
    }));
    rememberArticles(articles);
  };

  const updatePreferences = (updates: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...updates }));
  };

  const resetAll = () => {
    setFollowedSlugs(DEFAULT_FOLLOWED);
    setSavedArticleIds([]);
    setCachedArticles({});
    setCustomTopics([]);
    setCachedTopics({});
    setPreferences(DEFAULT_PREFERENCES);
    try {
      localStorage.clear();
    } catch {
      // Ignore
    }
  };

  return (
    <UserStoreContext.Provider
      value={{
        isLoaded,
        followedSlugs,
        toggleFollow,
        isFollowing,
        savedArticleIds,
        cachedArticles,
        rememberArticles,
        toggleSaveArticle,
        isSavedArticle,
        customTopics,
        addCustomTopic,
        cachedTopics,
        rememberTopic,
        preferences,
        updatePreferences,
        resetAll,
      }}
    >
      {children}
    </UserStoreContext.Provider>
  );
}

export function useUserStore() {
  const ctx = useContext(UserStoreContext);
  if (!ctx) {
    // Return graceful default if used outside provider during SSR/tests
    return {
      isLoaded: true,
      followedSlugs: DEFAULT_FOLLOWED,
      toggleFollow: () => {},
      isFollowing: (slug: string) => DEFAULT_FOLLOWED.includes(slug),
      savedArticleIds: [],
      cachedArticles: {},
      rememberArticles: () => {},
      toggleSaveArticle: () => {},
      isSavedArticle: () => false,
      customTopics: [],
      addCustomTopic: () => {},
      cachedTopics: {},
      rememberTopic: () => {},
      preferences: DEFAULT_PREFERENCES,
      updatePreferences: () => {},
      resetAll: () => {},
    };
  }
  return ctx;
}
