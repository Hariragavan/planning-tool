import mongoose from 'mongoose';

const tnaActivitySchema = new mongoose.Schema({
  ocNo: { type: String, required: true, trim: true },
  styleNumber: { type: String, required: true, trim: true },
  activityName: { type: String, required: true, trim: true },
  department: { type: String, default: 'Merchandising', trim: true },
  responsiblePerson: { type: String, default: '', trim: true },
  plannedStart: { type: String, default: '' },
  plannedCompletion: { type: String, default: '' },
  actualCompletion: { type: String, default: '' },
  status: {
    type: String,
    enum: ['Pending', 'In Progress', 'Completed', 'Delayed'],
    default: 'Pending'
  },
  delayReason: { type: String, default: '' }
}, { timestamps: true });

tnaActivitySchema.index({ ocNo: 1, styleNumber: 1 });

export default mongoose.model('TnaActivity', tnaActivitySchema);
