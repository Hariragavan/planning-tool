import mongoose from 'mongoose';

const obMasterSchema = new mongoose.Schema({
  operation: { type: String, required: true, trim: true },
  smv: { type: Number, required: true, min: 0 },
  styleName: { type: String, required: true, trim: true },
  type: {
    type: String,
    enum: ['Normal', 'Medium', 'Hard'],
    default: 'Normal',
    required: true
  }
}, { timestamps: true });

obMasterSchema.index({ styleName: 1, operation: 1 });

export default mongoose.model('ObMaster', obMasterSchema);
