import { Router } from 'express';
import { z } from 'zod';
import { VaultItem } from '../models/VaultItem.js';
import { requireAuth } from '../middleware/auth.js';
import { recordSecurityEvent } from '../services/security.js';

const router = Router();
const encryptedPayload = z.object({ iv: z.string().min(16).max(64), ciphertext: z.string().min(1).max(2_000_000), keyVersion: z.number().int().positive().default(1) });

router.get('/', requireAuth, async (req, res) => {
  const items = await VaultItem.find({ userId: req.currentUser!._id }).sort({ updatedAt: -1 }).select('_id kind iv ciphertext keyVersion createdAt updatedAt').lean();
  res.json({ items });
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const kind = z.enum(['password', 'note']).safeParse(req.body?.kind);
    const payload = encryptedPayload.safeParse(req.body);
    if (!kind.success || !payload.success) return res.status(400).json({ error: 'Invalid encrypted item.' });
    const item = await VaultItem.create({ userId: req.currentUser!._id, kind: kind.data, ...payload.data });
    await recordSecurityEvent(req, 'vault_item_created', true, `Encrypted ${kind.data} item created`);
    res.status(201).json({ item: { _id: item.id, kind: item.kind, iv: item.iv, ciphertext: item.ciphertext, keyVersion: item.keyVersion, createdAt: item.createdAt, updatedAt: item.updatedAt } });
  } catch (error) { next(error); }
});

router.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const payload = encryptedPayload.safeParse(req.body);
    if (!payload.success) return res.status(400).json({ error: 'Invalid encrypted item.' });
    const item = await VaultItem.findOneAndUpdate({ _id: req.params.id, userId: req.currentUser!._id }, payload.data, { new: true });
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    await recordSecurityEvent(req, 'vault_item_updated', true, 'Encrypted vault item updated');
    res.json({ item: { _id: item.id, kind: item.kind, iv: item.iv, ciphertext: item.ciphertext, keyVersion: item.keyVersion, createdAt: item.createdAt, updatedAt: item.updatedAt } });
  } catch (error) { next(error); }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const item = await VaultItem.findOneAndDelete({ _id: req.params.id, userId: req.currentUser!._id });
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    await recordSecurityEvent(req, 'vault_item_deleted', true, 'Encrypted vault item deleted');
    res.json({ message: 'Vault item deleted.' });
  } catch (error) { next(error); }
});

export default router;
