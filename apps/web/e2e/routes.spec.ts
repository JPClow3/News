import { expect, test } from "@playwright/test";

test("unknown topic slugs return a 404 page", async ({ request }) => {
  const response = await request.get("/topic/does-not-exist");

  expect(response.status()).toBe(404);
});
