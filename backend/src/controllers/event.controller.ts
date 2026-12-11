import type { RequestHandler } from "express";
import { createEvent, listUpcomingEvents, searchEvents } from "../services/event.service.js";
import type { SearchEventsInput } from "../validators/event.validator.js";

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

export const search: RequestHandler = async (_request, response, next) => {
  try {
    const filters = response.locals.validatedQuery as SearchEventsInput;
    response.status(200).json({ events: await searchEvents(filters) });
  } catch (error) {
    next(error);
  }
};
