import mongoose, { Schema } from 'mongoose';

const subscriptionSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  planName: { type: String, enum: ['free', 'pro', 'premium'], default: 'free' },
  status: { type: String, enum: ['active', 'cancelled', 'past_due'], default: 'active' },
  startDate: { type: Date, default: Date.now },
  renewalDate: { type: Date },
  paymentProviderReference: { type: String },
}, { timestamps: true });

export const Subscription = mongoose.model('Subscription', subscriptionSchema);
