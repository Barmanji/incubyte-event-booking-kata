import { afterEach, expect, it, vi } from "vitest";
import api, { errorMessage, getAccessToken, invalidateSession, refreshAccessToken } from "./client";

const originalAdapter = api.defaults.adapter;
afterEach(() => {
  api.defaults.adapter = originalAdapter;
  invalidateSession();
});

it("shares one refresh request between concurrent callers", async () => {
  invalidateSession();
  const adapter = vi.fn(async (config) => ({
    data: { accessToken: "new-token" },
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  }));
  api.defaults.adapter = adapter;
  const [first, second] = await Promise.all([refreshAccessToken(), refreshAccessToken()]);
  expect(first).toBe("new-token");
  expect(second).toBe("new-token");
  expect(adapter).toHaveBeenCalledTimes(1);
  expect(getAccessToken()).toBe("new-token");
});

it("does not restore a token after the session was invalidated", async () => {
  invalidateSession();
  let complete: ((value: unknown) => void) | undefined;
  api.defaults.adapter = (config) =>
    new Promise((resolve) => {
      complete = (data) => resolve({ data, status: 200, statusText: "OK", headers: {}, config });
    });
  const refresh = refreshAccessToken();
  await vi.waitFor(() => expect(complete).toBeTypeOf("function"));
  invalidateSession();
  complete?.({ accessToken: "stale-token" });
  await expect(refresh).rejects.toThrow("Session changed during refresh");
  expect(getAccessToken()).toBeNull();
});

it("shows backend field details with validation errors", () => {
  const error = {
    isAxiosError: true,
    response: {
      data: {
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid request.",
          details: [{ path: "ticketPrice", message: "Enter a valid price" }],
        },
      },
    },
  };
  expect(errorMessage(error)).toBe("Invalid request. ticketPrice: Enter a valid price");
});

it("shows a server error reference so the failure can be found in backend logs", () => {
  const error = {
    isAxiosError: true,
    response: {
      data: {
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "An unexpected error occurred.",
          requestId: "1bcddbf4-c18e-44fc-b129-7f0a9d2822e8",
        },
      },
    },
  };
  expect(errorMessage(error)).toBe(
    "An unexpected error occurred. Reference: 1bcddbf4-c18e-44fc-b129-7f0a9d2822e8",
  );
});
