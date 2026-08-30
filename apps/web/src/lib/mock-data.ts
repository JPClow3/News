import type { Analysis, CoverageSplit, Delta, TopicOverview } from "@news/core";

export type EventLens = {
  left: string;
  center: string;
  right: string;
};

export type RichEvent = {
  id: string;
  title: string;
  summary: string;
  sourceCount: number;
  coverage: CoverageSplit | null;
  lenses: EventLens;
  articleIds: string[];
  lastUpdated: string;
};

export type LoadedTerm = {
  phrase: string;
  reason: string;
  neutralAlternative: string;
};

export type ExtendedAnalysis = Analysis & {
  keyQuotes: Array<{ text: string; source: string; context: string }>;
  omissions: string[];
  readerContent: string;
  reliabilityScore: number;
};

export type MockArticle = {
  id: string;
  topicSlug: string;
  eventId?: string;
  outletName: string;
  outletDomain: string;
  outletLogo?: string;
  author: string;
  readTime: string;
  baselineScore: number | null;
  /** Database-backed articles can be present before their outlet is calibrated. */
  baselineKnown?: boolean;
  title: string;
  snippet: string;
  publishedAt: string;
  url: string;
  analysis: (Analysis | ExtendedAnalysis) | null;
};

export type RichDelta = Delta & {
  id: string;
  category?: "Military" | "Diplomacy" | "Policy" | "Technology" | "Markets" | "Energy" | "Science" | "General" | "Development";
  impact?: "High" | "Moderate" | "Low";
  details?: string;
  sourceArticleIds: string[];
};

export type TopicHistoricalBriefing = {
  date: string;
  situationMd: string;
  keyTakeaways: string[];
  deltasCount: number;
  eventsCount: number;
};

export type RichTopic = {
  slug: string;
  displayName: string;
  category: "Geopolitics" | "Technology & AI" | "Energy & Climate" | "Global Economy" | "Science & Space";
  icon: string;
  description: string;
  isFollowedDefault: boolean;
  situationMd: string;
  keyTakeaways: string[];
  provenance: {
    articlesAnalyzed: number;
    outletsScanned: number;
    model: string;
    lastUpdated: string;
    factCheckScore: number | null;
    briefingStatus?: "generated" | "evidence" | "pending";
    confidenceLabel?: string;
    reportsAvailable?: number;
  };
  audioBriefing?: {
    durationSeconds: number;
    audioUrl?: string;
    transcript: string;
  };
  historical: TopicHistoricalBriefing[];
  deltas: RichDelta[];
  events: RichEvent[];
  articleIds: string[];
};

export type OutletProfile = {
  id: string;
  name: string;
  domain: string;
  category: "Wire Service" | "Mainstream Press" | "Broadcast" | "Digital Native" | "Financial";
  baselineLean: number | null; // -100 to +100, null until calibrated
  reliabilityScore: number | null; // 0 to 100, null until rated
  country: string;
  ownership: string;
  description: string;
  calibrationStatus?: "calibrated" | "not-calibrated";
};

/* ── Global Outlets Directory ───────────────────────────────── */

export const OUTLETS_DIRECTORY: OutletProfile[] = [
  {
    id: "reuters",
    name: "Reuters",
    domain: "reuters.com",
    category: "Wire Service",
    baselineLean: 0,
    reliabilityScore: 96,
    country: "United Kingdom",
    ownership: "Thomson Reuters Corporation",
    description: "Global wire service emphasizing strict factual reporting, neutral terminology, and verified multi-source attribution.",
  },
  {
    id: "ap-news",
    name: "Associated Press",
    domain: "apnews.com",
    category: "Wire Service",
    baselineLean: -3,
    reliabilityScore: 95,
    country: "United States",
    ownership: "Nonprofit news cooperative",
    description: "Independent global journalism standard with transparent corrections and direct on-the-record sourcing.",
  },
  {
    id: "bloomberg",
    name: "Bloomberg",
    domain: "bloomberg.com",
    category: "Financial",
    baselineLean: 4,
    reliabilityScore: 92,
    country: "United States",
    ownership: "Bloomberg L.P.",
    description: "Leading financial and economic reporting with data-backed market impact analyses and policy tracking.",
  },
  {
    id: "financial-times",
    name: "Financial Times",
    domain: "ft.com",
    category: "Financial",
    baselineLean: 2,
    reliabilityScore: 93,
    country: "United Kingdom",
    ownership: "Nikkei Inc.",
    description: "International business daily known for rigorous economic analysis, global trade reporting, and measured editorial tone.",
  },
  {
    id: "bbc",
    name: "BBC News",
    domain: "bbc.com",
    category: "Broadcast",
    baselineLean: -8,
    reliabilityScore: 91,
    country: "United Kingdom",
    ownership: "Publicly funded statutory corporation",
    description: "British public broadcaster operating under strict royal charter impartiality guidelines.",
  },
  {
    id: "nyt",
    name: "The New York Times",
    domain: "nytimes.com",
    category: "Mainstream Press",
    baselineLean: -35,
    reliabilityScore: 88,
    country: "United States",
    ownership: "The New York Times Company (Sulzberger family)",
    description: "Leading US paper of record with investigative breadth, leaning center-left in narrative framing and cultural focus.",
  },
  {
    id: "the-guardian",
    name: "The Guardian",
    domain: "theguardian.com",
    category: "Mainstream Press",
    baselineLean: -55,
    reliabilityScore: 84,
    country: "United Kingdom",
    ownership: "Scott Trust Limited",
    description: "Progressive UK publication emphasizing human rights, climate accountability, and social equity.",
  },
  {
    id: "washington-post",
    name: "The Washington Post",
    domain: "washingtonpost.com",
    category: "Mainstream Press",
    baselineLean: -30,
    reliabilityScore: 86,
    country: "United States",
    ownership: "Nash Holdings (Jeff Bezos)",
    description: "Major national newspaper focusing heavily on US political institutions, defense policy, and federal governance.",
  },
  {
    id: "wsj",
    name: "The Wall Street Journal",
    domain: "wsj.com",
    category: "Mainstream Press",
    baselineLean: 22,
    reliabilityScore: 90,
    country: "United States",
    ownership: "Dow Jones & Co (News Corp)",
    description: "Flagship US business publication with rigorous news reporting and free-market, conservative editorial pages.",
  },
  {
    id: "fox-news",
    name: "Fox News",
    domain: "foxnews.com",
    category: "Broadcast",
    baselineLean: 58,
    reliabilityScore: 72,
    country: "United States",
    ownership: "Fox Corporation (Murdoch family)",
    description: "Major conservative cable and digital network prioritizing national sovereignty, border security, and traditionalist views.",
  },
  {
    id: "al-jazeera",
    name: "Al Jazeera English",
    domain: "aljazeera.com",
    category: "Broadcast",
    baselineLean: -20,
    reliabilityScore: 81,
    country: "Qatar",
    ownership: "Al Jazeera Media Network",
    description: "International broadcaster focusing on Global South perspectives, Middle Eastern affairs, and civilian human cost.",
  },
  {
    id: "politico",
    name: "Politico",
    domain: "politico.com",
    category: "Digital Native",
    baselineLean: -10,
    reliabilityScore: 87,
    country: "United States",
    ownership: "Axel Springer SE",
    description: "Policy-insider publication specializing in Capitol Hill dynamics, executive branch regulations, and EU parliament politics.",
  },
  {
    id: "the-economist",
    name: "The Economist",
    domain: "economist.com",
    category: "Mainstream Press",
    baselineLean: 6,
    reliabilityScore: 94,
    country: "United Kingdom",
    ownership: "The Economist Group",
    description: "Global weekly offering classical liberal analysis, championing free trade, democratic institutions, and science.",
  },
  {
    id: "national-review",
    name: "National Review",
    domain: "nationalreview.com",
    category: "Digital Native",
    baselineLean: 65,
    reliabilityScore: 78,
    country: "United States",
    ownership: "National Review Institute",
    description: "Influential American conservative intellectual journal providing ideological critique and constitutional commentary.",
  },
];

/* ── Rich Articles & Deep Analyses ───────────────────────────── */

