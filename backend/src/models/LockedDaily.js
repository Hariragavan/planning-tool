import mongoose from 'mongoose';

const lockedDailySchema = new mongoose.Schema({
  lockKey: { type: String, required: true, unique: true },
  qty: { type: Number, required: true },
  locked: { type: Boolean, default: true }
}, { timestamps: true });

export default mongoose.model('LockedDaily', lockedDailySchema);
