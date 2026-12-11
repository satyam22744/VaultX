import { Router } from 'express';
import multer from 'multer';
import mongoose from 'mongoose';
import { GridFSBucket, ObjectId } from 'mongodb';
import { requireAuth } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { recordSecurityEvent } from '../services/security.js';
import { User } from '../models/User.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: env.maxFileBytes, files: 1 } });

function getBucket() {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database is not connected.');
  return new GridFSBucket(db, { bucketName: 'vaultFiles' });
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const db = mongoose.connection.db!;
    const files = await db.collection('vaultFiles.files').find({ 'metadata.userId': req.currentUser!._id.toString() }, {
      projection: { filename: 1, length: 1, uploadDate: 1, metadata: 1 },
    }).sort({ uploadDate: -1 }).toArray();
    res.json({ files: files.map((file) => ({ id: file._id.toString(), encryptedMetadata: file.metadata?.encryptedMetadata, encryptedSize: file.length, uploadedAt: file.uploadDate })) });
  } catch (error) { next(error); }
});

router.post('/', requireAuth, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Encrypted file is required.' });
    const encryptedMetadata = String(req.body?.encryptedMetadata ?? '');
    if (encryptedMetadata.length < 10 || encryptedMetadata.length > 10000) return res.status(400).json({ error: 'Encrypted metadata is required.' });
    const bucket = getBucket();
    const uploadStream = bucket.openUploadStream('encrypted-object.bin', {
      contentType: 'application/octet-stream',
      metadata: { userId: req.currentUser!._id.toString(), encryptedMetadata, encryptedSize: req.file.size },
    });
    uploadStream.end(req.file.buffer);
    uploadStream.on('error', next);
    uploadStream.on('finish', async () => {
      const stored = await mongoose.connection.db!.collection('vaultFiles.files').findOne({ _id: uploadStream.id });
      await User.findByIdAndUpdate(req.currentUser!._id, { $inc: { storageUsedBytes: req.file!.size } });
      await recordSecurityEvent(req, 'encrypted_file_uploaded', true, 'Encrypted file uploaded');
      res.status(201).json({ file: { id: uploadStream.id.toString(), encryptedMetadata, encryptedSize: req.file!.size, uploadedAt: stored?.uploadDate ?? new Date() } });
    });
  } catch (error) { next(error); }
});

router.get('/:id/download', requireAuth, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Invalid file ID.' });
    const bucket = getBucket();
    const [file] = await mongoose.connection.db!.collection('vaultFiles.files').find({ _id: new ObjectId(req.params.id), 'metadata.userId': req.currentUser!._id.toString() }).toArray();
    if (!file) return res.status(404).json({ error: 'File not found.' });
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('X-VaultX-Encrypted-Metadata', Buffer.from(String(file.metadata?.encryptedMetadata ?? '')).toString('base64'));
    res.setHeader('Cache-Control', 'no-store');
    bucket.openDownloadStream(new ObjectId(req.params.id)).on('error', next).pipe(res);
  } catch (error) { next(error); }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Invalid file ID.' });
    const id = new ObjectId(req.params.id);
    const file = await mongoose.connection.db!.collection('vaultFiles.files').findOne({ _id: id, 'metadata.userId': req.currentUser!._id.toString() });
    if (!file) return res.status(404).json({ error: 'File not found.' });
    await getBucket().delete(id);
    await User.findByIdAndUpdate(req.currentUser!._id, { $inc: { storageUsedBytes: -Number(file.length ?? 0) } });
    await recordSecurityEvent(req, 'encrypted_file_deleted', true, 'Encrypted file deleted');
    res.json({ message: 'Encrypted file deleted.' });
  } catch (error) { next(error); }
});

export default router;
