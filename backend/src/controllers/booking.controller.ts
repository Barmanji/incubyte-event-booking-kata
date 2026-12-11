import type { RequestHandler } from "express";
import { bookTickets, cancelBooking, listBookingsForUser } from "../services/booking.service.js";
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

export const listMine: RequestHandler = async (request, response, next) => {
  try {
    const userId = request.authenticatedUser!.id;
    response.status(200).json({ bookings: await listBookingsForUser(userId) });
  } catch (error) {
    next(error);
  }
};

export const cancel: RequestHandler = async (request, response, next) => {
  try {
    const { id: bookingId } = response.locals.validatedParams as { id: string };
    const userId = request.authenticatedUser!.id;
    response.status(200).json({ booking: await cancelBooking(userId, bookingId) });
  } catch (error) {
    next(error);
  }
};
