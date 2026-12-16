export const eventBookingPath = {
  post: {
    tags: ["Bookings"],
    summary: "Book event tickets",
    description:
      "Available to any authenticated user. A user may hold up to 5 confirmed tickets per event across bookings. The server derives the user, price and status. Seat deduction and booking creation are committed together. PostgreSQL numeric arithmetic preserves exact prices.",
    security: [{ bearerAuth: [] }],
    parameters: [
      {
        in: "path",
        name: "id",
        required: true,
        schema: { type: "string", format: "uuid" },
        description: "Event ID.",
      },
    ],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["tickets"],
            properties: {
              tickets: { type: "integer", minimum: 1, maximum: 5, example: 2 },
            },
          },
        },
      },
    },
    responses: {
      "201": {
        description: "Booking confirmed. The total price is the event price at booking time.",
        content: {
          "application/json": {
            schema: {
              type: "object",
              properties: {
                booking: {
                  type: "object",
                  required: ["id", "eventId", "tickets", "totalPrice", "status", "bookedAt"],
                  properties: {
                    id: { type: "string", format: "uuid" },
                    eventId: { type: "string", format: "uuid" },
                    tickets: { type: "integer" },
                    totalPrice: { type: "string", example: "39.90" },
                    status: { type: "string", enum: ["CONFIRMED"] },
                    bookedAt: { type: "string", format: "date-time" },
                    cancelledAt: { type: "string", format: "date-time", nullable: true },
                  },
                },
              },
            },
          },
        },
      },
      "400": { description: "Invalid event ID or ticket count." },
      "401": { description: "Access token missing, invalid, or expired." },
      "404": { description: "Event not found." },
      "409": {
        description: "Event has started, lacks seats, or the user has reached the 5-ticket event limit.",
      },
    },
  },
} as const;

export const eventAddSeatsPath = {
  post: {
    tags: ["Events"],
    summary: "Add seats to an event",
    description:
      "Administrator only. Adds seats using an atomic database increment. This inventory correction is permitted for past events. The final inventory must fit a PostgreSQL integer.",
    security: [{ bearerAuth: [] }],
    parameters: [
      { in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } },
    ],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["seats"],
            properties: {
              seats: { type: "integer", minimum: 1, maximum: 2147483647, example: 50 },
            },
          },
        },
      },
    },
    responses: {
      "200": { description: "Updated event inventory." },
      "400": { description: "Invalid event ID or seat count." },
      "401": { description: "Access token missing, invalid, or expired." },
      "403": { description: "Administrator access is required." },
      "404": { description: "Event not found." },
      "409": { description: "Adding seats would exceed the inventory limit." },
    },
  },
} as const;

export const myBookingsPath = {
  get: {
    tags: ["Bookings"],
    summary: "List my booking history",
    description:
      "Returns confirmed and cancelled bookings belonging to the authenticated user, newest first. Total prices are the amounts stored at booking time. canCancel is informational, cancellation is validated again by the server.",
    security: [{ bearerAuth: [] }],
    responses: {
      "200": {
        description: "The authenticated user's booking history, or an empty list.",
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["bookings"],
              properties: {
                bookings: {
                  type: "array",
                  items: {
                    type: "object",
                    required: [
                      "id",
                      "eventId",
                      "eventCode",
                      "eventName",
                      "venue",
                      "startsAt",
                      "tickets",
                      "totalPrice",
                      "bookedAt",
                      "status",
                      "cancelledAt",
                      "canCancel",
                    ],
                    properties: {
                      id: { type: "string", format: "uuid" },
                      eventId: { type: "string", format: "uuid" },
                      eventCode: { type: "string" },
                      eventName: { type: "string" },
                      venue: { type: "string" },
                      startsAt: { type: "string", format: "date-time" },
                      tickets: { type: "integer" },
                      totalPrice: { type: "string", example: "39.90" },
                      bookedAt: { type: "string", format: "date-time" },
                      status: { type: "string", enum: ["CONFIRMED", "CANCELLED"] },
                      cancelledAt: { type: "string", format: "date-time", nullable: true },
                      canCancel: { type: "boolean" },
                    },
                  },
                },
              },
            },
          },
        },
      },
      "401": { description: "Access token missing, invalid, or expired." },
    },
  },
} as const;

export const bookingCancellationPath = {
  post: {
    tags: ["Bookings"],
    summary: "Cancel my booking",
    description:
      "Only the booking owner may cancel, and only before the event starts. Cancellation and inventory restoration are atomic. Requests for another user's booking return 404.",
    security: [{ bearerAuth: [] }],
    parameters: [
      { in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" } },
    ],
    responses: {
      "200": { description: "Booking cancelled and its original ticket quantity restored." },
      "400": { description: "Invalid booking ID." },
      "401": { description: "Access token missing, invalid, or expired." },
      "404": { description: "Booking not found or does not belong to the authenticated user." },
      "409": { description: "Booking is already cancelled or the event has started." },
    },
  },
} as const;
