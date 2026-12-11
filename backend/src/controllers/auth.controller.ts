import type { RequestHandler } from "express";
import { loginUser, registerUser } from "../services/auth.service.js";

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
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/auth",
      maxAge: refreshTokenMaxAge,
    });
    response.status(200).json({ accessToken, user });
  } catch (error) {
    next(error);
  }
};
