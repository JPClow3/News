import { XMLParser } from "fast-xml-parser";

export type RssItem = {
  guid: string | null;
  url: string;
  title: string;
  author: string | null;
  /** Publisher label supplied by a discovery API, when available. */
  sourceName?: string | null;
  publishedAt: Date;
  excerpt: string | null;
  categories: string[];
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
  parseTagValue: false,
  parseAttributeValue: false,
  // Social RSS feeds can contain large HTML fragments with hundreds of
  // entities. We only need their text/link metadata here; leave entities
  // encoded so a noisy post cannot trip the parser's expansion guard.
  processEntities: false,
  // Atom <link> elements can repeat; RSS <link> is a single string child.
  isArray: (name, jpath) =>
    name === "item" || name === "entry" || (name === "link" && jpath.startsWith("feed.")),
});

function pickText(node: unknown): string | null {
  if (node == null) return null;
  if (typeof node === "string") return decodeXmlEntities(node.trim()) || null;
  if (typeof node === "number") return String(node);
  if (Array.isArray(node)) {
    for (const entry of node) {
      const t = pickText(entry);
      if (t) return t;
    }
    return null;
  }
  if (typeof node === "object" && "#text" in node) {
    const text = (node as { "#text": unknown })["#text"];
    if (typeof text === "string") return decodeXmlEntities(text.trim()) || null;
    if (typeof text === "number") return String(text);
  }
  return null;
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&(apos|#39);/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(Number.parseInt(code, 16)));
}

function plainText(value: string | null): string | null {
  if (!value) return null;
  const text = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return text || null;
}

function fallbackTitle(value: string | null): string | null {
  const text = plainText(value);
  if (!text) return null;
  return text.length > 160 ? `${text.slice(0, 157).trimEnd()}…` : text;
}

function pickLink(node: unknown): string | null {
  if (typeof node === "string") return node.trim() || null;
  if (Array.isArray(node)) {
    for (const entry of node) {
      const r = pickLink(entry);
      if (r) return r;
    }
    return null;
  }
  if (!node || typeof node !== "object") return null;
  const obj = node as Record<string, unknown>;
  const href = obj["@_href"];
  if (typeof href === "string" && href) return href;
  return pickText(obj);
}

function pickAlternateLink(node: unknown): string | null {
  const nodes = Array.isArray(node) ? node : [node];
  for (const entry of nodes) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    if (obj["@_rel"] === "alternate") {
      const href = obj["@_href"];
      if (typeof href === "string" && href.trim()) return href.trim();
    }
  }
  return pickLink(node);
}

function pickCategories(node: unknown): string[] {
  const nodes = Array.isArray(node) ? node : [node];
  return nodes
    .map((entry) => {
      if (typeof entry === "string") return entry;
      if (!entry || typeof entry !== "object") return null;
      const obj = entry as Record<string, unknown>;
      return pickText(obj["#text"] ?? obj["@_term"] ?? obj["@_label"]);
    })
    .filter((value): value is string => Boolean(value));
}

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d : null;
}

function pickDateField(raw: Record<string, unknown>, directKeys: string[]): Date | null {
  const values = directKeys.map((key) => raw[key]);
  const suffixes = new Set(directKeys.map((key) => key.toLowerCase().replace(/^.*:/, "")));
  for (const [key, value] of Object.entries(raw)) {
    const separator = key.lastIndexOf(":");
    if (separator > 0 && suffixes.has(key.slice(separator + 1).toLowerCase())) {
      values.push(value);
    }
  }
  for (const value of values) {
    const date = parseDate(pickText(value));
    if (date) return date;
  }
  return null;
}

function normalizeAtomItem(raw: Record<string, unknown>): RssItem | null {
  const url = pickAlternateLink(raw.link);
  const description =
    pickText(raw.summary as unknown) ??
    pickText(raw.content as unknown) ??
    pickText(raw["content:encoded"] as unknown);
  const title = pickText(raw.title) ?? fallbackTitle(description);
  if (!url || !title) return null;

  const publishedAt = pickDateField(raw, ["published", "updated"]);

  if (!publishedAt) return null;

  const authorNode = raw.author as Record<string, unknown> | undefined;
  const author = authorNode ? pickText(authorNode.name as unknown) : null;

  return {
    guid: pickText(raw.id as unknown) ?? url,
    url,
    title,
    author,
    publishedAt,
    excerpt: description,
    categories: pickCategories(raw.category),
  };
}

function normalizeRssItem(raw: Record<string, unknown>): RssItem | null {
  const url = pickText(raw.link as unknown) ?? pickAlternateLink(raw.link);
  const description =
    pickText(raw.description as unknown) ??
    pickText(raw["content:encoded"] as unknown) ??
    pickText(raw.content as unknown);
  const title = pickText(raw.title) ?? fallbackTitle(description);
  if (!url || !title) return null;

  const publishedAt = pickDateField(raw, ["pubDate", "dc:date", "published", "updated"]);

  if (!publishedAt) return null;

  const author =
    pickText(raw["dc:creator"] as unknown) ??
    pickText(raw["author"] as unknown);

  return {
    guid: pickText(raw.guid as unknown) ?? url,
    url,
    title,
    author,
    publishedAt,
    excerpt: description,
    categories: pickCategories(raw.category),
  };
}

export function parseRssFeed(xml: string): RssItem[] {
  const parsed = parser.parse(xml) as Record<string, unknown>;
  const rss = parsed.rss as Record<string, unknown> | undefined;
  if (rss?.channel) {
    const channel = rss.channel as Record<string, unknown>;
    const rawItems = channel.item;
    const list = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
    return list
      .filter((n): n is Record<string, unknown> => !!n && typeof n === "object")
      .map(normalizeRssItem)
      .filter((n): n is RssItem => n !== null);
  }

  const feed = parsed.feed as Record<string, unknown> | undefined;
  if (feed) {
    const rawItems = feed.entry;
    const list = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
    return list
      .filter((n): n is Record<string, unknown> => !!n && typeof n === "object")
      .map(normalizeAtomItem)
      .filter((n): n is RssItem => n !== null);
  }

  // RSS 1.0 uses an rdf:RDF root and keeps item nodes alongside channel.
  // Several institutional and public-service publishers still expose this
  // format, so accepting it improves recall without a separate parser.
  const rdf = parsed["rdf:RDF"] as Record<string, unknown> | undefined;
  if (rdf) {
    const rawItems = rdf.item;
    const list = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
    return list
      .filter((n): n is Record<string, unknown> => !!n && typeof n === "object")
      .map(normalizeRssItem)
      .filter((n): n is RssItem => n !== null);
  }

  return [];
}
