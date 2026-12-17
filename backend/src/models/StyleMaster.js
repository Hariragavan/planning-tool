import mongoose from 'mongoose';

const styleMasterSchema = new mongoose.Schema({
  styleId: { type: String, required: true, unique: true, trim: true },
  styleName: { type: String, required: true, trim: true },
  styleCode: { type: String, required: true, trim: true },
  styleDescription: { type: String, default: '', trim: true },
  productType: { type: String, default: '', trim: true },
  category: { type: String, required: true, trim: true, default: 'Men' },
  difficultyLevel: {
    type: String,
    enum: ['Normal', 'Medium', 'Hard'],
    required: true,
    default: 'Normal'
  },
  referenceObId: { type: mongoose.Schema.Types.ObjectId, ref: 'OperationBulletin', default: null },
  referenceObNumber: { type: String, default: '', trim: true },
  status: {
    type: String,
    enum: ['Active', 'Inactive'],
    default: 'Active'
  }
}, { timestamps: true });

styleMasterSchema.index({ styleName: 1, category: 1, difficultyLevel: 1 }, { unique: true });

export default mongoose.model('StyleMaster', styleMasterSchema);
