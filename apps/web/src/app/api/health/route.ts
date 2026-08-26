import { NextResponse } from "next/server";

export const runtime = "edge";

const startTime = Date.now();

export async function GET() {
  const uptimeSeconds = Math.floor((Date.now() - startTime) / 1000);

  return NextResponse.json(
    {
      status: "ok",
      service: "news-web",
      timestamp: new Date().toISOString(),
      uptimeSeconds,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    },
  );
}
