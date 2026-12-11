import { Router } from "express";
import { login, logout, me, refresh, register } from "../controllers/auth.controller.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { requireTrustedOrigin } from "../middlewares/trusted-origin.middleware.js";
import { loginUserSchema, registerUserSchema } from "../validators/auth.validator.js";

const authRoutes = Router();

authRoutes.post("/register", validateBody(registerUserSchema), register);
authRoutes.post("/login", requireTrustedOrigin, validateBody(loginUserSchema), login);
authRoutes.post("/refresh", requireTrustedOrigin, refresh);
authRoutes.post("/logout", requireTrustedOrigin, logout);
authRoutes.get("/me", authenticate, me);

export default authRoutes;
