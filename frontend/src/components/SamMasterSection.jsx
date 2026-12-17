import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Eye, Power, Search, Check, X, Clock } from 'lucide-react';
import { api } from '../api/client';

export default function SamMasterSection({ onToast }) {
  const [items, setItems] = useState([]);
  const [operations, setOperations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewItem, setViewItem] = useState(null);

  const [form, setForm] = useState({
    operationId: '',
    operationCode: '',
    operationName: '',
    styleNumber: '',
    styleCategory: '',
    productType: '',
    samValue: '',
    effectiveFrom: new Date().toISOString().slice(0, 10),
    effectiveTo: '',
    remarks: ''
  });

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [prodFilter, setProdFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const loadAll = async () => {
    setLoading(true);
    try {
      const [samData, opData] = await Promise.all([
        api.getSamMaster(),
        api.getOperationMaster()
      ]);
      setItems(Array.isArray(samData) ? samData : []);
      setOperations(Array.isArray(opData) ? opData.filter((o) => o.status === 'Active') : []);
    } catch (err) {
      onToast?.(err.message || 'Failed to load SAM Master', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSelectOperation = (opId) => {
    const op = operations.find((o) => o.operationId === opId);
    setForm((prev) => ({
      ...prev,
      operationId: opId,
      operationCode: op?.operationCode || '',
      operationName: op?.operationName || ''
    }));
  };

  const styleCategories = useMemo(() => Array.from(new Set(items.map((i) => i.styleCategory).filter(Boolean))).sort(), [items]);
  const productTypes = useMemo(() => Array.from(new Set(items.map((i) => i.productType).filter(Boolean))).sort(), [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (catFilter !== 'ALL' && item.styleCategory !== catFilter) return false;
      if (prodFilter !== 'ALL' && item.productType !== prodFilter) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.operationName?.toLowerCase().includes(q) ||
        item.operationCode?.toLowerCase().includes(q) ||
        item.styleNumber?.toLowerCase().includes(q) ||
        item.samId?.toLowerCase().includes(q)
      );
    });
  }, [items, search, catFilter, prodFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const resetForm = () => {
    setEditingId(null);
    setShowForm(false);
    setForm({
      operationId: '',
      operationCode: '',
      operationName: '',
      styleNumber: '',
      styleCategory: '',
      productType: '',
      samValue: '',
      effectiveFrom: new Date().toISOString().slice(0, 10),
      effectiveTo: '',
      remarks: ''
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.operationId || !form.samValue || Number(form.samValue) <= 0 || !form.effectiveFrom) {
      onToast?.('Operation, positive SAM Value, and Effective From Date are required', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        const updated = await api.updateSamMaster(editingId, form);
        setItems((prev) => prev.map((i) => (i._id === editingId ? updated : i)));
        onToast?.('SAM record updated', 'success');
      } else {
        const created = await api.createSamMaster(form);
        setItems((prev) => [created, ...prev]);
        onToast?.('SAM record created', 'success');
      }
      resetForm();
    } catch (err) {
      onToast?.(err.message || 'Failed to save SAM record', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item._id);
    setForm({
      operationId: item.operationId || '',
      operationCode: item.operationCode || '',
      operationName: item.operationName || '',
      styleNumber: item.styleNumber || '',
      styleCategory: item.styleCategory || '',
      productType: item.productType || '',
      samValue: item.samValue ?? '',
      effectiveFrom: item.effectiveFrom || '',
      effectiveTo: item.effectiveTo || '',
      remarks: item.remarks || ''
    });
    setShowForm(true);
  };

  const handleToggleStatus = async (id) => {
    try {
      const updated = await api.toggleSamMasterStatus(id);
      setItems((prev) => prev.map((i) => (i._id === id ? updated : i)));
      if (viewItem?._id === id) setViewItem(updated);
      onToast?.(`SAM record marked ${updated.status}`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to update status', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-indigo-600" />
            Masters — SAM Master
          </h1>
          <p className="text-sm text-slate-500">
            Manage Standard Allowed Minutes (SAM) by Operation, Style, Product Type, and Effective Dates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => { resetForm(); setShowForm(true); }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
        >
          <Plus className="w-4 h-4" />
          Add SAM Record
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <div className="text-sm font-semibold text-slate-800">
            {editingId ? 'Edit SAM Record' : 'Add SAM Record'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Operation *</label>
              <select
                required
                disabled={!!editingId}
                value={form.operationId}
                onChange={(e) => handleSelectOperation(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
              >
                <option value="">-- Select Operation --</option>
                {operations.map((o) => (
                  <option key={o.operationId} value={o.operationId}>
                    {o.operationCode} — {o.operationName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Operation Code</label>
              <input type="text" readOnly value={form.operationCode} className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Operation Name</label>
              <input type="text" readOnly value={form.operationName} className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Style Number (Optional)</label>
              <input type="text" value={form.styleNumber} onChange={(e) => setForm({ ...form, styleNumber: e.target.value })} placeholder="e.g. ST-1001" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">SAM Value (min) *</label>
              <input type="number" step="0.001" min="0.001" required value={form.samValue} onChange={(e) => setForm({ ...form, samValue: e.target.value })} placeholder="e.g. 0.45" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Style Category (Optional)</label>
              <input type="text" value={form.styleCategory} onChange={(e) => setForm({ ...form, styleCategory: e.target.value })} placeholder="e.g. Polo" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Product Type (Optional)</label>
              <input type="text" value={form.productType} onChange={(e) => setForm({ ...form, productType: e.target.value })} placeholder="e.g. Knitwear" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Effective From *</label>
              <input type="date" required value={form.effectiveFrom} onChange={(e) => setForm({ ...form, effectiveFrom: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Effective To (Optional)</label>
              <input type="date" value={form.effectiveTo} onChange={(e) => setForm({ ...form, effectiveTo: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Remarks</label>
              <input type="text" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} placeholder="Optional notes" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1 px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50">
              <Check className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : editingId ? 'Update' : 'Save'}
            </button>
            <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200">
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>
        </form>
      )}

      {viewItem && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs space-y-2">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-800">SAM Details — {viewItem.samId}</span>
            <button type="button" onClick={() => setViewItem(null)} className="text-slate-500 hover:text-slate-800"><X className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div><span className="text-slate-500">Operation:</span> <strong>{viewItem.operationCode} — {viewItem.operationName}</strong></div>
            <div><span className="text-slate-500">SAM Value:</span> <strong className="text-indigo-700">{viewItem.samValue} min</strong></div>
            <div><span className="text-slate-500">Style Number:</span> <strong>{viewItem.styleNumber || 'Generic'}</strong></div>
            <div><span className="text-slate-500">Status:</span> <strong>{viewItem.status}</strong></div>
            <div><span className="text-slate-500">Effective:</span> {viewItem.effectiveFrom} to {viewItem.effectiveTo || 'Ongoing'}</div>
            <div><span className="text-slate-500">Category / Product:</span> {viewItem.styleCategory || '-'} / {viewItem.productType || '-'}</div>
            <div><span className="text-slate-500">Remarks:</span> {viewItem.remarks || '-'}</div>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select value={catFilter} onChange={(e) => { setCatFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
              <option value="ALL">All Style Categories</option>
              {styleCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={prodFilter} onChange={(e) => { setProdFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
              <option value="ALL">All Product Types</option>
              {productTypes.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
              <option value="ALL">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search operation, code, style..." className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2.5">SAM ID</th>
                <th className="px-3 py-2.5">Operation</th>
                <th className="px-3 py-2.5">Style / Scope</th>
                <th className="px-3 py-2.5">SAM (min)</th>
                <th className="px-3 py-2.5">Effective</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="px-3 py-6 text-center text-slate-400">Loading SAM records...</td></tr>
              ) : paged.length === 0 ? (
                <tr><td colSpan={7} className="px-3 py-6 text-center text-slate-400">No SAM records found.</td></tr>
              ) : paged.map((item) => (
                <tr key={item._id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono text-slate-600">{item.samId}</td>
                  <td className="px-3 py-2 font-medium text-slate-800">{item.operationCode} — {item.operationName}</td>
                  <td className="px-3 py-2">{item.styleNumber || item.productType || item.styleCategory || <span className="text-slate-400">Generic</span>}</td>
                  <td className="px-3 py-2 font-semibold text-indigo-700">{item.samValue}</td>
                  <td className="px-3 py-2 text-slate-600">{item.effectiveFrom}{item.effectiveTo ? ` → ${item.effectiveTo}` : ''}</td>
                  <td className="px-3 py-2">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${item.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right space-x-1">
                    <button type="button" onClick={() => setViewItem(item)} className="p-1 text-slate-600 hover:bg-slate-100 rounded" title="View Details"><Eye className="w-3.5 h-3.5 inline" /></button>
                    <button type="button" onClick={() => handleEdit(item)} className="p-1 text-indigo-600 hover:bg-indigo-50 rounded" title="Edit"><Pencil className="w-3.5 h-3.5 inline" /></button>
                    <button type="button" onClick={() => handleToggleStatus(item._id)} className="p-1 text-slate-600 hover:bg-slate-100 rounded" title="Activate/Deactivate"><Power className="w-3.5 h-3.5 inline" /></button>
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
