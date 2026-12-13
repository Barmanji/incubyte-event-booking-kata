import { sleep } from "k6";
import { getFixture, getUserToken } from "../helpers/auth.js";
import { apiGet, apiPost } from "../helpers/requests.js";
import { handleSummary } from "../helpers/summary.js";
import { smokeThresholds } from "../config/thresholds.js";

export const options = {
  vus: 5,
  duration: "30s",
  thresholds: smokeThresholds,
  tags: { scenario: "smoke" },
};

export default function smokeTest() {
  const user = getFixture().users[(__VU - 1) % getFixture().users.length];
  const token = getUserToken();
  const highInventoryEventId = getFixture().events.highInventory;

  apiGet("/events", "events_list", token);
  apiGet("/events/search?name=Indie&category=concert", "event_search", token);
  apiGet("/bookings/me", "my_bookings", token);
  if (highInventoryEventId && user.cancellableBookingId) {
    apiPost(`/events/${highInventoryEventId}/book`, "book_tickets", token, { tickets: 1 }, [201]);
    apiPost(
      `/bookings/${user.cancellableBookingId}/cancel`,
      "cancel_booking",
      token,
      undefined,
      [200],
    );
  }
  sleep(1);
}

export { handleSummary };