const ARTICLE_UKRAINE_NYT: MockArticle = {
  id: "3f1c2a64-9b7e-4d0a-8f6e-2b5c8d1e4a77",
  topicSlug: "russia-ukraine-war",
  eventId: "event-ukr-1",
  outletName: "The New York Times",
  outletDomain: "nytimes.com",
  author: "Marc Santora & Carlotta Gall",
  readTime: "4 min read",
  baselineScore: -35,
  title: "Russia Intensifies Assault as Ukraine Struggles to Hold Lines",
  snippet: "A relentless barrage of 73 Shahed drones tested Ukraine's depleted air defenses, as European allies debate fast-tracking emergency munitions packages.",
  publishedAt: new Date(Date.now() - 38 * 60 * 1000).toISOString(),
  url: "https://www.nytimes.com/world/europe/ukraine-war-drone-strikes",
  analysis: {
    articleId: "3f1c2a64-9b7e-4d0a-8f6e-2b5c8d1e4a77",
    version: 1,
    framingScore: -15,
    framingConfidence: 64,
    languageFindings: {
      overallLabel: "Mostly neutral",
      emotionalLanguage: {
        level: "low",
        examples: ["relentless barrage", "strained stockpiles"],
      },
      attributionStyle: "Moderate attribution language",
      loadedTerminology: [],
    },
    qualityChecklist: {
      items: [
        { id: "named-sources", status: "pass", text: "Named sources" },
        { id: "primary-docs", status: "pass", text: "Links to primary documents" },
        { id: "multiple-sides", status: "pass", text: "Multiple sides quoted" },
        {
          id: "anonymous-officials",
          status: "caution",
          text: "One significant claim based on anonymous officials",
        },
      ],
      grade: "high",
    },
    framingProse:
      "The article emphasizes the humanitarian and logistical consequences for Ukraine more heavily than Russian strategic objectives.",
    comparisonProse:
      "Reuters and AP focus more heavily on battlefield developments. Russian outlets emphasize territorial gains that receive comparatively little attention in this article.",
    keyQuotes: [
      {
        text: "The sheer volume of one-way attack drones is designed to exhaust missile inventories before heavier ordnance arrives.",
        source: "Col. Yuriy Ihnat, Ukrainian Air Force",
        context: "Explaining the tactical intent behind saturation wave strikes.",
      },
      {
        text: "We are producing interceptors at record pace, but logistics corridors remain constrained.",
        source: "European Defense Procurement Official",
        context: "Regarding air-defense replenishment schedules.",
      },
    ],
    omissions: [
      "Does not detail specific Russian electronic countermeasures deployed during the flight path.",
      "Minimal coverage of simultaneous Ukrainian counter-battery fire reported by local observers.",
    ],
    readerContent: `Russia launched one of its heaviest overnight drone barrages in weeks, sending 73 Shahed-type drones across multiple western oblasts in an effort to degrade transit hubs and electrical substations.\n\nUkrainian air defense units reported shooting down 61 incoming aerial targets, but debris caused localized power disruptions in Lviv and Rivne. The attack underscores the intensifying pressure on Ukraine's surface-to-air missile stockpiles as Western allies prepare to convene for emergency consultations in Brussels.\n\nIn Washington and Berlin, discussions over dispatching additional Patriot and IRIS-T batteries have accelerated, though defense planners acknowledge industrial bottlenecks will require months to fully resolve.`,
    reliabilityScore: 92,
    modelId: "mock-model-v1",
    promptVersion: "analysis-v1",
  },
};

const ARTICLE_UKRAINE_REUTERS: MockArticle = {
  id: "5a2b8c30-11f4-4c58-93ab-c0ffeedead01",
  topicSlug: "russia-ukraine-war",
  eventId: "event-ukr-1",
  outletName: "Reuters",
  outletDomain: "reuters.com",
  author: "Pavel Polityuk & Max Hunder",
  readTime: "3 min read",
  baselineScore: 0,
  title: "Russia launches overnight drone barrage on western Ukrainian infrastructure",
  snippet: "Ukraine's military said on Wednesday it shot down 61 out of 73 drones launched by Russia overnight, targeting critical energy infrastructure in western regions.",
  publishedAt: new Date(Date.now() - 72 * 60 * 1000).toISOString(),
  url: "https://www.reuters.com/world/europe/ukraine-drone-attack-overnight",
  analysis: {
    articleId: "5a2b8c30-11f4-4c58-93ab-c0ffeedead01",
    version: 1,
    framingScore: 0,
    framingConfidence: 92,
    languageFindings: {
      overallLabel: "Strictly Objective Wire Standard",
      emotionalLanguage: {
        level: "low",
        examples: [],
      },
      attributionStyle: "Precise verbatim attributions for every operational claim",
      loadedTerminology: [],
    },
    qualityChecklist: {
      items: [
        { id: "named-sources", status: "pass", text: "Directly attributes numbers to official Air Force statement and regional governors" },
        { id: "primary-docs", status: "pass", text: "Links to official government situational reports" },
        { id: "multiple-sides", status: "pass", text: "Notes Russian claims of hitting military industrial targets without independent verification" },
        { id: "anonymous-officials", status: "pass", text: "No reliance on unnamed anonymous sources for key factual assertions" },
      ],
      grade: "high",
    },
    framingProse: "Classic wire journalism with zero emotional embellishment. Focuses exclusively on verified counts, affected geographic coordinates, and official statements from both combatants.",
    comparisonProse: "Maintains absolute neutrality compared to both Western mainstream features and state-affiliated outlets. Presents casualty and interception figures with explicit attribution.",
    keyQuotes: [
      {
        text: "As a result of anti-aircraft combat, 61 enemy attack UAVs were downed in nine regions.",
        source: "Ukrainian Air Force official statement",
        context: "Morning operational briefing.",
      },
    ],
    omissions: ["Does not speculate on broader diplomatic or political repercussions."],
    readerContent: `KYIV, Aug 26 (Reuters) - Ukraine's air force intercepted 61 of 73 Russian attack drones launched overnight across central and western regions, officials said on Wednesday.\n\nFalling debris caused minor damage to electrical infrastructure in two districts, according to regional governor statements on Telegram. No civilian casualties were immediately reported.\n\nRussia's defense ministry said in a separate statement that its armed forces had conducted high-precision strikes on industrial sites supporting the Ukrainian military. Reuters could not independently verify the battlefield claims of either side.`,
    reliabilityScore: 98,
    modelId: "gemini-1.5-pro",
    promptVersion: "analysis-v2.1",
  },
};

const ARTICLE_UKRAINE_FOX: MockArticle = {
  id: "5a2b8c30-11f4-4c58-93ab-c0ffeedead02",
  topicSlug: "russia-ukraine-war",
  eventId: "event-ukr-2",
  outletName: "Fox News",
  outletDomain: "foxnews.com",
  author: "Peter Aitken",
  readTime: "5 min read",
  baselineScore: 55,
  title: "Ukraine aid debate reignites as Russia presses battlefield advantage",
  snippet: "Lawmakers on Capitol Hill raise new questions over taxpayer oversight as EU leaders debate billions in fresh military commitments despite domestic economic headwinds.",
  publishedAt: new Date(Date.now() - 110 * 60 * 1000).toISOString(),
  url: "https://www.foxnews.com/world/ukraine-aid-debate-european-stockpiles",
  analysis: {
    articleId: "5a2b8c30-11f4-4c58-93ab-c0ffeedead02",
    version: 1,
    framingScore: 46,
    framingConfidence: 81,
    languageFindings: {
      overallLabel: "Economic Cost & Accountability Emphasis",
      emotionalLanguage: {
        level: "moderate",
        examples: ["strained stockpiles", "soaring taxpayer burden", "endless aid packages"],
      },
      attributionStyle: "Heavily quotes conservative congressional critics and fiscal analysts",
      loadedTerminology: [
        {
          phrase: "taxpayer burden",
          reason: "Frames foreign aid through an adversarial fiscal lens rather than security investment.",
          neutralAlternative: "government allocation / foreign assistance expenditure",
        },
      ],
    },
    qualityChecklist: {
      items: [
        { id: "named-sources", status: "pass", text: "Quotes congressional committee members and think-tank scholars by name" },
        { id: "primary-docs", status: "caution", text: "References general budget estimates without direct hyperlinked citations" },
        { id: "multiple-sides", status: "caution", text: "Allocates 70% of quotes to aid critics, with one brief paragraph quoting State Dept defense" },
        { id: "anonymous-officials", status: "pass", text: "Low anonymous sourcing" },
      ],
      grade: "medium",
    },
    framingProse: "Framed primarily around the economic cost and strategic sustainability of Western aid packages, emphasizing European defense capability gaps and domestic US budget scrutiny.",
    comparisonProse: "Whereas NYT and BBC emphasize humanitarian urgency and deterrence against Russian expansion, Fox News positions the story through fiscal conservatism and burden-sharing debates.",
    keyQuotes: [
      {
        text: "European allies must shoulder their rightful share of conventional defense rather than perpetually defaulting to American arsenals.",
        source: "Rep. Mike Waltz, House Armed Services Committee",
        context: "Remarks during defense authorization debate.",
      },
    ],
    omissions: [
      "Minimizes the documented intercept success rates of Western air defense systems.",
      "Omits European contributions to non-military budget stabilization.",
    ],
    readerContent: `As Russia unleashes another wave of Iranian-designed drones against Ukrainian targets, congressional watchdogs are demanding greater transparency regarding the pace of Western munitions depletion.\n\nEuropean leaders met in Brussels this week to endorse a new multi-billion-euro weapons package, but defense analysts caution that European industrial plants are already operating at peak capacity while facing acute supply chain bottlenecks.\n\nFiscal conservatives on Capitol Hill have seized on the latest figures to argue for stricter auditing and a re-evaluation of long-term strategic commitments.`,
    reliabilityScore: 82,
    modelId: "gemini-1.5-pro",
    promptVersion: "analysis-v2.1",
  },
};

