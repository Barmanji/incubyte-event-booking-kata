import { Router } from "express";
import { create, listUpcoming, search } from "../controllers/event.controller.js";
import { authenticate, requireAdmin } from "../middlewares/auth.middleware.js";
import { validateBody, validateQuery } from "../middlewares/validate.middleware.js";
import { createEventSchema, searchEventsSchema } from "../validators/event.validator.js";

const eventRoutes = Router();

eventRoutes.use(authenticate);
eventRoutes.get("/search", validateQuery(searchEventsSchema), search);
eventRoutes.get("/", listUpcoming);
eventRoutes.post("/", requireAdmin, validateBody(createEventSchema), create);

export default eventRoutes;
