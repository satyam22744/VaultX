import mongoose, { Schema } from 'mongoose';

const loginSessionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionId: { type: String, required: true, unique: true },
  deviceName: { type: String, maxlength: 180 },
  browser: { type: String, maxlength: 100 },
  ipAddress: { type: String, maxlength: 80 },
  lastActiveAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date },
}, { timestamps: true });

export const LoginSession = mongoose.model('LoginSession', loginSessionSchema);
