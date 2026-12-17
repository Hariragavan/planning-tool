import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Power, Search, Check, X, Shirt } from 'lucide-react';
import { api } from '../api/client';

const CATEGORIES = ['Kids', 'Men', 'Women'];
const DIFFICULTIES = ['Normal', 'Medium', 'Hard'];

export default function StyleMasterSection({ onToast }) {
  const [items, setItems] = useState([]);
  const [obs, setObs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    styleName: '',
    styleCode: '',
    styleDescription: '',
    productType: '',
    category: 'Men',
    difficultyLevel: 'Normal',
    referenceObId: '',
    referenceObNumber: ''
  });

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [diffFilter, setDiffFilter] = useState('ALL');

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [styles, bulletins] = await Promise.all([
          api.getStyleMaster(),
          api.getOperationBulletins()
        ]);
        setItems(Array.isArray(styles) ? styles : []);
        setObs(Array.isArray(bulletins) ? bulletins.filter((o) => o.status === 'Approved') : []);
      } catch (err) {
        onToast?.(err.message || 'Failed to load Style Master', 'error');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => {
      if (catFilter !== 'ALL' && i.category !== catFilter) return false;
      if (diffFilter !== 'ALL' && i.difficultyLevel !== diffFilter) return false;
      if (!q) return true;
      return i.styleName?.toLowerCase().includes(q) || i.styleCode?.toLowerCase().includes(q);
    });
  }, [items, search, catFilter, diffFilter]);

  const resetForm = () => {
    setEditingId(null);
    setShowForm(false);
    setForm({ styleName: '', styleCode: '', styleDescription: '', productType: '', category: 'Men', difficultyLevel: 'Normal', referenceObId: '', referenceObNumber: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        const updated = await api.updateStyleMaster(editingId, form);
        setItems((p) => p.map((i) => (i._id === editingId ? updated : i)));
        onToast?.('Style updated', 'success');
      } else {
        const created = await api.createStyleMaster(form);
        setItems((p) => [created, ...p]);
        onToast?.('Style created', 'success');
      }
      resetForm();
    } catch (err) {
      onToast?.(err.message || 'Failed to save style', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (id) => {
    try {
      const updated = await api.toggleStyleMasterStatus(id);
      setItems((p) => p.map((i) => (i._id === id ? updated : i)));
    } catch (err) {
      onToast?.(err.message || 'Failed to toggle status', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Shirt className="w-5 h-5 text-indigo-600" />
            Masters — Style Master
          </h1>
          <p className="text-sm text-slate-500">Manage garment styles by Category (Kids / Men / Women) and Difficulty (Normal / Medium / Hard).</p>
        </div>
        <button type="button" onClick={() => { resetForm(); setShowForm(true); }} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">
          <Plus className="w-4 h-4" /> Add Style
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <div className="text-sm font-semibold text-slate-800">{editingId ? 'Edit Style' : 'Add Style'}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input type="text" required placeholder="Style Name *" value={form.styleName} onChange={(e) => setForm({ ...form, styleName: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            <input type="text" required placeholder="Style Code *" value={form.styleCode} onChange={(e) => setForm({ ...form, styleCode: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={form.difficultyLevel} onChange={(e) => setForm({ ...form, difficultyLevel: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
              {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input type="text" placeholder="Product Type" value={form.productType} onChange={(e) => setForm({ ...form, productType: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            <input type="text" placeholder="Description" value={form.styleDescription} onChange={(e) => setForm({ ...form, styleDescription: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            <select
              value={form.referenceObId}
              onChange={(e) => {
                const ob = obs.find((o) => o._id === e.target.value);
                setForm({ ...form, referenceObId: e.target.value, referenceObNumber: ob?.obNumber || '' });
              }}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="">-- Reference Approved OB --</option>
              {obs.map((o) => <option key={o._id} value={o._id}>{o.obNumber} ({o.styleNumber})</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1 px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg">
              <Check className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save'}
            </button>
            <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-slate-100 rounded-lg">
              <X className="w-3.5 h-3.5" /> Cancel
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
          <div className="flex gap-2">
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
              <option value="ALL">All Categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={diffFilter} onChange={(e) => setDiffFilter(e.target.value)} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
              <option value="ALL">All Difficulties</option>
              {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search style name or code..." className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2.5">Style ID</th>
                <th className="px-3 py-2.5">Style Name</th>
                <th className="px-3 py-2.5">Code</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Difficulty</th>
                <th className="px-3 py-2.5">Reference OB</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={8} className="px-3 py-6 text-center text-slate-400">Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="px-3 py-6 text-center text-slate-400">No styles configured yet.</td></tr>
              ) : filtered.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-mono text-slate-600">{s.styleId}</td>
                  <td className="px-3 py-2 font-medium text-slate-800">{s.styleName}</td>
                  <td className="px-3 py-2">{s.styleCode}</td>
                  <td className="px-3 py-2">{s.category}</td>
                  <td className="px-3 py-2">{s.difficultyLevel}</td>
                  <td className="px-3 py-2 text-indigo-700 font-medium">{s.referenceObNumber || '-'}</td>
                  <td className="px-3 py-2">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${s.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>{s.status}</span>
                  </td>
                  <td className="px-3 py-2 text-right space-x-1">
                    <button type="button" onClick={() => { setEditingId(s._id); setForm(s); setShowForm(true); }} className="p-1 text-indigo-600 hover:bg-indigo-50 rounded"><Pencil className="w-3.5 h-3.5 inline" /></button>
                    <button type="button" onClick={() => handleToggle(s._id)} className="p-1 text-slate-600 hover:bg-slate-100 rounded"><Power className="w-3.5 h-3.5 inline" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
