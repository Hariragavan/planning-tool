import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { Plus, Pencil, Trash2, Download, Search, Check, X, Power } from 'lucide-react';
import { api } from '../api/client';

export default function ThreadConsumptionSection({ onToast }) {
  const [view, setView] = useState('standards'); // 'standards' | 'style' | 'requirements'
  const [standards, setStandards] = useState([]);
  const [styleRows, setStyleRows] = useState([]);
  const [reqRows, setReqRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [stds, styles, reqs] = await Promise.all([
        api.getThreadStandards(),
        api.getStyleThreadConsumptions(),
        api.getThreadRequirements()
      ]);
      setStandards(Array.isArray(stds) ? stds : []);
      setStyleRows(Array.isArray(styles) ? styles : []);
      setReqRows(Array.isArray(reqs?.rows) ? reqs.rows : []);
    } catch (err) {
      onToast?.(err.message || 'Failed to load Thread Consumption data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Masters — Thread Consumption</h1>
          <p className="text-sm text-slate-500">
            Configure stitch & machine standards, calculate style-wise consumption, and view live Line Planning thread requirements.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'standards', label: 'Standard Master' },
            { id: 'style', label: 'Style-wise Consumption' },
            { id: 'requirements', label: 'Planning Requirements & Reports' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setView(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                view === t.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {view === 'standards' && (
        <StandardMasterView standards={standards} setStandards={setStandards} loading={loading} onToast={onToast} />
      )}
      {view === 'style' && (
        <StyleConsumptionView standards={standards} styleRows={styleRows} setStyleRows={setStyleRows} loading={loading} onToast={onToast} onRefreshReq={loadAll} />
      )}
      {view === 'requirements' && (
        <RequirementsView reqRows={reqRows} loading={loading} onRefresh={loadAll} />
      )}
    </div>
  );
}

function StandardMasterView({ standards, setStandards, loading, onToast }) {
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({
    stitchType: '',
    machineType: '',
    spi: 12,
    needleRatio: 1.5,
    bobbinRatio: 1.2,
    looperRatio: 0,
    wastagePct: 5,
    unit: 'meters'
  });

  const reset = () => {
    setEditingId(null);
    setForm({ stitchType: '', machineType: '', spi: 12, needleRatio: 1.5, bobbinRatio: 1.2, looperRatio: 0, wastagePct: 5, unit: 'meters' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingId) {
        const updated = await api.updateThreadStandard(editingId, form);
        setStandards((prev) => prev.map((s) => (s._id === editingId ? updated : s)));
        onToast?.('Standard updated', 'success');
      } else {
        const created = await api.createThreadStandard(form);
        setStandards((prev) => [...prev, created]);
        onToast?.('Standard added', 'success');
      }
      reset();
    } catch (err) {
      onToast?.(err.message || 'Failed to save standard', 'error');
    }
  };

  const handleToggle = async (id) => {
    try {
      const updated = await api.toggleThreadStandard(id);
      setStandards((prev) => prev.map((s) => (s._id === id ? updated : s)));
    } catch (err) {
      onToast?.(err.message || 'Failed to toggle status', 'error');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return standards;
    return standards.filter((s) => s.stitchType.toLowerCase().includes(q) || s.machineType.toLowerCase().includes(q));
  }, [standards, search]);

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="text-sm font-semibold text-slate-800 mb-3">{editingId ? 'Edit Thread Standard' : 'Add Thread Standard'}</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Stitch Type</label>
            <input type="text" required value={form.stitchType} onChange={(e) => setForm({ ...form, stitchType: e.target.value })} placeholder="SNLS / Overlock" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Machine Type</label>
            <input type="text" required value={form.machineType} onChange={(e) => setForm({ ...form, machineType: e.target.value })} placeholder="Single Needle" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">SPI</label>
            <input type="number" min="1" required value={form.spi} onChange={(e) => setForm({ ...form, spi: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Needle Ratio</label>
            <input type="number" step="0.01" min="0" value={form.needleRatio} onChange={(e) => setForm({ ...form, needleRatio: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Bobbin Ratio</label>
            <input type="number" step="0.01" min="0" value={form.bobbinRatio} onChange={(e) => setForm({ ...form, bobbinRatio: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Looper Ratio</label>
            <input type="number" step="0.01" min="0" value={form.looperRatio} onChange={(e) => setForm({ ...form, looperRatio: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Wastage %</label>
            <input type="number" step="0.1" min="0" max="100" value={form.wastagePct} onChange={(e) => setForm({ ...form, wastagePct: e.target.value })} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          </div>
          <div className="flex gap-1.5">
            <button type="submit" className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">
              {editingId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {editingId ? 'Update' : 'Add'}
            </button>
            {editingId && (
              <button type="button" onClick={reset} className="px-2.5 py-1.5 text-xs bg-slate-100 rounded-lg">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex justify-between items-center">
          <span className="text-xs font-semibold text-slate-700">Standards ({filtered.length})</span>
          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search stitch or machine..." className="w-full pl-8 pr-2.5 py-1 text-xs border border-slate-300 rounded-lg" />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2">Stitch Type</th>
                <th className="px-3 py-2">Machine Type</th>
                <th className="px-3 py-2">SPI</th>
                <th className="px-3 py-2">Needle</th>
                <th className="px-3 py-2">Bobbin</th>
                <th className="px-3 py-2">Looper</th>
                <th className="px-3 py-2">Wastage %</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={9} className="px-3 py-6 text-center text-slate-400">Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={9} className="px-3 py-6 text-center text-slate-400">No standards configured yet.</td></tr>
              ) : filtered.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-medium text-slate-800">{s.stitchType}</td>
                  <td className="px-3 py-2">{s.machineType}</td>
                  <td className="px-3 py-2">{s.spi}</td>
                  <td className="px-3 py-2">{s.needleRatio}</td>
                  <td className="px-3 py-2">{s.bobbinRatio}</td>
                  <td className="px-3 py-2">{s.looperRatio}</td>
                  <td className="px-3 py-2">{s.wastagePct}%</td>
                  <td className="px-3 py-2">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${s.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {s.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-right space-x-1">
                    <button type="button" onClick={() => { setEditingId(s._id); setForm(s); }} className="p-1 text-indigo-600 hover:bg-indigo-50 rounded"><Pencil className="w-3.5 h-3.5 inline" /></button>
                    <button type="button" onClick={() => handleToggle(s._id)} className="p-1 text-slate-600 hover:bg-slate-100 rounded" title="Activate/Deactivate"><Power className="w-3.5 h-3.5 inline" /></button>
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

function StyleConsumptionView({ standards, styleRows, setStyleRows, loading, onToast, onRefreshReq }) {
  const [form, setForm] = useState({
    styleNumber: '',
    operationNumber: '',
    operationName: '',
    machineType: '',
    stitchType: '',
    seamLengthCm: 30,
    spi: 12,
    needleRatio: 1.5,
    bobbinRatio: 1.2,
    looperRatio: 0,
    wastagePct: 5,
    threadType: 'All',
    approvedConsumption: ''
  });
  const [search, setSearch] = useState('');

  const activeStandards = useMemo(() => standards.filter((s) => s.isActive), [standards]);

  const handleSelectStandard = (stdId) => {
    const std = activeStandards.find((s) => s._id === stdId);
    if (!std) return;
    setForm((prev) => ({
      ...prev,
      stitchType: std.stitchType,
      machineType: std.machineType,
      spi: std.spi,
      needleRatio: std.needleRatio,
      bobbinRatio: std.bobbinRatio,
      looperRatio: std.looperRatio,
      wastagePct: std.wastagePct
    }));
  };

  // Formula: Inches = cm / 2.54; Stitches = Inches * SPI; Thread = Stitches * Ratio; Total = Thread * (1 + Wastage/100)
  const inches = (Number(form.seamLengthCm) || 0) / 2.54;
  const stitches = inches * (Number(form.spi) || 0);
  const wFactor = 1 + (Number(form.wastagePct) || 0) / 100;
  const needleCons = Number(((stitches * (Number(form.needleRatio) || 0) * wFactor) / 100).toFixed(4));
  const bobbinCons = Number(((stitches * (Number(form.bobbinRatio) || 0) * wFactor) / 100).toFixed(4));
  const looperCons = Number(((stitches * (Number(form.looperRatio) || 0) * wFactor) / 100).toFixed(4));
  const calcTotal = Number((needleCons + bobbinCons + looperCons).toFixed(4));

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const created = await api.createStyleThreadConsumption({
        ...form,
        needleConsumption: needleCons,
        bobbinConsumption: bobbinCons,
        looperConsumption: looperCons,
        calculatedConsumption: calcTotal,
        approvedConsumption: form.approvedConsumption !== '' ? Number(form.approvedConsumption) : calcTotal
      });
      setStyleRows((prev) => [...prev, created]);
      onToast?.('Style thread consumption saved', 'success');
      onRefreshReq?.();
    } catch (err) {
      onToast?.(err.message || 'Failed to save', 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteStyleThreadConsumption(id);
      setStyleRows((prev) => prev.filter((r) => r._id !== id));
      onRefreshReq?.();
    } catch (err) {
      onToast?.(err.message || 'Failed to delete', 'error');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return styleRows;
    return styleRows.filter((r) => r.styleNumber.toLowerCase().includes(q) || r.operationName.toLowerCase().includes(q));
  }, [styleRows, search]);

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(filtered.map((r) => ({
      Style: r.styleNumber,
      'Op No': r.operationNumber,
      Operation: r.operationName,
      Machine: r.machineType,
      Stitch: r.stitchType,
      'Seam (cm)': r.seamLengthCm,
      SPI: r.spi,
      Needle: r.needleConsumption,
      Bobbin: r.bobbinConsumption,
      Looper: r.looperConsumption,
      Calculated: r.calculatedConsumption,
      Approved: r.approvedConsumption
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'StyleThreadConsumption');
    XLSX.writeFile(wb, 'style-thread-consumption.xlsx');
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-slate-800">Calculate & Save Style-wise Consumption</span>
          <select onChange={(e) => handleSelectStandard(e.target.value)} defaultValue="" className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
            <option value="">-- Suggest from Standard Master --</option>
            {activeStandards.map((s) => (
              <option key={s._id} value={s._id}>{s.stitchType} | {s.machineType} | SPI {s.spi}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          <input type="text" required placeholder="Style Number" value={form.styleNumber} onChange={(e) => setForm({ ...form, styleNumber: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <input type="text" required placeholder="Op No." value={form.operationNumber} onChange={(e) => setForm({ ...form, operationNumber: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <input type="text" required placeholder="Operation Name" value={form.operationName} onChange={(e) => setForm({ ...form, operationName: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <input type="text" required placeholder="Machine Type" value={form.machineType} onChange={(e) => setForm({ ...form, machineType: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <input type="text" required placeholder="Stitch Type" value={form.stitchType} onChange={(e) => setForm({ ...form, stitchType: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <input type="number" step="0.1" min="0.1" required placeholder="Seam (cm)" value={form.seamLengthCm} onChange={(e) => setForm({ ...form, seamLengthCm: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <input type="number" min="1" required placeholder="SPI" value={form.spi} onChange={(e) => setForm({ ...form, spi: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <input type="number" step="0.01" min="0" placeholder="Needle Ratio" value={form.needleRatio} onChange={(e) => setForm({ ...form, needleRatio: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <input type="number" step="0.01" min="0" placeholder="Bobbin Ratio" value={form.bobbinRatio} onChange={(e) => setForm({ ...form, bobbinRatio: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <input type="number" step="0.01" min="0" placeholder="Looper Ratio" value={form.looperRatio} onChange={(e) => setForm({ ...form, looperRatio: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <input type="number" step="0.1" min="0" placeholder="Wastage %" value={form.wastagePct} onChange={(e) => setForm({ ...form, wastagePct: e.target.value })} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
          <input type="number" step="0.0001" min="0" placeholder={`Approved (${calcTotal})`} value={form.approvedConsumption} onChange={(e) => setForm({ ...form, approvedConsumption: e.target.value })} className="px-2.5 py-1.5 text-xs border border-emerald-300 rounded-lg bg-emerald-50" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg">
          <div>
            Inches: <strong>{inches.toFixed(2)}</strong> | Stitches: <strong>{stitches.toFixed(1)}</strong> | Needle: <strong>{needleCons}m</strong> | Bobbin: <strong>{bobbinCons}m</strong> | Looper: <strong>{looperCons}m</strong> | Calculated Total: <strong className="text-indigo-700">{calcTotal}m</strong>
          </div>
          <button type="submit" className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">
            Save Consumption
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
          <span className="text-xs font-semibold text-slate-700">Style-wise Records ({filtered.length})</span>
          <div className="flex items-center gap-2">
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search style or operation..." className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg" />
            <button type="button" onClick={exportExcel} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50">
              <Download className="w-3.5 h-3.5" /> Export
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2">Style</th>
                <th className="px-3 py-2">Op</th>
                <th className="px-3 py-2">Machine / Stitch</th>
                <th className="px-3 py-2">Seam (cm)</th>
                <th className="px-3 py-2">Needle</th>
                <th className="px-3 py-2">Bobbin</th>
                <th className="px-3 py-2">Looper</th>
                <th className="px-3 py-2">Calculated</th>
                <th className="px-3 py-2">Approved</th>
                <th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={10} className="px-3 py-6 text-center text-slate-400">Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={10} className="px-3 py-6 text-center text-slate-400">No style consumption records yet.</td></tr>
              ) : filtered.map((r) => (
                <tr key={r._id} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-medium text-slate-800">{r.styleNumber}</td>
                  <td className="px-3 py-2">{r.operationNumber} - {r.operationName}</td>
                  <td className="px-3 py-2">{r.machineType} / {r.stitchType}</td>
                  <td className="px-3 py-2">{r.seamLengthCm}</td>
                  <td className="px-3 py-2">{r.needleConsumption}</td>
                  <td className="px-3 py-2">{r.bobbinConsumption}</td>
                  <td className="px-3 py-2">{r.looperConsumption}</td>
                  <td className="px-3 py-2">{r.calculatedConsumption}</td>
                  <td className="px-3 py-2 font-semibold text-emerald-700">{r.approvedConsumption}</td>
                  <td className="px-3 py-2 text-right">
                    <button type="button" onClick={() => handleDelete(r._id)} className="p-1 text-red-600 hover:bg-red-50 rounded"><Trash2 className="w-3.5 h-3.5 inline" /></button>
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

function RequirementsView({ reqRows, loading, onRefresh }) {
  const [search, setSearch] = useState('');
  const [lineFilter, setLineFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reqRows.filter((r) => {
      if (lineFilter !== 'ALL' && String(r.lineId) !== lineFilter) return false;
      if (!q) return true;
      return r.styleNumber.toLowerCase().includes(q) || r.ocNo.toLowerCase().includes(q);
    });
  }, [reqRows, search, lineFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(filtered);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ThreadRequirements');
    XLSX.writeFile(wb, 'line-planning-thread-requirements.xlsx');
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
      <div className="p-3 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
        <span className="text-xs font-semibold text-slate-700">Line Planning Thread Requirements ({filtered.length})</span>
        <div className="flex flex-wrap items-center gap-2">
          <select value={lineFilter} onChange={(e) => { setLineFilter(e.target.value); setPage(1); }} className="px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white">
            <option value="ALL">All Lines</option>
            {Array.from(new Set(reqRows.map((r) => String(r.lineId)))).map((lid) => (
              <option key={lid} value={lid}>Line {lid}</option>
            ))}
          </select>
          <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search style or OC..." className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg" />
          <button type="button" onClick={onRefresh} className="px-2.5 py-1 text-xs font-medium bg-slate-100 rounded-lg hover:bg-slate-200">Refresh</button>
          <button type="button" onClick={exportExcel} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-emerald-600 text-white rounded-lg hover:bg-emerald-700">
            <Download className="w-3.5 h-3.5" /> Export Excel
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 uppercase">
            <tr>
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Line</th>
              <th className="px-3 py-2">Style / OC</th>
              <th className="px-3 py-2">Planned Qty</th>
              <th className="px-3 py-2">Approved / Garment</th>
              <th className="px-3 py-2">Daily Req (m)</th>
              <th className="px-3 py-2">Total Req (m)</th>
              <th className="px-3 py-2">Needle / Bobbin / Looper</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={8} className="px-3 py-6 text-center text-slate-400">Loading...</td></tr>
            ) : paged.length === 0 ? (
              <tr><td colSpan={8} className="px-3 py-6 text-center text-slate-400">No planned schedules found.</td></tr>
            ) : paged.map((r, i) => (
              <tr key={`${r.ocNo}-${r.lineId}-${i}`} className="hover:bg-slate-50">
                <td className="px-3 py-2">{r.date || '-'}</td>
                <td className="px-3 py-2 font-medium">Line {r.lineId}</td>
                <td className="px-3 py-2 font-medium text-slate-800">{r.styleNumber}</td>
                <td className="px-3 py-2">{r.plannedQty}</td>
                <td className="px-3 py-2">{r.approvedPerGarment}</td>
                <td className="px-3 py-2 text-indigo-700 font-semibold">{r.dailyRequirement}</td>
                <td className="px-3 py-2 text-emerald-700 font-semibold">{r.totalRequirement}</td>
                <td className="px-3 py-2 text-slate-600">{r.needleRequirement} / {r.bobbinRequirement} / {r.looperRequirement}</td>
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
  );
}
