import mongoose from 'mongoose';

const obOperationSchema = new mongoose.Schema({
  sequence: { type: Number, required: true, min: 1 },
  operationNumber: { type: String, required: true, trim: true },
  operationName: { type: String, required: true, trim: true },
  operationDescription: { type: String, default: '', trim: true },
  machineType: { type: String, required: true, trim: true },
  stitchType: { type: String, default: '', trim: true },
  sam: { type: Number, required: true, min: 0 },
  samSource: { type: String, default: 'Manual' },
  samOverridden: { type: Boolean, default: false },
  samModifiedBy: { type: String, default: '' },
  samModifiedAt: { type: Date, default: null },
  manpower: { type: Number, required: true, min: 0, default: 1 },
  seamLengthCm: { type: Number, min: 0, default: 0 },
  frequency: { type: Number, min: 0, default: 1 },
  threadType: { type: String, enum: ['B', 'C', '-'], default: 'B' },
  attachment: { type: String, default: '', trim: true },
  allocatedWs: { type: Number, min: 0, default: 1 },
  allocatedMc: { type: Number, min: 0, default: 1 },
  requiredWs: { type: Number, min: 0, default: 0 },
  targetPerHour: { type: Number, default: 0 },
  balancedPcsPerHour: { type: Number, default: 0 },
  balanceDifference: { type: Number, default: 0 },
  threadFactorCm: { type: Number, min: 0, default: 0 },
  needleCm: { type: Number, min: 0, default: 0 },
  looperCm: { type: Number, min: 0, default: 0 },
  remarks: { type: String, default: '', trim: true }
}, { _id: false });

const revisionHistorySchema = new mongoose.Schema({
  revisionNumber: { type: Number, required: true },
  status: { type: String, required: true },
  changedBy: { type: String, default: 'admin' },
  changedAt: { type: Date, default: Date.now },
  note: { type: String, default: '' }
}, { _id: false });

const operationBulletinSchema = new mongoose.Schema({
  obNumber: { type: String, required: true, unique: true, trim: true },
  styleNumber: { type: String, required: true, trim: true },
  styleDescription: { type: String, default: '', trim: true },
  buyer: { type: String, default: '', trim: true },
  productCategory: { type: String, default: '', trim: true },
  obtc: { type: mongoose.Schema.Types.Mixed, default: {} },
  revisionNumber: { type: Number, default: 1, min: 1 },
  effectiveDate: { type: String, default: () => new Date().toISOString().slice(0, 10) },
  status: {
    type: String,
    enum: ['Draft', 'Pending Approval', 'Approved', 'Rejected', 'Inactive'],
    default: 'Draft'
  },
  operations: [obOperationSchema],
  totalOperations: { type: Number, default: 0 },
  totalSam: { type: Number, default: 0 },
  totalManpower: { type: Number, default: 0 },
  createdBy: { type: String, default: 'admin' },
  modifiedBy: { type: String, default: 'admin' },
  approvedBy: { type: String, default: '' },
  approvedAt: { type: Date, default: null },
  rejectionReason: { type: String, default: '' },
  revisionHistory: [revisionHistorySchema]
}, { timestamps: true });

operationBulletinSchema.index({ styleNumber: 1, status: 1 });

export default mongoose.model('OperationBulletin', operationBulletinSchema);
