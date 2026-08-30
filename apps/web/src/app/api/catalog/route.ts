import { NextResponse } from "next/server";
import {
  listOutlets,
  listRecentArticlesForCatalog,
  listTopics,
} from "@/lib/server/db";
import { getRuntimeBindings } from "@/lib/server/runtime-env";

export const dynamic = "force-dynamic";

export async function GET() {
  const { DATABASE_URL } = getRuntimeBindings();
  if (!DATABASE_URL) {
    return NextResponse.json(
      { source: "unconfigured", topics: [], outlets: [], articles: [] },
      { headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }

  const [topics, outlets, articles] = await Promise.all([
    listTopics(DATABASE_URL),
    listOutlets(DATABASE_URL),
    listRecentArticlesForCatalog(DATABASE_URL),
  ]);
  return NextResponse.json(
    { source: "database", topics, outlets, articles },
    { headers: { "Cache-Control": "no-store, max-age=0" } },
  );
}
