/**
 * Canonical outlet list with baseline framing lean (-100..+100) and reliability
 * rating ("high" | "medium" | "low"). Ratings are an opinionated blend of
 * AllSides Media Bias Rating and Ad Fontes Media Bias Chart v8 — see each
 * entry's `baselineSource` for the citation snapshot. Treat the numbers as
 * priors, not verdicts: per-article analyses from `@news/analysis` are
 * allowed to deviate and the UI shows the deviation.
 *
 * Coverage leans toward English-language outlets because the product is
 * English-first in v1. Non-English outlets can be added as the seed topic set
 * grows; until then, the bias document's calibration rules apply.
 */
import type { SourceKind } from "@news/core";

export type OutletRating = "high" | "medium" | "low";

export type SeedOutlet = {
  name: string;
  domain: string;
  /** Provenance lane used to qualify cross-source digestion. */
  sourceKind?: SourceKind;
  baselineLean: number; // -100 (far left) .. +100 (far right)
  baselineSource: string;
  baselineConfidence: number; // 0..100
  rating: OutletRating;
  rssUrl?: string;
  country: string;
};

export const SEED_OUTLETS: readonly SeedOutlet[] = [
  // ── Far left ──────────────────────────────────────────────────────
  { name: "Jacobin", domain: "jacobin.com", baselineLean: -78, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "medium", rssUrl: "https://www.jacobin.com/feed", country: "US" },
  { name: "The Intercept", domain: "theintercept.com", baselineLean: -65, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "medium", rssUrl: "https://theintercept.com/feed/", country: "US" },
  { name: "Democracy Now!", domain: "democracynow.org", baselineLean: -68, baselineSource: "allsides-2026-01", baselineConfidence: 82, rating: "medium", rssUrl: "https://www.democracynow.org/democracynow.rss", country: "US" },

  // ── Left ──────────────────────────────────────────────────────────
  { name: "The Nation", domain: "thenation.com", baselineLean: -55, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "medium", rssUrl: "https://www.thenation.com/feed/", country: "US" },
  { name: "Mother Jones", domain: "motherjones.com", baselineLean: -50, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "medium", rssUrl: "https://www.motherjones.com/feed/", country: "US" },
  { name: "MSBC (MSNBC)", domain: "msnbc.com", baselineLean: -45, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "medium", rssUrl: "https://www.msnbc.com/feed", country: "US" },
  { name: "HuffPost", domain: "huffpost.com", baselineLean: -42, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "medium", rssUrl: "https://www.huffpost.com/section/front-page/feed", country: "US" },
  { name: "Vox", domain: "vox.com", baselineLean: -38, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "medium", rssUrl: "https://www.vox.com/rss/index.xml", country: "US" },
  { name: "The Guardian", domain: "theguardian.com", baselineLean: -35, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "high", rssUrl: "https://www.theguardian.com/international/rss", country: "UK" },

  // ── Lean left ─────────────────────────────────────────────────────
  { name: "The New York Times", domain: "nytimes.com", baselineLean: -22, baselineSource: "allsides-2026-01", baselineConfidence: 82, rating: "high", rssUrl: "https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml", country: "US" },
  // feeds.washingtonpost.com answers HTTP 502 for every section feed, so this
  // outlet keeps its bias baseline and is not fetched.
  { name: "The Washington Post", domain: "washingtonpost.com", baselineLean: -22, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "high", country: "US" },
  { name: "NPR", domain: "npr.org", baselineLean: -18, baselineSource: "allsides-2026-01", baselineConfidence: 82, rating: "high", rssUrl: "https://feeds.npr.org/1001/rss.xml", country: "US" },
  { name: "BBC News", domain: "bbc.com", baselineLean: -15, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "high", rssUrl: "https://feeds.bbci.co.uk/news/world/rss.xml", country: "UK" },
  { name: "CNN", domain: "cnn.com", baselineLean: -20, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "medium", rssUrl: "http://rss.cnn.com/rss/edition.rss", country: "US" },
  { name: "The Atlantic", domain: "theatlantic.com", baselineLean: -18, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "high", rssUrl: "https://www.theatlantic.com/feed/all/", country: "US" },
  { name: "Politico", domain: "politico.com", baselineLean: -15, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "high", rssUrl: "https://www.politico.com/rss/politicopicks.xml", country: "US" },
  { name: "Reuters", domain: "reuters.com", sourceKind: "wire", baselineLean: -8, baselineSource: "allsides-2026-01", baselineConfidence: 88, rating: "high", rssUrl: "https://feeds.reuters.com/Reuters/worldNews", country: "UK" },
  { name: "The Boston Globe", domain: "bostonglobe.com", baselineLean: -22, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "high", country: "US" },
  { name: "The New Yorker", domain: "newyorker.com", baselineLean: -25, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "high", rssUrl: "https://www.newyorker.com/feed/everything", country: "US" },
  { name: "Bloomberg", domain: "bloomberg.com", baselineLean: -12, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "high", rssUrl: "https://feeds.bloomberg.com/markets/news.rss", country: "US" },

  // ── Center ───────────────────────────────────────────────────────
  { name: "Associated Press", domain: "apnews.com", sourceKind: "wire", baselineLean: -3, baselineSource: "allsides-2026-01", baselineConfidence: 90, rating: "high", rssUrl: "https://feeds.apnews.com/rss/apf-topnews", country: "US" },
  { name: "Wall Street Journal", domain: "wsj.com", baselineLean: 5, baselineSource: "allsides-2026-01", baselineConfidence: 82, rating: "high", rssUrl: "https://feeds.a.dj.com/rss/RSSWorldNews.xml", country: "US" },
  { name: "USA Today", domain: "usatoday.com", baselineLean: 0, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "medium", rssUrl: "http://rssfeeds.usatoday.com/UsatodaycomNation-TopStories", country: "US" },
  { name: "Axios", domain: "axios.com", baselineLean: -5, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "high", rssUrl: "https://www.axios.com/feeds/feed.rss", country: "US" },
  { name: "Forbes", domain: "forbes.com", baselineLean: 8, baselineSource: "allsides-2026-01", baselineConfidence: 70, rating: "medium", rssUrl: "https://www.forbes.com/real-time/feed2/", country: "US" },
  { name: "The Hill", domain: "thehill.com", baselineLean: 0, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "medium", rssUrl: "https://thehill.com/feed", country: "US" },
  { name: "The Telegraph", domain: "telegraph.co.uk", baselineLean: 18, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "high", rssUrl: "https://www.telegraph.co.uk/news/rss.xml", country: "UK" },
  { name: "Financial Times", domain: "ft.com", baselineLean: 5, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "high", rssUrl: "https://www.ft.com/rss/home", country: "UK" },
  { name: "The Economist", domain: "economist.com", baselineLean: 3, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "high", rssUrl: "https://www.economist.com/finance-and-economics/rss.xml", country: "UK" },
  { name: "Time", domain: "time.com", baselineLean: -10, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "high", rssUrl: "https://time.com/feed/", country: "US" },
  { name: "Newsweek", domain: "newsweek.com", baselineLean: -5, baselineSource: "allsides-2026-01", baselineConfidence: 70, rating: "medium", rssUrl: "https://www.newsweek.com/rss", country: "US" },

  // ── Lean right ────────────────────────────────────────────────────
  { name: "The Daily Wire", domain: "dailywire.com", baselineLean: 50, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "medium", rssUrl: "https://www.dailywire.com/feeds/rss.xml", country: "US" },
  { name: "Fox News", domain: "foxnews.com", baselineLean: 35, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "medium", rssUrl: "https://moxie.foxnews.com/google-publisher/latest.xml", country: "US" },
  { name: "The Federalist", domain: "thefederalist.com", baselineLean: 55, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "medium", rssUrl: "https://thefederalist.com/feed/", country: "US" },
  { name: "National Review", domain: "nationalreview.com", baselineLean: 45, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "high", rssUrl: "https://www.nationalreview.com/feed/", country: "US" },
  { name: "New York Post", domain: "nypost.com", baselineLean: 25, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "medium", rssUrl: "https://nypost.com/feed/", country: "US" },
  { name: "Washington Times", domain: "washingtontimes.com", baselineLean: 38, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "medium", rssUrl: "https://www.washingtontimes.com/rss/headlines/news/", country: "US" },
  { name: "The Epoch Times", domain: "theepochtimes.com", baselineLean: 60, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "low", rssUrl: "https://www.theepochtimes.com/international/feed", country: "US" },
  { name: "Reason", domain: "reason.com", baselineLean: 28, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "high", rssUrl: "https://reason.com/feed/", country: "US" },
  { name: "The American Conservative", domain: "theamericanconservative.com", baselineLean: 42, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "medium", rssUrl: "https://www.theamericanconservative.com/feed/", country: "US" },
  { name: "The Times (UK)", domain: "thetimes.co.uk", baselineLean: 28, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "high", rssUrl: "https://www.thetimes.co.uk/rss", country: "UK" },
  { name: "Newsmax", domain: "newsmax.com", baselineLean: 55, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "low", rssUrl: "https://www.newsmax.com/rss/Newsfront.aspx", country: "US" },

  // ── Right ─────────────────────────────────────────────────────────
  { name: "Breitbart", domain: "breitbart.com", baselineLean: 70, baselineSource: "allsides-2026-01", baselineConfidence: 82, rating: "low", rssUrl: "https://feeds.feedburner.com/breitbart", country: "US" },
  { name: "Daily Caller", domain: "dailycaller.com", baselineLean: 55, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "low", rssUrl: "https://dailycaller.com/feed/", country: "US" },
  { name: "The Blaze", domain: "theblaze.com", baselineLean: 52, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "low", rssUrl: "https://www.theblaze.com/feeds/feed.rss", country: "US" },
  { name: "Townhall", domain: "townhall.com", baselineLean: 50, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "medium", rssUrl: "https://townhall.com/feed/", country: "US" },
  { name: "RedState", domain: "redstate.com", baselineLean: 58, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "low", rssUrl: "https://redstate.com/feed/", country: "US" },
  { name: "Washington Examiner", domain: "washingtonexaminer.com", baselineLean: 38, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "high", rssUrl: "https://www.washingtonexaminer.com/feed", country: "US" },

  // ── Far right ─────────────────────────────────────────────────────
  { name: "Gateway Pundit", domain: "thegatewaypundit.com", baselineLean: 80, baselineSource: "allsides-2026-01", baselineConfidence: 82, rating: "low", rssUrl: "https://www.thegatewaypundit.com/feed/", country: "US" },
  { name: "Zero Hedge", domain: "zerohedge.com", baselineLean: 72, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "low", rssUrl: "https://www.zerohedge.com/fullrss.xml", country: "US" },
  { name: "InfoWars", domain: "infowars.com", baselineLean: 92, baselineSource: "allsides-2026-01", baselineConfidence: 85, rating: "low", country: "US" },

  // ── International / non-US English ───────────────────────────────
  { name: "Al Jazeera English", domain: "aljazeera.com", baselineLean: -25, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "medium", rssUrl: "https://www.aljazeera.com/xml/rss/all.xml", country: "QA" },
  { name: "France 24 English", domain: "france24.com", baselineLean: -8, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "high", rssUrl: "https://www.france24.com/en/rss", country: "FR" },
  { name: "Deutsche Welle", domain: "dw.com", baselineLean: -5, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "high", rssUrl: "https://rss.dw.com/xml/rss-en-all", country: "DE" },
  { name: "ABC News (Australia)", domain: "abc.net.au", baselineLean: -10, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "high", rssUrl: "https://www.abc.net.au/news/feed/51120/rss.xml", country: "AU" },
  { name: "CBC News", domain: "cbc.ca", baselineLean: -15, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "high", rssUrl: "https://www.cbc.ca/webfeed/rss/rss-topstories", country: "CA" },
  { name: "South China Morning Post", domain: "scmp.com", baselineLean: 12, baselineSource: "allsides-2026-01", baselineConfidence: 65, rating: "medium", rssUrl: "https://www.scmp.com/rss/91/feed", country: "HK" },
  { name: "Council of the EU", domain: "consilium.europa.eu", sourceKind: "government", baselineLean: 0, baselineSource: "institutional-official", baselineConfidence: 100, rating: "high", rssUrl: "https://www.consilium.europa.eu/en/rss/pressreleases.ashx", country: "EU" },
];