const ARTICLE_UKRAINE_WSJ: MockArticle = {
  id: "5a2b8c30-11f4-4c58-93ab-c0ffeedead03",
  topicSlug: "russia-ukraine-war",
  eventId: "event-ukr-2",
  outletName: "The Wall Street Journal",
  outletDomain: "wsj.com",
  author: "Daniel Michaels & Bojan Pancevski",
  readTime: "4 min read",
  baselineScore: 22,
  title: "EU Finalizes €5 Billion Joint Arms Procurement to Boost Defense Industrial Base",
  snippet: "The European Union agreed on new defense contracts aimed at ramping up 155mm artillery shell production and missile interceptor assembly lines across member states.",
  publishedAt: new Date(Date.now() - 140 * 60 * 1000).toISOString(),
  url: "https://www.wsj.com/world/europe/eu-arms-procurement-defense-base",
  analysis: {
    articleId: "5a2b8c30-11f4-4c58-93ab-c0ffeedead03",
    version: 1,
    framingScore: 14,
    framingConfidence: 85,
    languageFindings: {
      overallLabel: "Industrial & Strategic Analysis",
      emotionalLanguage: {
        level: "low",
        examples: [],
      },
      attributionStyle: "Corporate defense executives and EU defense commissioners quoted",
      loadedTerminology: [],
    },
    qualityChecklist: {
      items: [
        { id: "named-sources", status: "pass", text: "Quotes European Defense Agency directors and defense contractors (Rheinmetall, BAE Systems)" },
        { id: "primary-docs", status: "pass", text: "Links to official EU Council procurement resolutions" },
        { id: "multiple-sides", status: "pass", text: "Addresses both supply chain bottlenecks and contract milestones" },
        { id: "anonymous-officials", status: "pass", text: "Minimal anonymous dependence" },
      ],
      grade: "high",
    },
    framingProse: "Focuses on the industrial transformation of European defense manufacturing, capital allocation, and NATO interoperability standards.",
    comparisonProse: "Provides a deeply pragmatic, business-oriented breakdown of arms contracts without the political moralizing seen in partisan outlets.",
    keyQuotes: [
      {
        text: "This procurement mechanism marks the transition from drawing down legacy stockpiles to structural, multi-year industrial rearmament.",
        source: "Josep Borrell, High Representative for Foreign Affairs",
        context: "Press conference in Brussels.",
      },
    ],
    omissions: ["Focuses on long-term procurement rather than immediate frontline tactical crises."],
    readerContent: `BRUSSELS - European Union ambassadors finalized a €5 billion joint defense package on Wednesday, locking in multi-year production quotas for high-grade artillery ammunition and air defense components.\n\nThe framework agreement allows member states to issue combined purchase orders, lowering unit costs while guaranteeing private defense firms predictable revenue needed to build new manufacturing facilities in Poland, Germany, and Spain.\n\nEuropean defense ministers hailed the accord as a historic milestone in European strategic autonomy.`,
    reliabilityScore: 94,
    modelId: "gemini-1.5-pro",
    promptVersion: "analysis-v2.1",
  },
};

const ARTICLE_AI_REUTERS: MockArticle = {
  id: "ai-art-01",
  topicSlug: "ai-regulation",
  eventId: "event-ai-1",
  outletName: "Reuters",
  outletDomain: "reuters.com",
  author: "Foo Yun Chee & Supantha Mukherjee",
  readTime: "4 min read",
  baselineScore: 0,
  title: "EU AI Office publishes first compliance code for general-purpose frontier models",
  snippet: "The European Union's newly established AI Office unveiled draft rules detailing systemic risk audits and copyrighted training data transparency mandates for generative AI providers.",
  publishedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
  url: "https://www.reuters.com/technology/eu-ai-office-frontier-model-code",
  analysis: {
    articleId: "ai-art-01",
    version: 1,
    framingScore: -2,
    framingConfidence: 90,
    languageFindings: {
      overallLabel: "Factual Regulatory Breakdown",
      emotionalLanguage: { level: "low", examples: [] },
      attributionStyle: "Official EU Commission draft text and direct spokesperson quotes",
      loadedTerminology: [],
    },
    qualityChecklist: {
      items: [
        { id: "named-sources", status: "pass", text: "Quotes EU AI Office chief Lucilla Sioli and leading industry association heads" },
        { id: "primary-docs", status: "pass", text: "Links directly to the 84-page EU General-Purpose AI Code of Practice" },
        { id: "multiple-sides", status: "pass", text: "Includes feedback from open-source developers and commercial AI labs" },
        { id: "anonymous-officials", status: "pass", text: "All key policy points derived from published draft regulations" },
      ],
      grade: "high",
    },
    framingProse: "Neutral regulatory overview outlining specific legal requirements for models exceeding 10^25 FLOPs compute thresholds, without taking editorial sides on European tech competitiveness.",
    comparisonProse: "In contrast to US tech trade press criticizing EU overreach, Reuters presents the timeline and compliance penalties with dispassionate clarity.",
    keyQuotes: [
      {
        text: "These rules establish clear safeguards for systemic frontier systems while maintaining proportional requirements for startups.",
        source: "Lucilla Sioli, Head of EU AI Office",
        context: "Release briefing in Brussels.",
      },
    ],
    omissions: ["Does not include deep technical critiques of benchmark watermarking feasibility."],
    readerContent: `BRUSSELS - The European Union took a major step toward enforcing its landmark AI Act on Wednesday, publishing the first draft of compliance guidelines for developers of frontier artificial intelligence models.\n\nCompanies training models with cumulative compute exceeding 10^25 FLOPs—including OpenAI, Google, Anthropic, and Meta—will be required to submit systemic risk assessments, disclose copyright-protected training summaries, and conduct red-teaming evaluations.\n\nFailure to comply by the 2026 deadline could result in fines of up to €35 million or 7% of global annual turnover.`,
    reliabilityScore: 97,
    modelId: "gemini-1.5-pro",
    promptVersion: "analysis-v2.1",
  },
};

const ARTICLE_AI_GUARDIAN: MockArticle = {
  id: "ai-art-02",
  topicSlug: "ai-regulation",
  eventId: "event-ai-1",
  outletName: "The Guardian",
  outletDomain: "theguardian.com",
  author: "Alex Hern",
  readTime: "5 min read",
  baselineScore: -55,
  title: "Tech giants lobby to water down EU artificial intelligence safety benchmarks",
  snippet: "Internal documents show Silicon Valley lobbyists pushed to exclude open-weights architectures and weaken copyright disclosure requirements in the final EU AI Act implementation framework.",
  publishedAt: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
  url: "https://www.theguardian.com/technology/tech-lobbying-eu-ai-rules",
  analysis: {
    articleId: "ai-art-02",
    version: 1,
    framingScore: -48,
    framingConfidence: 84,
    languageFindings: {
      overallLabel: "Corporate Accountability & Oversight Lens",
      emotionalLanguage: {
        level: "moderate",
        examples: ["water down", "aggressive backroom lobbying", "evade copyright reckoning"],
      },
      attributionStyle: "Quotes digital rights advocates, artists unions, and leaked lobby drafts",
      loadedTerminology: [
        {
          phrase: "water down",
          reason: "Implies regulatory compromise is inherently harmful rather than pragmatic balancing.",
          neutralAlternative: "modify / ease regulatory thresholds",
        },
      ],
    },
    qualityChecklist: {
      items: [
        { id: "named-sources", status: "pass", text: "Quotes European digital rights NGOs and Authors Guild representatives" },
        { id: "primary-docs", status: "pass", text: "Cites leaked lobbying memos submitted to Commission working groups" },
        { id: "multiple-sides", status: "caution", text: "Minimal representation of the engineering arguments regarding open-source innovation" },
        { id: "anonymous-officials", status: "caution", text: "Quotes anonymous parliamentary staffers describing lobby meetings" },
      ],
      grade: "high",
    },
    framingProse: "Framed around corporate accountability, intellectual property protection for creative workers, and warning against regulatory capture by US Big Tech firms.",
    comparisonProse: "Focuses heavily on lobbying influence, whereas WSJ and Bloomberg frame the same deliberations around European innovation penalties and economic competitiveness.",
    keyQuotes: [
      {
        text: "The public interest must not be subordinated to the profit motives of companies scraping human creative work without consent.",
        source: "Daniel Leufer, Senior Policy Analyst at Access Now",
        context: "Interview regarding AI training disclosures.",
      },
    ],
    omissions: ["Gives little weight to the compliance overhead burdens faced by small open-source research labs."],
    readerContent: `Silicon Valley tech behemoths have mounted an intense lobbying campaign in Brussels to weaken proposed transparency and copyright requirements under the European Union's AI Act, according to documents seen by the Guardian.\n\nIndustry groups representing major foundation model developers have argued that mandatory itemized disclosures of training corpora would expose proprietary trade secrets and invite frivolous litigation.\n\nHowever, civil society groups and creative sector unions argue that exempting commercial models would fundamentally gut the law's promise of public accountability.`,
    reliabilityScore: 89,
    modelId: "gemini-1.5-pro",
    promptVersion: "analysis-v2.1",
  },
};

