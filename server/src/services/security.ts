import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { Request } from 'express';
import { env } from '../config/env.js';
import { SecurityEvent } from '../models/SecurityEvent.js';

export async function recordSecurityEvent(req: Request, eventType: string, success = true, details?: string, userId?: string) {
  try {
    await SecurityEvent.create({
      userId: userId ?? req.session.userId,
      eventType,
      success,
      ipAddress: req.ip,
      userAgent: req.get('user-agent')?.slice(0, 300),
      details: details?.slice(0, 300),
    });
  } catch (error) {
    console.error('Could not record security event:', error);
  }
}

function getMfaKey(): Buffer {
  if (!/^[a-fA-F0-9]{64}$/.test(env.mfaEncryptionKey)) {
    throw new Error('MFA_ENCRYPTION_KEY must be a 64-character hexadecimal value to enable MFA.');
  }
  return Buffer.from(env.mfaEncryptionKey, 'hex');
}

export function encryptMfaSecret(secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getMfaKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return { iv: iv.toString('base64'), ciphertext: Buffer.concat([ciphertext, cipher.getAuthTag()]).toString('base64') };
}

export function decryptMfaSecret(ivB64: string, ciphertextB64: string) {
  const packed = Buffer.from(ciphertextB64, 'base64');
  const data = packed.subarray(0, packed.length - 16);
  const tag = packed.subarray(packed.length - 16);
  const decipher = createDecipheriv('aes-256-gcm', getMfaKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
