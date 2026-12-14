import mongoose from 'mongoose';

const colourWiseSchema = new mongoose.Schema({
  factory: { type: String, default: 'HO' },
  ocNo: { type: String, required: true },
  style: { type: String, required: true },
  process: { type: String, default: 'CUTTING' },
  desc: { type: String, default: 'GARMENT' },
  mp: { type: String, default: 'YES' },
  combo: { type: String, default: '---' },
  color: { type: String, default: '---' },
  sizes: { type: String, default: '---' },
  ordQty: { type: Number, default: 0 },
  prodQty: { type: Number, default: 0 },
  rate: { type: String, default: '' }
}, { timestamps: true });

export default mongoose.model('ColourWise', colourWiseSchema);
