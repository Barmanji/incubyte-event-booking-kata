const eventSchema = {
  type: "object",
  required: [
    "id",
    "eventCode",
    "name",
    "venue",
    "category",
    "startsAt",
    "ticketPrice",
    "availableSeats",
    "createdAt",
    "updatedAt",
  ],
  properties: {
    id: { type: "string", format: "uuid" },
    eventCode: { type: "string", example: "TECH-2027" },
    name: { type: "string" },
    venue: { type: "string" },
    category: { type: "string" },
    startsAt: { type: "string", format: "date-time" },
    ticketPrice: { type: "string", pattern: "^\\d{1,10}(\\.\\d{1,2})?$", example: "499.00" },
    availableSeats: { type: "integer", minimum: 0 },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
  },
} as const;

export const eventCollectionPath = {
  get: {
    tags: ["Events"],
    summary: "List upcoming events",
    description:
      "Returns events that have not started, including events with zero available seats, ordered by start time ascending.",
    security: [{ bearerAuth: [] }],
    responses: {
      "200": {
        description: "Upcoming events.",
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["events"],
              properties: { events: { type: "array", items: eventSchema } },
            },
          },
        },
      },
      "401": { description: "Access token missing, invalid, or expired." },
    },
  },
  post: {
    tags: ["Events"],
    summary: "Create an event",
    description:
      "Administrator only. Event codes are trimmed and uppercased. Past events may be created, but are excluded from upcoming lists and cannot be booked.",
    security: [{ bearerAuth: [] }],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            additionalProperties: false,
            required: [
              "eventCode",
              "name",
              "venue",
              "category",
              "startsAt",
              "ticketPrice",
              "availableSeats",
            ],
            properties: {
              eventCode: { type: "string", minLength: 1, maxLength: 100, example: "tech-2027" },
              name: { type: "string", minLength: 1, maxLength: 255 },
              venue: { type: "string", minLength: 1, maxLength: 255 },
              category: { type: "string", minLength: 1, maxLength: 100 },
              startsAt: {
                type: "string",
                format: "date-time",
                example: "2027-03-15T10:00:00+05:30",
              },
              ticketPrice: {
                type: "string",
                pattern: "^\\d{1,10}(\\.\\d{1,2})?$",
                example: "499.00",
              },
              availableSeats: { type: "integer", minimum: 0, maximum: 2147483647 },
            },
          },
        },
      },
    },
    responses: {
      "201": {
        description: "Event created.",
        content: {
          "application/json": { schema: { type: "object", properties: { event: eventSchema } } },
        },
      },
      "400": { description: "Invalid event fields." },
      "401": { description: "Access token missing, invalid, or expired." },
      "403": { description: "Administrator access is required." },
      "409": { description: "Event code already exists." },
    },
  },
} as const;

export const eventSearchPath = {
  get: {
    tags: ["Events"],
    summary: "Search upcoming events",
    description:
      "Combines supplied filters with AND. Name and venue use case-insensitive partial matching, category uses case-insensitive exact matching. Date-only boundaries use UTC days. Events that have already started are excluded.",
    security: [{ bearerAuth: [] }],
    parameters: [
      {
        in: "query",
        name: "name",
        schema: { type: "string" },
        description: "Case-insensitive partial event name.",
      },
      {
        in: "query",
        name: "venue",
        schema: { type: "string" },
        description: "Case-insensitive partial venue name.",
      },
      {
        in: "query",
        name: "category",
        schema: { type: "string" },
        description: "Case-insensitive exact category.",
      },
      {
        in: "query",
        name: "fromDate",
        schema: { type: "string", oneOf: [{ format: "date" }, { format: "date-time" }] },
        example: "2027-03-15",
      },
      {
        in: "query",
        name: "toDate",
        schema: { type: "string", oneOf: [{ format: "date" }, { format: "date-time" }] },
        example: "2027-03-20",
      },
      {
        in: "query",
        name: "minPrice",
        schema: { type: "string", pattern: "^\\d{1,10}(\\.\\d{1,2})?$" },
        example: "100.00",
      },
      {
        in: "query",
        name: "maxPrice",
        schema: { type: "string", pattern: "^\\d{1,10}(\\.\\d{1,2})?$" },
        example: "1000.00",
      },
    ],
    responses: {
      "200": { description: "Matching upcoming events, or an empty array." },
      "400": { description: "Invalid filter or reversed date/price range." },
      "401": { description: "Access token missing, invalid, or expired." },
    },
  },
} as const;

const eventIdParameter = {
  in: "path",
  name: "id",
  required: true,
  schema: { type: "string", format: "uuid" },
} as const;

export const eventItemPath = {
  put: {
    tags: ["Events"],
    summary: "Replace editable event details",
    description:
      "Administrator only. Send every editable field. Inventory cannot be changed here. Events with confirmed bookings can only be rescheduled to a future time.",
    security: [{ bearerAuth: [] }],
    parameters: [eventIdParameter],
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["eventCode", "name", "venue", "category", "startsAt", "ticketPrice"],
            properties: {
              eventCode: { type: "string", minLength: 1, maxLength: 100 },
              name: { type: "string", minLength: 1, maxLength: 255 },
              venue: { type: "string", minLength: 1, maxLength: 255 },
              category: { type: "string", minLength: 1, maxLength: 100 },
              startsAt: {
                type: "string",
                format: "date-time",
                example: "2027-03-15T10:00:00+05:30",
              },
              ticketPrice: {
                type: "string",
                pattern: "^\\d{1,10}(\\.\\d{1,2})?$",
                example: "499.00",
              },
            },
          },
        },
      },
    },
    responses: {
      "200": { description: "Event updated." },
      "400": { description: "Invalid event ID or request body." },
      "401": { description: "Access token missing, invalid, or expired." },
      "403": { description: "Administrator access is required." },
      "404": { description: "Event not found." },
      "409": { description: "Duplicate event code or invalid reschedule with confirmed bookings." },
    },
  },
  delete: {
    tags: ["Events"],
    summary: "Delete an event without booking history",
    description:
      "Administrator only. Events with any booking history are retained and deletion returns 409.",
    security: [{ bearerAuth: [] }],
    parameters: [eventIdParameter],
    responses: {
      "204": { description: "Event deleted." },
      "400": { description: "Invalid event ID." },
      "401": { description: "Access token missing, invalid, or expired." },
      "403": { description: "Administrator access is required." },
      "404": { description: "Event not found." },
      "409": { description: "Event has booking history." },
    },
  },
} as const;
