import mongoose from 'mongoose';

const samMasterSchema = new mongoose.Schema({
  samId: { type: String, required: true, unique: true, trim: true },
  operationRef: { type: mongoose.Schema.Types.ObjectId, ref: 'OperationMaster', required: true },
  operationId: { type: String, required: true, trim: true },
  operationCode: { type: String, required: true, trim: true },
  operationName: { type: String, required: true, trim: true },
  styleNumber: { type: String, default: '', trim: true },
  styleCategory: { type: String, default: '', trim: true },
  productType: { type: String, default: '', trim: true },
  samValue: { type: Number, required: true, min: 0.0001 },
  effectiveFrom: { type: String, required: true },
  effectiveTo: { type: String, default: '' },
  remarks: { type: String, default: '', trim: true },
  status: {
    type: String,
    enum: ['Active', 'Inactive'],
    default: 'Active'
  }
}, { timestamps: true });

samMasterSchema.index({ operationId: 1, styleNumber: 1, productType: 1, styleCategory: 1, status: 1 });

export default mongoose.model('SamMaster', samMasterSchema);
