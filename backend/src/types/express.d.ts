import type { UserRole } from "../db/schema/users.schema.js";

declare global {
  namespace Express {
    interface Request {
      authenticatedUser?: {
        id: string;
        role: UserRole;
      };
    }
  }
}

export {};
