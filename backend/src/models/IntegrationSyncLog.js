import mongoose from 'mongoose';

const integrationSyncLogSchema = new mongoose.Schema({
  source: { type: String, enum: ['iot', 'tna'], default: 'iot' },
  status: { type: String, enum: ['SUCCESS', 'FAILED', 'SKIPPED'], required: true },
  recordsSynced: { type: Number, default: 0 },
  message: { type: String, default: '' }
}, { timestamps: true });

export default mongoose.model('IntegrationSyncLog', integrationSyncLogSchema);
