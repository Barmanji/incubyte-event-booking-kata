import { healthcheckPath } from "./healthcheck.swagger.js";

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Incubyte Event Ticket Booking API",
    version: "1.0.0",
    description: "Interactive documentation for the implemented backend endpoints.",
  },
  paths: {
    "/api/healthcheck": healthcheckPath,
  },
} as const;
