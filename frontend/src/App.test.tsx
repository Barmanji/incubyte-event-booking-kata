import { beforeEach, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import App from "./App";

const session = vi.hoisted(() => ({
  user: null as null | { role: "USER" | "ADMIN" },
  initializing: false,
}));
vi.mock("@/context/auth", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: () => session,
}));

beforeEach(() => {
  session.user = null;
  session.initializing = false;
  window.history.replaceState({}, "", "/");
});

it("sends unauthenticated visitors to login", async () => {
  window.history.replaceState({}, "", "/events");
  render(<App />);
  await waitFor(() => expect(window.location.pathname).toBe("/login"));
});

it("keeps regular users out of admin routes", async () => {
  session.user = { role: "USER" };
  window.history.replaceState({}, "", "/admin/events");
  render(<App />);
  await waitFor(() => expect(window.location.pathname).toBe("/events"));
});

it("waits for session restoration before redirecting", async () => {
  session.initializing = true;
  window.history.replaceState({}, "", "/bookings");
  render(<App />);
  await waitFor(() => expect(window.location.pathname).toBe("/bookings"));
});
