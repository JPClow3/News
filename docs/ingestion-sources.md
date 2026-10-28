# Ingestion sources

This is the source policy for the first gathering pass. It separates primary
publisher feeds from discovery signals and from APIs that require an account.
The URLs below were checked on 2026-08-31; feed availability and provider terms
can change, so the ingest run itself remains the final health signal.
Run `pnpm audit:feeds` from the repository root to repeat the bounded audit;
it uses three bounded attempts by default and exits non-zero when any configured
primary or fallback URL cannot be parsed.
The machine-readable output separates transport/parse health (`healthy`) from
topic-relevant freshness inside the default 72-hour collection window (`fresh`), reports
per-topic recent-item totals, and lists valid-but-stale endpoints under
`staleSources`. Use `pnpm audit:feeds -- --max-age-hours 168` when auditing a
slower-moving topic; the live ingest window remains topic-configured.
It also exits non-zero when an entire configured topic has no fresh source in
the selected window, while individual stale endpoints remain non-fatal when a
fresh alternate covers the topic. Those topic-level failures are listed under
`freshnessFailures`.
The same command runs once a day at 06:17 UTC in
`.github/workflows/source-audit.yml`. The JSON report is uploaded only when
the audit fails, and that artifact is kept for three days.

## Default publisher RSS/Atom sources

These are appropriate for the article evidence stream because they link to the
publisher's own story URL and can be fetched without an API key:

| Coverage | Feed |
|---|---|
| BBC world/europe | `https://feeds.bbci.co.uk/news/world/rss.xml` and `https://feeds.bbci.co.uk/news/world/europe/rss.xml` |
| RFE/RL Russia–Ukraine | `https://www.rferl.org/api/zbgvmtl-vomx-tpeq_kmr` with `https://www.rferl.org/api/zviipl-vomx-tpeugmm` as fallback |
| UN OCHA | `https://www.unocha.org/rss.xml` (wildcard `Accept` plus curl-compatible identifying user-agent) |
| Council of the EU press releases | `https://www.consilium.europa.eu/en/rss/pressreleases.ashx` (official foreign-policy and Ukraine decisions) |
| UN News Europe | `https://news.un.org/feed/subscribe/en/news/region/europe/feed/rss.xml` (government/institutional reporting) |
| Kyiv Independent | `https://kyivindependent.com/news-archive/rss/` |
| Ukrinform | `https://www.ukrinform.net/rss/block-lastnews` |
| United24 Media | `https://united24media.com/rss/rubrics/war-in-ukraine.rss` (fallback: `https://united24media.com/rss/rubrics/world.rss`) |
| RFI Ukraine | `https://www.rfi.fr/en/tag/ukraine/rss` (fallback: `https://www.rfi.fr/en/rss`) |
| The Independent Ukraine | `https://www.independent.co.uk/topic/ukraine/rss` |
| NPR | `https://feeds.npr.org/1001/rss.xml` |
| The New York Times Europe | `https://rss.nytimes.com/services/xml/rss/nyt/Europe.xml` |
| Al Jazeera English | `https://www.aljazeera.com/xml/rss/all.xml` |
| France 24 | `https://www.france24.com/en/rss` |
| Deutsche Welle | `https://rss.dw.com/xml/rss-en-all` |
| BBC technology | `https://feeds.bbci.co.uk/news/technology/rss.xml` |
| The Guardian AI | `https://www.theguardian.com/technology/artificialintelligenceai/rss` |
| MIT Technology Review | `https://www.technologyreview.com/feed/` |
| The Verge AI | `https://www.theverge.com/rss/ai-artificial-intelligence/index.xml` |
| TechCrunch AI | `https://techcrunch.com/category/artificial-intelligence/feed/` |
| Ars Technica AI | `https://arstechnica.com/ai/feed/` |
| WIRED AI | `https://www.wired.com/feed/tag/ai/latest/rss` |
| TechCrunch | `https://techcrunch.com/feed/` |
| The Register AI + ML | `https://api.theregister.com/api/v1/article?limit=25&orderBy=published&query=tag%3A%22ai%20and%20ml%22&remapper=rss&site_id=2` |
| OpenAI News | `https://openai.com/news/rss.xml` (first-party product and research announcements) |
| Google DeepMind Blog | `https://deepmind.google/blog/feed/basic/` (first-party research announcements) |
| Nature Machine Learning | `https://www.nature.com/subjects/machine-learning.rss` (research feed) |
| Hugging Face Blog | `https://huggingface.co/blog/feed.xml` (first-party technical AI/ML reporting) |
| BBC environment/science | `https://feeds.bbci.co.uk/news/science_and_environment/rss.xml` |
| DW science | `https://rss.dw.com/xml/rss-en-science` |
| France 24 environment | `https://www.france24.com/en/environment/rss` |
| Carbon Brief | `https://www.carbonbrief.org/feed/` |
| Climate Home News | `https://www.climatechangenews.com/feed/` |
| U.S. Energy Information Administration | `https://www.eia.gov/rss/todayinenergy.xml` (government energy data/reporting) |
| Yale Environment 360 | `https://e360.yale.edu/feed.xml` |
| Inside Climate News | `https://insideclimatenews.org/feed/` |
| Grist | `https://grist.org/feed/` |
| Yale Climate Connections | `https://yaleclimateconnections.org/feed/` |
| PBS NewsHour world | `https://www.pbs.org/newshour/feeds/rss/world` (replaced the Washington Post world feed, which returned 502 to Workers) |
| Meduza (English) | `https://meduza.io/rss/en/all` |
| The Moscow Times | `https://www.themoscowtimes.com/rss/news` |
| Novaya Gazeta Europe | `https://novayagazeta.eu/feed/rss/en` |
| Ukrainska Pravda (English) | `https://www.pravda.com.ua/eng/rss/` |
| Euromaidan Press | `https://euromaidanpress.com/feed/` |
| TASS | `https://tass.com/rss/v2.xml` (Russian state media; `source_kind: government`, never counted as independent corroboration) |
| Euronews | `https://www.euronews.com/rss?level=theme&name=news` |
| European Commission digital strategy | `https://digital-strategy.ec.europa.eu/en/rss.xml` (AI Act, DSA, DMA decisions) |
| U.S. FTC press releases | `https://www.ftc.gov/feeds/press-release.xml` |
| UK AI Security Institute | `https://www.gov.uk/government/organisations/ai-security-institute.atom` |
| Politico Europe technology | `https://www.politico.eu/section/technology/feed/` |
| Lawfare | `https://www.lawfaremedia.org/feeds/articles` |
| EFF | `https://www.eff.org/rss/updates.xml` |
| Rest of World | `https://restofworld.org/feed/latest/` |
| 404 Media | `https://www.404media.co/rss/` |
| Canary Media | `https://www.canarymedia.com/rss.rss` |
| Heatmap News | `https://heatmap.news/feeds/feed.rss` |
| The Guardian energy | `https://www.theguardian.com/environment/energy/rss` |
| Utility Dive | `https://www.utilitydive.com/feeds/news/` |
| Energy-Storage.news | `https://www.energy-storage.news/feed/` |
| pv magazine | `https://www.pv-magazine.com/feed/` |
| GDACS alerts | `https://www.gdacs.org/xml/rss.xml` |
| USGS earthquakes | `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.atom` |