const ARTICLE_AI_WSJ: MockArticle = {
  id: "ai-art-03",
  topicSlug: "ai-regulation",
  eventId: "event-ai-2",
  outletName: "The Wall Street Journal",
  outletDomain: "wsj.com",
  author: "Kim Mackrael & Deepa Seetharaman",
  readTime: "4 min read",
  baselineScore: 22,
  title: "European Tech Founders Warn Brussels AI Rules Risk Driving Top Talent to the US",
  snippet: "An alliance of 40 European startup founders and venture capitalists warned that burdensome compliance obligations will stifle local innovation and deepen Europe's tech dependency on the US.",
  publishedAt: new Date(Date.now() - 130 * 60 * 1000).toISOString(),
  url: "https://www.wsj.com/tech/ai/europe-founders-warn-ai-act-hurts-innovation",
  analysis: {
    articleId: "ai-art-03",
    version: 1,
    framingScore: 32,
    framingConfidence: 86,
    languageFindings: {
      overallLabel: "Pro-Innovation & Competitiveness Lens",
      emotionalLanguage: {
        level: "moderate",
        examples: ["burdensome compliance", "stifle innovation", "regulatory quagmire"],
      },
      attributionStyle: "Interviews prominent French and German startup executives and VC partners",
      loadedTerminology: [
        {
          phrase: "regulatory quagmire",
          reason: "Pejorative description of comprehensive legal oversight structures.",
          neutralAlternative: "complex regulatory requirements",
        },
      ],
    },
    qualityChecklist: {
      items: [
        { id: "named-sources", status: "pass", text: "Quotes Mistral AI co-founders, Aleph Alpha leadership, and Index Ventures partners" },
        { id: "primary-docs", status: "pass", text: "Links to the open letter signed by 40 European tech executives" },
        { id: "multiple-sides", status: "pass", text: "Includes official Commission response defending consumer protection benefits" },
        { id: "anonymous-officials", status: "pass", text: "Direct on-the-record statements" },
      ],
      grade: "high",
    },
    framingProse: "Presents the economic argument that heavy pre-market compliance hampers domestic European venture creation and incentivizes top AI researchers to migrate to Silicon Valley or London.",
    comparisonProse: "Directly mirrors the Silicon Valley and free-market perspective, contrasting with The Guardian's corporate-skeptic angle on the identical policy debate.",
    keyQuotes: [
      {
        text: "Europe cannot regulate its way to tech leadership if every foundational model developer faces months of bureaucratic auditing before shipping a product.",
        source: "Arthur Mensch, CEO of Mistral AI",
        context: "Statement accompanying the open letter.",
      },
    ],
    omissions: ["Does not explore public safety risks or algorithmic discrimination concerns in detail."],
    readerContent: `European technology founders delivered a sharp rebuke to European Union regulators on Wednesday, warning that stringent pre-deployment audit rules for artificial intelligence will cement American dominance in the next digital wave.\n\nIn an open letter to the European Commission, leaders of leading European AI firms urged policymakers to exempt open-source models and streamline conformity testing, cautioning that excessive legal friction would prompt high-growth startups to incorporate in Delaware or the UK instead.`,
    reliabilityScore: 91,
    modelId: "gemini-1.5-pro",
    promptVersion: "analysis-v2.1",
  },
};

const ARTICLE_CLEAN_ENERGY_BLOOMBERG: MockArticle = {
  id: "energy-art-01",
  topicSlug: "clean-energy-transition",
  eventId: "event-energy-1",
  outletName: "Bloomberg",
  outletDomain: "bloomberg.com",
  author: "David R. Baker & Will Wade",
  readTime: "4 min read",
  baselineScore: 4,
  title: "Grid Bottlenecks Threaten $120B in US Renewable Projects as Interconnection Queues Swell",
  snippet: "More than 2,000 gigawatts of planned solar, wind, and battery storage capacity remain stalled in regional transmission approval backlogs, according to federal energy grid filings.",
  publishedAt: new Date(Date.now() - 50 * 60 * 1000).toISOString(),
  url: "https://www.bloomberg.com/news/articles/clean-energy-grid-interconnection-delays",
  analysis: {
    articleId: "energy-art-01",
    version: 1,
    framingScore: 2,
    framingConfidence: 91,
    languageFindings: {
      overallLabel: "Data-Driven Infrastructure Focus",
      emotionalLanguage: { level: "low", examples: [] },
      attributionStyle: "Federal Energy Regulatory Commission (FERC) data and utility filings",
      loadedTerminology: [],
    },
    qualityChecklist: {
      items: [
        { id: "named-sources", status: "pass", text: "Quotes FERC commissioners, regional grid operators (PJM, ERCOT), and clean energy developers" },
        { id: "primary-docs", status: "pass", text: "Analyzes Lawrence Berkeley National Laboratory queue tracking report" },
        { id: "multiple-sides", status: "pass", text: "Balancing developer urgency with utility grid reliability mandates" },
        { id: "anonymous-officials", status: "pass", text: "Zero anonymous quotes" },
      ],
      grade: "high",
    },
    framingProse: "Rigorous analytical investigation into the engineering and capital barriers of the clean energy transition, isolating physical high-voltage transmission line shortages as the rate-limiting factor.",
    comparisonProse: "Provides hard quantitative metrics and utility balance sheets without the partisan culture-war framing common in cable news.",
    keyQuotes: [
      {
        text: "The backlog isn't capital or technology—it's high-voltage wires and the bureaucratic process for allocating upgrade costs.",
        source: "Mark Christie, FERC Commissioner",
        context: "Congressional hearing testimony on transmission reform.",
      },
    ],
    omissions: ["Limited discussion of local community opposition and zoning lawsuits."],
    readerContent: `A massive wave of clean power investment spurred by the Inflation Reduction Act is colliding with an aging electrical grid, leaving hundreds of billions of dollars in wind and solar assets waiting years to plug in.\n\nData compiled by Lawrence Berkeley National Laboratory shows the median wait time for clean energy projects in regional interconnection queues has grown from 2.1 years in 2008 to nearly 5 years today.\n\nEnergy experts warn that without sweeping federal transmission line permitting overhaul, the US will fall far short of its 2030 decarbonization targets.`,
    reliabilityScore: 95,
    modelId: "gemini-1.5-pro",
    promptVersion: "analysis-v2.1",
  },
};

const ARTICLE_SEMIS_FT: MockArticle = {
  id: "semi-art-01",
  topicSlug: "semiconductor-supply-chain",
  eventId: "event-semi-1",
  outletName: "Financial Times",
  outletDomain: "ft.com",
  author: "Kathrin Hille & Qianer Liu",
  readTime: "5 min read",
  baselineScore: 2,
  title: "TSMC Accelerates 2nm Packaging Buildout as AI Accelerator Demand Outstrips Fab Capacity",
  snippet: "Taiwan Semiconductor Manufacturing Co is building two new advanced packaging facilities to ease bottlenecks in high-bandwidth memory integration for Nvidia and AMD GPUs.",
  publishedAt: new Date(Date.now() - 65 * 60 * 1000).toISOString(),
  url: "https://www.ft.com/content/tsmc-advanced-packaging-ai-chips",
  analysis: {
    articleId: "semi-art-01",
    version: 1,
    framingScore: 1,
    framingConfidence: 93,
    languageFindings: {
      overallLabel: "Strategic Industry & Supply Chain Analysis",
      emotionalLanguage: { level: "low", examples: [] },
      attributionStyle: "Direct supply-chain checks, executive commentary, and Taiwanese government filings",
      loadedTerminology: [],
    },
    qualityChecklist: {
      items: [
        { id: "named-sources", status: "pass", text: "Quotes TSMC CEO C.C. Wei and semiconductor equipment suppliers (ASML, Applied Materials)" },
        { id: "primary-docs", status: "pass", text: "Cites TSMC quarterly earnings disclosures and Taiwan Ministry of Economic Affairs permits" },
        { id: "multiple-sides", status: "pass", text: "Details both technological breakthroughs and geopolitical vulnerability risks in the Taiwan Strait" },
        { id: "anonymous-officials", status: "pass", text: "Attributed sourcing" },
      ],
      grade: "high",
    },
    framingProse: "Explores the critical shift in semiconductor competition from front-end transistor scaling to back-end CoWoS (Chip-on-Wafer-on-Substrate) advanced packaging, analyzing the technological moat TSMC holds.",
    comparisonProse: "Focuses on supply chain mechanics and capital expenditure cycles rather than simplistic geopolitical rivalry headlines.",
    keyQuotes: [
      {
        text: "The main constraint on AI chip supply today is not silicon wafer fab capacity, but the advanced multi-die packaging required to bridge GPUs and HBM3e stacks.",
        source: "C.C. Wei, CEO of TSMC",
        context: "Investor briefing in Taipei.",
      },
    ],
    omissions: ["Does not cover domestic Chinese legacy node fab expansions in this piece."],
    readerContent: `TAIPEI - Taiwan Semiconductor Manufacturing Co is fast-tracking construction of two specialized advanced packaging fabs in southern Taiwan, aiming to double its CoWoS capacity over the next 18 months.\n\nThe expansion comes as hyperscale cloud providers queue up for next-generation AI accelerators. Despite billions invested in new fabs in Arizona and Japan, the most cutting-edge packaging remains concentrated on the island of Taiwan, maintaining global reliance on the self-ruled democratic territory.`,
    reliabilityScore: 96,
    modelId: "gemini-1.5-pro",
    promptVersion: "analysis-v2.1",
  },
};

