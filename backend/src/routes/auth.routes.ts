import { Router } from "express";
import { login, register } from "../controllers/auth.controller.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import { loginUserSchema, registerUserSchema } from "../validators/auth.validator.js";

const authRoutes = Router();

authRoutes.post("/register", validateBody(registerUserSchema), register);
authRoutes.post("/login", validateBody(loginUserSchema), login);

export default authRoutes;