The October 2026 additions above were checked from Cloudflare Worker egress
(not only from a residential connection) on 2026-10-27; every one returned a
parseable feed. Candidates rejected in that pass: Washington Post world (502),
ISW and Renewable Energy World (403), Tech Policy Press, IAPP and Brookings (HTML
instead of a feed), artificialintelligenceact.eu, NIST, PAP and DeSmog (stale),
and IEA, IRENA, UNFCCC and Recharge (no usable feed).

The seed topics use the publisher feeds above plus additional live feeds from
National Review, ABC News Australia, CBC, SCMP, Axios,
Bloomberg, Wired, the Financial Times, RFE/RL, The Register, OpenAI, Google
DeepMind, Nature, Kyiv Independent, Ukrinform, United24, RFI, The Independent,
Yale Environment 360, Inside Climate News, Grist, Yale Climate Connections, and
Carbon Brief, plus UN News, Hugging Face, Climate Home News, and the U.S. Energy
Information Administration and the Council of the EU. First-party company and research feeds are retained as distinct
evidence lanes; they are not treated as neutral independent reporting. Their
`source_kind` provenance is persisted on the resolved outlet and passed to
article analysis and briefing prompts, so a product announcement, research
publication, government update, wire report, and independent publisher report
cannot be silently counted as equivalent corroboration.
The RFE/RL, The Register, and Carbon Brief feeds are topic-scoped and therefore
skip the general keyword filter. Topic-specific GDELT RSS queries
are deliberately not part of the default seed: the endpoint was intermittently
unreachable during the live source audit, and a permanently failing discovery
source should not mark the primary ingest path unhealthy. It can still be
added as a best-effort `rssSource` for an environment that has verified access.
The Washington Post world feed was removed for the same reason:
`feeds.washingtonpost.com` returns HTTP 502 for every section (world, politics,
national). The outlet bias baseline remains; the URL is not fetched or audited
until that host serves RSS again.
Configured fallbacks are also checked when a primary feed is valid but has no
current, topic-relevant items; a primary conditional `304` does not suppress
that check. Broad alternates can opt into the normal topic keyword filter, so
they increase recall without importing unrelated headlines. This keeps a quiet
or stale publisher endpoint from masking a working alternate feed while
preserving the primary as healthy when the alternate is unavailable.

