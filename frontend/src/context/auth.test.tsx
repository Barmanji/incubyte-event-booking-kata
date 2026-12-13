import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "./auth";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  currentUser: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  setToken: vi.fn(),
  invalidate: vi.fn(),
  setHandler: vi.fn(),
}));
vi.mock("@/api/auth", () => ({
  currentUser: mocks.currentUser,
  login: mocks.login,
  logout: mocks.logout,
}));
vi.mock("@/api/client", () => ({
  refreshAccessToken: mocks.refresh,
  setAccessToken: mocks.setToken,
  invalidateSession: mocks.invalidate,
  setSessionExpiredHandler: mocks.setHandler,
  errorMessage: (error: Error) => error.message,
}));
const user = {
  id: "u1",
  name: "Example User",
  email: "user@example.com",
  role: "USER" as const,
  createdAt: "",
  updatedAt: "",
};

function Probe() {
  const { user: current, initializing, signIn, signOut } = useAuth();
  return (
    <div>
      <p>{initializing ? "Restoring" : (current?.name ?? "Guest")}</p>
      <button onClick={() => void signIn({ email: user.email, password: "example-password" })}>
        Sign in
      </button>
      <button onClick={() => void signOut().catch(() => {})}>Sign out</button>
    </div>
  );
}
function show() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.refresh.mockRejectedValue(new Error("No refresh cookie"));
  mocks.login.mockResolvedValue({ user, accessToken: "access-token" });
  mocks.logout.mockResolvedValue(undefined);
});

it("restores the signed-in user from refresh and current-user responses", async () => {
  mocks.refresh.mockResolvedValue("access-token");
  mocks.currentUser.mockResolvedValue(user);
  show();
  expect(await screen.findByText("Example User")).toBeInTheDocument();
  expect(mocks.currentUser).toHaveBeenCalledOnce();
});

it("signs in and clears user state only after successful logout", async () => {
  show();
  await screen.findByText("Guest");
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByText("Example User");
  expect(mocks.setToken).toHaveBeenCalledWith("access-token");
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await screen.findByText("Guest");
  expect(mocks.logout).toHaveBeenCalledOnce();
});

it("keeps the local session when server logout fails", async () => {
  show();
  await screen.findByText("Guest");
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await screen.findByText("Example User");
  mocks.logout.mockRejectedValue(new Error("Network unavailable"));
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await waitFor(() => expect(mocks.logout).toHaveBeenCalledOnce());
  expect(screen.getByText("Example User")).toBeInTheDocument();
});
