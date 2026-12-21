import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Plus, Pencil, Trash2, Upload, Download, Search, CheckCircle, XCircle,
  Copy, Eye, ArrowLeft, GripVertical, Sparkles, Send
} from 'lucide-react';
import { api } from '../api/client';

const STATUS_BADGE = {
  Draft: 'bg-slate-100 text-slate-700',
  'Pending Approval': 'bg-amber-50 text-amber-700 border border-amber-200',
  Approved: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border border-rose-200',
  Inactive: 'bg-slate-200 text-slate-500'
};

const emptyOp = (seq = 1) => ({
  sequence: seq,
  operationNumber: `OP-${String(seq).padStart(2, '0')}`,
  operationName: '',
  operationDescription: '',
  machineType: '',
  stitchType: '',
  sam: 0,
  samSource: 'Manual',
  samOverridden: false,
  manpower: 1,
  remarks: ''
});

export default function OperationBulletinSection({ onToast }) {
  const [mode, setMode] = useState('list'); // 'list' | 'form' | 'detail'
  const [obs, setObs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedOb, setSelectedOb] = useState(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const loadObs = async () => {
    setLoading(true);
    try {
      const data = await api.getOperationBulletins();
      setObs(Array.isArray(data) ? data : []);
    } catch (err) {
      onToast?.(err.message || 'Failed to load OB records', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadObs();
  }, []);

  const stats = useMemo(() => {
    const styles = new Set(obs.map((o) => o.styleNumber?.toLowerCase()).filter(Boolean));
    return {
      totalStyles: styles.size,
      totalObs: obs.length,
      draft: obs.filter((o) => o.status === 'Draft').length,
      approved: obs.filter((o) => o.status === 'Approved').length,
      pending: obs.filter((o) => o.status === 'Pending Approval').length
    };
  }, [obs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return obs.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.styleNumber?.toLowerCase().includes(q) ||
        o.obNumber?.toLowerCase().includes(q) ||
        o.buyer?.toLowerCase().includes(q)
      );
    });
  }, [obs, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleStatusChange = async (id, status, note = '') => {
    try {
      const updated = await api.updateOperationBulletinStatus(id, { status, note });
      setObs((prev) => prev.map((o) => (o._id === id ? updated : o)));
      if (selectedOb?._id === id) setSelectedOb(updated);
      onToast?.(`OB status updated to ${status}`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to update status', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteOperationBulletin(id);
      setObs((prev) => prev.filter((o) => o._id !== id));
      onToast?.('Draft OB deleted', 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to delete OB', 'error');
    }
  };

  if (mode === 'form') {
    return (
      <ObFormView
        initialOb={selectedOb}
        onCancel={() => { setSelectedOb(null); setMode('list'); }}
        onSaved={() => { setSelectedOb(null); setMode('list'); loadObs(); }}
        onToast={onToast}
      />
    );
  }

  if (mode === 'detail' && selectedOb) {
    return (
      <ObDetailView
        ob={selectedOb}
        onBack={() => { setSelectedOb(null); setMode('list'); }}
        onStatusChange={handleStatusChange}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Masters — OB (Operation Bulletin) Master</h1>
          <p className="text-sm text-slate-500">Manage style-wise operations, SAM, machines, manpower, and approvals.</p>
        </div>
        <button
          type="button"
          onClick={() => { setSelectedOb(null); setMode('form'); }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
        >
          <Plus className="w-4 h-4" />
          Create New OB
        </button>
      </div>

      {/* Dashboard Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total Styles', val: stats.totalStyles },
          { label: 'Total OB Records', val: stats.totalObs },
          { label: 'Draft OB', val: stats.draft },
          { label: 'Pending Approval', val: stats.pending },
          { label: 'Approved OB', val: stats.approved }
        ].map((c) => (
          <div key={c.label} className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
            <div className="text-[11px] font-medium text-slate-500">{c.label}</div>
            <div className="text-lg font-bold text-slate-900 mt-0.5">{c.val}</div>
          </div>
        ))}
      </div>

      {/* Listing */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-2">
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
              <option value="ALL">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Pending Approval">Pending Approval</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search Style, OB No, Buyer..." className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2.5">OB Number</th>
                <th className="px-3 py-2.5">Style Number</th>
                <th className="px-3 py-2.5">Buyer</th>
                <th className="px-3 py-2.5">Rev</th>
                <th className="px-3 py-2.5">Ops</th>
                <th className="px-3 py-2.5">Total SAM</th>
                <th className="px-3 py-2.5">Manpower</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={9} className="px-3 py-6 text-center text-slate-400">Loading OB records...</td></tr>
              ) : paged.length === 0 ? (
                <tr><td colSpan={9} className="px-3 py-6 text-center text-slate-400">No OB records found.</td></tr>
              ) : paged.map((ob) => (
                <tr key={ob._id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-semibold text-indigo-700">{ob.obNumber}</td>
                  <td className="px-3 py-2 font-medium text-slate-800">{ob.styleNumber}</td>
                  <td className="px-3 py-2">{ob.buyer || '-'}</td>
                  <td className="px-3 py-2">v{ob.revisionNumber}</td>
                  <td className="px-3 py-2">{ob.totalOperations}</td>
                  <td className="px-3 py-2 font-semibold">{ob.totalSam}</td>
                  <td className="px-3 py-2">{ob.totalManpower}</td>
                  <td className="px-3 py-2">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${STATUS_BADGE[ob.status] || STATUS_BADGE.Draft}`}>
                      {ob.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right space-x-1">
                    <button type="button" onClick={() => { setSelectedOb(ob); setMode('detail'); }} className="p-1 text-slate-600 hover:bg-slate-100 rounded" title="View Details"><Eye className="w-3.5 h-3.5 inline" /></button>
                    {ob.status !== 'Approved' && (
                      <button type="button" onClick={() => { setSelectedOb(ob); setMode('form'); }} className="p-1 text-indigo-600 hover:bg-indigo-50 rounded" title="Edit"><Pencil className="w-3.5 h-3.5 inline" /></button>
                    )}
                    {ob.status === 'Draft' && (
                      <button type="button" onClick={() => handleStatusChange(ob._id, 'Pending Approval')} className="p-1 text-amber-600 hover:bg-amber-50 rounded" title="Submit for Approval"><Send className="w-3.5 h-3.5 inline" /></button>
                    )}
                    {ob.status === 'Pending Approval' && (
                      <>
                        <button type="button" onClick={() => handleStatusChange(ob._id, 'Approved')} className="p-1 text-emerald-600 hover:bg-emerald-50 rounded" title="Approve"><CheckCircle className="w-3.5 h-3.5 inline" /></button>
                        <button type="button" onClick={() => handleStatusChange(ob._id, 'Rejected', 'Rejected by reviewer')} className="p-1 text-rose-600 hover:bg-rose-50 rounded" title="Reject"><XCircle className="w-3.5 h-3.5 inline" /></button>
                      </>
                    )}
                    {ob.status !== 'Approved' && (
                      <button type="button" onClick={() => handleDelete(ob._id)} className="p-1 text-red-600 hover:bg-red-50 rounded" title="Delete"><Trash2 className="w-3.5 h-3.5 inline" /></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="p-3 border-t border-slate-200 flex justify-between items-center text-xs text-slate-600">
            <span>Page {page} of {totalPages}</span>
            <div className="space-x-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-2.5 py-1 border rounded disabled:opacity-40">Prev</button>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-2.5 py-1 border rounded disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ObFormView({ initialOb, onCancel, onSaved, onToast }) {
  const [form, setForm] = useState({
    styleNumber: initialOb?.styleNumber || '',
    styleDescription: initialOb?.styleDescription || '',
    buyer: initialOb?.buyer || '',
    productCategory: initialOb?.productCategory || '',
    smvType: initialOb?.smvType || 'Basic Style SMV',
    smvCategory: initialOb?.smvCategory || 'Kids',
    revisionNumber: initialOb?.revisionNumber || 1,
    effectiveDate: initialOb?.effectiveDate || new Date().toISOString().slice(0, 10)
  });
  const [operations, setOperations] = useState(
    initialOb?.operations?.length ? initialOb.operations : [emptyOp(1)]
  );
  const [opMasterList, setOpMasterList] = useState([]);
  const [smvTypes, setSmvTypes] = useState([]);
  const [suggestions, setSuggestions] = useState({ approvedOb: null, similarObs: [], samSuggestions: [], machineSuggestions: [] });
  const [saving, setSaving] = useState(false);
  const [dragIdx, setDragIdx] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => {
    api.getOperationMaster().then((data) => {
      if (Array.isArray(data)) setOpMasterList(data.filter((o) => o.status === 'Active'));
    }).catch(() => {});
    api.getSmvMaster().then((data) => setSmvTypes(Array.isArray(data) ? data.map((item) => item.smvType) : [])).catch(() => {});
  }, []);

  const checkSuggestions = async (styleNo) => {
    if (!styleNo.trim()) return;
    try {
      const res = await api.suggestOperationBulletin(styleNo.trim());
      setSuggestions(res || { approvedOb: null, samSuggestions: [], machineSuggestions: [] });
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (form.styleNumber) checkSuggestions(form.styleNumber);
  }, []);

  const totalSam = useMemo(() => Number(operations.reduce((s, o) => s + (Number(o.sam) || 0), 0).toFixed(4)), [operations]);
  const totalManpower = useMemo(() => Number(operations.reduce((s, o) => s + (Number(o.manpower) || 0), 0).toFixed(2)), [operations]);

  const updateOp = async (idx, key, val) => {
    setOperations((prev) =>
      prev.map((op, i) => {
        if (i !== idx) return op;
        const next = { ...op, [key]: val };
        if (key === 'sam' && op.samSource !== 'Manual') {
          next.samOverridden = true;
          next.samModifiedBy = 'admin';
          next.samModifiedAt = new Date().toISOString();
        }
        return next;
      })
    );

    if (key === 'operationName') {
      const opMaster = opMasterList.find((o) => o.operationName === val || o.operationId === val);
      if (opMaster) {
        let resolvedSam = 0;
        let samSource = 'SAM Not Available – Please Configure SAM Master.';
        try {
          const res = await api.resolveSmvMaster({
            operationId: opMaster.operationId,
            smvType: form.smvType,
            category: form.smvCategory
          });
          if (res?.found) {
            resolvedSam = res.sam;
            samSource = `${res.smvType} · ${form.smvCategory}`;
          }
        } catch {
          // keep not available message
        }
        setOperations((prev) =>
          prev.map((op, i) =>
            i === idx
              ? {
                  ...op,
                  operationNumber: opMaster.operationCode,
                  operationName: opMaster.operationName,
                  machineType: op.machineType || opMaster.defaultMachineType || '',
                  sam: resolvedSam,
                  samSource,
                  samOverridden: false
                }
              : op
          )
        );
      }
    }
  };

  const handleDropRow = (targetIdx) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    setOperations((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(dragIdx, 1);
      copy.splice(targetIdx, 0, moved);
      return copy.map((o, i) => ({ ...o, sequence: i + 1 }));
    });
    setDragIdx(null);
  };

  const handleExcelUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
      const parsed = rows.map((r, i) => ({
        sequence: i + 1,
        operationNumber: String(r['Operation Number'] || r['Op No'] || `OP-${String(i + 1).padStart(2, '0')}`).trim(),
        operationName: String(r['Operation Name'] || r['Operation'] || '').trim(),
        operationDescription: String(r['Description'] || '').trim(),
        machineType: String(r['Machine Type'] || r['Machine'] || '').trim(),
        stitchType: String(r['Stitch Type'] || '').trim(),
        sam: Number(r['SAM'] || r['SMV'] || 0),
        samSource: 'Excel Import',
        samOverridden: false,
        manpower: Number(r['Manpower'] || 1),
        remarks: String(r['Remarks'] || '').trim()
      })).filter((o) => o.operationName);

      if (parsed.length === 0) {
        onToast?.('No valid operations found in Excel', 'error');
        return;
      }
      setOperations(parsed);
      onToast?.(`Loaded ${parsed.length} operations from Excel`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Excel upload failed', 'error');
    }
  };

  const downloadTemplate = () => {
    const ws = XLSX.utils.json_to_sheet([
      { 'Operation Number': 'OP-01', 'Operation Name': 'Shoulder Join', 'Machine Type': '4-Thread Overlock', 'Stitch Type': 'Overlock', SAM: 0.45, Manpower: 1, Remarks: '' }
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'OBTemplate');
    XLSX.writeFile(wb, 'ob-template.xlsx');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, operations: operations.map((o, i) => ({ ...o, sequence: i + 1 })) };
      if (initialOb?._id) {
        await api.updateOperationBulletin(initialOb._id, payload);
        onToast?.('OB updated', 'success');
      } else {
        await api.createOperationBulletin(payload);
        onToast?.('OB created', 'success');
      }
      onSaved();
    } catch (err) {
      onToast?.(err.message || 'Failed to save OB', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onCancel} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="w-4 h-4" /> Back to OB List
        </button>
        <div className="flex items-center gap-2">
          <button type="button" onClick={downloadTemplate} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg hover:bg-slate-50">
            <Download className="w-3.5 h-3.5" /> Template
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-emerald-600 text-white rounded-lg hover:bg-emerald-700">
            <Upload className="w-3.5 h-3.5" /> Upload Excel
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelUpload} className="hidden" />
          <button type="submit" disabled={saving} className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50">
            {saving ? 'Saving...' : 'Save OB'}
          </button>
        </div>
      </div>

      {/* Basic Information */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Style Number *</label>
          <input type="text" required value={form.styleNumber} onChange={(e) => setForm({ ...form, styleNumber: e.target.value })} onBlur={(e) => checkSuggestions(e.target.value)} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Style Description</label>
          <input type="text" value={form.styleDescription} onChange={(e) => setForm({ ...form, styleDescription: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Buyer</label>
          <input type="text" value={form.buyer} onChange={(e) => setForm({ ...form, buyer: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Product Category</label>
          <input type="text" value={form.productCategory} onChange={(e) => setForm({ ...form, productCategory: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">SMV Type</label>
          <select value={form.smvType} onChange={(e) => setForm({ ...form, smvType: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg">
            {(smvTypes.length ? smvTypes : ['Basic Style SMV']).map((type) => <option key={type}>{type}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">SAM Category</label>
          <select value={form.smvCategory} onChange={(e) => setForm({ ...form, smvCategory: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg">
            {['Kids', 'Womens', 'Mens'].map((category) => <option key={category}>{category}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Revision</label>
          <input type="number" min="1" value={form.revisionNumber} onChange={(e) => setForm({ ...form, revisionNumber: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Effective Date</label>
          <input type="date" value={form.effectiveDate} onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
        </div>
      </div>

      {suggestions.approvedOb && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex items-center justify-between text-xs text-indigo-800">
          <span className="flex items-center gap-1.5"><Sparkles className="w-4 h-4" /> Approved OB <strong>{suggestions.approvedOb.obNumber}</strong> exists for style {form.styleNumber}.</span>
          <button type="button" onClick={() => setOperations(suggestions.approvedOb.operations || [])} className="px-2.5 py-1 bg-indigo-600 text-white rounded-md font-medium">
            Copy Operations
          </button>
        </div>
      )}

      {/* Operation Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-semibold text-slate-800">
            Operations ({operations.length}) | Total OB SAM: <strong className="text-indigo-700">{totalSam}</strong> | Total Manpower: <strong>{totalManpower}</strong>
          </div>
          <button type="button" onClick={() => setOperations((p) => [...p, emptyOp(p.length + 1)])} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 rounded-lg">
            <Plus className="w-3.5 h-3.5" /> Add Operation
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-2 py-2 w-8"></th>
                <th className="px-2 py-2 w-12">Seq</th>
                <th className="px-2 py-2 w-24">Op No.</th>
                <th className="px-2 py-2">Operation Name</th>
                <th className="px-2 py-2">Machine Type</th>
                <th className="px-2 py-2 w-24">Stitch</th>
                <th className="px-2 py-2 w-20">SAM</th>
                <th className="px-2 py-2 w-20">Manpower</th>
                <th className="px-2 py-2 text-right w-20">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {operations.map((op, idx) => (
                <tr
                  key={idx}
                  draggable
                  onDragStart={() => setDragIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropRow(idx)}
                  className="hover:bg-slate-50"
                >
                  <td className="px-2 py-1.5 cursor-grab text-slate-400"><GripVertical className="w-3.5 h-3.5" /></td>
                  <td className="px-2 py-1.5 text-slate-500">{idx + 1}</td>
                  <td className="px-2 py-1.5"><input type="text" required value={op.operationNumber} onChange={(e) => updateOp(idx, 'operationNumber', e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded" /></td>
                  <td className="px-2 py-1.5"><input type="text" required value={op.operationName} onChange={(e) => updateOp(idx, 'operationName', e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded" /></td>
                  <td className="px-2 py-1.5"><input type="text" required value={op.machineType} onChange={(e) => updateOp(idx, 'machineType', e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded" /></td>
                  <td className="px-2 py-1.5"><input type="text" value={op.stitchType} onChange={(e) => updateOp(idx, 'stitchType', e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded" /></td>
                  <td className="px-2 py-1.5"><input type="number" step="0.01" min="0" required value={op.sam} onChange={(e) => updateOp(idx, 'sam', e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded" /></td>
                  <td className="px-2 py-1.5"><input type="number" step="0.5" min="0" required value={op.manpower} onChange={(e) => updateOp(idx, 'manpower', e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded" /></td>
                  <td className="px-2 py-1.5 text-right space-x-1">
                    <button type="button" onClick={() => setOperations((p) => [...p, { ...op, sequence: p.length + 1 }])} className="p-1 text-slate-500 hover:text-indigo-600" title="Duplicate"><Copy className="w-3.5 h-3.5 inline" /></button>
                    <button type="button" onClick={() => operations.length > 1 && setOperations((p) => p.filter((_, i) => i !== idx))} className="p-1 text-red-500 hover:text-red-700" title="Delete"><Trash2 className="w-3.5 h-3.5 inline" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </form>
  );
}

function ObDetailView({ ob, onBack, onStatusChange }) {
  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(ob.operations || []);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'OperationBulletin');
    XLSX.writeFile(wb, `${ob.obNumber}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900">
          <ArrowLeft className="w-4 h-4" /> Back to OB List
        </button>
        <div className="flex items-center gap-2">
          <button type="button" onClick={exportExcel} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg hover:bg-slate-50">
            <Download className="w-3.5 h-3.5" /> Export Excel
          </button>
          {ob.status === 'Pending Approval' && (
            <>
              <button type="button" onClick={() => onStatusChange(ob._id, 'Approved')} className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg">Approve</button>
              <button type="button" onClick={() => onStatusChange(ob._id, 'Rejected', 'Rejected')} className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 rounded-lg">Reject</button>
            </>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div><span className="text-slate-500">OB Number:</span> <strong>{ob.obNumber}</strong></div>
        <div><span className="text-slate-500">Style:</span> <strong>{ob.styleNumber}</strong></div>
        <div><span className="text-slate-500">Status:</span> <strong>{ob.status}</strong></div>
        <div><span className="text-slate-500">Total SAM:</span> <strong className="text-indigo-700">{ob.totalSam}</strong></div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="text-xs font-semibold text-slate-800 mb-2">Operations ({ob.totalOperations})</div>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 uppercase">
            <tr>
              <th className="px-3 py-2">Seq</th>
              <th className="px-3 py-2">Op No.</th>
              <th className="px-3 py-2">Operation</th>
              <th className="px-3 py-2">Machine</th>
              <th className="px-3 py-2">SAM</th>
              <th className="px-3 py-2">Manpower</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(ob.operations || []).map((op, i) => (
              <tr key={i}>
                <td className="px-3 py-2">{op.sequence}</td>
                <td className="px-3 py-2">{op.operationNumber}</td>
                <td className="px-3 py-2 font-medium">{op.operationName}</td>
                <td className="px-3 py-2">{op.machineType}</td>
                <td className="px-3 py-2">{op.sam}</td>
                <td className="px-3 py-2">{op.manpower}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="text-xs font-semibold text-slate-800 mb-2">Revision History</div>
        <div className="space-y-1 text-xs text-slate-600">
          {(ob.revisionHistory || []).map((h, i) => (
            <div key={i}>v{h.revisionNumber} — <strong>{h.status}</strong> by {h.changedBy} ({new Date(h.changedAt).toLocaleString()}) {h.note ? `— ${h.note}` : ''}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
