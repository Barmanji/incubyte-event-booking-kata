export const healthcheckPath = {
  get: {
    tags: ["Health"],
    summary: "Check whether the API process is responding",
    responses: {
      "200": {
        description: "The API process is responding.",
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["status"],
              properties: {
                status: {
                  type: "string",
                  enum: ["ok"],
                },
              },
            },
            example: { status: "ok" },
          },
        },
      },
    },
  },
} as const;
