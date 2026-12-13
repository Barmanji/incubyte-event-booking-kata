import { Router } from "express";
import {
  loginRateLimiter,
  refreshRateLimiter,
  registrationRateLimiter,
} from "../middlewares/auth-rate-limit.middleware.js";
import { login, logout, me, refresh, register } from "../controllers/auth.controller.js";
import { validateBody } from "../middlewares/validate.middleware.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { requireTrustedOrigin } from "../middlewares/trusted-origin.middleware.js";
import { loginUserSchema, registerUserSchema } from "../validators/auth.validator.js";

const authRoutes = Router();

authRoutes.post("/register", registrationRateLimiter, validateBody(registerUserSchema), register);
authRoutes.post(
  "/login",
  loginRateLimiter,
  requireTrustedOrigin,
  validateBody(loginUserSchema),
  login,
);
authRoutes.post("/refresh", refreshRateLimiter, requireTrustedOrigin, refresh);
authRoutes.post("/logout", refreshRateLimiter, requireTrustedOrigin, logout);
authRoutes.get("/me", authenticate, me);

export default authRoutes;
