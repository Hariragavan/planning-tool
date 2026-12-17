import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Eye, Power, Search, Check, X, Wrench } from 'lucide-react';
import { api } from '../api/client';

const DEFAULT_CATEGORIES = [
  'Joining',
  'Closing',
  'Hemming',
  'Attaching',
  'Finishing',
  'Special Operations'
];

export default function OperationMasterSection({ onToast }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [viewItem, setViewItem] = useState(null);

  const [form, setForm] = useState({
    operationCode: '',
    operationName: '',
    operationCategory: '',
    operationDescription: '',
    defaultMachineType: ''
  });

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const loadItems = async () => {
    setLoading(true);
    try {
      const data = await api.getOperationMaster();
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      onToast?.(err.message || 'Failed to load Operation Master', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const categories = useMemo(() => {
    const set = new Set(DEFAULT_CATEGORIES);
    items.forEach((i) => i.operationCategory && set.add(i.operationCategory));
    return Array.from(set).sort();
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (catFilter !== 'ALL' && item.operationCategory !== catFilter) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.operationName?.toLowerCase().includes(q) ||
        item.operationCode?.toLowerCase().includes(q) ||
        item.operationId?.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      const va = String(a[sortBy] || '').toLowerCase();
      const vb = String(b[sortBy] || '').toLowerCase();
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }, [items, search, catFilter, statusFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const resetForm = () => {
    setEditingId(null);
    setShowForm(false);
    setForm({
      operationCode: '',
      operationName: '',
      operationCategory: '',
      operationDescription: '',
      defaultMachineType: ''
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.operationCode.trim() || !form.operationName.trim() || !form.operationCategory.trim()) {
      onToast?.('Operation Code, Name, and Category are required', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        const updated = await api.updateOperationMaster(editingId, form);
        setItems((prev) => prev.map((i) => (i._id === editingId ? updated : i)));
        onToast?.('Operation updated', 'success');
      } else {
        const created = await api.createOperationMaster(form);
        setItems((prev) => [created, ...prev]);
        onToast?.('Operation created', 'success');
      }
      resetForm();
    } catch (err) {
      onToast?.(err.message || 'Failed to save operation', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item._id);
    setForm({
      operationCode: item.operationCode || '',
      operationName: item.operationName || '',
      operationCategory: item.operationCategory || '',
      operationDescription: item.operationDescription || '',
      defaultMachineType: item.defaultMachineType || ''
    });
    setShowForm(true);
  };

  const handleToggleStatus = async (id) => {
    try {
      const updated = await api.toggleOperationMasterStatus(id);
      setItems((prev) => prev.map((i) => (i._id === id ? updated : i)));
      if (viewItem?._id === id) setViewItem(updated);
      onToast?.(`Operation marked ${updated.status}`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to update status', 'error');
    }
  };

  const toggleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortBy(col); setSortDir('asc'); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Wrench className="w-5 h-5 text-indigo-600" />
            Masters — Operation Master
          </h1>
          <p className="text-sm text-slate-500">
            Manage standardized garment operations, codes, categories, and default machine types.
          </p>
        </div>
        <button
          type="button"
          onClick={() => { resetForm(); setShowForm(true); }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
        >
          <Plus className="w-4 h-4" />
          Add Operation
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <div className="text-sm font-semibold text-slate-800">
            {editingId ? 'Edit Operation' : 'Add New Operation'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Operation Code *</label>
              <input
                type="text"
                required
                value={form.operationCode}
                onChange={(e) => setForm({ ...form, operationCode: e.target.value })}
                placeholder="e.g. OP-101"
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Operation Name *</label>
              <input
                type="text"
                required
                value={form.operationName}
                onChange={(e) => setForm({ ...form, operationName: e.target.value })}
                placeholder="e.g. Shoulder Join"
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Category *</label>
              <input
                type="text"
                required
                list="op-categories-list"
                value={form.operationCategory}
                onChange={(e) => setForm({ ...form, operationCategory: e.target.value })}
                placeholder="Select or type new"
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
              <datalist id="op-categories-list">
                {categories.map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Default Machine Type</label>
              <input
                type="text"
                value={form.defaultMachineType}
                onChange={(e) => setForm({ ...form, defaultMachineType: e.target.value })}
                placeholder="e.g. 4-Thread Overlock"
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
              <input
                type="text"
                value={form.operationDescription}
                onChange={(e) => setForm({ ...form, operationDescription: e.target.value })}
                placeholder="Optional details"
                className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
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
            <span className="font-bold text-slate-800">Operation Details — {viewItem.operationId}</span>
            <button type="button" onClick={() => setViewItem(null)} className="text-slate-500 hover:text-slate-800"><X className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div><span className="text-slate-500">Code:</span> <strong>{viewItem.operationCode}</strong></div>
            <div><span className="text-slate-500">Name:</span> <strong>{viewItem.operationName}</strong></div>
            <div><span className="text-slate-500">Category:</span> <strong>{viewItem.operationCategory}</strong></div>
            <div><span className="text-slate-500">Machine:</span> <strong>{viewItem.defaultMachineType || '-'}</strong></div>
            <div><span className="text-slate-500">Status:</span> <strong>{viewItem.status}</strong></div>
            <div><span className="text-slate-500">Created:</span> {new Date(viewItem.createdAt).toLocaleDateString()}</div>
            <div><span className="text-slate-500">Updated:</span> {new Date(viewItem.updatedAt).toLocaleDateString()}</div>
            <div className="col-span-2 sm:col-span-4"><span className="text-slate-500">Description:</span> {viewItem.operationDescription || '-'}</div>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select value={catFilter} onChange={(e) => { setCatFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
              <option value="ALL">All Categories</option>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
              <option value="ALL">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name or code..." className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2.5 cursor-pointer" onClick={() => toggleSort('operationId')}>Operation ID</th>
                <th className="px-3 py-2.5 cursor-pointer" onClick={() => toggleSort('operationCode')}>Code</th>
                <th className="px-3 py-2.5 cursor-pointer" onClick={() => toggleSort('operationName')}>Operation Name</th>
                <th className="px-3 py-2.5 cursor-pointer" onClick={() => toggleSort('operationCategory')}>Category</th>
                <th className="px-3 py-2.5">Default Machine</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="px-3 py-6 text-center text-slate-400">Loading operations...</td></tr>
              ) : paged.length === 0 ? (
                <tr><td colSpan={7} className="px-3 py-6 text-center text-slate-400">No operations found. Click "Add Operation" to create one.</td></tr>
              ) : paged.map((item) => (
                <tr key={item._id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono text-slate-600">{item.operationId}</td>
                  <td className="px-3 py-2 font-semibold text-indigo-700">{item.operationCode}</td>
                  <td className="px-3 py-2 font-medium text-slate-800">{item.operationName}</td>
                  <td className="px-3 py-2">{item.operationCategory}</td>
                  <td className="px-3 py-2 text-slate-600">{item.defaultMachineType || '-'}</td>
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
