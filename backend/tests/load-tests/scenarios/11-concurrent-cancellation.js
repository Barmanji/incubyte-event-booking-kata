import { getFixture, getUserToken } from "../helpers/auth.js";
import { apiPost } from "../helpers/requests.js";
import { handleSummary } from "../helpers/summary.js";

export const options = {
  scenarios: {
    repeated_cancellation_attempts: {
      executor: "per-vu-iterations",
      vus: 100,
      iterations: 1,
      maxDuration: "2m",
      gracefulStop: "15s",
    },
  },
  thresholds: { unexpected_error_rate: ["rate==0"] },
  tags: { scenario: "concurrent-cancellation-100-users" },
};

export default function concurrentCancellation() {
  const booking = getFixture().cancellableBookings.find(
    (entry) => entry.eventCode === "LOAD-CANCELLATION-RACE",
  );
  if (!booking)
    throw new Error("Benchmark fixture is missing the five-ticket cancellation-race booking.");
  apiPost(
    `/bookings/${booking.bookingId}/cancel`,
    "cancel_booking",
    getUserToken(1),
    undefined,
    [200],
  );
}

export { handleSummary };
