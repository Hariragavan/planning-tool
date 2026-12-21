import mongoose from 'mongoose';

const smvOperationRowSchema = new mongoose.Schema({
  operationRef: { type: mongoose.Schema.Types.ObjectId, ref: 'OperationMaster', required: true },
  operationId: { type: String, required: true, trim: true },
  operationName: { type: String, required: true, trim: true },
  machineRef: { type: mongoose.Schema.Types.ObjectId, ref: 'MachineMaster', default: null },
  machineName: { type: String, required: true, trim: true },
  kidsSam: { type: Number, required: true, min: 0, default: 0 },
  womensSam: { type: Number, required: true, min: 0, default: 0 },
  mensSam: { type: Number, required: true, min: 0, default: 0 }
}, { _id: true });

const smvMasterSchema = new mongoose.Schema({
  smvType: { type: String, required: true, unique: true, trim: true },
  styleNumber: { type: String, default: '', trim: true },
  ioNumber: { type: String, default: '', trim: true },
  poNumber: { type: String, default: '', trim: true },
  colors: [{ color: { type: String, trim: true }, quantity: { type: Number, min: 0, default: 0 } }],
  rows: { type: [smvOperationRowSchema], default: [] }
}, { timestamps: true });

export default mongoose.model('SmvMaster', smvMasterSchema);
