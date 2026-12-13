import { Router } from "express";
import {
  addSeats,
  create,
  listUpcoming,
  remove,
  search,
  update,
} from "../controllers/event.controller.js";
import { authenticate, requireAdmin } from "../middlewares/auth.middleware.js";
import { validateBody, validateParams, validateQuery } from "../middlewares/validate.middleware.js";
import {
  createEventSchema,
  eventIdParamsSchema,
  searchEventsSchema,
  updateEventSchema,
} from "../validators/event.validator.js";
import { book } from "../controllers/booking.controller.js";
import { bookTicketsSchema } from "../validators/booking.validator.js";
import { addSeatsSchema } from "../validators/booking.validator.js";

const eventRoutes = Router();

eventRoutes.use(authenticate);
eventRoutes.get("/search", validateQuery(searchEventsSchema), search);
eventRoutes.get("/", listUpcoming);
eventRoutes.post("/", requireAdmin, validateBody(createEventSchema), create);
eventRoutes.post(
  "/:id/book",
  validateParams(eventIdParamsSchema),
  validateBody(bookTicketsSchema),
  book,
);
eventRoutes.post(
  "/:id/add-seats",
  requireAdmin,
  validateParams(eventIdParamsSchema),
  validateBody(addSeatsSchema),
  addSeats,
);
eventRoutes.put(
  "/:id",
  requireAdmin,
  validateParams(eventIdParamsSchema),
  validateBody(updateEventSchema),
  update,
);
eventRoutes.delete("/:id", requireAdmin, validateParams(eventIdParamsSchema), remove);

export default eventRoutes;