## Free APIs and machine-readable feeds

| Source | Access | Recommended use | Caveat |
|---|---|---|---|
| [GDELT DOC 2.0](https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/) | Free public endpoint; no key in the selected RSS mode | Global discovery by topic, including non-English coverage | Treat results as discovery until the linked publisher article is fetched; response latency is variable. |
| [News API](https://newsapi.org/docs/endpoints/everything) | Optional API key via `NEWS_API_KEY` | Broad `/v2/everything` discovery across many publishers, with bounded pagination | Keep the curated publisher lane as the baseline; rate/quota/provider failures and result-cap truncation are recorded separately. |
| [USGS feeds/API](https://earthquake.usgs.gov/earthquakes/feed/) | Free | Earthquake alerts and structured event metadata | This is event data, not editorial reporting. |
| [GDACS feeds/API](https://gdacs.org/feed_reference.aspx) | Free | Disaster alerts, cyclones, floods, and earthquakes | Preserve GDACS attribution and disclaimer. |
| [CISA KEV JSON](https://www.cisa.gov/known-exploited-vulnerabilities-catalog) | Free public JSON | Cybersecurity threat updates | It is a vulnerability catalog, not a general news feed. |
| CISA cybersecurity advisories | Free RSS | Official vulnerability and incident advisories | Use the advisory URL as the evidence link; `https://www.cisa.gov/cybersecurity-advisories/all.xml` is the current feed checked here. |
| UN OCHA | Free RSS | Humanitarian situation updates | Prefer the linked OCHA source over social reposts. `https://www.unocha.org/rss.xml` was reachable when checked. |
| Bellingcat | Free RSS | OSINT investigations and methodology-led reporting | Treat it as analytical reporting, not raw ground truth. `https://www.bellingcat.com/feed/` was reachable when checked. |
| [Bluesky public AppView API](https://docs.bsky.app/docs/api/app-bsky-feed-get-author-feed) | Public endpoints do not require authentication | Public OSINT accounts and post discovery | Use bounded polling and retain account/post provenance. |
| [Mastodon public hashtag timeline](https://docs.joinmastodon.org/methods/timelines/) | Public on instances that allow public preview; RSS is easiest | OSINT discovery by hashtag, e.g. `https://mastodon.social/tags/ukraine.rss` | Instance policy and availability vary; social posts are unverified signals. |

## Free with registration or approval

- [Guardian Open Platform](https://open-platform.theguardian.com/access/) is
  free for non-commercial developer use, with a developer key and the current
  documented limit of up to 1 request/second and 500 requests/day. Use it as a
  structured publisher API when the project qualifies; do not hard-code a key.
- [ReliefWeb API v2](https://apidoc.reliefweb.int/index.html) is read-only and
  useful for humanitarian reports, but the current documentation says an
  approved `appname` is required. The old `/v1` endpoint is decommissioned, so
  do not ship the old URL.

## Deliberately not default

- Google News RSS is easy to query, but its own feed says it is for personal,
  non-commercial feed-reader use and returns Google redirect URLs. Keep it as a
  manual discovery/debug tool, not as the evidence stream.
- The legacy `feeds.reuters.com` URLs in older examples are no longer reliable
  and should not be reintroduced. Licensed Reuters feeds are a separate
  Reuters Agency product.
- Social feeds and OSINT channels should not receive a publisher reliability
  baseline merely because they are easy to collect. The source model now
  persists `source_kind`; a future social/OSINT pass still needs account or
  channel provenance and a separate discovery queue before exposing those
  signals alongside reported articles.
