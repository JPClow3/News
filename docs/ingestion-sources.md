# Ingestion sources

This is the source policy for the first gathering pass. It separates primary
publisher feeds from discovery signals and from APIs that require an account.
The URLs below were checked on 2026-08-29; feed availability and provider terms
can change, so the ingest run itself remains the final health signal.

## Default publisher RSS/Atom sources

These are appropriate for the article evidence stream because they link to the
publisher's own story URL and can be fetched without an API key:

| Coverage | Feed |
|---|---|
| BBC world/europe | `https://feeds.bbci.co.uk/news/world/rss.xml` and `https://feeds.bbci.co.uk/news/world/europe/rss.xml` |
| NPR | `https://feeds.npr.org/1001/rss.xml` |
| The New York Times Europe | `https://rss.nytimes.com/services/xml/rss/nyt/Europe.xml` |
| Al Jazeera English | `https://www.aljazeera.com/xml/rss/all.xml` |
| France 24 | `https://www.france24.com/en/rss` |
| Deutsche Welle | `https://rss.dw.com/xml/rss-en-all` |
| BBC technology | `https://feeds.bbci.co.uk/news/technology/rss.xml` |
| The Guardian AI | `https://www.theguardian.com/technology/artificialintelligenceai/rss` |
| MIT Technology Review | `https://www.technologyreview.com/feed/` |
| TechCrunch | `https://techcrunch.com/feed/` |
| BBC environment/science | `https://feeds.bbci.co.uk/news/science_and_environment/rss.xml` |
| DW science | `https://rss.dw.com/xml/rss-en-science` |
| France 24 environment | `https://www.france24.com/en/environment/rss` |
| GDACS alerts | `https://www.gdacs.org/xml/rss.xml` |
| USGS earthquakes | `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.atom` |

The seed topics use the publisher feeds above. Topic-specific GDELT RSS
queries are also enabled with a longer timeout because GDELT is a free global
discovery layer and can respond more slowly than a publisher feed.

## Free APIs and machine-readable feeds

| Source | Access | Recommended use | Caveat |
|---|---|---|---|
| [GDELT DOC 2.0](https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/) | Free public endpoint; no key in the selected RSS mode | Global discovery by topic, including non-English coverage | Treat results as discovery until the linked publisher article is fetched; response latency is variable. |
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
  baseline merely because they are easy to collect. The next source-model pass
  should add `source_kind`, account/channel provenance, and a separate
  discovery queue before exposing them alongside reported articles.
