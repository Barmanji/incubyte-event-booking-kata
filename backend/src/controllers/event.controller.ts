import type { RequestHandler } from "express";
import { createEvent, listUpcomingEvents } from "../services/event.service.js";

export const create: RequestHandler = async (request, response, next) => {
  try {
    const event = await createEvent(request.body);
    response.status(201).json({ event });
  } catch (error) {
    next(error);
  }
};

export const listUpcoming: RequestHandler = async (_request, response, next) => {
  try {
    response.status(200).json({ events: await listUpcomingEvents() });
  } catch (error) {
    next(error);
  }
};
