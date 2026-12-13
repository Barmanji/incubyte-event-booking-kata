import { expect, test } from "@playwright/test";

const admin = {
  id: "admin-1",
  name: "Administrator",
  email: "admin@example.com",
  role: "ADMIN",
  createdAt: "",
  updatedAt: "",
};

test("administrator can create, add seats, edit, and delete an unbooked event", async ({
  page,
}) => {
  let event: Record<string, unknown> | null = null;
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const respond = (status: number, body: unknown) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "/api/v1/auth/refresh")
      return respond(401, { error: { code: "UNAUTHENTICATED", message: "No session" } });
    if (path === "/api/v1/auth/login")
      return respond(200, { accessToken: "admin-token", user: admin });
    if (path === "/api/v1/events" && request.method() === "GET")
      return respond(200, { events: event ? [event] : [] });
    if (path === "/api/v1/events" && request.method() === "POST") {
      event = {
        ...(request.postDataJSON() as object),
        id: "event-1",
        createdAt: "",
        updatedAt: "",
      };
      return respond(201, { event });
    }
    if (path === "/api/v1/events/event-1/add-seats") {
      event = {
        ...event,
        availableSeats:
          Number(event?.availableSeats) + (request.postDataJSON() as { seats: number }).seats,
      };
      return respond(200, { event });
    }
    if (path === "/api/v1/events/event-1" && request.method() === "PUT") {
      event = { ...event, ...(request.postDataJSON() as object) };
      return respond(200, { event });
    }
    if (path === "/api/v1/events/event-1" && request.method() === "DELETE") {
      event = null;
      return route.fulfill({ status: 204 });
    }
    return respond(404, { error: { code: "NOT_FOUND", message: "Unexpected test request" } });
  });
  await page.goto("/login");
  await page.getByLabel("Email").fill("admin@example.com");
  await page.getByLabel("Password", { exact: true }).fill("example-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Manage events" }).click();
  await page.getByRole("button", { name: "Create event" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Event code", { exact: true }).fill("JAIPUR-2030");
  await dialog.getByLabel("Name").fill("Pink City Folk Under the Stars");
  await dialog.getByLabel("Venue", { exact: true }).fill("Sawai Mansingh Stadium, Jaipur");
  await dialog.getByLabel("Category", { exact: true }).selectOption("concert");
  await dialog.getByLabel("Event date", { exact: true }).fill("2030-04-10");
  await dialog.getByLabel("Event time", { exact: true }).fill("10:00");
  await dialog.getByLabel("Ticket price (INR)", { exact: true }).fill("499.00");
  await dialog.getByLabel("Starting seats", { exact: true }).fill("5");
  await dialog.getByRole("button", { name: "Create event" }).click();
  await expect(page.getByText("Pink City Folk Under the Stars")).toBeVisible();
  if (process.env.CAPTURE_DOCS) {
    await expect(page.getByRole("searchbox", { name: "Search managed events" })).toBeVisible();
    await page.setViewportSize({ width: 1960, height: 1080 });
    await page.screenshot({ path: "../docs/images/frontend-admin.png", animations: "disabled" });
    await page.setViewportSize({ width: 1280, height: 720 });
  }
  await page.getByRole("button", { name: "Add seats" }).click();
  await page.getByLabel("Seats to add").fill("3");
  await dialog.getByRole("button", { name: "Add seats" }).click();
  await expect(page.getByRole("cell", { name: "8" })).toBeVisible();
  await page.getByRole("button", { name: "Edit" }).click();
  await dialog.getByLabel("Name").fill("Pink City Folk Under the Stars Updated");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Pink City Folk Under the Stars Updated")).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await dialog.getByRole("button", { name: "Delete event" }).click();
  await expect(page.getByText("No upcoming events. Create one to get started.")).toBeVisible();
});
