import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { EventsPage } from "./EventsPage";

const listEvents = vi.fn();
vi.mock("@/api/events", () => ({ listEvents: (...args: unknown[]) => listEvents(...args) }));

beforeEach(() => {
  listEvents.mockReset();
  listEvents.mockResolvedValue([]);
});
function show() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EventsPage />
    </QueryClientProvider>,
  );
}

it("sends applied filters to server search and clears them", async () => {
  show();
  await waitFor(() => expect(listEvents).toHaveBeenCalled());
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Tech" } });
  fireEvent.click(screen.getByRole("button", { name: /Apply filters/ }));
  await waitFor(() =>
    expect(listEvents).toHaveBeenCalledWith(expect.objectContaining({ name: "Tech" })),
  );
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  await waitFor(() =>
    expect(listEvents).toHaveBeenLastCalledWith(expect.objectContaining({ name: "" })),
  );
});

it("shows an empty result without inventing events", async () => {
  show();
  expect(await screen.findByText("No events found")).toBeInTheDocument();
});

it("lets users quickly filter upcoming events by popular category", async () => {
  show();

  const conference = screen.getByRole("button", { name: "Conference" });
  fireEvent.click(conference);

  await waitFor(() =>
    expect(listEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: "conference" }),
    ),
  );
  expect(conference).toHaveAttribute("aria-pressed", "true");
});

it("keeps quick searches visible and clears only the selected quick search", async () => {
  show();
  const popular = screen.getByRole("group", { name: "Popular event categories" });
  const searchForm = screen.getByRole("form", { name: "Search events" });
  expect(searchForm).not.toContainElement(popular);
  expect(popular).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Conference" }));
  await waitFor(() =>
    expect(listEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: "conference" }),
    ),
  );

  fireEvent.click(screen.getByRole("button", { name: "Clear quick search" }));
  expect(screen.getByRole("group", { name: "Popular event categories" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Conference" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await waitFor(() =>
    expect(listEvents).toHaveBeenLastCalledWith(expect.objectContaining({ category: "" })),
  );
});

it("hides sold-out events by default and shows them when the toggle is enabled", async () => {
  listEvents.mockResolvedValue([
    {
      id: "event-1",
      eventCode: "LIVE-1",
      name: "Open Seats",
      venue: "Mumbai",
      category: "concert",
      startsAt: "2030-06-01T18:00:00.000Z",
      ticketPrice: "20.00",
      availableSeats: 12,
    },
    {
      id: "event-2",
      eventCode: "SOLD-1",
      name: "Sold Out Show",
      venue: "Delhi",
      category: "concert",
      startsAt: "2030-06-02T18:00:00.000Z",
      ticketPrice: "15.00",
      availableSeats: 0,
    },
  ]);
  show();

  expect(await screen.findByRole("heading", { name: "Open Seats" })).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Sold Out Show" })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Show sold-out events" }));
  expect(await screen.findByRole("heading", { name: "Sold Out Show" })).toBeInTheDocument();
});

it("keeps event search as the compact page focus", async () => {
  show();
  expect(screen.getByRole("heading", { name: "Find your next event" })).toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { name: "Good things are happening." }),
  ).not.toBeInTheDocument();
});

it("lays event cards out in a responsive multi-column results grid", async () => {
  listEvents.mockResolvedValue([
    {
      id: "event-1",
      eventCode: "CONCERT-1",
      name: "Summer Concert",
      venue: "Park",
      category: "concert",
      startsAt: "2030-06-01T18:00:00.000Z",
      ticketPrice: "20.00",
      availableSeats: 12,
    },
    {
      id: "event-2",
      eventCode: "PLAY-1",
      name: "Opening Night",
      venue: "Theatre",
      category: "theatre",
      startsAt: "2030-06-02T18:00:00.000Z",
      ticketPrice: "15.00",
      availableSeats: 20,
    },
  ]);
  show();

  expect(await screen.findByRole("heading", { name: "Summer Concert" })).toBeInTheDocument();
  const results = await screen.findByRole("region", { name: "Event results" });
  expect(results).toHaveClass("grid-cols-1", "sm:grid-cols-2", "xl:grid-cols-3");
  expect(screen.getByRole("heading", { name: "Opening Night" })).toBeInTheDocument();
});
