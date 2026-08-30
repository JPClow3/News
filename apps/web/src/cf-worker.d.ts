// Ambient module declaration for the OpenNext-generated worker entry.
// `pnpm build:cf` (via `next build`) produces this file at
// `.open-next/worker.js`. We declare it here so TypeScript can type-check
// imports of it without trying to resolve the file during the Next.js
// build that creates it.
declare module "../.open-next/worker.js" {
  // The OpenNext-generated module exports a default object with a fetch
  // handler. We don't model the entire surface; just what we consume.
  const handler: {
    fetch: (request: Request, env: unknown, ctx: ExecutionContext) => Promise<Response>;
  };
  export default handler;
  export class DOQueueHandler {}
  export class DOShardedTagCache {}
  export class BucketCachePurge {}
}
