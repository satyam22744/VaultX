import mongoose, { Schema } from 'mongoose';

const vaultItemSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  kind: { type: String, enum: ['password', 'note'], required: true },
  iv: { type: String, required: true },
  ciphertext: { type: String, required: true },
  keyVersion: { type: Number, default: 1 },
}, { timestamps: true });

vaultItemSchema.index({ userId: 1, updatedAt: -1 });
export const VaultItem = mongoose.model('VaultItem', vaultItemSchema);
