export const eventBookingPath = {
  post: {
    tags: ["Bookings"],
    summary: "Book event tickets",
    description: "Available to any authenticated user. The server derives the user, price and status. Seat deduction and booking creation are committed together. PostgreSQL numeric arithmetic preserves exact prices.",
    security: [{ bearerAuth: [] }],
    parameters: [{ in: "path", name: "id", required: true, schema: { type: "string", format: "uuid" }, description: "Event ID." }],
    requestBody: {
      required: true,
      content: { "application/json": { schema: {
        type: "object",
        additionalProperties: false,
        required: ["tickets"],
        properties: { tickets: { type: "integer", minimum: 1, maximum: 2147483647, example: 2 } },
      } } },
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
      "409": { description: "Event has started or does not have enough seats." },
    },
  },
} as const;
