import mongoose from 'mongoose';

const scheduleSchema = new mongoose.Schema({
  process: { type: String, enum: ['Cutting', 'Sewing', 'Checking'], required: true },
  lineId: { type: Number, required: true },
  orderIndex: { type: Number, required: true },
  ocNo: { type: String, required: true },
  dailyCapOverride: { type: Number, default: null },
  startOverride: { type: String, default: null },
  mpOverride: { type: Number, default: null }
}, { timestamps: true });

scheduleSchema.index({ process: 1, lineId: 1, orderIndex: 1 });

export default mongoose.model('Schedule', scheduleSchema);
