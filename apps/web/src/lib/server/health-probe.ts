/** `?deep=1` opts a health route into a live Postgres probe. */
export function isDeepHealthProbe(request?: Request): boolean {
  if (!request?.url) return false;
  try {
    const deep = new URL(request.url).searchParams.get("deep");
    return deep === "1" || deep === "true";
  } catch {
    return false;
  }
}
