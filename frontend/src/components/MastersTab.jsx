import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Plus, Pencil, Trash2, Upload, Download, Search, Cpu, ClipboardList, Check, X, Factory, Layers } from 'lucide-react';
import { api } from '../api/client';
import UnitsSection from './UnitsSection';
import ThreadConsumptionSection from './ThreadConsumptionSection';
import OperationBulletinSection from './OperationBulletinSection';
import OperationMasterSection from './OperationMasterSection';
import SamMasterSection from './SamMasterSection';
import StyleMasterSection from './StyleMasterSection';

function findColVal(entries, candidates) {
  for (const [k, v] of entries) {
    const key = String(k).trim().toLowerCase().replace(/[\s_-]+/g, '');
    if (candidates.includes(key)) return String(v ?? '').trim();
  }
  return '';
}

function normalizeMachineRow(raw) {
  const entries = Object.entries(raw || {});
  return {
    line: findColVal(entries, ['line', 'lineno', 'linename']),
    machineName: findColVal(entries, ['machinename', 'machine', 'machinetype', 'name'])
  };
}

function normalizeObType(val) {
  const s = String(val || '').trim().toLowerCase();
  if (s === 'medium') return 'Medium';
  if (s === 'hard') return 'Hard';
  return 'Normal';
}

function normalizeObRow(raw) {
  const entries = Object.entries(raw || {});
  const smvRaw = findColVal(entries, ['smv', 'sam', 'time']);
  return {
    operation: findColVal(entries, ['operation', 'op', 'operationname', 'opname']),
    smv: Number(smvRaw),
    styleName: findColVal(entries, ['stylename', 'style', 'styleno']),
    type: normalizeObType(findColVal(entries, ['type', 'difficulty', 'category', 'level']))
  };
}

const OB_TYPE_BADGE = {
  Normal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Hard: 'bg-rose-50 text-rose-700 border-rose-200'
};

