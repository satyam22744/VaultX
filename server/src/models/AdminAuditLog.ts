import mongoose, { Schema } from 'mongoose';

const auditSchema = new Schema({
  adminId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  action: { type: String, required: true, maxlength: 100 },
  targetUserId: { type: Schema.Types.ObjectId, ref: 'User' },
  reason: { type: String, maxlength: 300 },
  requestId: { type: String, maxlength: 100 },
  metadata: { type: Schema.Types.Mixed },
}, { timestamps: true });

export const AdminAuditLog = mongoose.model('AdminAuditLog', auditSchema);