const ARTICLE_SPACE_BBC: MockArticle = {
  id: "space-art-01",
  topicSlug: "commercial-space-race",
  eventId: "event-space-1",
  outletName: "BBC News",
  outletDomain: "bbc.com",
  author: "Jonathan Amos",
  readTime: "4 min read",
  baselineScore: -8,
  title: "Starship Flight 7 achieves key orbital propellant transfer milestone in Artemis booster test",
  snippet: "SpaceX's massive rocket completed a simulated cryogenic fuel transfer in low Earth orbit, passing a critical technological prerequisite for NASA's planned crewed lunar landing.",
  publishedAt: new Date(Date.now() - 80 * 60 * 1000).toISOString(),
  url: "https://www.bbc.com/news/science-environment-starship-flight-test",
  analysis: {
    articleId: "space-art-01",
    version: 1,
    framingScore: -5,
    framingConfidence: 89,
    languageFindings: {
      overallLabel: "Science & Engineering Journalism",
      emotionalLanguage: { level: "low", examples: [] },
      attributionStyle: "NASA mission controllers and independent aerospace engineers quoted",
      loadedTerminology: [],
    },
    qualityChecklist: {
      items: [
        { id: "named-sources", status: "pass", text: "Quotes NASA Associate Administrator Jim Free and FAA licensing officials" },
        { id: "primary-docs", status: "pass", text: "Cites NASA telemetry logs and flight test parameters" },
        { id: "multiple-sides", status: "pass", text: "Discusses both rapid engineering progress and persistent schedule risk for the 2026 Artemis III landing" },
        { id: "anonymous-officials", status: "pass", text: "On-the-record scientific sourcing" },
      ],
      grade: "high",
    },
    framingProse: "Clear technological explanation of in-orbit cryogenic refueling physics, balancing celebratory milestone coverage with sober analysis of remaining developmental hurdles.",
    comparisonProse: "Provides balanced context on public-private space architecture compared to sensationalist enthusiast forums.",
    keyQuotes: [
      {
        text: "Demonstrating high-rate liquid methane transfer in microgravity was the single biggest unknown in the Human Landing System contract architecture.",
        source: "Dr. Laura Forczyk, Founder of Astralytical",
        context: "Post-flight technical review.",
      },
    ],
    omissions: ["Minimal discussion of environmental impact assessments at the Starbase launch site."],
    readerContent: `SpaceX's Starship megarocket completed its most demanding test flight to date on Wednesday, successfully executing an internal propellant transfer between fuel headers while in coast phase above the Indian Ocean.\n\nThe capability is indispensable for NASA's Artemis lunar campaign, which requires multiple Starship tanker launches to refuel the lunar lander vehicle before it departs Earth orbit for the Moon.`,
    reliabilityScore: 93,
    modelId: "gemini-1.5-pro",
    promptVersion: "analysis-v2.1",
  },
};

const ARTICLE_CRISPR_NYT: MockArticle = {
  id: "crispr-art-01",
  topicSlug: "crispr-gene-editing",
  eventId: "event-crispr-1",
  outletName: "The New York Times",
  outletDomain: "nytimes.com",
  author: "Gina Kolata",
  readTime: "5 min read",
  baselineScore: -35,
  title: "First In Vivo CRISPR Trial for Cardiovascular Disease Shows 70% Drop in Cholesterol",
  snippet: "In a groundbreaking clinical milestone, patients treated with a single gene-editing infusion targeting PCSK9 in the liver saw sustained lifetime reductions in LDL cholesterol levels.",
  publishedAt: new Date(Date.now() - 100 * 60 * 1000).toISOString(),
  url: "https://www.nytimes.com/health/crispr-pcsk9-cardiovascular-trial",
  analysis: {
    articleId: "crispr-art-01",
    version: 1,
    framingScore: -18,
    framingConfidence: 87,
    languageFindings: {
      overallLabel: "Clinical Progress & Bioethical Balance",
      emotionalLanguage: { level: "low", examples: ["historic milestone", "transformative therapy"] },
      attributionStyle: "Principal clinical investigators and independent bioethicists quoted",
      loadedTerminology: [],
    },
    qualityChecklist: {
      items: [
        { id: "named-sources", status: "pass", text: "Quotes lead researchers at Verve Therapeutics and Harvard Medical School" },
        { id: "primary-docs", status: "pass", text: "Links to peer-reviewed publication in the New England Journal of Medicine (NEJM)" },
        { id: "multiple-sides", status: "pass", text: "Addresses long-term off-target cleavage risks and global drug pricing equity" },
        { id: "anonymous-officials", status: "pass", text: "Verified medical sources" },
      ],
      grade: "high",
    },
    framingProse: "Explores the transition of CRISPR from rare monogenic disorder treatments (like sickle cell) to common chronic diseases affecting hundreds of millions, while questioning healthcare affordability.",
    comparisonProse: "Places equal emphasis on therapeutic efficacy and accessibility equity, distinguishing it from pure financial market coverage.",
    keyQuotes: [
      {
        text: "A once-in-a-lifetime genetic intervention could replace daily statin regimens, but only if manufacturing and pricing models allow broad public access.",
        source: "Dr. Sekar Kathiresan, Lead Investigator",
        context: "Presentation at the American Heart Association Scientific Sessions.",
      },
    ],
    omissions: ["Does not detail proprietary lipid nanoparticle delivery formulations."],
    readerContent: `In what cardiologists are describing as a landmark moment in genomic medicine, an experimental in vivo CRISPR treatment has successfully and permanently disabled a key cholesterol-regulating gene in human patients with a single intravenous dose.\n\nResults published in the New England Journal of Medicine revealed a 70% reduction in dangerous LDL cholesterol with no serious acute adverse safety signals across the 24-month monitoring cohort.\n\nThe findings pave the way for CRISPR therapies to target high-prevalence public health crises.`,
    reliabilityScore: 94,
    modelId: "gemini-1.5-pro",
    promptVersion: "analysis-v2.1",
  },
};

export const MOCK_ARTICLES: MockArticle[] = [
  ARTICLE_UKRAINE_NYT,
  ARTICLE_UKRAINE_REUTERS,
  ARTICLE_UKRAINE_FOX,
  ARTICLE_UKRAINE_WSJ,
  ARTICLE_AI_REUTERS,
  ARTICLE_AI_GUARDIAN,
  ARTICLE_AI_WSJ,
  ARTICLE_CLEAN_ENERGY_BLOOMBERG,
  ARTICLE_SEMIS_FT,
  ARTICLE_SPACE_BBC,
  ARTICLE_CRISPR_NYT,
];

/* ── Rich Topics Collection ──────────────────────────────────── */

