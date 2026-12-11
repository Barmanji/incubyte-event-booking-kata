export const registerPath = {
  post: {
    tags: ["Authentication"],
    summary: "Register a standard user account",
    description: "Public registration always creates a USER account. Registration does not log the user in.",
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["name", "email", "password"],
            properties: {
              name: { type: "string", minLength: 1, maxLength: 255, example: "Example User" },
              email: { type: "string", format: "email", maxLength: 320, example: "user@example.test" },
              password: { type: "string", minLength: 8, maxLength: 72, example: "example-password" },
            },
          },
        },
      },
    },
    responses: {
      "201": {
        description: "User registered. Sign in separately to receive tokens.",
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["user"],
              properties: {
                user: {
                  type: "object",
                  required: ["id", "name", "email", "role", "createdAt"],
                  properties: {
                    id: { type: "string", format: "uuid" },
                    name: { type: "string" },
                    email: { type: "string", format: "email" },
                    role: { type: "string", enum: ["USER", "ADMIN"] },
                    createdAt: { type: "string", format: "date-time" },
                  },
                },
              },
            },
            example: {
              user: {
                id: "00000000-0000-4000-8000-000000000001",
                name: "Example User",
                email: "user@example.test",
                role: "USER",
                createdAt: "2026-12-11T09:00:00.000Z",
              },
            },
          },
        },
      },
      "400": { description: "Invalid registration fields." },
      "409": { description: "An account with this email already exists." },
      "500": { description: "Unexpected server error." },
    },
  },
} as const;

export const loginPath = {
  post: {
    tags: ["Authentication"],
    summary: "Log in with email and password",
    description: "Returns a short-lived access token and sets the refresh token in an HttpOnly cookie. A new login replaces the previous refresh token for this user.",
    requestBody: {
      required: true,
      content: {
        "application/json": {
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["email", "password"],
            properties: {
              email: { type: "string", format: "email", example: "user@example.test" },
              password: { type: "string", minLength: 1, example: "example-password" },
            },
          },
        },
      },
    },
    responses: {
      "200": {
        description: "Authenticated. The refresh token is delivered as an HttpOnly cookie.",
        headers: {
          "Set-Cookie": { description: "HttpOnly refreshToken cookie scoped to /api/auth.", schema: { type: "string" } },
        },
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["accessToken", "user"],
              properties: {
                accessToken: { type: "string" },
                user: {
                  type: "object",
                  required: ["id", "name", "email", "role"],
                  properties: {
                    id: { type: "string", format: "uuid" },
                    name: { type: "string" },
                    email: { type: "string", format: "email" },
                    role: { type: "string", enum: ["USER", "ADMIN"] },
                  },
                },
              },
            },
          },
        },
      },
      "400": { description: "Invalid login fields." },
      "401": { description: "Email or password is incorrect." },
    },
  },
} as const;
