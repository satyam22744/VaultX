import mongoose, { Schema } from 'mongoose';

const wrappedKeySchema = new Schema({
  iv: { type: String, required: true },
  ciphertext: { type: String, required: true },
}, { _id: false });

const vaultSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  kdfAlgorithm: { type: String, enum: ['argon2id'], default: 'argon2id' },
  kdfSalt: { type: String, required: true },
  kdfParameters: {
    memorySize: { type: Number, required: true },
    iterations: { type: Number, required: true },
    parallelism: { type: Number, required: true },
    hashLength: { type: Number, required: true },
  },
  wrappedVaultKey: { type: wrappedKeySchema, required: true },
  recoveryWrappedVaultKey: { type: wrappedKeySchema, required: true },
  keyVersion: { type: Number, default: 1 },
}, { timestamps: true });

export const Vault = mongoose.model('Vault', vaultSchema);
