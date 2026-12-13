export const registerPath = {
  post: {
    tags: ["Authentication"],
    summary: "Register a standard user account",
    description:
      "Public registration always creates a USER account. Registration does not log the user in.",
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
              email: {
                type: "string",
                format: "email",
                maxLength: 320,
                example: "user@example.test",
              },
              password: {
                type: "string",
                minLength: 8,
                maxLength: 72,
                example: "example-password",
              },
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
      "429": {
        description: "Registration request limit exceeded. Retry after the rate limit window.",
      },
      "409": { description: "An account with this email already exists." },
      "500": { description: "Unexpected server error." },
    },
  },
} as const;

export const loginPath = {
  post: {
    tags: ["Authentication"],
    summary: "Log in with email and password",
    description:
      "Returns a short-lived access token and sets the refresh token in an HttpOnly cookie. To use protected operations in Swagger, copy accessToken from the response, select Authorize, and enter the token. Swagger does not authorize requests automatically after login. A new login replaces the previous refresh token for this user.",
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
          "Set-Cookie": {
            description:
              "HttpOnly refreshToken cookie scoped to the auth route prefix used for login.",
            schema: { type: "string" },
          },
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
      "429": { description: "Login request limit exceeded. Retry after the rate limit window." },
    },
  },
} as const;

const refreshCookieRequest = {
  description:
    "The browser sends the HttpOnly refreshToken cookie automatically. The request Origin must match FRONTEND_ORIGIN or the API's own origin.",
  content: {
    "application/json": { schema: { type: "object", properties: {}, additionalProperties: false } },
  },
};

export const refreshPath = {
  post: {
    tags: ["Authentication"],
    summary: "Rotate the refresh token and issue a new access token",
    requestBody: { required: false, ...refreshCookieRequest },
    responses: {
      "200": {
        description: "Refresh token rotated; a replacement HttpOnly cookie is set.",
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["accessToken"],
              properties: { accessToken: { type: "string" } },
            },
          },
        },
      },
      "401": { description: "Refresh token missing, invalid, expired, or already used." },
      "403": { description: "The Origin header is missing or not trusted." },
      "429": { description: "Refresh request limit exceeded. Retry after the rate limit window." },
    },
  },
} as const;

export const logoutPath = {
  post: {
    tags: ["Authentication"],
    summary: "Revoke this session and clear its refresh cookie",
    description:
      "A valid matching refresh cookie revokes the session. If the refresh cookie is missing, a valid Bearer access token can revoke its own session. Successful logout invalidates access tokens issued before logout. An outdated refresh token cannot revoke a newer login.",
    security: [{}, { bearerAuth: [] }],
    requestBody: { required: false, ...refreshCookieRequest },
    responses: {
      "200": {
        description: "Logout completed and refresh cookie cleared. Repeating logout is safe.",
      },
      "403": { description: "The Origin header is missing or not trusted." },
      "429": {
        description: "Authentication request limit exceeded. Retry after the rate limit window.",
      },
    },
  },
} as const;

export const currentUserPath = {
  get: {
    tags: ["Authentication"],
    summary: "Return the authenticated user's public profile",
    description:
      "Requires an access token. In Swagger, use Authorize and paste the accessToken from the login or refresh response. The HttpOnly refresh cookie alone does not authenticate this endpoint.",
    security: [{ bearerAuth: [] }],
    responses: {
      "200": {
        description: "Current account profile without password or refresh token hashes.",
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["id", "name", "email", "role", "createdAt", "updatedAt"],
              properties: {
                id: { type: "string", format: "uuid" },
                name: { type: "string" },
                email: { type: "string", format: "email" },
                role: { type: "string", enum: ["USER", "ADMIN"] },
                createdAt: { type: "string", format: "date-time" },
                updatedAt: { type: "string", format: "date-time" },
              },
            },
          },
        },
      },
      "401": { description: "Access token missing, invalid, or expired." },
    },
  },
} as const;
