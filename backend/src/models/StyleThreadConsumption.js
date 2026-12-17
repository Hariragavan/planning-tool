import mongoose from 'mongoose';

const styleThreadConsumptionSchema = new mongoose.Schema({
  styleNumber: { type: String, required: true, trim: true },
  operationNumber: { type: String, required: true, trim: true },
  operationName: { type: String, required: true, trim: true },
  machineType: { type: String, required: true, trim: true },
  stitchType: { type: String, required: true, trim: true },
  seamLengthCm: { type: Number, required: true, min: 0.01 },
  spi: { type: Number, required: true, min: 1 },
  wastagePct: { type: Number, required: true, min: 0, max: 100, default: 0 },
  threadType: {
    type: String,
    enum: ['All', 'Needle', 'Bobbin', 'Looper'],
    default: 'All'
  },
  needleConsumption: { type: Number, required: true, min: 0, default: 0 },
  bobbinConsumption: { type: Number, required: true, min: 0, default: 0 },
  looperConsumption: { type: Number, required: true, min: 0, default: 0 },
  calculatedConsumption: { type: Number, required: true, min: 0 },
  approvedConsumption: { type: Number, required: true, min: 0 },
  unit: { type: String, default: 'meters' }
}, { timestamps: true });

styleThreadConsumptionSchema.index({ styleNumber: 1, operationNumber: 1 });

export default mongoose.model('StyleThreadConsumption', styleThreadConsumptionSchema);
