import mongoose from 'mongoose';

const planningImportSchema = new mongoose.Schema({
  fileName: { type: String, required: true },
  sheetName: { type: String, default: 'Sheet1' },
  importedBy: { type: String, default: 'admin' },
  totalRows: { type: Number, default: 0 },
  validRows: { type: Number, default: 0 },
  skippedRows: { type: Number, default: 0 },
  columnMapping: { type: Object, default: {} },
  unrecognizedColumns: { type: [String], default: [] },
  rowsPreview: { type: Array, default: [] }
}, { timestamps: true });

export default mongoose.model('PlanningImport', planningImportSchema);
