import type { Request } from 'express';
import { LoginSession } from '../models/LoginSession.js';

function guessBrowser(userAgent: string) {
  if (/Edg\//.test(userAgent)) return 'Microsoft Edge';
  if (/Chrome\//.test(userAgent)) return 'Chrome';
  if (/Firefox\//.test(userAgent)) return 'Firefox';
  if (/Safari\//.test(userAgent) && !/Chrome\//.test(userAgent)) return 'Safari';
  return 'Unknown browser';
}

export async function registerLoginSession(req: Request, userId: string) {
  const userAgent = req.get('user-agent') ?? 'Unknown device';
  const record = await LoginSession.create({
    userId,
    sessionId: req.sessionID,
    deviceName: userAgent.slice(0, 180),
    browser: guessBrowser(userAgent),
    ipAddress: req.ip,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  req.session.loginSessionId = record.id;
}
