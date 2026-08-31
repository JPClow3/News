import { describe, expect, it } from "vitest";
import { parseRssFeed } from "./rss";

const RSS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Test Feed</title>
    <item>
      <title>Russia launches overnight drone barrage on western Ukraine</title>
      <link>https://www.reuters.com/world/europe/drones-ukraine-2026-08-26/</link>
      <guid>https://www.reuters.com/world/europe/drones-ukraine-2026-08-26/</guid>
      <dc:creator>Jane Reporter</dc:creator>
      <pubDate>Mon, 26 Aug 2026 04:30:00 +0000</pubDate>
      <description>Dozens of drones targeted infrastructure in Lviv and Odesa.</description>
    </item>
    <item>
      <title>Malformed item without a link</title>
      <pubDate>Mon, 26 Aug 2026 05:00:00 +0000</pubDate>
    </item>
  </channel>
</rss>`;

const ATOM_XML = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Atom Feed</title>
  <entry>
    <id>tag:example.com,2026:1</id>
    <title>Atom title</title>
    <link href="https://example.com/articles/1"/>
    <published>2026-08-26T04:30:00Z</published>
    <author><name>Atom Author</name></author>
    <summary>Atom summary text.</summary>
  </entry>
</feed>`;

const GDELT_RSS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>ukraine russia: GDELT DOC API RSS Feed</title>
    <item>
      <title>Ukraine reports overnight drone attack</title>
      <link>https://example.com/world/ukraine-drone-attack</link>
      <pubDate>29 Aug 2026 22:00:00 +0000</pubDate>
    </item>
  </channel>
</rss>`;

const SOCIAL_RSS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>#ukraine</title>
    <item>
      <guid>https://mastodon.social/@analyst/123</guid>
      <link>https://mastodon.social/@analyst/123</link>
      <pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate>
      <description>&lt;p&gt;Ukraine infrastructure update &lt;a href="https://example.com/report"&gt;source&lt;/a&gt;&lt;/p&gt;</description>
    </item>
  </channel>
</rss>`;

const RICH_RSS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <item>
      <title>Overnight update</title>
      <link>https://example.com/report</link>
      <pubDate>Sat, 29 Aug 2026 12:00:00 +0000</pubDate>
      <category>Europe</category>
      <category>Ukraine</category>
      <content:encoded><![CDATA[<p>A longer publisher report with the details needed for analysis.</p>]]></content:encoded>
    </item>
  </channel>
</rss>`;

const RDF_RSS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel><title>Public service feed</title></channel>
  <item>
    <title>Public service reports a new climate measure</title>
    <link>https://example.com/climate/measure</link>
    <dc:date>2026-08-29T12:00:00Z</dc:date>
  </item>
</rdf:RDF>`;

const NAMESPACED_RSS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:a10="http://www.w3.org/2005/Atom">
  <channel>
    <title>Institutional feed</title>
    <item>
      <title>Institution publishes a Ukraine statement</title>
      <link>https://example.com/ukraine/statement</link>
      <a10:updated>2026-08-29T12:00:00Z</a10:updated>
    </item>
  </channel>
</rss>`;

describe("parseRssFeed", () => {
  it("parses RSS 2.0 items with author, date, and excerpt", () => {
    const items = parseRssFeed(RSS_XML);
    expect(items).toHaveLength(1);
    const [first] = items;
    expect(first?.url).toBe("https://www.reuters.com/world/europe/drones-ukraine-2026-08-26/");
    expect(first?.title).toContain("drone barrage");
    expect(first?.author).toBe("Jane Reporter");
    expect(first?.publishedAt.toISOString()).toBe("2026-08-26T04:30:00.000Z");
    expect(first?.excerpt).toContain("Lviv");
  });

  it("drops items missing required fields", () => {
    const items = parseRssFeed(RSS_XML);
    expect(items.find((i) => i.title === "Malformed item without a link")).toBeUndefined();
  });

  it("parses Atom feeds", () => {
    const items = parseRssFeed(ATOM_XML);
    expect(items).toHaveLength(1);
    const [first] = items;
    expect(first?.url).toBe("https://example.com/articles/1");
    expect(first?.title).toBe("Atom title");
    expect(first?.author).toBe("Atom Author");
    expect(first?.publishedAt.toISOString()).toBe("2026-08-26T04:30:00.000Z");
  });

  it("parses GDELT DOC RSS output", () => {
    const items = parseRssFeed(GDELT_RSS_XML);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: "Ukraine reports overnight drone attack",
      url: "https://example.com/world/ukraine-drone-attack",
    });
    expect(items[0]?.publishedAt.toISOString()).toBe("2026-08-29T22:00:00.000Z");
  });

  it("derives a title for social RSS items that only provide a description", () => {
    const items = parseRssFeed(SOCIAL_RSS_XML);
    expect(items).toHaveLength(1);
    expect(items[0]?.title).toBe("Ukraine infrastructure update source");
    expect(items[0]?.excerpt).toContain("<p>Ukraine infrastructure update");
  });

  it("keeps categories and content:encoded when description is absent", () => {
    const [item] = parseRssFeed(RICH_RSS_XML);
    expect(item).toMatchObject({
      title: "Overnight update",
      categories: ["Europe", "Ukraine"],
    });
    expect(item?.excerpt).toContain("longer publisher report");
  });

  it("parses RSS 1.0 feeds with an rdf:RDF root", () => {
    const [item] = parseRssFeed(RDF_RSS_XML);
    expect(item).toMatchObject({
      title: "Public service reports a new climate measure",
      url: "https://example.com/climate/measure",
    });
    expect(item?.publishedAt.toISOString()).toBe("2026-08-29T12:00:00.000Z");
  });

  it("parses namespace-prefixed publication dates in RSS items", () => {
    const [item] = parseRssFeed(NAMESPACED_RSS_XML);
    expect(item?.publishedAt.toISOString()).toBe("2026-08-29T12:00:00.000Z");
  });

  it("returns empty array for unrecognized XML", () => {
    expect(parseRssFeed("not xml at all")).toEqual([]);
  });
});
