import mongoose from 'mongoose';

const materialItemSchema = new mongoose.Schema({
  materialCode: { type: String, required: true, unique: true, trim: true },
  materialName: { type: String, required: true, trim: true },
  category: {
    type: String,
    enum: ['Fabric', 'Thread', 'Trims', 'Accessories', 'Labels', 'Packaging'],
    default: 'Thread'
  },
  unit: { type: String, default: 'meters', trim: true },
  availableStock: { type: Number, default: 0, min: 0 },
  reservedStock: { type: Number, default: 0, min: 0 },
  incomingPoQty: { type: Number, default: 0, min: 0 },
  expectedDeliveryDate: { type: String, default: '' },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' }
}, { timestamps: true });

export default mongoose.model('MaterialItem', materialItemSchema);
