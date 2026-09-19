import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import withSerwistInit from "@serwist/next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

initOpenNextCloudflareForDev();

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  transpilePackages: ["@news/core", "@news/db"],
};

export default withSentryConfig(withSerwist(nextConfig), {
  org: process.env.SENTRY_ORG ?? "joao-paulo-goncalves-santos",
  project: process.env.SENTRY_PROJECT ?? "news",
  silent: true,
  webpack: {
    treeshake: {
      removeDebugLogging: true,
    },
  },
});
