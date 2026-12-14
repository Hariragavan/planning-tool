import mongoose from 'mongoose';

const lineSchema = new mongoose.Schema({
  id: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  cap: {
    Cutting: { type: Number, default: 1000 },
    Sewing: { type: Number, default: 900 },
    Checking: { type: Number, default: 1000 }
  },
  mp: { type: Number, default: 30 }
}, { timestamps: true });

export default mongoose.model('Line', lineSchema);
