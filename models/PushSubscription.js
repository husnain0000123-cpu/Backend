import mongoose from 'mongoose';

/** One browser or phone on which a user allowed order alerts. */
const pushSubscriptionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  endpoint: { type: String, required: true, unique: true },
  keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
  // The server key it was made with. Alerts signed with another key would be refused.
  serverKey: { type: String, required: true },
}, { timestamps: true });

export default mongoose.model('PushSubscription', pushSubscriptionSchema);
