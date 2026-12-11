import { healthcheckPath } from "./healthcheck.swagger.js";
import { eventCollectionPath, eventItemPath, eventSearchPath } from "./event.swagger.js";
import { currentUserPath, loginPath, logoutPath, refreshPath, registerPath } from "./auth.swagger.js";
import { bookingCancellationPath, eventAddSeatsPath, eventBookingPath, myBookingsPath } from "./booking.swagger.js";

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
    "/api/events/{id}": eventItemPath,
    "/api/events/{id}/book": eventBookingPath,
    "/api/events/{id}/add-seats": eventAddSeatsPath,
    "/api/bookings/me": myBookingsPath,
    "/api/bookings/{id}/cancel": bookingCancellationPath,
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
} as const;
