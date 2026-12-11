import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { LoginSession } from '../models/LoginSession.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { User } from '../models/User.js';
import { recordSecurityEvent } from '../services/security.js';

const router = Router();

router.get('/events', requireAuth, async (req, res) => {
  const events = await SecurityEvent.find({ userId: req.currentUser!._id }).sort({ createdAt: -1 }).limit(50).select('eventType success ipAddress userAgent details createdAt').lean();
  res.json({ events });
});

router.get('/sessions', requireAuth, async (req, res) => {
  const sessions = await LoginSession.find({ userId: req.currentUser!._id, revokedAt: null, expiresAt: { $gt: new Date() } }).sort({ lastActiveAt: -1 }).select('deviceName browser ipAddress lastActiveAt createdAt expiresAt').lean();
  res.json({ sessions: sessions.map((session) => ({ ...session, id: session._id.toString(), current: session._id.toString() === req.session.loginSessionId })) });
});

router.delete('/sessions/:id', requireAuth, async (req, res) => {
  const session = await LoginSession.findOne({ _id: req.params.id, userId: req.currentUser!._id, revokedAt: null });
  if (!session) return res.status(404).json({ error: 'Active session not found.' });
  session.revokedAt = new Date();
  await session.save();
  await recordSecurityEvent(req, 'session_revoked', true, 'A session was revoked');
  if (session.id === req.session.loginSessionId) {
    req.session.destroy(() => undefined);
  }
  res.json({ message: 'Session revoked.' });
});

router.get('/overview', requireAuth, async (req, res) => {
  const [user, events, sessions] = await Promise.all([
    User.findById(req.currentUser!._id).select('mfaEnabled plan storageUsedBytes'),
    SecurityEvent.countDocuments({ userId: req.currentUser!._id, success: false, createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }),
    LoginSession.countDocuments({ userId: req.currentUser!._id, revokedAt: null, expiresAt: { $gt: new Date() } }),
  ]);
  res.json({ mfaEnabled: user?.mfaEnabled ?? false, failedEvents30d: events, activeSessions: sessions, plan: user?.plan ?? 'free', storageUsedBytes: user?.storageUsedBytes ?? 0 });
});

export default router;