export default function MastersTab({ onToast, currentUser }) {
  const [subTab, setSubTab] = useState('units');

  return (
    <div className="space-y-6">
      {/* Sub-navigation inside Masters */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('units')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              subTab === 'units'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Factory className="w-4 h-4" />
            Units
          </button>
          <button
            type="button"
            onClick={() => setSubTab('machine')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              subTab === 'machine'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Cpu className="w-4 h-4" />
            Machine Master
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ob')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              subTab === 'ob'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            SMV Master
          </button>
          <button
            type="button"
            onClick={() => setSubTab('thread')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              subTab === 'thread'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Layers className="w-4 h-4" />
            Thread Consumption
          </button>
          <button
            type="button"
            onClick={() => setSubTab('bulletin')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              subTab === 'bulletin'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            OB Master
          </button>
          <button
            type="button"
            onClick={() => setSubTab('operations')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              subTab === 'operations'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Cpu className="w-4 h-4" />
            Operation Master
          </button>
          <button
            type="button"
            onClick={() => setSubTab('sam')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              subTab === 'sam'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            SAM Master
          </button>
          <button
            type="button"
            onClick={() => setSubTab('styles')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
              subTab === 'styles'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Factory className="w-4 h-4" />
            Style Master
          </button>
        </div>
      </div>

      {subTab === 'units' ? (
        <UnitsSection onToast={onToast} currentUser={currentUser} />
      ) : subTab === 'machine' ? (
        <MachineMatrixSection onToast={onToast} />
      ) : (
        <ObMasterSection onToast={onToast} />
      )}
      {subTab === 'thread' && <ThreadConsumptionSection onToast={onToast} />}
      {subTab === 'bulletin' && <OperationBulletinSection onToast={onToast} />}
      {subTab === 'operations' && <OperationMasterSection onToast={onToast} />}
      {subTab === 'sam' && <SamMasterSection onToast={onToast} />}
      {subTab === 'styles' && <StyleMasterSection onToast={onToast} />}
    </div>
  );
}

function MachineMatrixSection({ onToast }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [line, setLine] = useState('');
  const [machineName, setMachineName] = useState('');
  const [replaceOnImport, setReplaceOnImport] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await api.getMachineMatrix();
        setItems(Array.isArray(data) ? data : []);
      } catch (err) {
        onToast?.(err.message || 'Failed to load machine matrix', 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.line?.toLowerCase().includes(q) ||
        item.machineName?.toLowerCase().includes(q)
    );
  }, [items, search]);

  const resetForm = () => {
    setEditingId(null);
    setLine('');
    setMachineName('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedLine = line.trim();
    const trimmedMachine = machineName.trim();
    if (!trimmedLine || !trimmedMachine) {
      onToast?.('Please enter both Line and Machine Name', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        const updated = await api.updateMachineMatrix(editingId, {
          line: trimmedLine,
          machineName: trimmedMachine
        });
        setItems((prev) => prev.map((item) => (item._id === editingId ? updated : item)));
        onToast?.('Machine matrix entry updated', 'success');
      } else {
        const created = await api.createMachineMatrix({
          line: trimmedLine,
          machineName: trimmedMachine
        });
        setItems((prev) => [...prev, created]);
        onToast?.('Machine matrix entry added', 'success');
      }
      resetForm();
    } catch (err) {
      onToast?.(err.message || 'Failed to save entry', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item._id);
    setLine(item.line || '');
    setMachineName(item.machineName || '');
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteMachineMatrix(id);
      setItems((prev) => prev.filter((item) => item._id !== id));
      if (editingId === id) resetForm();
      onToast?.('Entry deleted', 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to delete entry', 'error');
    }
  };

  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        onToast?.('Excel file has no sheets', 'error');
        return;
      }

      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { defval: '' });
      const parsed = rows.map(normalizeMachineRow).filter((r) => r.line && r.machineName);

      if (parsed.length === 0) {
        onToast?.('No valid rows found. Ensure columns are "Line" and "Machine Name".', 'error');
        return;
      }

      setSaving(true);
      const res = await api.bulkImportMachineMatrix({
        items: parsed,
        replaceAll: replaceOnImport
      });
      setItems(Array.isArray(res.items) ? res.items : []);
      onToast?.(`Imported ${res.insertedCount || parsed.length} rows into Machine Matrix`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to import Excel file', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadSample = () => {
    const sampleData = [
      { Line: 'Line 1', 'Machine Name': 'SNLS' },
      { Line: 'Line 1', 'Machine Name': '4-Thread Overlock' },
      { Line: 'Line 2', 'Machine Name': 'Flatlock' }
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'MachineMatrix');
    XLSX.writeFile(wb, 'machine-matrix-sample.xlsx');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Cpu className="w-5 h-5 text-indigo-600" />
            Masters — Machine Matrix
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage line-wise machines manually or upload an Excel sheet to update the table.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={replaceOnImport}
              onChange={(e) => setReplaceOnImport(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Replace existing on upload
          </label>

          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            <Download className="w-4 h-4" />
            Sample Excel
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            Upload Excel
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleExcelUpload}
            className="hidden"
          />
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm"
      >
        <div className="text-sm font-semibold text-slate-800 mb-3">
          {editingId ? 'Edit Machine Matrix Entry' : 'Add Machine Matrix Entry'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Line</label>
            <input
              type="text"
              value={line}
              onChange={(e) => setLine(e.target.value)}
              placeholder="e.g. Line 1"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Machine Name</label>
            <input
              type="text"
              value={machineName}
              onChange={(e) => setMachineName(e.target.value)}
              placeholder="e.g. SNLS"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {editingId ? 'Update' : 'Add'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
            )}
          </div>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-semibold text-slate-800">
            Machine Matrix ({filteredItems.length})
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search line or machine..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">#</th>
                <th className="px-4 py-3 font-semibold">Line</th>
                <th className="px-4 py-3 font-semibold">Machine Name</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                    Loading machine matrix...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                    No machine matrix entries found. Add one above or upload an Excel sheet.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item, idx) => (
                  <tr key={item._id || idx} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{item.line}</td>
                    <td className="px-4 py-3 text-slate-700">{item.machineName}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item._id)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ObMasterSection({ onToast }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [operation, setOperation] = useState('');
  const [smv, setSmv] = useState('');
  const [styleName, setStyleName] = useState('');
  const [type, setType] = useState('Normal');
  const [replaceOnImport, setReplaceOnImport] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await api.getObMaster();
        setItems(Array.isArray(data) ? data : []);
      } catch (err) {
        onToast?.(err.message || 'Failed to load OB Master', 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.operation?.toLowerCase().includes(q) ||
        item.styleName?.toLowerCase().includes(q) ||
        item.type?.toLowerCase().includes(q)
    );
  }, [items, search]);

  const resetForm = () => {
    setEditingId(null);
    setOperation('');
    setSmv('');
    setStyleName('');
    setType('Normal');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedOp = operation.trim();
    const trimmedStyle = styleName.trim();
    const numSmv = Number(smv);
    if (!trimmedOp || !trimmedStyle || smv === '' || Number.isNaN(numSmv) || numSmv < 0) {
      onToast?.('Please enter Operation, valid SMV, and Style Name', 'error');
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        const updated = await api.updateObMaster(editingId, {
          operation: trimmedOp,
          smv: numSmv,
          styleName: trimmedStyle,
          type
        });
        setItems((prev) => prev.map((item) => (item._id === editingId ? updated : item)));
        onToast?.('OB Master entry updated', 'success');
      } else {
        const created = await api.createObMaster({
          operation: trimmedOp,
          smv: numSmv,
          styleName: trimmedStyle,
          type
        });
        setItems((prev) => [...prev, created]);
        onToast?.('OB Master entry added', 'success');
      }
      resetForm();
    } catch (err) {
      onToast?.(err.message || 'Failed to save OB Master entry', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item._id);
    setOperation(item.operation || '');
    setSmv(item.smv ?? '');
    setStyleName(item.styleName || '');
    setType(item.type || 'Normal');
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteObMaster(id);
      setItems((prev) => prev.filter((item) => item._id !== id));
      if (editingId === id) resetForm();
      onToast?.('OB Master entry deleted', 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to delete OB Master entry', 'error');
    }
  };

  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        onToast?.('Excel file has no sheets', 'error');
        return;
      }

      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { defval: '' });
      const parsed = rows
        .map(normalizeObRow)
        .filter((r) => r.operation && r.styleName && !Number.isNaN(r.smv) && r.smv >= 0);

      if (parsed.length === 0) {
        onToast?.('No valid rows found. Ensure columns are "Operation", "SMV", "Style Name", and "Type".', 'error');
        return;
      }

      setSaving(true);
      const res = await api.bulkImportObMaster({
        items: parsed,
        replaceAll: replaceOnImport
      });
      setItems(Array.isArray(res.items) ? res.items : []);
      onToast?.(`Imported ${res.insertedCount || parsed.length} rows into OB Master`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to import Excel file', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadSample = () => {
    const sampleData = [
      { Operation: 'Collar Attach', SMV: 0.85, 'Style Name': 'Polo T-Shirt', Type: 'Normal' },
      { Operation: 'Placket Making', SMV: 1.4, 'Style Name': 'Polo T-Shirt', Type: 'Medium' },
      { Operation: 'Sleeve Hemming', SMV: 1.95, 'Style Name': 'Formal Shirt', Type: 'Hard' }
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'OBMaster');
    XLSX.writeFile(wb, 'ob-master-sample.xlsx');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-indigo-600" />
            Masters — OB Master
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage operations, SMV, style names, and difficulty type (Normal, Medium, Hard).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={replaceOnImport}
              onChange={(e) => setReplaceOnImport(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            Replace existing on upload
          </label>

          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            <Download className="w-4 h-4" />
            Sample Excel
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50"
          >
            <Upload className="w-4 h-4" />
            Upload Excel
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleExcelUpload}
            className="hidden"
          />
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm"
      >
        <div className="text-sm font-semibold text-slate-800 mb-3">
          {editingId ? 'Edit OB Master Entry' : 'Add OB Master Entry'}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Operation</label>
            <input
              type="text"
              value={operation}
              onChange={(e) => setOperation(e.target.value)}
              placeholder="e.g. Collar Attach"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">SMV</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={smv}
              onChange={(e) => setSmv(e.target.value)}
              placeholder="e.g. 0.85"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Style Name</label>
            <input
              type="text"
              value={styleName}
              onChange={(e) => setStyleName(e.target.value)}
              placeholder="e.g. Polo T-Shirt"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="Normal">Normal</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
            >
              {editingId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {editingId ? 'Update' : 'Add'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
            )}
          </div>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm font-semibold text-slate-800">
            OB Master ({filteredItems.length})
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search operation, style, type..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">#</th>
                <th className="px-4 py-3 font-semibold">Operation</th>
                <th className="px-4 py-3 font-semibold">SMV</th>
                <th className="px-4 py-3 font-semibold">Style Name</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Loading OB Master...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No OB Master entries found. Add one above or upload an Excel sheet.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item, idx) => (
                  <tr key={item._id || idx} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{item.operation}</td>
                    <td className="px-4 py-3 text-slate-700">{item.smv}</td>
                    <td className="px-4 py-3 text-slate-700">{item.styleName}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full border ${
                          OB_TYPE_BADGE[item.type] || OB_TYPE_BADGE.Normal
                        }`}
                      >
                        {item.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item._id)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
