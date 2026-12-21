import mongoose from 'mongoose';

const operationMasterSchema = new mongoose.Schema({
  operationId: { type: String, required: true, unique: true, trim: true },
  operationCode: { type: String, required: true, unique: true, trim: true },
  operationName: { type: String, required: true, trim: true },
  operationCategory: { type: String, required: true, trim: true },
  operationDescription: { type: String, default: '', trim: true },
  machineRef: { type: mongoose.Schema.Types.ObjectId, ref: 'MachineMaster', default: null },
  defaultMachineType: { type: String, default: '', trim: true },
  status: {
    type: String,
    enum: ['Active', 'Inactive'],
    default: 'Active'
  }
}, { timestamps: true });

operationMasterSchema.index({ operationName: 1, operationCategory: 1 });

export default mongoose.model('OperationMaster', operationMasterSchema);
