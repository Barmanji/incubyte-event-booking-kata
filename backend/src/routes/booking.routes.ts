import { Router } from "express";
import { cancel, listMine } from "../controllers/booking.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { validateParams } from "../middlewares/validate.middleware.js";
import { bookingIdParamsSchema } from "../validators/booking.validator.js";

const bookingRoutes = Router();

bookingRoutes.get("/me", authenticate, listMine);
bookingRoutes.post("/:id/cancel", authenticate, validateParams(bookingIdParamsSchema), cancel);

export default bookingRoutes;
