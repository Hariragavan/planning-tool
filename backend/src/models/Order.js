import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema({
  buyer: { type: String, required: true },
  dept: { type: String, default: 'BOYS' },
  merch: { type: String, default: 'PLANNER' },
  type: { type: String, default: 'EXPORT ORDER' },
  ocNo: { type: String, required: true, unique: true },
  style: { type: String, required: true },
  po: { type: String, default: '---' },
  ordDate: { type: String, required: true },
  delDate: { type: String, required: true },
  ordQty: { type: Number, required: true },
  prodQty: { type: Number, required: true },
  uom: { type: String, default: 'PCS' },
  shipped: { type: Number, default: 0 },
  bal: { type: Number, default: 0 },
  unit: { type: String, default: 'HO' },
  shipStatus: { type: String, default: 'PENDING' },
  status: { type: String, enum: ['Open', 'Closed'], default: 'Open' },
  difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
  priority: { type: String, enum: ['Normal', 'High', 'Urgent'], default: 'Normal' },
  requiredStartDate: { type: String, default: '' },
  remarks: { type: String, default: '' }
}, { timestamps: true });

export default mongoose.model('Order', orderSchema);
