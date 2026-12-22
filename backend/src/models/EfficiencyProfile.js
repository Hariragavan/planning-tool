import mongoose from 'mongoose';

const efficiencyProfileSchema = new mongoose.Schema({
  profileName: { type: String, required: true, unique: true, trim: true },
  lineId: { type: Number, default: null },
  styleCategory: { type: String, default: '', trim: true },
  day1Pct: { type: Number, default: 50, min: 1, max: 100 },
  day2Pct: { type: Number, default: 60, min: 1, max: 100 },
  day3Pct: { type: Number, default: 68, min: 1, max: 100 },
  steadyStatePct: { type: Number, default: 75, min: 1, max: 100 },
  changeoverMinutes: { type: Number, default: 60, min: 0 },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' }
}, { timestamps: true });

export default mongoose.model('EfficiencyProfile', efficiencyProfileSchema);
