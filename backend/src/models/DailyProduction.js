import mongoose from 'mongoose';

const dailyProductionSchema = new mongoose.Schema({
  lineId: { type: Number, required: true },
  ocNo: { type: String, required: true },
  style: { type: String, required: true },
  date: { type: String, required: true },
  actualQty: { type: Number, required: true, default: 0 },
  hourlyOutput: { type: [Number], default: [] },
  source: { type: String, enum: ['iot', 'manual'], default: 'iot' }
}, { timestamps: true });

dailyProductionSchema.index({ lineId: 1, ocNo: 1, date: 1 }, { unique: true });

export default mongoose.model('DailyProduction', dailyProductionSchema);
