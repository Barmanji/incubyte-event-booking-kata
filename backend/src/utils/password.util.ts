import bcrypt from "bcrypt";
import { environment } from "../config/env.config.js";

export const hashPassword = (password: string): Promise<string> =>
  bcrypt.hash(password, environment.BCRYPT_SALT_ROUNDS);

export const comparePassword = (password: string, passwordHash: string): Promise<boolean> =>
  bcrypt.compare(password, passwordHash);
