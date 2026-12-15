import mongoose from 'mongoose';

const masterSettingsSchema = new mongoose.Schema({
  key: { type: String, default: 'default', unique: true },
  difficultyFactors: {
    Easy: { type: Number, default: 1.1 },
    Medium: { type: Number, default: 1.0 },
    Hard: { type: Number, default: 0.8 }
  },
  workingDaysPerWeek: { type: Number, default: 6 },
  shiftHours: { type: Number, default: 8 },
  iotConfig: {
    enabled: { type: Boolean, default: false },
    baseUrl: { type: String, default: '' },
    apiKey: { type: String, default: '' },
    syncIntervalMinutes: { type: Number, default: 15 }
  },
  tnaConfig: {
    enabled: { type: Boolean, default: false },
    baseUrl: { type: String, default: '' }
  }
}, { timestamps: true });

export default mongoose.model('MasterSettings', masterSettingsSchema);
