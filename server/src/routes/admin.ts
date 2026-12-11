import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { SecurityEvent } from '../models/SecurityEvent.js';
import { AdminAuditLog } from '../models/AdminAuditLog.js';
import { Subscription } from '../models/Subscription.js';
import { LoginSession } from '../models/LoginSession.js';
import { recordSecurityEvent } from '../services/security.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/dashboard', async (_req, res) => {
  const [totalUsers, activeUsers, suspendedUsers, failedLogins24h, activeSessions, storage] = await Promise.all([
    User.countDocuments({ role: 'user' }),
    User.countDocuments({ role: 'user', accountStatus: 'active' }),
    User.countDocuments({ role: 'user', accountStatus: 'suspended' }),
    SecurityEvent.countDocuments({ eventType: 'login_failed', createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }),
    LoginSession.countDocuments({ revokedAt: null, expiresAt: { $gt: new Date() } }),
    User.aggregate([{ $group: { _id: null, bytes: { $sum: '$storageUsedBytes' } } }]),
  ]);
  const recentEvents = await SecurityEvent.find().sort({ createdAt: -1 }).limit(8).populate('userId', 'email fullName').select('eventType success details createdAt userId').lean();
  res.json({ stats: { totalUsers, activeUsers, suspendedUsers, failedLogins24h, activeSessions, storageBytes: storage[0]?.bytes ?? 0 }, recentEvents });
});

router.get('/users', async (req, res) => {
  const search = String(req.query.search ?? '').trim().slice(0, 100);
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));
  const filter: Record<string, unknown> = { role: 'user' };
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ email: { $regex: escaped, $options: 'i' } }, { fullName: { $regex: escaped, $options: 'i' } }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).select('fullName email accountStatus plan storageUsedBytes createdAt mfaEnabled').lean(),
    User.countDocuments(filter),
  ]);
  res.json({ users, pagination: { page, limit, total } });
});

router.patch('/users/:id/status', async (req, res) => {
  const status = req.body?.status;
  if (!['active', 'suspended'].includes(status)) return res.status(400).json({ error: 'Status must be active or suspended.' });
  const user = await User.findOneAndUpdate({ _id: req.params.id, role: 'user' }, { accountStatus: status }, { new: true }).select('fullName email accountStatus plan');
  if (!user) return res.status(404).json({ error: 'User not found.' });
  if (status === 'suspended') await LoginSession.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });
  await AdminAuditLog.create({ adminId: req.currentUser!._id, action: `user_${status}`, targetUserId: user._id, requestId: req.requestId });
  await recordSecurityEvent(req, 'admin_user_status_changed', true, `User account set to ${status}`, user.id);
  res.json({ user });
});

router.get('/security-events', async (_req, res) => {
  const events = await SecurityEvent.find().sort({ createdAt: -1 }).limit(100).populate('userId', 'email').select('eventType success ipAddress userAgent details createdAt userId').lean();
  res.json({ events });
});

router.get('/audit-logs', async (_req, res) => {
  const logs = await AdminAuditLog.find().sort({ createdAt: -1 }).limit(100).populate('adminId', 'email').populate('targetUserId', 'email').lean();
  res.json({ logs });
});

router.get('/storage', async (_req, res) => {
  const users = await User.find({ role: 'user' }).sort({ storageUsedBytes: -1 }).limit(20).select('email storageUsedBytes plan').lean();
  const total = await User.aggregate([{ $group: { _id: null, bytes: { $sum: '$storageUsedBytes' } } }]);
  res.json({ totalBytes: total[0]?.bytes ?? 0, topUsers: users });
});

router.get('/subscriptions', async (_req, res) => {
  const users = await User.find({ role: 'user' }).sort({ createdAt: -1 }).limit(100).select('email plan accountStatus createdAt').lean();
  res.json({ subscriptions: users.map((u) => ({ userId: u._id, email: u.email, planName: u.plan, status: u.accountStatus, createdAt: u.createdAt })) });
});

router.patch('/users/:id/plan', async (req, res) => {
  const plan = req.body?.plan;
  if (!['free', 'pro', 'premium'].includes(plan)) return res.status(400).json({ error: 'Invalid subscription plan.' });
  const user = await User.findOneAndUpdate({ _id: req.params.id, role: 'user' }, { plan }, { new: true }).select('email plan');
  if (!user) return res.status(404).json({ error: 'User not found.' });
  await Subscription.findOneAndUpdate({ userId: user._id }, { planName: plan, status: 'active' }, { upsert: true });
  await AdminAuditLog.create({ adminId: req.currentUser!._id, action: 'subscription_plan_changed', targetUserId: user._id, requestId: req.requestId, metadata: { plan } });
  res.json({ user });
});

export default router;
