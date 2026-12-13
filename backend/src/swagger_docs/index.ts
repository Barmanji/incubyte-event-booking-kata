import { healthcheckPath } from "./healthcheck.swagger.js";
import { eventCollectionPath, eventItemPath, eventSearchPath } from "./event.swagger.js";
import {
  currentUserPath,
  loginPath,
  logoutPath,
  refreshPath,
  registerPath,
} from "./auth.swagger.js";
import {
  bookingCancellationPath,
  eventAddSeatsPath,
  eventBookingPath,
  myBookingsPath,
} from "./booking.swagger.js";

export const openApiDocument = {
  openapi: "3.0.3",
  info: {
    title: "Incubyte Event Ticket Booking API",
    version: "1.0.0",
    description:
      "Interactive documentation for the versioned backend endpoints. The assessment's unversioned /api/auth, /api/events, and /api/bookings paths are also supported.",
  },
  paths: {
    "/api/v1/healthcheck": healthcheckPath,
    "/api/v1/auth/register": registerPath,
    "/api/v1/auth/login": loginPath,
    "/api/v1/auth/refresh": refreshPath,
    "/api/v1/auth/logout": logoutPath,
    "/api/v1/auth/me": currentUserPath,
    "/api/v1/events": eventCollectionPath,
    "/api/v1/events/search": eventSearchPath,
    "/api/v1/events/{id}": eventItemPath,
    "/api/v1/events/{id}/book": eventBookingPath,
    "/api/v1/events/{id}/add-seats": eventAddSeatsPath,
    "/api/v1/bookings/me": myBookingsPath,
    "/api/v1/bookings/{id}/cancel": bookingCancellationPath,
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
} as const;
