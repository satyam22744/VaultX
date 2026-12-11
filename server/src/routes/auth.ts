import { Router } from 'express';
import argon2 from 'argon2';
import { z } from 'zod';
import speakeasy from 'speakeasy';
import { User } from '../models/User.js';
import { sessionCookieOptions } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { recordSecurityEvent, decryptMfaSecret, encryptMfaSecret } from '../services/security.js';
import { registerLoginSession } from '../services/loginSession.js';
import { LoginSession } from '../models/LoginSession.js';
import { SecurityEvent } from '../models/SecurityEvent.js';

const router = Router();
const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
});
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1).max(128) });

function publicUser(user: any) {
  return { id: user._id.toString(), fullName: user.fullName, email: user.email, role: user.role, plan: user.plan, mfaEnabled: user.mfaEnabled, createdAt: user.createdAt };
}

router.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Please check your registration details.', issues: parsed.error.flatten() });
    const email = parsed.data.email.toLowerCase();
    const exists = await User.exists({ email });
    if (exists) return res.status(409).json({ error: 'An account with this email already exists.' });
    const authPasswordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    const user = await User.create({ fullName: parsed.data.fullName, email, authPasswordHash });
    await recordSecurityEvent(req, 'account_registered', true, 'New account created', user.id);
    req.session.regenerate(async (error) => {
      if (error) return next(error);
      req.session.userId = user.id;
      try {
        await registerLoginSession(req, user.id);
        req.session.save((saveError) => saveError ? next(saveError) : res.status(201).json({ user: publicUser(user) }));
      } catch (sessionError) { next(sessionError); }
    });
  } catch (error) { next(error); }
});

router.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Email or password is invalid.' });
    const user = await User.findOne({ email: parsed.data.email.toLowerCase() }).select('+authPasswordHash +mfaSecretCiphertext +mfaSecretIv');
    const valid = !!user && await argon2.verify(user.authPasswordHash, parsed.data.password).catch(() => false);
    if (!valid || !user || user.accountStatus !== 'active') {
      await recordSecurityEvent(req, 'login_failed', false, 'Invalid credentials or unavailable account', user?.id);
      return res.status(401).json({ error: 'Email or password is incorrect.' });
    }
    if (user.mfaEnabled) {
      req.session.pendingMfaUserId = user.id;
      await req.session.save((error) => error ? next(error) : res.json({ mfaRequired: true }));
      return;
    }
    req.session.regenerate(async (error) => {
      if (error) return next(error);
      req.session.userId = user.id;
      try {
        await registerLoginSession(req, user.id);
        req.session.save(async (saveError) => {
          if (saveError) return next(saveError);
          await recordSecurityEvent(req, 'login_success', true, 'Password authentication successful', user.id);
          res.json({ user: publicUser(user) });
        });
      } catch (sessionError) { next(sessionError); }
    });
  } catch (error) { next(error); }
});

router.post('/mfa/verify-login', async (req, res, next) => {
  try {
    const code = String(req.body?.code ?? '');
    const userId = req.session.pendingMfaUserId;
    if (!userId || !/^\d{6}$/.test(code)) return res.status(400).json({ error: 'A valid six-digit code is required.' });
    const user = await User.findById(userId).select('+mfaSecretCiphertext +mfaSecretIv');
    if (!user?.mfaEnabled || !user.mfaSecretCiphertext || !user.mfaSecretIv) return res.status(401).json({ error: 'MFA challenge expired. Please sign in again.' });
    const secret = decryptMfaSecret(user.mfaSecretIv, user.mfaSecretCiphertext);
    const verified = speakeasy.totp.verify({ secret, encoding: 'base32', token: code, window: 1 });
    if (!verified) {
      await recordSecurityEvent(req, 'mfa_failed', false, 'Invalid MFA code', user.id);
      return res.status(401).json({ error: 'The authentication code is incorrect.' });
    }
    req.session.regenerate(async (error) => {
      if (error) return next(error);
      req.session.userId = user.id;
      try {
        await registerLoginSession(req, user.id);
        req.session.save(async (saveError) => {
          if (saveError) return next(saveError);
          await recordSecurityEvent(req, 'login_success_mfa', true, 'MFA verification successful', user.id);
          res.json({ user: publicUser(user) });
        });
      } catch (sessionError) { next(sessionError); }
    });
  } catch (error) { next(error); }
});

router.post('/logout', (req, res) => {
  const userId = req.session.userId;
  const loginSessionId = req.session.loginSessionId;
  req.session.destroy(async () => {
    if (loginSessionId) await LoginSession.findByIdAndUpdate(loginSessionId, { revokedAt: new Date() });
    res.clearCookie('vaultx.sid', {
      httpOnly: sessionCookieOptions.httpOnly,
      secure: sessionCookieOptions.secure,
      sameSite: sessionCookieOptions.sameSite,
    });
    if (userId) await SecurityEvent.create({ userId, eventType: 'logout', success: true, ipAddress: req.ip, userAgent: req.get('user-agent') });
    res.json({ message: 'Logged out.' });
  });
});

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.currentUser) }));

router.post('/mfa/setup', requireAuth, async (_req, res) => {
  const secret = speakeasy.generateSecret({ name: `VaultX (${_req.currentUser!.email})`, length: 20 });
  res.json({ secret: secret.base32, otpauthUrl: secret.otpauth_url });
});

router.post('/mfa/enable', requireAuth, async (req, res, next) => {
  try {
    const secret = String(req.body?.secret ?? '');
    const code = String(req.body?.code ?? '');
    if (!secret || !/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Secret and six-digit code are required.' });
    const verified = speakeasy.totp.verify({ secret, encoding: 'base32', token: code, window: 1 });
    if (!verified) return res.status(400).json({ error: 'The authentication code is incorrect.' });
    const encrypted = encryptMfaSecret(secret);
    await User.findByIdAndUpdate(req.currentUser!._id, { mfaEnabled: true, mfaSecretCiphertext: encrypted.ciphertext, mfaSecretIv: encrypted.iv });
    await recordSecurityEvent(req, 'mfa_enabled', true, 'MFA enabled');
    res.json({ message: 'Multi-factor authentication enabled.' });
  } catch (error) { next(error); }
});

router.post('/mfa/disable', requireAuth, async (req, res) => {
  const code = String(req.body?.code ?? '');
  const user = await User.findById(req.currentUser!._id).select('+mfaSecretCiphertext +mfaSecretIv');
  if (!user?.mfaEnabled || !user.mfaSecretCiphertext || !user.mfaSecretIv) return res.status(400).json({ error: 'MFA is not enabled.' });
  const secret = decryptMfaSecret(user.mfaSecretIv, user.mfaSecretCiphertext);
  const verified = speakeasy.totp.verify({ secret, encoding: 'base32', token: code, window: 1 });
  if (!verified) return res.status(401).json({ error: 'The authentication code is incorrect.' });
  user.mfaEnabled = false;
  user.set('mfaSecretCiphertext', undefined);
  user.set('mfaSecretIv', undefined);
  await user.save();
  await recordSecurityEvent(req, 'mfa_disabled', true, 'MFA disabled');
  res.json({ message: 'Multi-factor authentication disabled.' });
});

export default router;
