import type { Request, RequestHandler } from "express";
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  refreshAccessAndRefreshTokens,
  registerUser,
} from "../services/auth.service.js";
import { getCookie } from "../utils/cookie.util.js";
import { environment } from "../config/env.config.js";
import { AppError } from "../utils/app-error.util.js";

export const register: RequestHandler = async (request, response, next) => {
  try {
    const user = await registerUser(request.body);
    response.status(201).json({ user });
  } catch (error) {
    next(error);
  }
};

export const login: RequestHandler = async (request, response, next) => {
  try {
    const { accessToken, refreshToken, refreshTokenMaxAge, user } = await loginUser(request.body);
    response.cookie("refreshToken", refreshToken, {
      ...cookieOptions(request),
      maxAge: refreshTokenMaxAge,
    });
    response.status(200).json({ accessToken, user });
  } catch (error) {
    next(error);
  }
};

export const refresh: RequestHandler = async (request, response, next) => {
  try {
    const refreshToken = getCookie(request, "refreshToken");
    if (!refreshToken) {
      next(new AppError(401, "REFRESH_TOKEN_REQUIRED", "A refresh token is required."));
      return;
    }

    const tokens = await refreshAccessAndRefreshTokens(refreshToken);
    response.cookie("refreshToken", tokens.refreshToken, {
      ...cookieOptions(request),
      maxAge: tokens.refreshTokenMaxAge,
    });
    response.status(200).json({ accessToken: tokens.accessToken });
  } catch (error) {
    next(error);
  }
};

export const logout: RequestHandler = async (request, response, next) => {
  try {
    const authorization = request.get("authorization");
    const accessToken = authorization?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
    await logoutUser(getCookie(request, "refreshToken"), accessToken);
    response.clearCookie("refreshToken", cookieOptions(request));
    // Access tokens are revoked server-side because clients send them in Authorization headers.
    response.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    next(error);
  }
};

export const me: RequestHandler = async (request, response, next) => {
  try {
    if (!request.authenticatedUser) {
      response
        .status(401)
        .json({ error: { code: "UNAUTHENTICATED", message: "A valid access token is required." } });
      return;
    }

    response.status(200).json(await getCurrentUser(request.authenticatedUser.id));
  } catch (error) {
    next(error);
  }
};

const cookieOptions = (request: Request) => ({
  httpOnly: true,
  secure: environment.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: request.baseUrl,
});
