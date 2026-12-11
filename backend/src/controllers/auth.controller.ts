import type { RequestHandler } from "express";
import { getCurrentUser, loginUser, logoutUser, refreshAccessAndRefreshTokens, registerUser } from "../services/auth.service.js";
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
      httpOnly: true,
      secure: environment.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/v1/auth",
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
      response.clearCookie("refreshToken", cookieOptions());
      next(new AppError(401, "REFRESH_TOKEN_REQUIRED", "A refresh token is required."));
      return;
    }

    const tokens = await refreshAccessAndRefreshTokens(refreshToken);
    response.cookie("refreshToken", tokens.refreshToken, { ...cookieOptions(), maxAge: tokens.refreshTokenMaxAge });
    response.status(200).json({ accessToken: tokens.accessToken });
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 401) {
      response.clearCookie("refreshToken", cookieOptions());
    }
    next(error);
  }
};

export const logout: RequestHandler = async (request, response, next) => {
  try {
    await logoutUser(getCookie(request, "refreshToken"));
    response.clearCookie("refreshToken", cookieOptions());
    response.status(204).end();
  } catch (error) {
    next(error);
  }
};

export const me: RequestHandler = async (request, response, next) => {
  try {
    if (!request.authenticatedUser) {
      response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "A valid access token is required." } });
      return;
    }

    response.status(200).json(await getCurrentUser(request.authenticatedUser.id));
  } catch (error) {
    next(error);
  }
};

const cookieOptions = () => ({
  httpOnly: true,
  secure: environment.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/v1/auth",
});
