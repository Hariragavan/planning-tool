import mongoose from 'mongoose';

const machineMatrixSchema = new mongoose.Schema({
  line: { type: String, required: true, trim: true },
  machineName: { type: String, required: true, trim: true }
}, { timestamps: true });

machineMatrixSchema.index({ line: 1, machineName: 1 });

export default mongoose.model('MachineMatrix', machineMatrixSchema);
