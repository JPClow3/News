export function register() {
  // Server/edge runtime init; client init happens via Sentry components.
}

export const onRequestError = (...args: unknown[]) => {
  const [err, request, context] = args as [unknown, unknown, unknown];
  import("@sentry/nextjs").then((Sentry) =>
    Sentry.captureRequestError(err, request as never, context as never),
  );
};
