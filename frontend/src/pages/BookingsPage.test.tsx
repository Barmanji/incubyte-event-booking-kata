import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BookingsPage } from "./BookingsPage";

const listBookings = vi.fn();
const cancelBooking = vi.fn();
vi.mock("@/api/bookings", () => ({
  listBookings: (...args: unknown[]) => listBookings(...args),
  cancelBooking: (...args: unknown[]) => cancelBooking(...args),
}));

beforeEach(() => {
  listBookings.mockReset();
  cancelBooking.mockReset();
  listBookings.mockResolvedValue([
    {
      id: "booking-1",
      eventId: "event-1",
      eventCode: "TECH",
      eventName: "Tech Night",
      venue: "Delhi",
      startsAt: "2030-01-01T12:00:00Z",
      tickets: 2,
      totalPrice: "999.98",
      bookedAt: "2029-01-01T12:00:00Z",
      status: "CONFIRMED",
      cancelledAt: null,
      canCancel: true,
    },
  ]);
  cancelBooking.mockResolvedValue({});
});

it("requires confirmation before requesting cancellation", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BookingsPage />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Cancel booking" }));
  expect(cancelBooking).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Keep booking" }));
  expect(cancelBooking).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Cancel booking" }));
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel booking" }),
  );
  await waitFor(() => expect(cancelBooking).toHaveBeenCalledWith("booking-1", expect.anything()));
});