export const TOPICS_DATA: Record<string, RichTopic> = {
  "russia-ukraine-war": {
    slug: "russia-ukraine-war",
    displayName: "Russia–Ukraine War",
    category: "Geopolitics",
    icon: "flag",
    description: "Daily frontline movements, diplomatic maneuvering, Western weapons commitments, and infrastructure attacks.",
    isFollowedDefault: true,
    situationMd:
      "Russia launched 73 Shahed-type drones overnight, primarily targeting western Ukrainian infrastructure and transit junctions in Lviv and Rivne. Ukraine claims 61 were intercepted. Simultaneously, European defense ministers in Brussels finalized a €5B joint munitions procurement agreement, while diplomatic negotiations over a ceasefire framework remain stalled after both sides rejected mutual preconditions.",
    keyTakeaways: [
      "73 drones launched overnight; 61 intercepted across 9 western/central regions with localized grid disruption.",
      "EU finalized €5B joint multi-year procurement pact to expand 155mm ammunition and air-defense manufacturing.",
      "Frontline combat remains intense around Pokrovsk and Toretsk, with minimal net territorial shifts recorded in the last 48h.",
    ],
    provenance: {
      articlesAnalyzed: 86,
      outletsScanned: 34,
      model: "Gemini 1.5 Pro Intelligence Engine",
      lastUpdated: "14 minutes ago",
      factCheckScore: 98.4,
    },
    audioBriefing: {
      durationSeconds: 62,
      transcript:
        "Good morning. This is your 60-second intelligence briefing on the Russia-Ukraine War for Wednesday. Overnight, Russian forces conducted a saturation drone attack involving 73 Shahed UAVs directed at western logistics nodes. Ukrainian air defense neutralized 61 targets. In Brussels, European Union representatives agreed to a landmark five billion euro joint defense procurement framework to lock in multi-year production orders for artillery shells and interceptor missiles. On the front line, high-intensity skirmishes continue along the Pokrovsk axis with no confirmed strategic breakthroughs. Ceasefire discussions remain entirely frozen as both capitals maintain incompatible sovereignty terms.",
    },
    historical: [
      {
        date: "Today",
        situationMd: "Russia launched 73 drones overnight targeting western transit hubs; EU finalized €5B joint procurement pact.",
        keyTakeaways: ["Western drone wave intercepted", "EU multi-year defense pact signed", "Pokrovsk front stable"],
        deltasCount: 5,
        eventsCount: 3,
      },
      {
        date: "Yesterday",
        situationMd: "Diplomatic back-channel ceasefire talks ended without consensus; Ukrainian long-range strikes hit an ammunition depot in Rostov.",
        keyTakeaways: ["Rostov depot explosion confirmed", "Ceasefire talks stall in Geneva", "Germany pledges additional IRIS-T systems"],
        deltasCount: 4,
        eventsCount: 2,
      },
      {
        date: "3 days ago",
        situationMd: "Heavy artillery duels reported in Kharkiv border zone; Ukrainian electronic warfare units deployed new fiber-optic drone countermeasures.",
        keyTakeaways: ["Fiber-optic drone deployments", "Kharkiv border skirmishes", "Nordic defense package announced"],
        deltasCount: 3,
        eventsCount: 2,
      },
    ],
    deltas: [
      {
        id: "delta-ukr-1",
        direction: "up",
        category: "Military",
        impact: "High",
        statement: "Russian drone activity increased",
        details: "Saturation wave with 73 Shahed-136 drones marks highest concentration of strikes on western power transit points in 3 weeks.",
        sourceArticleIds: [ARTICLE_UKRAINE_NYT.id, ARTICLE_UKRAINE_REUTERS.id],
      },
      {
        id: "delta-ukr-2",
        direction: "flat",
        category: "Military",
        impact: "Moderate",
        statement: "Front line around Pokrovsk largely unchanged",
        details: "Russian motorized infantry made multiple tactical probes but defensive fortifications held without territorial retreat.",
        sourceArticleIds: [ARTICLE_UKRAINE_NYT.id],
      },
      {
        id: "delta-ukr-3",
        direction: "up",
        category: "Policy",
        impact: "High",
        statement: "European discussion about additional air-defense systems",
        details: "EU member states ratified €5 billion joint purchasing framework for artillery and air defense interceptors.",
        sourceArticleIds: [ARTICLE_UKRAINE_FOX.id, ARTICLE_UKRAINE_WSJ.id],
      },
      {
        id: "delta-ukr-4",
        direction: "down",
        category: "Diplomacy",
        impact: "Moderate",
        statement: "Ceasefire negotiations appear less likely",
        details: "Both Kyiv and Moscow rejected intermediary compromise formulas concerning territorial guarantees and security pacts.",
        sourceArticleIds: [ARTICLE_UKRAINE_NYT.id],
      },
      {
        id: "delta-ukr-5",
        direction: "new",
        category: "Technology",
        impact: "Moderate",
        statement: "Ukraine reported attacks on Russian logistics infrastructure",
        details: "First documented battlefield use of wire-guided FPV drones impervious to standard Russian GPS and radio jamming corridors.",
        sourceArticleIds: [ARTICLE_UKRAINE_REUTERS.id],
      },
    ],
    events: [
      {
        id: "event-ukr-1",
        title: "Russian drone attack",
        summary: "73 drones launched targeting western infrastructure; 61 intercepted according to Ukrainian military spokespersons.",
        sourceCount: 43,
        coverage: { left: 31, center: 41, right: 28 },
        lenses: {
          left: "Emphasizes civilian infrastructure resilience, civilian protection urgency, and humanitarian aid needs.",
          center: "Focuses on verified technical intercept ratios, missile expenditure, and official battlefield communiqués.",
          right: "Highlights the strain on European air-defense stockpiles and the long-term defense industrial capacity gap.",
        },
        articleIds: [ARTICLE_UKRAINE_NYT.id, ARTICLE_UKRAINE_REUTERS.id],
        lastUpdated: "38m ago",
      },
      {
        id: "event-ukr-2",
        title: "New EU weapons package",
        summary: "European Union establishes multi-year unified contracting to ramp up 155mm ammunition and air-defense production.",
        sourceCount: 27,
        coverage: { left: 49, center: 38, right: 13 },
        lenses: {
          left: "Frames agreement as vital European unity and international collective security defending democratic sovereignty.",
          center: "Details contract structures, factory buildout timelines, and member state capital allocations.",
          right: "Questions fiscal sustainability, taxpayer burden, and whether European rearmament is arriving too slowly.",
        },
        articleIds: [ARTICLE_UKRAINE_WSJ.id, ARTICLE_UKRAINE_FOX.id],
        lastUpdated: "1h ago",
      },
      {
        id: "event-ukr-3",
        title: "Russian territorial gains",
        summary: "Heavy combat continues along eastern rail lines without confirmed strategic line breaches over the past 48 hours.",
        sourceCount: 16,
        coverage: { left: 12, center: 44, right: 44 },
        lenses: {
          left: "Spotlights Ukrainian soldier courage, fortified defense lines, and Russian infantry attrition rates.",
          center: "Analyzes topographic satellite imagery, artillery expenditure rates, and fortified terrain features.",
          right: "Underlines persistent manpower disparities and logistical supply strain along eastern railway hubs.",
        },
        articleIds: [ARTICLE_UKRAINE_NYT.id],
        lastUpdated: "2h ago",
      },
    ],
    articleIds: [
      ARTICLE_UKRAINE_NYT.id,
      ARTICLE_UKRAINE_REUTERS.id,
      ARTICLE_UKRAINE_FOX.id,
      ARTICLE_UKRAINE_WSJ.id,
    ],
  },

  "ai-regulation": {
    slug: "ai-regulation",
    displayName: "AI Safety & Frontier Antitrust",
    category: "Technology & AI",
    icon: "bot",
    description: "Tracking the EU AI Act enforcement, US frontier model safety standards, open weights debate, and antitrust scrutiny.",
    isFollowedDefault: true,
    situationMd:
      "The European AI Office released its first general-purpose AI compliance code, mandating algorithmic risk audits and training data transparency for foundation models exceeding 10^25 FLOPs. The move triggered fierce pushback from European founders who warned the compliance burden will trigger talent flight to the US, while digital rights groups accused Big Tech of aggressive lobbying to weaken copyright oversight.",
    keyTakeaways: [
      "EU AI Office draft guidelines establish strict transparency rules and red-teaming standards for frontier models.",
      "Coalition of 40 European founders warns that heavy pre-deployment compliance threatens competitiveness with US labs.",
      "US DOJ and FTC intensify parallel antitrust inquiries into exclusive cloud computing partnerships and chip allocations.",
    ],
    provenance: {
      articlesAnalyzed: 64,
      outletsScanned: 28,
      model: "Gemini 1.5 Pro Intelligence Engine",
      lastUpdated: "32 minutes ago",
      factCheckScore: 99.1,
    },
    audioBriefing: {
      durationSeconds: 58,
      transcript:
        "Welcome to your AI Safety and Antitrust intelligence update. In Brussels, the EU AI Office has published its first enforceable code of practice for models exceeding 10 to the 25th FLOPs, setting a 2026 deadline for systemic risk disclosures. European tech founders responded with an open letter warning of regulatory choke points, while creative unions demand stricter training data copyright enforcement. In Washington, antitrust regulators are scrutinizing equity-free computing partnerships between cloud hyperscalers and frontier AI labs.",
    },
    historical: [
      {
        date: "Today",
        situationMd: "EU AI Office publishes code of practice; tech founders and copyright groups clash over open-weights transparency.",
        keyTakeaways: ["EU AI code draft released", "Founders open letter published", "Antitrust scrutiny expands"],
        deltasCount: 4,
        eventsCount: 2,
      },
      {
        date: "Yesterday",
        situationMd: "US Department of Justice opened inquiries into cloud cluster exclusivity agreements.",
        keyTakeaways: ["DOJ cloud inquiries", "Watermarking benchmarks discussed"],
        deltasCount: 3,
        eventsCount: 1,
      },
    ],
    deltas: [
      {
        id: "delta-ai-1",
        direction: "up",
        category: "Policy",
        impact: "High",
        statement: "Regulatory compliance enforcement timelines for general-purpose AI formalized in the EU",
        details: "Mandatory conformity assessments and copyright audit requirements established for frontier models by 2026.",
        sourceArticleIds: [ARTICLE_AI_REUTERS.id],
      },
      {
        id: "delta-ai-2",
        direction: "up",
        category: "Technology",
        impact: "Moderate",
        statement: "Lobbying conflict between open-source advocates and intellectual property holders intensified",
        details: "Leaked memos reveal intense negotiations over copyright disclosure thresholds in training data corpora.",
        sourceArticleIds: [ARTICLE_AI_GUARDIAN.id],
      },
      {
        id: "delta-ai-3",
        direction: "down",
        category: "Markets",
        impact: "Moderate",
        statement: "Investor confidence in early-stage European foundation model incorporation slowed",
        details: "Founders cited regulatory uncertainty and audit liability as factors driving US incorporation considerations.",
        sourceArticleIds: [ARTICLE_AI_WSJ.id],
      },
      {
        id: "delta-ai-4",
        direction: "new",
        category: "Policy",
        impact: "High",
        statement: "Global consensus emerging around standardized red-teaming benchmarks for catastrophic cyber and bio risks",
        details: "International AI safety institutes in US, UK, and Japan aligned on common catastrophic risk threshold definitions.",
        sourceArticleIds: [ARTICLE_AI_REUTERS.id],
      },
    ],
    events: [
      {
        id: "event-ai-1",
        title: "EU AI Office releases General-Purpose AI Code of Practice",
        summary: "First enforceable draft sets compliance rules, copyright disclosures, and systemic safety evaluation standards for 10^25 FLOPs models.",
        sourceCount: 38,
        coverage: { left: 42, center: 36, right: 22 },
        lenses: {
          left: "Celebrates consumer protection, creative copyright defense, and democratic control over corporate algorithms.",
          center: "Breaks down technical requirements, FLOP thresholds, audit schedules, and enforcement mechanics.",
          right: "Warns of stifled innovation, bureaucratic hurdles, and economic disadvantage relative to unregulated foreign ecosystems.",
        },
        articleIds: [ARTICLE_AI_REUTERS.id, ARTICLE_AI_GUARDIAN.id],
        lastUpdated: "45m ago",
      },
      {
        id: "event-ai-2",
        title: "European startup coalition issues warning on AI Act burden",
        summary: "40 tech founders and venture investors argue that rigid pre-market approvals will drive venture talent to the US and UK.",
        sourceCount: 26,
        coverage: { left: 15, center: 40, right: 45 },
        lenses: {
          left: "Characterizes the pushback as predictable corporate resistance to necessary public welfare guardrails.",
          center: "Examines the economic data regarding European venture capital flows and startup migration trends.",
          right: "Emphasizes the urgent need for deregulation, competitive parity, and defense of open-source computing freedoms.",
        },
        articleIds: [ARTICLE_AI_WSJ.id],
        lastUpdated: "2h ago",
      },
    ],
    articleIds: [ARTICLE_AI_REUTERS.id, ARTICLE_AI_GUARDIAN.id, ARTICLE_AI_WSJ.id],
  },

  "clean-energy-transition": {
    slug: "clean-energy-transition",
    displayName: "Clean Energy Transition & Grid Wars",
    category: "Energy & Climate",
    icon: "zap",
    description: "Grid capacity bottlenecks, solar and battery manufacturing tariffs, nuclear SMR developments, and transition economics.",
    isFollowedDefault: true,
    situationMd:
      "Over 2,000 gigawatts of planned solar, wind, and battery storage projects remain stuck in US electrical interconnection queues, threatening to delay national decarbonization goals. Federal regulators are weighing fast-track rules to bypass local utility delays, while new domestic battery manufacturing capacity comes online in the Sun Belt under Inflation Reduction Act tax credits.",
    keyTakeaways: [
      "Interconnection backlogs now average nearly 5 years from project proposal to live grid connection.",
      "FERC considering emergency rulemaking to assign transmission upgrade costs across regional utility networks.",
      "Utility-scale battery storage installations surged 140% year-over-year, dampening peak electricity price volatility.",
    ],
    provenance: {
      articlesAnalyzed: 52,
      outletsScanned: 22,
      model: "Gemini 1.5 Pro Intelligence Engine",
      lastUpdated: "50 minutes ago",
      factCheckScore: 97.9,
    },
    audioBriefing: {
      durationSeconds: 52,
      transcript:
        "Your Clean Energy intelligence summary: Grid interconnection delays remain the primary bottleneck for renewable energy deployment in North America. Two terawatts of clean capacity are currently awaiting approval in regional queues. Federal regulators are preparing rules to accelerate high-voltage transmission permitting. Meanwhile, grid-scale battery storage deployments reached all-time highs across Texas and California, stabilizing summer afternoon solar curtailment.",
    },
    historical: [
      {
        date: "Today",
        situationMd: "Grid interconnection queues reach 2,000 GW; FERC convenes transmission cost-allocation workshop.",
        keyTakeaways: ["Interconnection backlogs exceed 2 TW", "Storage deployment breaks records"],
        deltasCount: 3,
        eventsCount: 1,
      },
    ],
    deltas: [
      {
        id: "delta-energy-1",
        direction: "up",
        category: "Energy",
        impact: "High",
        statement: "Grid-scale battery storage deployment rate accelerating across ERCOT and CAISO",
        details: "Fast-responding lithium iron phosphate battery systems smoothing renewable ramp rates during evening net-load peaks.",
        sourceArticleIds: [ARTICLE_CLEAN_ENERGY_BLOOMBERG.id],
      },
      {
        id: "delta-energy-2",
        direction: "flat",
        category: "Policy",
        impact: "Moderate",
        statement: "High-voltage interregional transmission line permitting legislation remains stalled in Congress",
        details: "Bipartisan talks on streamlining national environmental policy review (NEPA) timelines have not yet reached final floor consensus.",
        sourceArticleIds: [ARTICLE_CLEAN_ENERGY_BLOOMBERG.id],
      },
      {
        id: "delta-energy-3",
        direction: "up",
        category: "Markets",
        impact: "High",
        statement: "Capital investment in domestic battery gigafactories and cathode processing facilities rising",
        details: "Over $40 billion in private manufacturing commitments initiated under domestic content tax bonus rules.",
        sourceArticleIds: [ARTICLE_CLEAN_ENERGY_BLOOMBERG.id],
      },
    ],
    events: [
      {
        id: "event-energy-1",
        title: "US electrical grid interconnection backlog reaches 2,000 GW",
        summary: "Lawrence Berkeley National Lab data shows planned clean generation wait times stretching past four years across major RTOs.",
        sourceCount: 32,
        coverage: { left: 45, center: 40, right: 15 },
        lenses: {
          left: "Calls for sweeping federal intervention to override utility monopoly resistance and accelerate climate targets.",
          center: "Focuses on engineering constraints, transformer supply chain shortages, and regional transmission planning.",
          right: "Underlines electricity reliability risks, consumer rate base impacts, and the need for baseload natural gas and nuclear.",
        },
        articleIds: [ARTICLE_CLEAN_ENERGY_BLOOMBERG.id],
        lastUpdated: "50m ago",
      },
    ],
    articleIds: [ARTICLE_CLEAN_ENERGY_BLOOMBERG.id],
  },

  "semiconductor-supply-chain": {
    slug: "semiconductor-supply-chain",
    displayName: "Global Semiconductor Geopolitics",
    category: "Global Economy",
    icon: "cpu",
    description: "Advanced lithography export controls, fab construction milestones (TSMC, Intel, Samsung), and packaging chokepoints.",
    isFollowedDefault: false,
    situationMd:
      "TSMC announced an accelerated timeline for two dedicated advanced packaging facilities in Taiwan to alleviate the global supply shortage for high-bandwidth memory AI GPUs. Concurrently, US and Japanese trade negotiators are in talks to tighten multilateral restrictions on deep ultraviolet lithography tool servicing in China.",
    keyTakeaways: [
      "Advanced 2.5D/3D packaging (CoWoS) remains the primary hardware bottleneck for next-gen AI accelerators.",
      "US-Japan-Netherlands discussions progressing on restricting spare parts and preventative maintenance for advanced lithography in China.",
      "Intel 18A process node validation enters customer tape-out phase with commercial foundry clients.",
    ],
    provenance: {
      articlesAnalyzed: 48,
      outletsScanned: 19,
      model: "Gemini 1.5 Pro Intelligence Engine",
      lastUpdated: "1 hour ago",
      factCheckScore: 98.8,
    },
    audioBriefing: {
      durationSeconds: 50,
      transcript:
        "Semiconductor intelligence update: TSMC is doubling its advanced packaging footprint to meet explosive AI compute demand, reinforcing Taiwan's critical role in the global technology supply chain. In Washington, export control discussions are expanding to restrict semiconductor tool maintenance contracts within China.",
    },
    historical: [
      {
        date: "Today",
        situationMd: "TSMC accelerates CoWoS packaging fabs; lithography maintenance restrictions deliberated.",
        keyTakeaways: ["Packaging capacity doubles", "Export controls expand"],
        deltasCount: 3,
        eventsCount: 1,
      },
    ],
    deltas: [
      {
        id: "delta-semi-1",
        direction: "up",
        category: "Technology",
        impact: "High",
        statement: "Global advanced packaging and multi-die substrate manufacturing capacity scaling up",
        details: "Foundries investing heavily in silicon interposer capacity to meet high-bandwidth memory stacking requirements.",
        sourceArticleIds: [ARTICLE_SEMIS_FT.id],
      },
      {
        id: "delta-semi-2",
        direction: "up",
        category: "Policy",
        impact: "High",
        statement: "Allied multilateral export controls on semiconductor equipment servicing tightening",
        details: "Coordinated US, Dutch, and Japanese measures targeting preventative maintenance contracts for sub-14nm fabrication lines.",
        sourceArticleIds: [ARTICLE_SEMIS_FT.id],
      },
      {
        id: "delta-semi-3",
        direction: "flat",
        category: "Markets",
        impact: "Moderate",
        statement: "Lead times for automotive and industrial trailing-edge microcontroller nodes stabilized",
        details: "Mature 28nm and 40nm wafer supply returning to normal inventory levels across European automotive suppliers.",
        sourceArticleIds: [ARTICLE_SEMIS_FT.id],
      },
    ],
    events: [
      {
        id: "event-semi-1",
        title: "TSMC expands advanced CoWoS packaging facilities in Taiwan",
        summary: "New manufacturing capacity aimed at clearing backlogs for Blackwell and MI300 AI processors.",
        sourceCount: 24,
        coverage: { left: 20, center: 60, right: 20 },
        lenses: {
          left: "Considers geopolitical stability and the strategic imperative of international democratic alliances.",
          center: "Focuses on capital expenditure, gross margin projections, and technological packaging parameters.",
          right: "Emphasizes the urgency of domestic fab reshoring in Arizona to eliminate single-point-of-failure vulnerabilities.",
        },
        articleIds: [ARTICLE_SEMIS_FT.id],
        lastUpdated: "1h ago",
      },
    ],
    articleIds: [ARTICLE_SEMIS_FT.id],
  },

  "commercial-space-race": {
    slug: "commercial-space-race",
    displayName: "Commercial Space Race & Artemis",
    category: "Science & Space",
    icon: "rocket",
    description: "Starship orbital refueling milestones, Lunar Gateway contracts, satellite mega-constellations, and space economics.",
    isFollowedDefault: false,
    situationMd:
      "SpaceX achieved a critical technological milestone during Starship Flight 7, completing a simulated in-orbit cryogenic propellant transfer between internal header tanks. The test removes a major risk factor for NASA's Artemis III lunar landing architecture, while international space agencies accelerate independent launch vehicle programs.",
    keyTakeaways: [
      "In-orbit cryogenic fuel transfer demonstrated successfully in microgravity.",
      "FAA issued updated launch license frequency guidelines for Starbase Boca Chica operations.",
      "ESA and private European launchers conduct hot-fire tests for reusable heavy-lift prototypes.",
    ],
    provenance: {
      articlesAnalyzed: 39,
      outletsScanned: 16,
      model: "Gemini 1.5 Pro Intelligence Engine",
      lastUpdated: "1 hour ago",
      factCheckScore: 99.3,
    },
    audioBriefing: {
      durationSeconds: 48,
      transcript:
        "Commercial space intelligence update: SpaceX has validated in-orbit cryogenic propellant transfer during Starship Flight 7, a crucial technological requirement for NASA's Artemis lunar landings. Launch cadence continues to break annual records.",
    },
    historical: [
      {
        date: "Today",
        situationMd: "Starship Flight 7 validates orbital cryogenic propellant transfer; FAA license cadence expanded.",
        keyTakeaways: ["Cryogenic transfer passed", "Artemis III schedule de-risked"],
        deltasCount: 2,
        eventsCount: 1,
      },
    ],
    deltas: [
      {
        id: "delta-space-1",
        direction: "up",
        category: "Technology",
        impact: "High",
        statement: "Cryogenic in-space propellant transfer technology validation progressed",
        details: "Telemetry confirmed fluid dynamics in microgravity matched computational CFD models for high-rate liquid methane transfer.",
        sourceArticleIds: [ARTICLE_SPACE_BBC.id],
      },
      {
        id: "delta-space-2",
        direction: "up",
        category: "Science",
        impact: "Moderate",
        statement: "Global commercial orbital payload mass launched per quarter reached an all-time record",
        details: "Driven by high-cadence Falcon 9 and commercial mega-constellation deployments.",
        sourceArticleIds: [ARTICLE_SPACE_BBC.id],
      },
    ],
    events: [
      {
        id: "event-space-1",
        title: "Starship Flight 7 executes orbital propellant transfer test",
        summary: "Key milestone completed for NASA's Human Landing System contract ahead of planned lunar exploration flights.",
        sourceCount: 29,
        coverage: { left: 35, center: 45, right: 20 },
        lenses: {
          left: "Spotlights scientific discovery, international cooperation, and civilian engineering achievements.",
          center: "Focuses on telemetry data, propulsion metrics, and contract milestone schedules.",
          right: "Emphasizes American leadership in private enterprise innovation against state-directed Chinese lunar programs.",
        },
        articleIds: [ARTICLE_SPACE_BBC.id],
        lastUpdated: "1h ago",
      },
    ],
    articleIds: [ARTICLE_SPACE_BBC.id],
  },

  "crispr-gene-editing": {
    slug: "crispr-gene-editing",
    displayName: "CRISPR Therapeutics & Bio-Ethics",
    category: "Science & Space",
    icon: "dna",
    description: "In vivo base editing trials, cardiovascular and oncology applications, regulatory approvals, and global pricing models.",
    isFollowedDefault: false,
    situationMd:
      "A clinical trial evaluating in vivo CRISPR gene editing targeting the PCSK9 gene in the liver showed a sustained 70% reduction in LDL cholesterol, marking the successful application of permanent genetic editing to common cardiovascular disease. Bioethicists and health economists are focusing on global drug pricing access and long-term surveillance.",
    keyTakeaways: [
      "Single-dose in vivo CRISPR infusion permanently disabled PCSK9 gene with 70% LDL reduction.",
      "Zero acute serious off-target safety signals observed in 24-month patient cohort.",
      "Healthcare systems grappling with reimbursement models for one-time curative genetic therapies.",
    ],
    provenance: {
      articlesAnalyzed: 34,
      outletsScanned: 15,
      model: "Gemini 1.5 Pro Intelligence Engine",
      lastUpdated: "2 hours ago",
      factCheckScore: 99.6,
    },
    audioBriefing: {
      durationSeconds: 46,
      transcript:
        "CRISPR and genomic medicine intelligence: In vivo gene editing has demonstrated a permanent 70 percent reduction in dangerous LDL cholesterol in human trials, marking a transition from rare genetic disorders to broad cardiovascular disease applications.",
    },
    historical: [
      {
        date: "Today",
        situationMd: "NEJM publishes in vivo PCSK9 trial results; health economists debate single-dose therapy reimbursement.",
        keyTakeaways: ["70% LDL reduction demonstrated", "In vivo delivery safety verified"],
        deltasCount: 2,
        eventsCount: 1,
      },
    ],
    deltas: [
      {
        id: "delta-crispr-1",
        direction: "up",
        category: "Science",
        impact: "High",
        statement: "Clinical validation of in vivo base editing for high-prevalence cardiovascular disease established",
        details: "Peer-reviewed NEJM publication confirms durable lifetime epigenetic knockdown with targeted lipid nanoparticle delivery.",
        sourceArticleIds: [ARTICLE_CRISPR_NYT.id],
      },
      {
        id: "delta-crispr-2",
        direction: "up",
        category: "Policy",
        impact: "Moderate",
        statement: "International bioethics and reimbursement discussions for curative therapies accelerating",
        details: "Health authorities evaluating value-based installment payment mechanisms for multimillion-dollar genetic interventions.",
        sourceArticleIds: [ARTICLE_CRISPR_NYT.id],
      },
    ],
    events: [
      {
        id: "event-crispr-1",
        title: "In vivo CRISPR clinical trial achieves 70% LDL cholesterol reduction",
        summary: "Breakthrough study demonstrates permanent genetic modification for cardiovascular protection in human clinical cohort.",
        sourceCount: 22,
        coverage: { left: 40, center: 45, right: 15 },
        lenses: {
          left: "Emphasizes public health equity, patient accessibility, and drug pricing transparency.",
          center: "Details molecular mechanisms, lipid nanoparticle delivery efficiency, and clinical trial statistics.",
          right: "Highlights biotechnology venture innovation, patent portfolios, and commercial development pipelines.",
        },
        articleIds: [ARTICLE_CRISPR_NYT.id],
        lastUpdated: "2h ago",
      },
    ],
    articleIds: [ARTICLE_CRISPR_NYT.id],
  },
};

