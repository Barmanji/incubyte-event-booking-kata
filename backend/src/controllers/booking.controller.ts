import type { RequestHandler } from "express";
import { bookTickets } from "../services/booking.service.js";
import type { BookTicketsInput } from "../validators/booking.validator.js";

export const book: RequestHandler = async (request, response, next) => {
  try {
    const { id: eventId } = response.locals.validatedParams as { id: string };
    const { tickets } = request.body as BookTicketsInput;
    const userId = request.authenticatedUser!.id;
    response.status(201).json({ booking: await bookTickets(userId, eventId, tickets) });
  } catch (error) {
    next(error);
  }
};
