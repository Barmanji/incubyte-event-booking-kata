import { z } from "zod";

export const registerUserSchema = z
  .object({
    name: z.string().trim().min(1).max(255),
    email: z.string().trim().email().max(320),
    password: z
      .string()
      .min(8)
      .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
        message: "Password must be at most 72 UTF-8 bytes.",
      }),
  })
  .strict();

export type RegisterUserInput = z.infer<typeof registerUserSchema>;

export const loginUserSchema = z
  .object({
    email: z.string().trim().email().max(320),
    password: z.string().min(1),
  })
  .strict();

export type LoginUserInput = z.infer<typeof loginUserSchema>;