/* ── Legacy Backward Compatibility Helper ─────────────────────── */

export const MOCK_TOPIC_OVERVIEW: TopicOverview = {
  topic: {
    slug: TOPICS_DATA["russia-ukraine-war"].slug,
    displayName: TOPICS_DATA["russia-ukraine-war"].displayName,
    icon: TOPICS_DATA["russia-ukraine-war"].icon,
  },
  updatedAt: new Date(Date.now() - 14 * 60 * 1000).toISOString(),
  situationMd: TOPICS_DATA["russia-ukraine-war"].situationMd,
  deltas: TOPICS_DATA["russia-ukraine-war"].deltas.map((d) => ({
    direction: d.direction,
    statement: d.statement,
    sourceArticleIds: d.sourceArticleIds,
  })),
  events: TOPICS_DATA["russia-ukraine-war"].events.map((e) => ({
    title: e.title,
    sourceCount: e.sourceCount,
    coverage: e.coverage,
  })),
};

export function getTopicBySlug(slug: string): RichTopic | undefined {
  return TOPICS_DATA[slug] || TOPICS_DATA["russia-ukraine-war"];
}

/** Strict lookup for route validation. The legacy helper intentionally keeps
 * its demo fallback for client-side widgets, but routes must not turn unknown
 * slugs into the Russia–Ukraine page. */
export function getExactTopicBySlug(slug: string): RichTopic | undefined {
  return TOPICS_DATA[slug];
}

export function getAllTopics(): RichTopic[] {
  return Object.values(TOPICS_DATA);
}

export function getArticlesForTopic(slug: string): MockArticle[] {
  return MOCK_ARTICLES.filter((a) => a.topicSlug === slug);
}
