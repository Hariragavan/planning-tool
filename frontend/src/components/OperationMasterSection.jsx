import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Settings2, Trash2, X } from 'lucide-react';
import { api } from '../api/client';

export default function OperationMasterSection({ onToast }) {
  const [operations, setOperations] = useState([]);
  const [machines, setMachines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [machinePanelOpen, setMachinePanelOpen] = useState(false);
  const [newMachineName, setNewMachineName] = useState('');
  const [form, setForm] = useState({ operationName: '', machineRef: '' });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [operationRows, machineRows] = await Promise.all([api.getOperationMaster(), api.getMachineMaster()]);
      setOperations(Array.isArray(operationRows) ? operationRows : []);
      setMachines(Array.isArray(machineRows) ? machineRows.filter((item) => item.status === 'Active') : []);
    } catch (err) {
      onToast?.(err.message || 'Unable to load operations', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return operations;
    return operations.filter((item) => item.operationName?.toLowerCase().includes(query) || item.defaultMachineType?.toLowerCase().includes(query));
  }, [operations, search]);

  const resetForm = () => {
    setEditingId('');
    setShowForm(false);
    setForm({ operationName: '', machineRef: '' });
  };

  const openAddForm = () => {
    setEditingId('');
    setForm({ operationName: '', machineRef: '' });
    setShowForm(true);
  };

  const editOperation = (operation) => {
    const machine = machines.find((item) => item._id === operation.machineRef || item.machineName === operation.defaultMachineType);
    setEditingId(operation._id);
    setForm({ operationName: operation.operationName || '', machineRef: machine?._id || '' });
    setShowForm(true);
  };

  const submitOperation = async (event) => {
    event.preventDefault();
    if (!form.operationName.trim() || !form.machineRef) {
      onToast?.('Enter an operation name and select a machine', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = { operationName: form.operationName.trim(), machineRef: form.machineRef };
      const updated = editingId ? await api.updateOperationMaster(editingId, payload) : await api.createOperationMaster(payload);
      setOperations((current) => editingId ? current.map((item) => item._id === editingId ? updated : item) : [updated, ...current]);
      onToast?.(editingId ? 'Operation updated' : 'Operation added', 'success');
      resetForm();
    } catch (err) {
      onToast?.(err.message || 'Unable to save operation', 'error');
    } finally {
      setSaving(false);
    }
  };

  const deleteOperation = async (item) => {
    if (!window.confirm(`Delete operation “${item.operationName}”?`)) return;
    try {
      await api.deleteOperationMaster(item._id);
      setOperations((current) => current.filter((operation) => operation._id !== item._id));
      onToast?.('Operation deleted', 'success');
    } catch (err) {
      onToast?.(err.message || 'Unable to delete operation', 'error');
    }
  };

  const addMachine = async (event) => {
    event.preventDefault();
    const name = newMachineName.trim();
    if (!name) return;
    setSaving(true);
    try {
      const created = await api.createMachineMaster({ machineName: name });
      setMachines((current) => [...current, created].sort((a, b) => a.machineName.localeCompare(b.machineName)));
      setForm((current) => ({ ...current, machineRef: created._id }));
      setNewMachineName('');
      onToast?.('Machine added', 'success');
    } catch (err) {
      onToast?.(err.message || 'Unable to add machine', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-lg font-bold text-slate-900">Operation Master</h2><p className="mt-1 text-xs text-slate-500">Operations keep a default machine for quick selection in SMV rows.</p></div>
        <button type="button" onClick={openAddForm} className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800"><Plus className="h-4 w-4" />Add operation</button>
      </div>

      {showForm && (
        <form onSubmit={submitOperation} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="block text-xs font-semibold text-slate-700">Operation name
            <input required autoFocus value={form.operationName} onChange={(event) => setForm((current) => ({ ...current, operationName: event.target.value }))} placeholder="e.g. Shoulder Attach" className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <div className="flex items-end gap-2">
            <label className="block min-w-0 flex-1 text-xs font-semibold text-slate-700">Machine
              <select required value={form.machineRef} onChange={(event) => setForm((current) => ({ ...current, machineRef: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="">Select machine</option>{machines.map((machine) => <option key={machine._id} value={machine._id}>{machine.machineName}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => setMachinePanelOpen(true)} className="mb-px inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"><Plus className="h-3.5 w-3.5" />New machine</button>
          </div>
          <div className="flex gap-2"><button disabled={saving} className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : editingId ? 'Save changes' : 'Add operation'}</button><button type="button" onClick={resetForm} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600">Cancel</button></div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-3"><span className="text-xs font-bold text-slate-800">Operations ({filtered.length})</span><label className="relative w-full sm:w-72"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search operation or machine..." className="w-full rounded-lg border border-slate-300 py-2 pl-8 pr-3 text-xs" /></label></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[620px] border-collapse text-left text-xs"><thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">S.No</th><th className="px-4 py-3">Date created</th><th className="px-4 py-3">Operation name</th><th className="px-4 py-3">Machine</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">
          {loading ? <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">Loading operations…</td></tr> : filtered.length === 0 ? <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-400">No operations match this search.</td></tr> : filtered.map((item, index) => <tr key={item._id} className="hover:bg-slate-50"><td className="px-4 py-3 text-slate-500">{index + 1}</td><td className="px-4 py-3 text-slate-600">{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}</td><td className="px-4 py-3 font-semibold text-slate-800">{item.operationName}</td><td className="px-4 py-3 text-slate-600">{item.defaultMachineType || '—'}</td><td className="px-4 py-3 text-right"><button type="button" onClick={() => editOperation(item)} className="mr-1 rounded-lg p-2 text-indigo-700 hover:bg-indigo-50" title="Edit operation"><Settings2 className="h-4 w-4" /></button><button type="button" onClick={() => deleteOperation(item)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50" title="Delete operation"><Trash2 className="h-4 w-4" /></button></td></tr>)}
        </tbody></table></div>
      </div>

      {machinePanelOpen && <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setMachinePanelOpen(false); }}><div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"><div className="mb-4 flex items-center justify-between"><div><h3 className="font-bold text-slate-900">Machine list</h3><p className="mt-1 text-xs text-slate-500">Add a machine type and select it for this operation.</p></div><button type="button" onClick={() => setMachinePanelOpen(false)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button></div><form onSubmit={addMachine} className="flex gap-2"><input autoFocus value={newMachineName} onChange={(event) => setNewMachineName(event.target.value)} placeholder="Machine name" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" /><button disabled={saving} className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"><Plus className="h-3.5 w-3.5" />Add</button></form><div className="mt-4 max-h-64 overflow-y-auto rounded-lg border border-slate-200"><div className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-[10px] font-bold uppercase text-slate-500">Available machines ({machines.length})</div>{machines.length ? machines.map((machine) => <button key={machine._id} type="button" onClick={() => { setForm((current) => ({ ...current, machineRef: machine._id })); setMachinePanelOpen(false); }} className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2.5 text-left text-xs text-slate-700 last:border-0 hover:bg-indigo-50"><span>{machine.machineName}</span>{form.machineRef === machine._id && <span className="font-bold text-indigo-700">Selected</span>}</button>) : <p className="p-3 text-xs text-slate-400">No machines added yet.</p>}</div></div></div>}
    </div>
  );
}
