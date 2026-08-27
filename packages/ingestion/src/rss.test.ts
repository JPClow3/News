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

  it("returns empty array for unrecognized XML", () => {
    expect(parseRssFeed("not xml at all")).toEqual([]);
  });
});
