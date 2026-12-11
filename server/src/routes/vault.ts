import { Router } from 'express';
import { z } from 'zod';
import { Vault } from '../models/Vault.js';
import { requireAuth } from '../middleware/auth.js';
import { recordSecurityEvent } from '../services/security.js';

const router = Router();
const wrappedKeySchema = z.object({ iv: z.string().min(16).max(64), ciphertext: z.string().min(40).max(256) });
const setupSchema = z.object({
  kdfSalt: z.string().min(20).max(64),
  kdfAlgorithm: z.literal('argon2id'),
  kdfParameters: z.object({ memorySize: z.literal(65536), iterations: z.literal(3), parallelism: z.literal(1), hashLength: z.literal(32) }),
  wrappedVaultKey: wrappedKeySchema,
  recoveryWrappedVaultKey: wrappedKeySchema,
});

router.get('/config', requireAuth, async (req, res) => {
  const vault = await Vault.findOne({ userId: req.currentUser!._id }).lean();
  if (!vault) return res.json({ initialized: false });
  res.json({
    initialized: true,
    kdfAlgorithm: vault.kdfAlgorithm,
    kdfSalt: vault.kdfSalt,
    kdfParameters: vault.kdfParameters,
    wrappedVaultKey: vault.wrappedVaultKey,
    recoveryWrappedVaultKey: vault.recoveryWrappedVaultKey,
    keyVersion: vault.keyVersion,
  });
});

router.post('/setup', requireAuth, async (req, res, next) => {
  try {
    const parsed = setupSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid vault setup payload.', issues: parsed.error.flatten() });
    const existing = await Vault.exists({ userId: req.currentUser!._id });
    if (existing) return res.status(409).json({ error: 'A vault has already been initialized.' });
    await Vault.create({ userId: req.currentUser!._id, ...parsed.data });
    await recordSecurityEvent(req, 'vault_initialized', true, 'Zero-knowledge vault configured');
    res.status(201).json({ message: 'Vault initialized. Your encryption keys remain on this device.' });
  } catch (error) { next(error); }
});


router.put('/key-envelope', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      kdfSalt: z.string().min(20).max(64),
      kdfParameters: z.object({ memorySize: z.literal(65536), iterations: z.literal(3), parallelism: z.literal(1), hashLength: z.literal(32) }),
      wrappedVaultKey: wrappedKeySchema,
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid key envelope.' });
    const vault = await Vault.findOneAndUpdate({ userId: req.currentUser!._id }, parsed.data, { new: true });
    if (!vault) return res.status(404).json({ error: 'Vault not initialized.' });
    await recordSecurityEvent(req, 'master_key_rewrapped', true, 'Vault key rewrapped with a new master password');
    res.json({ message: 'Master password updated for this vault.' });
  } catch (error) { next(error); }
});

router.post('/recovery/rewrap', requireAuth, async (req, res, next) => {
  try {
    const parsed = wrappedKeySchema.safeParse(req.body?.recoveryWrappedVaultKey);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid recovery key envelope.' });
    await Vault.findOneAndUpdate({ userId: req.currentUser!._id }, { recoveryWrappedVaultKey: parsed.data });
    await recordSecurityEvent(req, 'recovery_key_updated', true, 'Recovery envelope updated');
    res.json({ message: 'Recovery envelope updated.' });
  } catch (error) { next(error); }
});

export default router;
