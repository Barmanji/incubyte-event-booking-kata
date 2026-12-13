import { getFixture, getUserToken } from "../helpers/auth.js";
import { apiPost } from "../helpers/requests.js";
import { handleSummary } from "../helpers/summary.js";
import { bookingThresholds } from "../config/thresholds.js";

export const options = {
  scenarios: {
    one_booking_attempt_per_user: {
      executor: "per-vu-iterations",
      vus: 1_000,
      iterations: 1,
      maxDuration: "3m",
      gracefulStop: "15s",
    },
  },
  thresholds: bookingThresholds,
  tags: { scenario: "concurrent-booking-1000-users" },
};

export default function concurrentBooking() {
  const eventId = getFixture().events.bookingRace;
  if (!eventId) throw new Error("Benchmark fixture is missing the 100-seat booking-race event.");
  apiPost(`/events/${eventId}/book`, "book_tickets", getUserToken(), { tickets: 1 }, [201]);
}

export { handleSummary };
