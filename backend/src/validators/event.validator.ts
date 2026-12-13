import { z } from "zod";

const eventCodeSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .transform((value) => value.toUpperCase());
const ticketPriceSchema = z
  .string()
  .regex(
    /^\d{1,10}(\.\d{1,2})?$/,
    "Ticket price must be a non-negative decimal with at most two fractional digits.",
  );

const searchDateSchema = z.union([z.iso.date(), z.iso.datetime({ offset: true })]);
const searchPriceSchema = z
  .string()
  .regex(
    /^\d{1,10}(\.\d{1,2})?$/,
    "Price must be a non-negative decimal with at most two fractional digits.",
  );
const priceInMinorUnits = (value: string) => {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole!) * 100n + BigInt((fraction + "00").slice(0, 2));
};

const toUtcDate = (value: string, endOfDay: boolean) => {
  if (value.length === 10) {
    const date = new Date(`${value}T00:00:00.000Z`);
    if (endOfDay) date.setUTCDate(date.getUTCDate() + 1);
    return date;
  }

  return new Date(value);
};

export const createEventSchema = z
  .object({
    eventCode: eventCodeSchema,
    name: z.string().trim().min(1).max(255),
    venue: z.string().trim().min(1).max(255),
    category: z.string().trim().min(1).max(100),
    startsAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
    ticketPrice: ticketPriceSchema,
    availableSeats: z.int().min(0).max(2_147_483_647),
  })
  .strict();

export type CreateEventInput = z.infer<typeof createEventSchema>;

export const updateEventSchema = z
  .object({
    eventCode: eventCodeSchema,
    name: z.string().trim().min(1).max(255),
    venue: z.string().trim().min(1).max(255),
    category: z.string().trim().min(1).max(100),
    startsAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
    ticketPrice: ticketPriceSchema,
  })
  .strict();

export type UpdateEventInput = z.infer<typeof updateEventSchema>;

export const eventIdParamsSchema = z.object({ id: z.uuid() }).strict();

export const searchEventsSchema = z
  .object({
    name: z.string().trim().min(1).max(255).optional(),
    venue: z.string().trim().min(1).max(255).optional(),
    category: z.string().trim().min(1).max(100).optional(),
    fromDate: searchDateSchema
      .optional()
      .transform((value) => (value ? toUtcDate(value, false) : undefined)),
    toDate: searchDateSchema.optional().transform((value) =>
      value
        ? {
            date: toUtcDate(value, true),
            exclusive: value.length === 10,
          }
        : undefined,
    ),
    minPrice: searchPriceSchema.optional(),
    maxPrice: searchPriceSchema.optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if (
      value.fromDate &&
      value.toDate &&
      (value.toDate.exclusive
        ? value.fromDate >= value.toDate.date
        : value.fromDate > value.toDate.date)
    ) {
      context.addIssue({
        code: "custom",
        path: ["toDate"],
        message: "toDate must be on or after fromDate.",
      });
    }

    if (
      value.minPrice &&
      value.maxPrice &&
      priceInMinorUnits(value.minPrice) > priceInMinorUnits(value.maxPrice)
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxPrice"],
        message: "maxPrice must be greater than or equal to minPrice.",
      });
    }
  });

export type SearchEventsInput = z.infer<typeof searchEventsSchema>;
