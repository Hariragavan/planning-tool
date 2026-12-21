import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Save, Search, Trash2, X } from 'lucide-react';
import { api } from '../api/client';

const EMPTY_ROW = { operationRef: '', operationId: '', operationName: '', machineRef: '', machineName: '', kidsSam: '', womensSam: '', mensSam: '' };

function total(rows, field) {
  return (rows || []).reduce((sum, row) => sum + (Number(row[field]) || 0), 0);
}

function operationOption(operation) {
  return `${operation.operationName} — ${operation.defaultMachineType || 'No machine'} [${operation.operationCode}]`;
}

export default function SmvMasterSection({ onToast }) {
  const [items, setItems] = useState([]);
  const [operations, setOperations] = useState([]);
  const [machines, setMachines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [search, setSearch] = useState('');
  const [newTypeOpen, setNewTypeOpen] = useState(false);
  const [typeName, setTypeName] = useState('');
  const [rowOpen, setRowOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState(-1);
  const [operationQuery, setOperationQuery] = useState('');
  const [rowForm, setRowForm] = useState(EMPTY_ROW);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [smvRows, operationRows, machineRows] = await Promise.all([
        api.getSmvMaster(), api.getOperationMaster(), api.getMachineMaster()
      ]);
      setItems(Array.isArray(smvRows) ? smvRows : []);
      setOperations(Array.isArray(operationRows) ? operationRows.filter((item) => item.status === 'Active') : []);
      setMachines(Array.isArray(machineRows) ? machineRows.filter((item) => item.status === 'Active') : []);
    } catch (err) {
      onToast?.(err.message || 'Unable to load SMV master', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) => item.smvType.toLowerCase().includes(query));
  }, [items, search]);
  const selected = items.find((item) => item._id === selectedId);

  const resetRow = () => {
    setRowOpen(false);
    setEditingIndex(-1);
    setOperationQuery('');
    setRowForm(EMPTY_ROW);
  };

  const handleCreateType = async (event) => {
    event.preventDefault();
    const name = typeName.trim();
    if (!name) return;
    setSaving(true);
    try {
      const created = await api.createSmvMaster({ smvType: name, rows: [] });
      setItems((current) => [...current, created]);
      setSelectedId(created._id);
      setTypeName('');
      setNewTypeOpen(false);
      onToast?.('SMV type created', 'success');
    } catch (err) {
      onToast?.(err.message || 'Unable to create SMV type', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteType = async (item) => {
    if (!window.confirm(`Delete ${item.smvType} and its operation SAM rows?`)) return;
    try {
      await api.deleteSmvMaster(item._id);
      setItems((current) => current.filter((entry) => entry._id !== item._id));
      if (selectedId === item._id) setSelectedId('');
      onToast?.('SMV type deleted', 'success');
    } catch (err) {
      onToast?.(err.message || 'Unable to delete SMV type', 'error');
    }
  };

  const handleOperationChange = (value) => {
    setOperationQuery(value);
    const operation = operations.find((item) => operationOption(item) === value);
    if (!operation) {
      setRowForm((current) => ({ ...current, operationRef: '', operationId: '', operationName: '', machineRef: '', machineName: '' }));
      return;
    }
    const machine = machines.find((item) => item._id === operation.machineRef || item.machineName === operation.defaultMachineType);
    setRowForm((current) => ({
      ...current,
      operationRef: operation._id,
      operationId: operation.operationId,
      operationName: operation.operationName,
      machineRef: machine?._id || '',
      machineName: machine?.machineName || operation.defaultMachineType || ''
    }));
  };

  const startAddRow = () => {
    setEditingIndex(-1);
    setRowForm(EMPTY_ROW);
    setOperationQuery('');
    setRowOpen(true);
  };

  const startEditRow = (index) => {
    const row = selected.rows[index];
    const operation = operations.find((item) => item._id === row.operationRef || item.operationId === row.operationId);
    setEditingIndex(index);
    setRowForm({ ...row, machineRef: row.machineRef || '' });
    setOperationQuery(operation ? operationOption(operation) : row.operationName);
    setRowOpen(true);
  };

  const saveRows = async (rows) => {
    setSaving(true);
    try {
      const updated = await api.updateSmvMaster(selected._id, { rows });
      setItems((current) => current.map((item) => item._id === updated._id ? updated : item));
      onToast?.('SMV rows saved', 'success');
      return true;
    } catch (err) {
      onToast?.(err.message || 'Unable to save SMV rows', 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRow = async (event) => {
    event.preventDefault();
    if (!rowForm.operationRef || !rowForm.machineName) {
      onToast?.('Select an operation and machine', 'error');
      return;
    }
    const row = {
      ...rowForm,
      kidsSam: Number(rowForm.kidsSam) || 0,
      womensSam: Number(rowForm.womensSam) || 0,
      mensSam: Number(rowForm.mensSam) || 0
    };
    if (row.kidsSam + row.womensSam + row.mensSam <= 0) {
      onToast?.('Enter a SAM value for at least one category', 'error');
      return;
    }
    const rows = [...(selected.rows || [])];
    if (editingIndex >= 0) rows[editingIndex] = row;
    else rows.push(row);
    if (await saveRows(rows)) resetRow();
  };

  const handleDeleteRow = async (index) => {
    const rows = selected.rows.filter((_, rowIndex) => rowIndex !== index);
    await saveRows(rows);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Style SAM library</h2>
          <p className="mt-1 text-xs text-slate-500">Create a style type, then add operation-level SAM values for Kids, Womens, and Mens.</p>
        </div>
        <button type="button" onClick={() => setNewTypeOpen((open) => !open)} className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800">
          <Plus className="h-4 w-4" />Add SMV type
        </button>
      </div>

      {newTypeOpen && (
        <form onSubmit={handleCreateType} className="flex flex-wrap items-end gap-2 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
          <label className="min-w-64 flex-1 text-xs font-semibold text-slate-700">Type of SMV
            <input autoFocus required value={typeName} onChange={(event) => setTypeName(event.target.value)} placeholder="e.g. Basic Style SMV" className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
          </label>
          <button disabled={saving} className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Create type'}</button>
          <button type="button" onClick={() => { setNewTypeOpen(false); setTypeName(''); }} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-600">Cancel</button>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-3">
          <span className="text-xs font-bold text-slate-800">SMV types ({filteredItems.length})</span>
          <label className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search SMV type..." className="w-full rounded-lg border border-slate-300 py-2 pl-8 pr-3 text-xs" />
          </label>
        </div>
        <div className="divide-y divide-slate-100">
          {loading ? <p className="p-5 text-center text-xs text-slate-400">Loading SMV types…</p> : filteredItems.length === 0 ? <p className="p-5 text-center text-xs text-slate-400">No SMV types yet. Add one to start the operation table.</p> : filteredItems.map((item, index) => {
            const expanded = selectedId === item._id;
            return (
              <article key={item._id}>
                <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600">{index + 1}</span>
                  <button type="button" onClick={() => { setSelectedId(expanded ? '' : item._id); resetRow(); }} className="min-w-40 flex-1 text-left text-sm font-bold text-slate-900 hover:text-indigo-700">{item.smvType}</button>
                  <div className="grid min-w-[250px] flex-1 grid-cols-3 gap-2">
                    <TotalBox label="Kids SAM" value={total(item.rows, 'kidsSam')} />
                    <TotalBox label="Womens SAM" value={total(item.rows, 'womensSam')} />
                    <TotalBox label="Mens SAM" value={total(item.rows, 'mensSam')} />
                  </div>
                  <button type="button" onClick={() => handleDeleteType(item)} title="Delete SMV type" className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                  <button type="button" onClick={() => { setSelectedId(expanded ? '' : item._id); resetRow(); }} aria-label={expanded ? 'Collapse SMV type' : 'Expand SMV type'} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">{expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</button>
                </div>
                {expanded && (
                  <div className="space-y-3 border-t border-slate-200 bg-slate-50/60 p-3 sm:p-4">
                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                      <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                        <thead className="bg-slate-100 text-[10px] font-bold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-2.5">S.No</th><th className="px-3 py-2.5">Operation</th><th className="px-3 py-2.5">Machine</th><th className="px-3 py-2.5 text-right">Kids SAM</th><th className="px-3 py-2.5 text-right">Womens SAM</th><th className="px-3 py-2.5 text-right">Mens SAM</th><th className="px-3 py-2.5 text-right">Action</th></tr></thead>
                        <tbody className="divide-y divide-slate-100">
                          {(item.rows || []).length === 0 ? <tr><td colSpan={7} className="px-3 py-8 text-center text-slate-400">No operations added to this type yet.</td></tr> : item.rows.map((row, rowIndex) => (
                            <tr key={row._id || `${row.operationId}-${rowIndex}`} className="hover:bg-slate-50"><td className="px-3 py-2.5 text-slate-500">{rowIndex + 1}</td><td className="px-3 py-2.5 font-semibold text-slate-800">{row.operationName}</td><td className="px-3 py-2.5 text-slate-600">{row.machineName}</td><td className="px-3 py-2.5 text-right tabular-nums">{Number(row.kidsSam || 0).toFixed(2)}</td><td className="px-3 py-2.5 text-right tabular-nums">{Number(row.womensSam || 0).toFixed(2)}</td><td className="px-3 py-2.5 text-right tabular-nums">{Number(row.mensSam || 0).toFixed(2)}</td><td className="px-3 py-2.5 text-right"><button type="button" onClick={() => startEditRow(rowIndex)} className="mr-1 rounded px-2 py-1 text-indigo-700 hover:bg-indigo-50">Edit</button><button type="button" onClick={() => handleDeleteRow(rowIndex)} className="rounded px-2 py-1 text-rose-600 hover:bg-rose-50">Delete</button></td></tr>
                          ))}</tbody>
                        <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-800"><tr><td colSpan={3} className="px-3 py-2.5">Total SAM</td><td className="px-3 py-2.5 text-right tabular-nums">{total(item.rows, 'kidsSam').toFixed(2)}</td><td className="px-3 py-2.5 text-right tabular-nums">{total(item.rows, 'womensSam').toFixed(2)}</td><td className="px-3 py-2.5 text-right tabular-nums">{total(item.rows, 'mensSam').toFixed(2)}</td><td /></tr></tfoot>
                      </table>
                    </div>

                    {rowOpen && (
                      <form onSubmit={handleSaveRow} className="grid gap-3 rounded-xl border border-indigo-100 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
                        <div className="lg:col-span-2"><label className="block text-[11px] font-semibold text-slate-600">Operation</label><input required list="smv-operations" value={operationQuery} onChange={(event) => handleOperationChange(event.target.value)} placeholder="Search operation..." className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" /><datalist id="smv-operations">{operations.map((operation) => <option key={operation._id} value={operationOption(operation)} />)}</datalist></div>
                        <div className="lg:col-span-2"><label className="block text-[11px] font-semibold text-slate-600">Machine</label><input required list="smv-machines" value={rowForm.machineName} onChange={(event) => { const value = event.target.value; const machine = machines.find((entry) => entry.machineName.toLowerCase() === value.trim().toLowerCase()); setRowForm((current) => ({ ...current, machineName: value, machineRef: machine?._id || '' })); }} placeholder="Select or search machine..." className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" /><datalist id="smv-machines">{machines.map((machine) => <option key={machine._id} value={machine.machineName} />)}</datalist></div>
                        <NumberField label="Kids SAM" value={rowForm.kidsSam} onChange={(value) => setRowForm((current) => ({ ...current, kidsSam: value }))} />
                        <NumberField label="Womens SAM" value={rowForm.womensSam} onChange={(value) => setRowForm((current) => ({ ...current, womensSam: value }))} />
                        <NumberField label="Mens SAM" value={rowForm.mensSam} onChange={(value) => setRowForm((current) => ({ ...current, mensSam: value }))} />
                        <div className="flex gap-2 lg:col-span-6"><button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><Save className="h-3.5 w-3.5" />{saving ? 'Saving…' : editingIndex >= 0 ? 'Save row' : 'Add row'}</button><button type="button" onClick={resetRow} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600"><X className="h-3.5 w-3.5" />Cancel</button></div>
                      </form>
                    )}
                    {!rowOpen && <button type="button" onClick={startAddRow} className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"><Plus className="h-3.5 w-3.5" />Add row</button>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TotalBox({ label, value }) {
  return <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2"><div className="text-[9px] font-bold uppercase tracking-wide text-slate-500">{label}</div><div className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">{Number(value || 0).toFixed(2)}</div></div>;
}

function NumberField({ label, value, onChange }) {
  return <label className="block text-[11px] font-semibold text-slate-600">{label}<input type="number" min="0" step="0.01" value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" /></label>;
}
