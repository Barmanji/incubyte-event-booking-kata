import { describe, expect, it } from "vitest";
import { getServerStartupMessages } from "../../src/utils/server-startup.util.js";

describe("getServerStartupMessages", () => {
  it("shows the API, Swagger UI, OpenAPI JSON, and healthcheck URLs", () => {
    expect(getServerStartupMessages(8000)).toEqual([
      "╭─────────────────────────────────────────────────────────╮",
      "│                    Event Booking API                    │",
      "├─────────────────────────────────────────────────────────┤",
      "│  API v1       http://localhost:8000/api/v1              │",
      "│  Swagger UI   http://localhost:8000/api/docs            │",
      "│  OpenAPI JSON http://localhost:8000/api/docs.json       │",
      "│  Healthcheck  http://localhost:8000/api/v1/healthcheck  │",
      "╰─────────────────────────────────────────────────────────╯",
    ]);
  });
});
