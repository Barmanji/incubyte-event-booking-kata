import { z } from "zod";

const eventCodeSchema = z.string().trim().min(1).max(100).transform((value) => value.toUpperCase());
const ticketPriceSchema = z.string().regex(/^\d{1,10}(\.\d{1,2})?$/, "Ticket price must be a non-negative decimal with at most two fractional digits.");

export const createEventSchema = z.object({
  eventCode: eventCodeSchema,
  name: z.string().trim().min(1).max(255),
  venue: z.string().trim().min(1).max(255),
  category: z.string().trim().min(1).max(100),
  startsAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  ticketPrice: ticketPriceSchema,
  availableSeats: z.int().min(0).max(2_147_483_647),
}).strict();

export type CreateEventInput = z.infer<typeof createEventSchema>;
