export const getServerStartupMessages = (port: number): string[] => {
  const baseUrl = `http://localhost:${port}`;
  const links = [
    ["API v1", `${baseUrl}/api/v1`],
    ["Swagger UI", `${baseUrl}/api/v1/docs`],
    ["OpenAPI JSON", `${baseUrl}/api/v1/docs.json`],
    ["Healthcheck", `${baseUrl}/api/v1/healthcheck`],
  ] as const;
  const labelWidth = Math.max(...links.map(([label]) => label.length));
  const rows = links.map(([label, url]) => `  ${label.padEnd(labelWidth)} ${url}`);
  const title = " Event Booking API ";
  const contentWidth = Math.max(title.length, ...rows.map((row) => row.length)) + 2;
  const centeredTitle = title
    .padStart(title.length + Math.floor((contentWidth - title.length) / 2))
    .padEnd(contentWidth);
  const border = "─".repeat(contentWidth);

  return [
    `╭${border}╮`,
    `│${centeredTitle}│`,
    `├${border}┤`,
    ...rows.map((row) => `│${row.padEnd(contentWidth)}│`),
    `╰${border}╯`,
  ];
};
