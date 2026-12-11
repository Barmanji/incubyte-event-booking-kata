import { Router } from "express";
import { register } from "../controllers/auth.controller.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { registerUserSchema } from "../validators/auth.validator.js";

const authRoutes = Router();

authRoutes.post("/register", validateBody(registerUserSchema), register);

export default authRoutes;
