"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { RichTopic } from "./mock-data";

type UserPreferences = {
  compactView: boolean;
  fontSize: "sm" | "base" | "lg";
  spectrumStyle: "gradient" | "segmented" | "numeric";
  autoPlayAudio: boolean;
  offlineEnabled: boolean;
};

type UserStoreContextType = {
  followedSlugs: string[];
  toggleFollow: (slug: string) => void;
  isFollowing: (slug: string) => boolean;
  savedArticleIds: string[];
  toggleSaveArticle: (id: string) => void;
  isSavedArticle: (id: string) => boolean;
  customTopics: RichTopic[];
  addCustomTopic: (topic: RichTopic) => void;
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

export function UserStoreProvider({ children }: { children: React.ReactNode }) {
  const [followedSlugs, setFollowedSlugs] = useState<string[]>(DEFAULT_FOLLOWED);
  const [savedArticleIds, setSavedArticleIds] = useState<string[]>([]);
  const [customTopics, setCustomTopics] = useState<RichTopic[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    try {
      const savedFollows = localStorage.getItem("news_followed_topics");
      if (savedFollows) setFollowedSlugs(JSON.parse(savedFollows));

      const savedArticles = localStorage.getItem("news_saved_articles");
      if (savedArticles) setSavedArticleIds(JSON.parse(savedArticles));

      const savedCustom = localStorage.getItem("news_custom_topics");
      if (savedCustom) setCustomTopics(JSON.parse(savedCustom));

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
      localStorage.setItem("news_custom_topics", JSON.stringify(customTopics));
      localStorage.setItem("news_user_prefs", JSON.stringify(preferences));
    } catch {
      // Ignore storage errors
    }
  }, [followedSlugs, savedArticleIds, customTopics, preferences, isLoaded]);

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

  const addCustomTopic = (topic: RichTopic) => {
    setCustomTopics((prev) => [topic, ...prev]);
    if (!followedSlugs.includes(topic.slug)) {
      setFollowedSlugs((prev) => [...prev, topic.slug]);
    }
  };

  const updatePreferences = (updates: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...updates }));
  };

  const resetAll = () => {
    setFollowedSlugs(DEFAULT_FOLLOWED);
    setSavedArticleIds([]);
    setCustomTopics([]);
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
        followedSlugs,
        toggleFollow,
        isFollowing,
        savedArticleIds,
        toggleSaveArticle,
        isSavedArticle,
        customTopics,
        addCustomTopic,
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
      followedSlugs: DEFAULT_FOLLOWED,
      toggleFollow: () => {},
      isFollowing: (slug: string) => DEFAULT_FOLLOWED.includes(slug),
      savedArticleIds: [],
      toggleSaveArticle: () => {},
      isSavedArticle: () => false,
      customTopics: [],
      addCustomTopic: () => {},
      preferences: DEFAULT_PREFERENCES,
      updatePreferences: () => {},
      resetAll: () => {},
    };
  }
  return ctx;
}