export const SEED_TOPICS = [
  {
    slug: "russia-ukraine-war",
    displayName: "Russia–Ukraine War",
    icon: "🇺🇦",
    query: {
      rssFeeds: [
        "https://feeds.bbci.co.uk/news/world/europe/rss.xml",
        "https://feeds.bbci.co.uk/news/world/rss.xml",
        "https://feeds.npr.org/1001/rss.xml",
        "https://rss.nytimes.com/services/xml/rss/nyt/Europe.xml",
        "https://www.theguardian.com/world/ukraine/rss",
        "https://www.aljazeera.com/xml/rss/all.xml",
        "https://www.france24.com/en/rss",
        "https://rss.dw.com/xml/rss-en-all",
        "https://www.bellingcat.com/feed/",
        "https://www.unocha.org/rss.xml",
        // Replaces feeds.washingtonpost.com/rss/world. That host returns 502,
        // so the outlet keeps its bias baseline and is not fetched.
        "https://www.pbs.org/newshour/feeds/rss/world",
        "https://www.nationalreview.com/feed/",
        "https://www.abc.net.au/news/feed/51120/rss.xml",
        "https://www.cbc.ca/webfeed/rss/rss-topstories",
        "https://www.scmp.com/rss/91/feed/",
      ],
      rssSources: [
        {
          url: "https://feeds.bbci.co.uk/news/world/europe/rss.xml",
          fallbackUrls: ["https://feeds.bbci.co.uk/news/world/rss.xml"],
        },
        {
          // RFE/RL publishes this as a topic-scoped conflict feed; keep its
          // Ukraine feed as a fallback when the aggregate lane is unavailable.
          url: "https://www.rferl.org/api/zbgvmtl-vomx-tpeq_kmr",
          fallbackUrls: ["https://www.rferl.org/api/zviipl-vomx-tpeugmm"],
          keywordFilter: false,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://www.nationalreview.com/feed/",
          fallbackUrls: ["https://www.politico.eu/feed/"],
        },
        {
          // OCHA currently negotiates this feed only with a wildcard Accept
          // header under the Worker/undici fetch implementation.
          url: "https://www.unocha.org/rss.xml",
          sourceKind: "government",
          accept: "*/*",
          userAgent: "curl/8.0 news-bot/0.1 (+ingest)",
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // The Council of the EU publishes direct press-release URLs for
          // foreign-policy and Ukraine decisions; retain this institutional
          // lane separately from publisher and wire reporting.
          url: "https://www.consilium.europa.eu/en/rss/pressreleases.ashx",
          sourceKind: "government",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // UN News adds institutional reporting from the European regional
          // desk, complementing publisher and wire coverage of the war.
          url: "https://news.un.org/feed/subscribe/en/news/region/europe/feed/rss.xml",
          sourceKind: "government",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // CBC closes the HTTP/2 stream for the broad RSS Accept header;
          // wildcard negotiation keeps this shared top-stories lane usable.
          url: "https://www.cbc.ca/webfeed/rss/rss-topstories",
          accept: "*/*",
          userAgent: "curl/8.0 news-bot/0.1 (+ingest)",
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Local Ukrainian reporting adds on-the-ground coverage that broad
          // international feeds can miss.
          url: "https://kyivindependent.com/news-archive/rss/",
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Ukrinform is a high-volume Ukrainian newswire; keep the general
          // topic keyword gate because this feed also carries non-war news.
          url: "https://www.ukrinform.net/rss/block-lastnews",
          sourceKind: "wire",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // The former latest-news feed is valid XML but stopped advancing;
          // the war-scoped feed is current and keeps this lane focused
          // without relying on broad keyword matching.
          url: "https://united24media.com/rss/rubrics/war-in-ukraine.rss",
          fallbackUrls: ["https://united24media.com/rss/rubrics/world.rss"],
          fallbackKeywordFilter: true,
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // RFI and The Independent expose topic-scoped Ukraine feeds, so
          // their publisher taxonomy is the relevance signal.
          url: "https://www.rfi.fr/en/tag/ukraine/rss",
          // Keep a broad RFI alternate available when the topic feed is quiet
          // or its validator returns 304; relevance is re-applied locally.
          fallbackUrls: ["https://www.rfi.fr/en/rss"],
          fallbackKeywordFilter: true,
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://www.independent.co.uk/topic/ukraine/rss",
          keywordFilter: false,
          maxItems: 20,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://www.theguardian.com/world/ukraine/rss",
          fallbackUrls: ["https://www.theguardian.com/international/rss"],
        },
        {
          // Independent Russian-language newsrooms in exile (English editions)
          // report inside Russia where international desks have little access.
          url: "https://meduza.io/rss/en/all",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://www.themoscowtimes.com/rss/news",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://novayagazeta.eu/feed/rss/en",
          maxItems: 20,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Ukrainian national outlets alongside Kyiv Independent/Ukrinform.
          url: "https://www.pravda.com.ua/eng/rss/",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://euromaidanpress.com/feed/",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // TASS is Russian state media. Keep it as the Kremlin's stated
          // position, labelled `government` so it is never counted as
          // independent or wire corroboration.
          url: "https://tass.com/rss/v2.xml",
          sourceKind: "government",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Pan-European broadcaster; broad feed, so the topic keyword gate applies.
          url: "https://www.euronews.com/rss?level=theme&name=news",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
      ],
      // Optional broad discovery lane. It activates only when NEWS_API_KEY is
      // configured; publisher RSS remains the credential-free baseline.
      newsApi: {
        query: "Ukraine OR Russia OR Zelensky OR Putin OR Donbas OR Crimea",
        language: "en",
        searchIn: ["title", "description", "content"],
        pageSize: 100,
        fetchTimeoutMs: 20000,
        fetchMaxAttempts: 3,
      },
      keywords: [
        "ukraine",
        "kyiv",
        "russia",
        "zelensky",
        "putin",
        "donbas",
        "crimea",
        "kherson",
        "donetsk",
        "luhansk",
        "pokrovsk",
        "drone strike",
        "ukrainian",
        "russian",
        "moscow",
      ],
      maxAgeHours: 72,
      maxItemsPerFeed: 100,
    },
  },
  {
    slug: "ai-regulation",
    displayName: "AI Safety & Frontier Antitrust",
    icon: "🤖",
    query: {
      rssFeeds: [
        "https://www.theverge.com/rss/index.xml",
        "https://feeds.arstechnica.com/arstechnica/index",
        "https://www.technologyreview.com/feed/",
        "https://feeds.bbci.co.uk/news/technology/rss.xml",
        "https://www.theguardian.com/technology/artificialintelligenceai/rss",
        "https://techcrunch.com/feed/",
        "https://feeds.npr.org/1019/rss.xml",
        "https://api.axios.com/feed/",
        "https://www.bloomberg.com/feeds/markets/news.rss",
        "https://www.wired.com/feed/rss",
        "https://www.ft.com/rss/home",
      ],
      rssSources: [
        {
          url: "https://www.theguardian.com/technology/artificialintelligenceai/rss",
          fallbackUrls: ["https://www.theguardian.com/international/rss"],
        },
        {
          url: "https://feeds.npr.org/1019/rss.xml",
          fallbackUrls: ["https://feeds.npr.org/1001/rss.xml"],
        },
        {
          // The Register exposes an official topic-scoped RSS remapper for
          // its AI + ML section; do not discard valid specialist headlines
          // merely because they omit one of the general topic keywords.
          url: "https://api.theregister.com/api/v1/article?limit=25&orderBy=published&query=tag%3A%22ai%20and%20ml%22&remapper=rss&site_id=2",
          keywordFilter: false,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // A topic-scoped specialist feed improves recall for AI reporting
          // whose headlines use product or research names instead of the
          // general topic keyword list.
          url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://techcrunch.com/category/artificial-intelligence/feed/",
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://arstechnica.com/ai/feed/",
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://www.wired.com/feed/tag/ai/latest/rss",
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // First-party research/product feeds improve recall for releases
          // that general technology desks may cover later or not at all.
          url: "https://openai.com/news/rss.xml",
          sourceKind: "first_party",
          keywordFilter: false,
          maxItems: 40,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Hugging Face publishes a high-volume first-party technical feed;
          // its taxonomy is already AI/ML scoped, so preserve specialist
          // reports that do not use the general topic keyword list.
          url: "https://huggingface.co/blog/feed.xml",
          sourceKind: "first_party",
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://deepmind.google/blog/feed/basic/",
          sourceKind: "first_party",
          keywordFilter: false,
          maxItems: 40,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Nature's machine-learning feed is research evidence, not general
          // reporting; retain it for primary technical developments.
          url: "https://www.nature.com/subjects/machine-learning.rss",
          sourceKind: "research",
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Regulators publish the decisions the technology desks report on:
          // the Commission's digital-policy feed (AI Act, DSA, DMA) and FTC
          // press releases. Both are broad, so the topic keyword gate applies.
          url: "https://digital-strategy.ec.europa.eu/en/rss.xml",
          sourceKind: "government",
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://www.ftc.gov/feeds/press-release.xml",
          sourceKind: "government",
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // The UK AI Security Institute's feed is AI-scoped by construction.
          url: "https://www.gov.uk/government/organisations/ai-security-institute.atom",
          sourceKind: "government",
          keywordFilter: false,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Policy and legal reporting rather than product coverage.
          url: "https://www.politico.eu/section/technology/feed/",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://www.lawfaremedia.org/feeds/articles",
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://www.eff.org/rss/updates.xml",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Non-US and accountability-focused technology reporting.
          url: "https://restofworld.org/feed/latest/",
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://www.404media.co/rss/",
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
      ],
      newsApi: {
        query: '"artificial intelligence" OR OpenAI OR Anthropic OR "AI Act" OR "frontier model" OR antitrust',
        language: "en",
        searchIn: ["title", "description", "content"],
        pageSize: 100,
        fetchTimeoutMs: 20000,
        fetchMaxAttempts: 3,
      },
      keywords: [
        "openai",
        "anthropic",
        "google deepmind",
        "ai safety",
        "frontier model",
        "ai act",
        "ai regulation",
        "alignment",
        "artificial intelligence",
        "generative ai",
        "machine learning",
        "foundation model",
        "compute",
        "semiconductor",
        "antitrust",
      ],
      maxAgeHours: 72,
      maxItemsPerFeed: 100,
    },
  },
  {
    slug: "energy-transition",
    displayName: "Energy Transition & Climate",
    icon: "⚡",
    query: {
      rssFeeds: [
        "https://www.theguardian.com/environment/climate-crisis/rss",
        "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml",
        "https://rss.dw.com/xml/rss-en-science",
        "https://www.france24.com/en/environment/rss",
        "https://feeds.npr.org/1128/rss.xml",
        "https://www.abc.net.au/news/feed/51120/rss.xml",
        "https://www.cbc.ca/webfeed/rss/rss-topstories",
        "https://www.theguardian.com/international/rss",
        "https://www.scmp.com/rss/91/feed/",
        "https://api.axios.com/feed/",
      ],
      rssSources: [
        {
          url: "https://www.theguardian.com/environment/climate-crisis/rss",
          fallbackUrls: ["https://www.theguardian.com/international/rss"],
        },
        {
          url: "https://rss.dw.com/xml/rss-en-science",
          fallbackUrls: ["https://rss.dw.com/xml/rss-en-all"],
        },
        {
          url: "https://www.france24.com/en/environment/rss",
          fallbackUrls: ["https://www.france24.com/en/rss"],
        },
        {
          url: "https://feeds.npr.org/1128/rss.xml",
          fallbackUrls: ["https://feeds.npr.org/1001/rss.xml"],
        },
        {
          // Carbon Brief is a specialist climate-and-energy publication, so
          // the feed itself is already scoped to this topic.
          url: "https://www.carbonbrief.org/feed/",
          fallbackUrls: ["https://www.theguardian.com/environment/climate-crisis/rss"],
          keywordFilter: false,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Keep CBC's shared top-stories lane on the negotiation that avoids
          // its HTTP/2 stream reset under Worker/undici.
          url: "https://www.cbc.ca/webfeed/rss/rss-topstories",
          accept: "*/*",
          userAgent: "curl/8.0 news-bot/0.1 (+ingest)",
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Specialist climate reporting adds investigative and explanatory
          // coverage beyond the general environment desks.
          url: "https://e360.yale.edu/feed.xml",
          sourceKind: "research",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Climate Home News adds policy and negotiation coverage that can be
          // missed by general science feeds.
          url: "https://www.climatechangenews.com/feed/",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // EIA provides primary energy-market data and explanatory reporting;
          // retain only entries matching this topic's transition lexicon.
          url: "https://www.eia.gov/rss/todayinenergy.xml",
          sourceKind: "government",
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://insideclimatenews.org/feed/",
          sourceKind: "publisher",
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://grist.org/feed/",
          sourceKind: "publisher",
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://yaleclimateconnections.org/feed/",
          sourceKind: "research",
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Energy-specific newsrooms: the existing lanes are mostly climate
          // and general science desks, which under-cover grids, storage,
          // solar, and utility regulation.
          url: "https://www.canarymedia.com/rss.rss",
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://heatmap.news/feeds/feed.rss",
          keywordFilter: false,
          maxItems: 30,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://www.theguardian.com/environment/energy/rss",
          keywordFilter: false,
          maxItems: 20,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          // Trade press: utilities/grid, storage, and solar. Utility Dive also
          // carries non-energy infrastructure items, so keep the keyword gate.
          url: "https://www.utilitydive.com/feeds/news/",
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://www.energy-storage.news/feed/",
          keywordFilter: false,
          maxItems: 20,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
        {
          url: "https://www.pv-magazine.com/feed/",
          keywordFilter: false,
          maxItems: 20,
          fetchTimeoutMs: 20_000,
          fetchMaxAttempts: 3,
        },
      ],
      newsApi: {
        query: '"climate change" OR "renewable energy" OR emissions OR solar OR wind OR battery OR nuclear',
        language: "en",
        searchIn: ["title", "description", "content"],
        pageSize: 100,
        fetchTimeoutMs: 20000,
        fetchMaxAttempts: 3,
      },
      keywords: [
        "renewable energy",
        "ev transition",
        "carbon capture",
        "cop",
        "emissions",
        "solar",
        "wind",
        "grid",
        "climate change",
        "renewable",
        "battery",
        "nuclear",
        "electric vehicle",
        "hydrogen",
        "adaptation",
        "carbon",
        "uranium",
      ],
      maxAgeHours: 72,
      maxItemsPerFeed: 100,
    },
  },
] as const;
