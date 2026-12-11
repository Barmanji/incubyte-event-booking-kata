export const getServerStartupMessages = (port: number): string[] => {
  const baseUrl = `http://localhost:${port}`;

  return [
    `API: ${baseUrl}`,
    `Swagger UI: ${baseUrl}/api/docs`,
    `OpenAPI JSON: ${baseUrl}/api/docs.json`,
    `Healthcheck: ${baseUrl}/api/healthcheck`,
  ];
};
