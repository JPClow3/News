/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkFirst } from "serwist";
import { installSerwist } from "serwist/legacy";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope & typeof globalThis;

const runtimeCaching = [
  ...defaultCache,
  {
    matcher: ({ request, url }: { request: Request; url: URL }) =>
      request.destination === "document" && url.pathname.startsWith("/topic/"),
    handler: new NetworkFirst({ cacheName: "news-topic-pages" }),
  },
  {
    matcher: ({ url }: { url: URL }) => url.pathname === "/api/catalog",
    handler: new NetworkFirst({ cacheName: "news-catalog" }),
  },
];

installSerwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching,
  fallbacks: {
    entries: [
      {
        url: "/offline",
        revision: "",
        matcher({ request }: { request: Request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});
