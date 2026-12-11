import type { Request, Response, NextFunction } from 'express';
import { User } from '../models/User.js';
import { LoginSession } from '../models/LoginSession.js';

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.session.userId) return res.status(401).json({ error: 'Authentication required.' });
    if (req.session.loginSessionId) {
      const active = await LoginSession.findOne({ _id: req.session.loginSessionId, sessionId: req.sessionID, userId: req.session.userId, revokedAt: null, expiresAt: { $gt: new Date() } });
      if (!active) {
        req.session.destroy(() => undefined);
        return res.status(401).json({ error: 'This session has expired or was revoked.' });
      }
      active.lastActiveAt = new Date();
      await active.save();
    }
    const user = await User.findById(req.session.userId);
    if (!user || user.accountStatus !== 'active') {
      req.session.destroy(() => undefined);
      return res.status(401).json({ error: 'Account unavailable. Please contact support.' });
    }
    req.currentUser = user as never;
    next();
  } catch (error) { next(error); }
}

export function requireRole(role: 'admin' | 'user') {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.currentUser) return res.status(401).json({ error: 'Authentication required.' });
    if (req.currentUser.role !== role) return res.status(403).json({ error: 'Insufficient permissions.' });
    next();
  };
}
