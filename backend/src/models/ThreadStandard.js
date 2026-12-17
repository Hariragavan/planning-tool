import mongoose from 'mongoose';

const threadStandardSchema = new mongoose.Schema({
  stitchType: { type: String, required: true, trim: true },
  machineType: { type: String, required: true, trim: true },
  spi: { type: Number, required: true, min: 1 },
  needleRatio: { type: Number, required: true, min: 0, default: 0 },
  bobbinRatio: { type: Number, required: true, min: 0, default: 0 },
  looperRatio: { type: Number, required: true, min: 0, default: 0 },
  wastagePct: { type: Number, required: true, min: 0, max: 100, default: 0 },
  unit: { type: String, required: true, trim: true, default: 'meters' },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

threadStandardSchema.index({ stitchType: 1, machineType: 1, spi: 1 }, { unique: true });

export default mongoose.model('ThreadStandard', threadStandardSchema);
