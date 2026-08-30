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

export type OutletRating = "high" | "medium" | "low";

export type SeedOutlet = {
  name: string;
  domain: string;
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
  { name: "The Washington Post", domain: "washingtonpost.com", baselineLean: -22, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "high", rssUrl: "https://feeds.washingtonpost.com/rss/world", country: "US" },
  { name: "NPR", domain: "npr.org", baselineLean: -18, baselineSource: "allsides-2026-01", baselineConfidence: 82, rating: "high", rssUrl: "https://feeds.npr.org/1001/rss.xml", country: "US" },
  { name: "BBC News", domain: "bbc.com", baselineLean: -15, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "high", rssUrl: "https://feeds.bbci.co.uk/news/world/rss.xml", country: "UK" },
  { name: "CNN", domain: "cnn.com", baselineLean: -20, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "medium", rssUrl: "http://rss.cnn.com/rss/edition.rss", country: "US" },
  { name: "The Atlantic", domain: "theatlantic.com", baselineLean: -18, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "high", rssUrl: "https://www.theatlantic.com/feed/all/", country: "US" },
  { name: "Politico", domain: "politico.com", baselineLean: -15, baselineSource: "allsides-2026-01", baselineConfidence: 78, rating: "high", rssUrl: "https://www.politico.com/rss/politicopicks.xml", country: "US" },
  { name: "Reuters", domain: "reuters.com", baselineLean: -8, baselineSource: "allsides-2026-01", baselineConfidence: 88, rating: "high", rssUrl: "https://feeds.reuters.com/Reuters/worldNews", country: "UK" },
  { name: "The Boston Globe", domain: "bostonglobe.com", baselineLean: -22, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "high", country: "US" },
  { name: "The New Yorker", domain: "newyorker.com", baselineLean: -25, baselineSource: "allsides-2026-01", baselineConfidence: 75, rating: "high", rssUrl: "https://www.newyorker.com/feed/everything", country: "US" },
  { name: "Bloomberg", domain: "bloomberg.com", baselineLean: -12, baselineSource: "allsides-2026-01", baselineConfidence: 80, rating: "high", rssUrl: "https://feeds.bloomberg.com/markets/news.rss", country: "US" },

  // ── Center ───────────────────────────────────────────────────────
  { name: "Associated Press", domain: "apnews.com", baselineLean: -3, baselineSource: "allsides-2026-01", baselineConfidence: 90, rating: "high", rssUrl: "https://feeds.apnews.com/rss/apf-topnews", country: "US" },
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
];

export const SEED_TOPICS = [
  {
    slug: "russia-ukraine-war",
    displayName: "Russia–Ukraine War",
    icon: "🇺🇦",
    query: {
      rssFeeds: [
        "https://feeds.bbci.co.uk/news/world/europe/rss.xml",
        "https://rss.nytimes.com/services/xml/rss/nyt/Europe.xml",
        "https://www.theguardian.com/world/ukraine/rss",
        "https://www.aljazeera.com/xml/rss/all.xml",
        "https://www.france24.com/en/rss",
        "https://rss.dw.com/xml/rss-en-all",
      ],
      rssSources: [
        {
          url: "https://api.gdeltproject.org/api/v2/doc/doc?query=(ukraine%20OR%20russia%20OR%20zelensky%20OR%20putin)&mode=artlist&maxrecords=50&format=rss&sort=datedesc&timespan=1d",
          keywordFilter: false,
          fetchTimeoutMs: 45000,
          fetchMaxAttempts: 1,
        },
      ],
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
      ],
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
      ],
      rssSources: [
        {
          url: "https://api.gdeltproject.org/api/v2/doc/doc?query=(%22artificial%20intelligence%22%20OR%20%22AI%20Act%22%20OR%20OpenAI%20OR%20Anthropic%20OR%20%22frontier%20model%22)&mode=artlist&maxrecords=50&format=rss&sort=datedesc&timespan=1d",
          keywordFilter: false,
          fetchTimeoutMs: 45000,
          fetchMaxAttempts: 1,
        },
      ],
      keywords: [
        "openai",
        "anthropic",
        "google deepmind",
        "ai safety",
        "frontier model",
        "ai act",
        "ai regulation",
        "alignment",
      ],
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
      ],
      rssSources: [
        {
          url: "https://api.gdeltproject.org/api/v2/doc/doc?query=(%22climate%20change%22%20OR%20%22renewable%20energy%22%20OR%20emissions%20OR%20solar%20OR%20wind)&mode=artlist&maxrecords=50&format=rss&sort=datedesc&timespan=1d",
          keywordFilter: false,
          fetchTimeoutMs: 45000,
          fetchMaxAttempts: 1,
        },
      ],
      keywords: [
        "renewable energy",
        "ev transition",
        "carbon capture",
        "cop",
        "emissions",
        "solar",
        "wind",
        "grid",
      ],
    },
  },
] as const;
