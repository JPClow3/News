export function register() {
  // Keep server/edge events disabled until the deployment secret exists.
  // The same module runs in both Next runtimes, so the SDK is loaded lazily.
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;

  void import("@sentry/nextjs").then((Sentry) => {
    Sentry.init({
      dsn,
      environment: process.env.SENTRY_ENVIRONMENT ?? "production",
      tracesSampleRate: 0.1,
      sendDefaultPii: false,
    });
  });
}

export const onRequestError = (...args: unknown[]) => {
  const [err, request, context] = args as [unknown, unknown, unknown];
  import("@sentry/nextjs").then((Sentry) =>
    Sentry.captureRequestError(err, request as never, context as never),
  );
};
