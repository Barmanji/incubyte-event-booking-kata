import { getFixture, getAdminToken, getUserToken } from "../helpers/auth.js";
import { apiPost } from "../helpers/requests.js";
import { handleSummary } from "../helpers/summary.js";

export const options = {
  scenarios: {
    simultaneous_inventory_changes: {
      executor: "per-vu-iterations",
      vus: 1_000,
      iterations: 1,
      maxDuration: "3m",
      gracefulStop: "15s",
    },
  },
  thresholds: { unexpected_error_rate: ["rate<0.01"] },
  tags: { scenario: "mixed-inventory-contention" },
};

export default function mixedInventoryContention() {
  const fixture = getFixture();
  const eventId = fixture.events.mixedInventory;
  if (!eventId) throw new Error("Benchmark fixture is missing the mixed-inventory event.");

  if (__VU % 3 === 0) {
    apiPost(`/events/${eventId}/book`, "book_tickets", getUserToken(), { tickets: 1 }, [201]);
  } else if (__VU % 3 === 1) {
    const user = fixture.users[__VU];
    if (!user?.cancellableBookingId || user.cancellableEventCode !== "LOAD-MIXED-INVENTORY") {
      throw new Error(`Benchmark fixture has no mixed-inventory cancellation for VU ${__VU}.`);
    }
    apiPost(
      `/bookings/${user.cancellableBookingId}/cancel`,
      "cancel_booking",
      user.accessToken,
      undefined,
      [200],
    );
  } else {
    apiPost(`/events/${eventId}/add-seats`, "add_seats", getAdminToken(), { seats: 1 }, [200]);
  }
}

export { handleSummary };
