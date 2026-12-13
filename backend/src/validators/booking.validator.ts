import { z } from "zod";

export const bookTicketsSchema = z
  .object({
    tickets: z.int().min(1).max(2_147_483_647),
  })
  .strict();

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;

export const addSeatsSchema = z
  .object({
    seats: z.int().min(1).max(2_147_483_647),
  })
  .strict();

export type AddSeatsInput = z.infer<typeof addSeatsSchema>;

export const bookingIdParamsSchema = z.object({ id: z.uuid() });
