import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema({
  fingerprint: { type: String, required: true, unique: true },
  category: {
    type: String,
    enum: [
      'Production Below Target',
      'Order Delivery Risk',
      'Order Delivery Delayed',
      'Upcoming Style Starting',
      'Line Capacity Conflict',
      'Critical Order',
      'Production Data Synchronization Failure',
      'Manual Planning Conflict'
    ],
    required: true
  },
  severity: { type: String, enum: ['RED', 'AMBER', 'GREEN'], required: true },
  ocNo: { type: String, default: '' },
  style: { type: String, default: '' },
  lineId: { type: Number, default: null },
  originalDelDate: { type: String, default: '' },
  forecastEndDate: { type: String, default: '' },
  delayDays: { type: Number, default: 0 },
  reason: { type: String, required: true },
  suggestedAction: { type: String, default: '' },
  resolved: { type: Boolean, default: false },
  resolvedBy: { type: String, default: '' },
  resolvedAt: { type: Date, default: null }
}, { timestamps: true });

export default mongoose.model('Alert', alertSchema);
