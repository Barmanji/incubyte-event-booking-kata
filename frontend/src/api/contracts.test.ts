import { afterEach, expect, it } from "vitest";
import type { InternalAxiosRequestConfig } from "axios";
import api, { invalidateSession, setAccessToken } from "./client";
import { register, login, currentUser, logout } from "./auth";
import { addSeats, createEvent, deleteEvent, listEvents, updateEvent } from "./events";
import { bookTickets, cancelBooking, listBookings } from "./bookings";

const originalAdapter = api.defaults.adapter;
afterEach(() => {
  api.defaults.adapter = originalAdapter;
  invalidateSession();
});

function stub(response: object) {
  const calls: InternalAxiosRequestConfig[] = [];
  api.defaults.adapter = async (config) => {
    calls.push(config);
    return { data: response, status: 200, statusText: "OK", headers: {}, config };
  };
  return calls;
}

it("uses the versioned auth routes and keeps the access token in the Bearer header", async () => {
  const user = { id: "u1", name: "User", email: "user@example.com", role: "USER" };
  const calls = stub({ user, accessToken: "abc" });
  expect(
    await register({ name: "User", email: "user@example.com", password: "long-password" }),
  ).toEqual(user);
  expect(await login({ email: "user@example.com", password: "long-password" })).toMatchObject({
    accessToken: "abc",
  });
  setAccessToken("abc");
  expect(await currentUser()).toMatchObject({ user });
  await logout();
  expect(calls.map((call) => [call.method, call.url])).toEqual([
    ["post", "/auth/register"],
    ["post", "/auth/login"],
    ["get", "/auth/me"],
    ["post", "/auth/logout"],
  ]);
  expect(calls[2].headers.Authorization).toBe("Bearer abc");
  expect(api.defaults.baseURL).toBe("/api/v1");
});

it("uses server-side search and full event update fields without inventory overwrite", async () => {
  const event = {
    id: "e1",
    eventCode: "TECH",
    name: "Tech",
    venue: "Delhi",
    category: "conference",
    startsAt: "2030-01-01T10:00:00Z",
    ticketPrice: "10.00",
    availableSeats: 2,
  };
  const calls = stub({ event, events: [event] });
  const input = {
    eventCode: "TECH",
    name: "Tech",
    venue: "Delhi",
    category: "conference",
    startsAt: "2030-01-01T10:00:00Z",
    ticketPrice: "10.00",
  };
  expect(await listEvents({ name: "Tech", venue: "", category: "", minPrice: "" })).toEqual([
    event,
  ]);
  await createEvent({ ...input, availableSeats: 2 });
  await updateEvent("e1", input);
  await addSeats("e1", 3);
  await deleteEvent("e1");
  expect(calls.map((call) => [call.method, call.url])).toEqual([
    ["get", "/events/search"],
    ["post", "/events"],
    ["put", "/events/e1"],
    ["post", "/events/e1/add-seats"],
    ["delete", "/events/e1"],
  ]);
  expect(calls[0].params).toEqual({ name: "Tech" });
  expect(JSON.parse(calls[2].data)).not.toHaveProperty("availableSeats");
  expect(JSON.parse(calls[3].data)).toEqual({ seats: 3 });
});

it("sends only the ticket count to booking and reads wrapped booking history", async () => {
  const booking = { id: "b1", tickets: 2, totalPrice: "20.00" };
  const calls = stub({ booking, bookings: [booking] });
  expect(await bookTickets("e1", 2)).toEqual(booking);
  expect(await listBookings()).toEqual([booking]);
  expect(await cancelBooking("b1")).toEqual(booking);
  expect(calls.map((call) => [call.method, call.url])).toEqual([
    ["post", "/events/e1/book"],
    ["get", "/bookings/me"],
    ["post", "/bookings/b1/cancel"],
  ]);
  expect(JSON.parse(calls[0].data)).toEqual({ tickets: 2 });
});
