import mongoose from 'mongoose';

const breakSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ }
}, { _id: false });

const shiftSchema = new mongoose.Schema({
  number: { type: Number, required: true, min: 1, max: 3 },
  startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
  breaks: { type: [breakSchema], default: [] }
}, { _id: false });

const zoneSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  lineNames: { type: [String], default: [] }
}, { _id: false });

const unitSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  createdBy: { type: String, required: true, trim: true },
  effectiveDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  shifts: { type: [shiftSchema], required: true, validate: [(v) => v.length >= 1 && v.length <= 3, 'A unit must have between one and three shifts'] },
  zones: { type: [zoneSchema], required: true, validate: [(v) => v.length >= 1, 'A unit must have at least one zone'] }
}, { timestamps: true });

unitSchema.index({ name: 1 }, { unique: true });

export default mongoose.model('Unit', unitSchema);
