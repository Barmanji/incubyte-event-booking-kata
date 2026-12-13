import { getFixture, getUserToken } from "./auth.js";
import { apiGet, apiPost } from "./requests.js";

let cancelledFixtureInThisVu = false;

const requireEvent = (name) => {
  const eventId = getFixture().events[name];
  if (!eventId) throw new Error(`Benchmark fixture is missing event ${name}.`);
  return eventId;
};

export const mixedWorkloadIteration = () => {
  const fixture = getFixture();
  const user = fixture.users[(__VU - 1) % fixture.users.length];
  const token = getUserToken();
  const choice = Math.random();

  if (choice < 0.4) {
    apiGet("/events", "events_list", token);
  } else if (choice < 0.65) {
    apiGet("/events/search?name=Indie&venue=Mumbai&category=concert", "event_search", token);
  } else if (choice < 0.85) {
    apiPost(
      `/events/${requireEvent("highInventory")}/book`,
      "book_tickets",
      token,
      { tickets: 1 },
      [201],
    );
  } else if (choice < 0.95) {
    apiGet("/bookings/me", "my_bookings", token);
  } else if (!cancelledFixtureInThisVu && user.cancellableBookingId) {
    apiPost(
      `/bookings/${user.cancellableBookingId}/cancel`,
      "cancel_booking",
      token,
      undefined,
      [200],
    );
    cancelledFixtureInThisVu = true;
  } else {
    apiGet("/events", "events_list", token);
  }
};
