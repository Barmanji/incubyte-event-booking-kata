import { expect, test } from "@playwright/test";

test.skip(
  !process.env.RUN_LIVE_E2E,
  "Requires the backend on an isolated PostgreSQL test database and a seeded future event",
);

test("register, book, and cancel through the real backend", async ({ page }) => {
  const email = `browser-${Date.now()}@example.test`;
  await page.goto("/register");
  await page.getByLabel("Name").fill("Browser Test User");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("BrowserTest123!");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Account created")).toBeVisible();
  await page.getByRole("link", { name: "Go to sign in" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("BrowserTest123!");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Find your next event" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Find your next event" })).toBeVisible();
  await page.getByLabel("Name").fill(process.env.LIVE_EVENT_NAME ?? "Browser Smoke Event");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(
    page.getByRole("heading", { name: process.env.LIVE_EVENT_NAME ?? "Browser Smoke Event" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Book tickets" }).click();
  await page.getByLabel("Number of tickets").fill("2");
  await page.getByRole("button", { name: "Book seats" }).click();
  await expect(page.getByText("Your booking is confirmed")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "My bookings" }).click();
  await expect(page.getByRole("button", { name: "Cancel booking" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel booking" }).click();
  await expect(page.getByText("Booking cancelled. Your seats have been returned.")).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
