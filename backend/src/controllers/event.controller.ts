import type { RequestHandler } from "express";
import {
  addEventSeats,
  createEvent,
  deleteEvent,
  listUpcomingEvents,
  searchEvents,
  updateEvent,
} from "../services/event.service.js";
import type { AddSeatsInput } from "../validators/booking.validator.js";
import type { SearchEventsInput, UpdateEventInput } from "../validators/event.validator.js";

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

export const update: RequestHandler = async (request, response, next) => {
  try {
    const { id } = response.locals.validatedParams as { id: string };
    const input = request.body as UpdateEventInput;
    response.status(200).json({ event: await updateEvent(id, input) });
  } catch (error) {
    next(error);
  }
};

export const remove: RequestHandler = async (_request, response, next) => {
  try {
    const { id } = response.locals.validatedParams as { id: string };
    await deleteEvent(id);
    response.status(204).send();
  } catch (error) {
    next(error);
  }
};

export const addSeats: RequestHandler = async (request, response, next) => {
  try {
    const { id } = response.locals.validatedParams as { id: string };
    const { seats } = request.body as AddSeatsInput;
    response.status(200).json({ event: await addEventSeats(id, seats) });
  } catch (error) {
    next(error);
  }
};
