import mongoose, { Schema } from 'mongoose';

const securityEventSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  eventType: { type: String, required: true, maxlength: 80 },
  success: { type: Boolean, default: true },
  ipAddress: { type: String, maxlength: 80 },
  userAgent: { type: String, maxlength: 300 },
  details: { type: String, maxlength: 300 },
}, { timestamps: true });

securityEventSchema.index({ createdAt: -1 });
export const SecurityEvent = mongoose.model('SecurityEvent', securityEventSchema);
