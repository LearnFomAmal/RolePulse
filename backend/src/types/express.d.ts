import type { UserDocument } from "../modules/users/users.controller.js";

declare global {
  namespace Express {
    interface Request {
      user?: UserDocument;
    }
  }
}

export {};