import { expect, test } from "@playwright/test";

const user = {
  id: "user-1",
  name: "Example User",
  email: "user@example.com",
  role: "USER",
  createdAt: "",
  updatedAt: "",
};
const event = {
  id: "event-2",
  eventCode: "DEMO-IN-011",
  name: "Indore Street Food Stories",
  venue: "Event Grounds, Indore",
  category: "conference",
  startsAt: "2030-02-04T10:00:00.000Z",
  ticketPrice: "299.00",
  availableSeats: 110,
  createdAt: "",
  updatedAt: "",
};
const events = [
  {
    id: "event-1",
    eventCode: "DEMO-IN-001",
    name: "Mumbai Monsoon Raga",
    venue: "Event Grounds, Mumbai",
    category: "concert",
    startsAt: "2030-01-15T10:00:00.000Z",
    ticketPrice: "799.00",
    availableSeats: 120,
    createdAt: "",
    updatedAt: "",
  },
  event,
  {
    id: "event-3",
    eventCode: "DEMO-IN-002",
    name: "Doomsday: Bengaluru Metal Night",
    venue: "Event Grounds, Bengaluru",
    category: "concert",
    startsAt: "2030-03-04T19:00:00.000Z",
    ticketPrice: "1299.00",
    availableSeats: 0,
    createdAt: "",
    updatedAt: "",
  },
];

test("login, find an event, book, and cancel with the frontend API contract", async ({ page }) => {
  let booking: Record<string, unknown> | null = null;
  let eventSearchCategory: string | null = null;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const respond = (status: number, body: unknown) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "/api/v1/auth/refresh")
      return respond(401, { error: { code: "UNAUTHENTICATED", message: "No session" } });
    if (path === "/api/v1/auth/login")
      return respond(200, { accessToken: "test-access-token", user });
    if (path === "/api/v1/events/search") {
      const search = new URL(request.url()).searchParams;
      eventSearchCategory = search.get("category");
      const matches = eventSearchCategory
        ? events.filter((item) => item.category === eventSearchCategory)
        : events;
      return respond(200, { events: matches });
    }
    if (path === "/api/v1/events") return respond(200, { events });
    if (path === "/api/v1/events/event-2/book") {
      const tickets = (request.postDataJSON() as { tickets: number }).tickets;
      event.availableSeats -= tickets;
      booking = {
        id: "booking-1",
        eventId: event.id,
        eventCode: event.eventCode,
        eventName: event.name,
        venue: event.venue,
        startsAt: event.startsAt,
        tickets,
        totalPrice: "598.00",
        bookedAt: "2029-01-01T10:00:00.000Z",
        status: "CONFIRMED",
        cancelledAt: null,
        canCancel: true,
      };
      return respond(201, { booking });
    }
    if (path === "/api/v1/bookings/me") return respond(200, { bookings: booking ? [booking] : [] });
    if (path === "/api/v1/bookings/booking-1/cancel") {
      event.availableSeats += 2;
      booking = {
        ...booking,
        status: "CANCELLED",
        cancelledAt: "2029-01-02T10:00:00.000Z",
        canCancel: false,
      };
      return respond(200, { booking });
    }
    return respond(404, { error: { code: "NOT_FOUND", message: "Unexpected test request" } });
  });
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  if (process.env.CAPTURE_DOCS) {
    await page.setViewportSize({ width: 1960, height: 1080 });
    await page.screenshot({ path: "../docs/images/frontend-login.png", animations: "disabled" });
  }
  await page.getByLabel("Email").fill("user@example.com");
  await page.getByLabel("Password", { exact: true }).fill("example-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Find your next event" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mumbai Monsoon Raga" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Indore Street Food Stories" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Doomsday: Bengaluru Metal Night" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Show sold-out events" }).click();
  await expect(
    page.getByRole("heading", { name: "Doomsday: Bengaluru Metal Night" }),
  ).toBeVisible();
  if (process.env.CAPTURE_DOCS) {
    await page.screenshot({ path: "../docs/images/frontend-events.png", animations: "disabled" });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.screenshot({
      path: "../docs/images/frontend-mobile.png",
      fullPage: true,
      animations: "disabled",
    });
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  for (const [width, expectedColumns] of [
    [375, 1],
    [768, 2],
    [1024, 2],
    [1440, 3],
  ]) {
    await page.setViewportSize({ width, height: 812 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    const columns = await page
      .getByRole("region", { name: "Event results" })
      .evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length);
    expect(columns).toBe(expectedColumns);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole("button", { name: "Conference" }).click();
  await expect.poll(() => eventSearchCategory).toBe("conference");
  const searchForm = page.getByRole("form", { name: "Search events" });
  const popularCategories = page.getByRole("group", { name: "Popular event categories" });
  expect(
    await searchForm.evaluate(
      (form) =>
        !form.contains(form.ownerDocument.querySelector('[aria-label="Popular event categories"]')),
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Clear quick search" }).click();
  await expect(popularCategories).toBeVisible();
  await expect(page.getByRole("button", { name: "Conference" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await page.getByLabel("Name").fill("Indore");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByText("Indore Street Food Stories")).toBeVisible();
  await page
    .getByRole("article")
    .filter({ hasText: "Indore Street Food Stories" })
    .getByRole("button", { name: "Book tickets" })
    .click();
  await page.getByLabel("Number of tickets").fill("2");
  await expect(page.getByText("₹598.00")).toBeVisible();
  const labelFits = await page.getByRole("button", { name: "Book seats" }).evaluate((button) => {
    const label = button.querySelector("span");
    return !!label && label.scrollWidth <= label.clientWidth;
  });
  expect(labelFits).toBe(true);
  if (process.env.CAPTURE_DOCS) {
    await page.waitForTimeout(500); // Let the installed glass label finish its width transition before capture.
    await page.setViewportSize({ width: 1960, height: 1080 });
    await page.screenshot({ path: "../docs/images/frontend-booking.png", animations: "disabled" });
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  await page.getByRole("button", { name: "Book seats" }).click();
  await expect(page.getByText("Your booking is confirmed")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("link", { name: "My bookings" }).click();
  await expect(page.getByRole("heading", { name: "Indore Street Food Stories" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel booking" }).click();
  await expect(page.getByText("Booking cancelled. Your seats have been returned.")).toBeVisible();
  await expect(page.getByText("DEMO-IN-011 · cancelled")).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
  if (process.env.CAPTURE_DOCS) {
    await page.setViewportSize({ width: 1960, height: 1080 });
    await page.screenshot({ path: "../docs/images/frontend-history.png", animations: "disabled" });
  }
});
