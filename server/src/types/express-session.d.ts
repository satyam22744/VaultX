import 'express-session';

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    pendingMfaUserId?: string;
    loginSessionId?: string;
  }
}
