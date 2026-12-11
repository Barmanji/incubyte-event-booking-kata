import { healthcheckPath } from "./healthcheck.swagger.js";
import { eventCollectionPath, eventSearchPath } from "./event.swagger.js";
import { currentUserPath, loginPath, logoutPath, refreshPath, registerPath } from "./auth.swagger.js";

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Incubyte Event Ticket Booking API",
    version: "1.0.0",
    description: "Interactive documentation for the implemented backend endpoints.",
  },
  paths: {
    "/api/healthcheck": healthcheckPath,
    "/api/auth/register": registerPath,
    "/api/auth/login": loginPath,
    "/api/auth/refresh": refreshPath,
    "/api/auth/logout": logoutPath,
    "/api/auth/me": currentUserPath,
    "/api/events": eventCollectionPath,
    "/api/events/search": eventSearchPath,
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
} as const;
