import type { Request } from "express";

export const getCookie = (request: Request, cookieName: string): string | undefined => {
  const cookieHeader = request.get("cookie");
  if (!cookieHeader) return undefined;

  for (const entry of cookieHeader.split(";")) {
    const separator = entry.indexOf("=");
    if (separator < 0 || entry.slice(0, separator).trim() !== cookieName) continue;

    try {
      return decodeURIComponent(entry.slice(separator + 1).trim());
    } catch {
      return undefined;
    }
  }

  return undefined;
};
