import { getFixture, getUserToken } from "../helpers/auth.js";
import { apiPost } from "../helpers/requests.js";
import { handleSummary } from "../helpers/summary.js";
import { bookingThresholds } from "../config/thresholds.js";

const targetRate = Number(__ENV.TARGET_RPS || "25");
const duration = __ENV.RATE_DURATION || "2m";
const preAllocatedVUs = Math.min(2_000, Math.max(50, targetRate * 2));

export const options = {
  scenarios: {
    booking_throughput: {
      executor: "constant-arrival-rate",
      rate: targetRate,
      timeUnit: "1s",
      duration,
      preAllocatedVUs,
      maxVUs: Math.min(2_000, Math.max(preAllocatedVUs, targetRate * 3)),
      gracefulStop: "30s",
    },
  },
  thresholds: bookingThresholds,
  tags: { scenario: "booking-throughput" },
};

export default function bookingThroughput() {
  const eventId = getFixture().events.highInventory;
  if (!eventId) throw new Error("Benchmark fixture is missing the high-inventory event.");
  apiPost(`/events/${eventId}/book`, "book_tickets", getUserToken(), { tickets: 1 }, [201]);
}

export { handleSummary };
