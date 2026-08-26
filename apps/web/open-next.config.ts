import { defineCloudflareConfig } from "@opennextjs/cloudflare";
// Incremental cache backed by R2 keeps ISR/revalidation state across worker
// isolates; enable once a dedicated cache bucket is provisioned (see
// docs/infrastructure.md). The default no-op cache is used until then.
export default defineCloudflareConfig({
  // incrementalCache: r2IncrementalCache,
});
