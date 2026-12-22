import mongoose from 'mongoose';

const allocationSchema = new mongoose.Schema({
  lineId: { type: Number, required: true },
  styleNumber: { type: String, required: true, trim: true },
  styleName: { type: String, default: '', trim: true },
  category: { type: String, default: 'Men', trim: true },
  orderNo: { type: String, default: '', trim: true },
  orderQty: { type: Number, default: 0, min: 0 },
  plannedQty: { type: Number, required: true, min: 0 },
  sam: { type: Number, default: 0, min: 0 },
  efficiency: { type: Number, default: 70, min: 1, max: 100 },
  workingMinutes: { type: Number, default: 480, min: 1 },
  requiredManpower: { type: Number, default: 0 },
  allocatedManpower: { type: Number, default: 0 },
  dailyTarget: { type: Number, default: 0 },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  deliveryDate: { type: String, default: '' },
  priority: { type: String, enum: ['High', 'Medium', 'Low'], default: 'Medium' },
  actualQty: { type: Number, default: 0 }
}, { _id: true });

const suggestionSchema = new mongoose.Schema({
  lineId: { type: Number, required: true },
  styleNumber: { type: String, required: true },
  originalStart: { type: String, default: '' },
  originalEnd: { type: String, default: '' },
  suggestedStart: { type: String, default: '' },
  suggestedEnd: { type: String, default: '' },
  reason: { type: String, default: '' },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
  reviewedBy: { type: String, default: '' },
  reviewedAt: { type: Date, default: null }
}, { _id: true });

const revisionSchema = new mongoose.Schema({
  revisionNumber: { type: Number, required: true },
  styleNumber: { type: String, default: '' },
  lineId: { type: Number, default: null },
  originalValue: { type: String, default: '' },
  revisedValue: { type: String, default: '' },
  reason: { type: String, default: '' },
  approvedBy: { type: String, default: 'admin' },
  approvedAt: { type: Date, default: Date.now }
}, { _id: false });

const monthlyProductionPlanSchema = new mongoose.Schema({
  planName: { type: String, required: true, trim: true },
  month: { type: Number, required: true, min: 1, max: 12 },
  year: { type: Number, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  factory: { type: String, default: 'HO', trim: true },
  floor: { type: String, default: 'Floor 1', trim: true },
  status: {
    type: String,
    enum: ['Draft', 'Calculated', 'Confirmed', 'Active', 'Completed'],
    default: 'Draft'
  },
  createdBy: { type: String, default: 'admin' },
  allocations: [allocationSchema],
  baseline: { type: Array, default: [] },
  rescheduleSuggestions: [suggestionSchema],
  revisions: [revisionSchema]
}, { timestamps: true });

export default mongoose.model('MonthlyProductionPlan', monthlyProductionPlanSchema);
