import mongoose from 'mongoose';

const scheduleVersionSchema = new mongoose.Schema({
  version: { type: Number, required: true },
  changeType: { type: String, enum: ['manual', 'auto_recalc', 'ai_plan', 'force_alloc', 'excel_import'], required: true },
  changedBy: { type: String, default: 'system' },
  reason: { type: String, default: '' },
  affectedOcNo: { type: String, default: '' },
  affectedLineId: { type: Number, default: null },
  summary: { type: String, default: '' },
  snapshot: { type: Object, default: {} }
}, { timestamps: true });

export default mongoose.model('ScheduleVersion', scheduleVersionSchema);
