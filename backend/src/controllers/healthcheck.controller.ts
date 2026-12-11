import type { Request, Response } from "express";

export const getHealthcheck = (_request: Request, response: Response) => {
  response.status(200).json({ status: "ok" });
};
