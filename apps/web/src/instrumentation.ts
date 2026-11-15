export function register() {
  // Keep server/edge events disabled until the deployment secret exists.
  // The same module runs in both Next runtimes, so the SDK is loaded lazily.
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;

  void import("@sentry/nextjs").then((Sentry) => {
    Sentry.init({
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: {
        request: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
        response: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
      },
      httpBodies: [],
      urlQueryParams: { deny: ["forwarded", "-ip", "remote-", "via", "-user"] },
      genAI: { inputs: false, outputs: false },
      databaseQueryData: false,
      graphQL: { document: false, variables: false },
    },
      dsn,
      environment: process.env.SENTRY_ENVIRONMENT ?? "production",
      tracesSampleRate: 0.1,
    });
  });
}

export const onRequestError = (...args: unknown[]) => {
  const [err, request, context] = args as [unknown, unknown, unknown];
  import("@sentry/nextjs").then((Sentry) =>
    Sentry.captureRequestError(err, request as never, context as never),
  );
};
