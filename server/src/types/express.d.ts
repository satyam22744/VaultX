import type { UserDocument } from '../models/User.js';

declare global {
  namespace Express {
    interface Request {
      currentUser?: UserDocument;
      requestId?: string;
    }
  }
}
export {};
