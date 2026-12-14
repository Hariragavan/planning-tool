import mongoose from 'mongoose';

const invoiceSchema = new mongoose.Schema({
  invNo: { type: String, required: true },
  invDate: { type: String, required: true },
  buyer: { type: String, default: 'MB' },
  gst: { type: String, default: '---' },
  consignee: { type: String, required: true },
  ocNo: { type: String, required: true },
  uom: { type: String, default: 'PCS' },
  ordQty: { type: Number, default: 0 },
  qtyPcs: { type: Number, default: 0 },
  currency: { type: String, default: 'USD' },
  rateFc: { type: Number, default: 0 },
  exRate: { type: Number, default: 85 },
  amount: { type: Number, default: 0 },
  cgst: { type: Number, default: 0 },
  sgst: { type: Number, default: 0 },
  igst: { type: Number, default: 0 },
  netAmt: { type: Number, default: 0 },
  netInr: { type: Number, default: 0 }
}, { timestamps: true });

export default mongoose.model('Invoice', invoiceSchema);
