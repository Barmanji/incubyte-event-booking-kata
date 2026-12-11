import { Router } from "express";
import { create, listUpcoming } from "../controllers/event.controller.js";
import { authenticate, requireAdmin } from "../middlewares/auth.middleware.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import { createEventSchema } from "../validators/event.validator.js";

const eventRoutes = Router();

eventRoutes.use(authenticate);
eventRoutes.get("/", listUpcoming);
eventRoutes.post("/", requireAdmin, validateBody(createEventSchema), create);

export default eventRoutes;
