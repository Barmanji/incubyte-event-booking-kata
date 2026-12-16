import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BookingDialog } from "./BookingDialog";
import type { Event } from "@/api/types";

vi.mock("@/api/bookings", () => ({ bookTickets: vi.fn() }));
const event: Event = {
  id: "event-1",
  eventCode: "TECH",
  name: "Technology Conference",
  venue: "Delhi",
  category: "conference",
  startsAt: "2030-03-10T10:00:00.000Z",
  ticketPrice: "499.99",
  availableSeats: 3,
  createdAt: "",
  updatedAt: "",
};

it("previews exact totals and blocks quantities above available seats", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BookingDialog event={event} open onOpenChange={() => {}} />
    </QueryClientProvider>,
  );
  const input = screen.getByLabelText("Number of tickets");
  fireEvent.change(input, { target: { value: "3" } });
  expect(screen.getByText("₹1,499.97")).toBeInTheDocument();
  fireEvent.change(input, { target: { value: "4" } });
  expect(screen.getByRole("button", { name: "Book seats" })).toBeDisabled();
  expect(screen.getByRole("alert")).toHaveTextContent("Choose a whole number from 1 to 3");
});

it("limits the selection to five tickets even when more seats are available", () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BookingDialog event={{ ...event, availableSeats: 12 }} open onOpenChange={() => {}} />
    </QueryClientProvider>,
  );
  const input = screen.getByLabelText("Number of tickets");
  expect(input).toHaveAttribute("max", "5");
  fireEvent.change(input, { target: { value: "6" } });
  expect(screen.getByRole("button", { name: "Book seats" })).toBeDisabled();
  expect(screen.getByRole("alert")).toHaveTextContent("Choose a whole number from 1 to 5");
});
