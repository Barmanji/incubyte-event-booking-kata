import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AdminPage } from "./AdminPage";

const listEvents = vi.fn();
const addSeats = vi.fn();
const createEvent = vi.fn();
vi.mock("@/api/events", () => ({
  listEvents: (...args: unknown[]) => listEvents(...args),
  addSeats: (...args: unknown[]) => addSeats(...args),
  createEvent: (...args: unknown[]) => createEvent(...args),
  updateEvent: vi.fn(),
  deleteEvent: vi.fn(),
}));

beforeEach(() => {
  listEvents.mockReset();
  addSeats.mockReset();
  createEvent.mockReset();
  listEvents.mockResolvedValue([
    {
      id: "event-1",
      eventCode: "TECH",
      name: "Tech Night",
      venue: "Delhi",
      category: "conference",
      startsAt: "2030-01-01T12:00:00Z",
      ticketPrice: "499.99",
      availableSeats: 2,
      createdAt: "",
      updatedAt: "",
    },
  ]);
  addSeats.mockResolvedValue({});
  createEvent.mockResolvedValue({});
});

it("offers event categories and lets an administrator enter a custom category", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdminPage />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Create event" }));
  const category = screen.getByLabelText("Category");
  expect(
    within(screen.getByRole("dialog")).getByRole("option", { name: "Concert" }),
  ).toBeInTheDocument();
  fireEvent.change(category, { target: { value: "custom" } });
  expect(screen.getByLabelText("Custom category")).toBeInTheDocument();
});

it("provides venue quick fills and generates a related event code", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdminPage />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Create event" }));
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Jazz under the stars" } });
  fireEvent.click(screen.getByRole("button", { name: "Generate event code" }));
  expect((screen.getByLabelText("Event code") as HTMLInputElement).value).toMatch(
    /^JAZZ-[A-F0-9]{5}$/,
  );
  fireEvent.click(screen.getByRole("button", { name: "NCPA, Mumbai" }));
  expect(screen.getByLabelText("Venue")).toHaveValue("NCPA, Mumbai");
  expect(screen.queryByRole("button", { name: "Riverside Amphitheatre" })).not.toBeInTheDocument();
});

it("starts new events with one seat and aligns the date and time fields", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdminPage />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Create event" }));

  expect(screen.getByLabelText("Starting seats")).toHaveValue(1);
  expect(screen.getByLabelText("Starting seats")).toHaveAttribute("min", "1");
  expect(screen.getByLabelText("Event date").parentElement?.parentElement).toHaveClass(
    "items-start",
  );
});

it("filters the admin event list by name, code, or venue", async () => {
  listEvents.mockResolvedValue([
    {
      id: "event-1",
      eventCode: "TECH",
      name: "Tech Night",
      venue: "Delhi",
      category: "conference",
      startsAt: "2030-01-01T12:00:00Z",
      ticketPrice: "499.99",
      availableSeats: 2,
      createdAt: "",
      updatedAt: "",
    },
    {
      id: "event-2",
      eventCode: "MUMBAI-LIVE",
      name: "Monsoon Raga",
      venue: "NCPA, Mumbai",
      category: "concert",
      startsAt: "2030-01-02T12:00:00Z",
      ticketPrice: "799.00",
      availableSeats: 20,
      createdAt: "",
      updatedAt: "",
    },
  ]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdminPage />
    </QueryClientProvider>,
  );

  const search = await screen.findByRole("searchbox", { name: "Search managed events" });
  for (const query of ["monsoon", "mumbai-live", "mumbai"]) {
    fireEvent.change(search, { target: { value: query } });
    expect(screen.getByRole("row", { name: /Monsoon Raga/ })).toBeInTheDocument();
    expect(screen.queryByRole("row", { name: /Tech Night/ })).not.toBeInTheDocument();
  }
});

it("defaults an empty event time and refuses to submit a past event", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdminPage />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Create event" }));
  fireEvent.change(screen.getByLabelText("Event code"), { target: { value: "JAZZ-ABCDE" } });
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Jazz Night" } });
  fireEvent.change(screen.getByLabelText("Venue"), { target: { value: "Delhi" } });
  fireEvent.change(screen.getByLabelText("Category"), { target: { value: "concert" } });
  fireEvent.change(screen.getByLabelText("Event date"), { target: { value: "2020-01-01" } });
  fireEvent.change(screen.getByLabelText("Ticket price (INR)"), { target: { value: "499.00" } });
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Create event" }));
  expect(await screen.findByText("Choose a future date and time")).toBeInTheDocument();
  expect(createEvent).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText("Event date"), { target: { value: "2099-01-01" } });
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Create event" }));
  await waitFor(() => expect(createEvent).toHaveBeenCalled());
  const input = createEvent.mock.calls[0][0];
  expect(input.startsAt).toMatch(/^2099-01-01T/);
  const submittedDate = new Date(input.startsAt);
  const now = new Date();
  const submittedMinute = submittedDate.getHours() * 60 + submittedDate.getMinutes();
  const currentMinute = now.getHours() * 60 + now.getMinutes();
  const minuteDifference = Math.abs(submittedMinute - (currentMinute + 1));
  expect(Math.min(minuteDifference, 1440 - minuteDifference)).toBeLessThanOrEqual(2);
});

it("rejects invalid seat increments before calling the API", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdminPage />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Add seats" }));
  fireEvent.change(screen.getByLabelText("Seats to add"), { target: { value: "0" } });
  expect(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Add seats" }),
  ).toBeDisabled();
  expect(addSeats).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Seats to add"), { target: { value: "3" } });
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add seats" }));
  await waitFor(() => expect(addSeats).toHaveBeenCalledWith("event-1", 3));
});
