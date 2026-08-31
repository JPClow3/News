const baseUrl = (process.env.APP_BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 15_000);

try {
  const response = await fetch(`${baseUrl}/`, {
    signal: controller.signal,
    headers: { accept: "text/html" },
  });
  const html = await response.text();
  if (!response.ok) {
    throw new Error(`Expected the app boundary page to return 200, received ${response.status}`);
  }
  if (!html.includes("Live reporting unavailable")) {
    throw new Error("Production boundary page did not expose the live-data-unavailable state");
  }
  if (!html.includes("No fixture or inferred briefing is shown here")) {
    throw new Error("Production boundary page did not explain why live reporting is unavailable");
  }
  if (html.includes("Today&apos;s situation") || html.includes("Top reports")) {
    throw new Error("Production boundary page rendered fixture topic content");
  }

  console.log(JSON.stringify({
    url: `${baseUrl}/`,
    status: response.status,
    fixtureContent: false,
    liveDataState: "unavailable",
  }));
} finally {
  clearTimeout(timeout);
}
