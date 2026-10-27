import { NextResponse } from "next/server";
import {
  CATALOG_ARTICLE_MAX,
  clampLimit,
  clampOffset,
  listOutlets,
  listRecentArticlesForCatalog,
  listTopics,
} from "@/lib/server/db";
import { readThroughJson } from "@/lib/server/read-cache";
import { getRuntimeBindings } from "@/lib/server/runtime-env";

export const dynamic = "force-dynamic";

const CATALOG_CACHE_SECONDS = 5 * 60;

type CatalogPayload = {
  source: "database" | "unconfigured";
  topics: Awaited<ReturnType<typeof listTopics>>;
  outlets: Awaited<ReturnType<typeof listOutlets>>;
  articles: Awaited<ReturnType<typeof listRecentArticlesForCatalog>>;
};

export async function GET(request: Request) {
  const { DATABASE_URL } = getRuntimeBindings();
  if (!DATABASE_URL) {
    return NextResponse.json(
      { source: "unconfigured", topics: [], outlets: [], articles: [] },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  const url = new URL(request.url);
  const limit = clampLimit(numberParam(url, "limit"), CATALOG_ARTICLE_MAX, CATALOG_ARTICLE_MAX);
  const offset = clampOffset(numberParam(url, "offset"));
  const payload = await readThroughJson<CatalogPayload>(
    `catalog:${limit}:${offset}`,
    CATALOG_CACHE_SECONDS,
    async () => {
      const [topics, outlets, articles] = await Promise.all([
        listTopics(DATABASE_URL),
        listOutlets(DATABASE_URL),
        listRecentArticlesForCatalog(DATABASE_URL, limit, offset),
      ]);
      return { source: "database", topics, outlets, articles };
    },
  );
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": `public, max-age=60, s-maxage=${CATALOG_CACHE_SECONDS}`,
    },
  });
}

function numberParam(url: URL, name: string): number | undefined {
  const raw = url.searchParams.get(name);
  if (raw === null || raw.trim() === "") return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}
