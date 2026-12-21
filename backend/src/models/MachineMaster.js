import mongoose from 'mongoose';

const machineMasterSchema = new mongoose.Schema({
  machineName: { type: String, required: true, unique: true, trim: true },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' }
}, { timestamps: true });

export default mongoose.model('MachineMaster', machineMasterSchema);
