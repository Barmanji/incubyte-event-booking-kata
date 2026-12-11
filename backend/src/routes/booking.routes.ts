import { Router } from "express";
import { listMine } from "../controllers/booking.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";

const bookingRoutes = Router();

bookingRoutes.get("/me", authenticate, listMine);

export default bookingRoutes;
