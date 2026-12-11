import { describe, expect, it } from "vitest";
import { getServerStartupMessages } from "../../src/utils/server-startup.util.js";

describe("getServerStartupMessages", () => {
  it("shows the API, Swagger UI, OpenAPI JSON, and healthcheck URLs", () => {
    const output = getServerStartupMessages(8000).join("\n");

    expect(output).toContain("http://localhost:8000/api/v1");
    expect(output).toContain("http://localhost:8000/api/v1/docs");
    expect(output).toContain("http://localhost:8000/api/v1/docs.json");
    expect(output).toContain("http://localhost:8000/api/v1/healthcheck");
    expect(output).not.toContain("http://localhost:8000/api/docs");
  });
});
