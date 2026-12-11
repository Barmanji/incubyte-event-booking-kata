import type { RequestHandler } from "express";
import { registerUser } from "../services/auth.service.js";

export const register: RequestHandler = async (request, response, next) => {
  try {
    const user = await registerUser(request.body);
    response.status(201).json({ user });
  } catch (error) {
    next(error);
  }
};
