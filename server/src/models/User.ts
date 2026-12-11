import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const userSchema = new Schema({
  fullName: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  authPasswordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
  accountStatus: { type: String, enum: ['active', 'suspended'], default: 'active', index: true },
  plan: { type: String, enum: ['free', 'pro', 'premium'], default: 'free' },
  mfaEnabled: { type: Boolean, default: false },
  mfaSecretCiphertext: { type: String, select: false },
  mfaSecretIv: { type: String, select: false },
  storageUsedBytes: { type: Number, default: 0 },
}, { timestamps: true });

export type UserDocument = InferSchemaType<typeof userSchema> & mongoose.Document;
export const User = mongoose.model('User', userSchema);
