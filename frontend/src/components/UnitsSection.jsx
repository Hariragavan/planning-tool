import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Clock3, Factory, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { api } from '../api/client';

const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const makeShift = (number) => ({
  number,
  startTime: number === 1 ? '08:30' : '',
  endTime: number === 1 ? '19:15' : '',
  breaks: []
});

const newUnit = (currentUser) => ({
  name: '',
  createdBy: currentUser?.fullName || currentUser?.username || '',
  effectiveDate: todayIso(),
  shifts: [makeShift(1)],
  zones: [{ name: '', lineNames: [] }]
});

function prettyTime(value) {
  if (!value) return '—';
  const [hour, minute] = value.split(':').map(Number);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  return `${String(hour % 12 || 12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${suffix}`;
}

function prettyDate(value) {
  if (!value) return '—';
  const [year, month, day] = value.split('-');
  return `${day}-${month}-${year}`;
}

function cloneUnit(unit) {
  return {
    name: unit.name || '',
    createdBy: unit.createdBy || '',
    effectiveDate: unit.effectiveDate || todayIso(),
    shifts: (unit.shifts || []).map((shift, index) => ({
      number: index + 1,
      startTime: shift.startTime || '',
      endTime: shift.endTime || '',
      breaks: (shift.breaks || []).map((item) => ({ ...item }))
    })),
    zones: (unit.zones || []).map((zone) => ({
      name: zone.name || '',
      lineNames: [...(zone.lineNames || [])]
    }))
  };
}

export default function UnitsSection({ onToast, currentUser }) {
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState(null);

  const loadUnits = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getUnits();
      setUnits(Array.isArray(data) ? data : []);
    } catch (err) {
      onToast?.(err.message || 'Unable to load units', 'error');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => { loadUnits(); }, [loadUnits]);

  const visibleUnits = units.filter((unit) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return unit.name?.toLowerCase().includes(query)
      || unit.createdBy?.toLowerCase().includes(query)
      || unit.zones?.some((zone) => zone.name?.toLowerCase().includes(query)
        || zone.lineNames?.some((line) => line.toLowerCase().includes(query)));
  });

  const startCreate = () => setEditor({ id: null, title: 'Add Unit', value: newUnit(currentUser) });
  const startEdit = (unit) => setEditor({ id: unit._id, title: 'Edit Unit', value: cloneUnit(unit) });
  const startAddZone = (unit) => {
    const value = cloneUnit(unit);
    value.zones.push({ name: '', lineNames: [] });
    setEditor({ id: unit._id, title: `Add Zone to ${unit.name}`, value });
  };

  const saveUnit = async (value) => {
    try {
      if (editor.id) await api.updateUnit(editor.id, value);
      else await api.createUnit(value);
      setEditor(null);
      await loadUnits();
      onToast?.(editor.id ? 'Unit updated' : 'Unit created', 'success');
    } catch (err) {
      onToast?.(err.message || 'Unable to save unit', 'error');
      throw err;
    }
  };

  const deleteUnit = async (unit) => {
    if (!window.confirm(`Delete ${unit.name} and its zones? This cannot be undone.`)) return;
    try {
      await api.deleteUnit(unit._id);
      setUnits((current) => current.filter((item) => item._id !== unit._id));
      onToast?.(`${unit.name} deleted`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Unable to delete unit', 'error');
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-indigo-700">
            <Factory className="h-4 w-4" /> Master Data
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Define Manufacturing Units</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">Configure factory units, zones, production lines, and shift timings.</p>
        </div>
        <button type="button" onClick={startCreate} className="inline-flex items-center gap-2 rounded-lg bg-indigo-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-900">
          <Plus className="h-4 w-4" /> Add Unit
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="text-sm font-semibold text-slate-700">{units.length} {units.length === 1 ? 'unit' : 'units'} configured</div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search units, zones, or lines" className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-14 text-center text-sm text-slate-500">Loading units…</div>
      ) : visibleUnits.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-14 text-center">
          <Factory className="mx-auto h-8 w-8 text-slate-300" />
          <h2 className="mt-3 text-base font-semibold text-slate-800">{search ? 'No matching units' : 'No units configured yet'}</h2>
          <p className="mt-1 text-sm text-slate-500">{search ? 'Try another unit, zone, or line name.' : 'Add your first manufacturing unit to start organizing zones and shifts.'}</p>
          {!search && <button type="button" onClick={startCreate} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-800 px-4 py-2 text-sm font-semibold text-white"><Plus className="h-4 w-4" /> Add Unit</button>}
        </div>
      ) : (
        <div className="space-y-5">
          {visibleUnits.map((unit, index) => (
            <UnitCard key={unit._id} unit={unit} unitNumber={units.indexOf(unit) + 1 || index + 1} onEdit={() => startEdit(unit)} onDelete={() => deleteUnit(unit)} onAddZone={() => startAddZone(unit)} />
          ))}
        </div>
      )}

      {editor && <UnitEditor key={`${editor.id || 'new'}-${editor.title}`} editor={editor} currentUser={currentUser} onClose={() => setEditor(null)} onSave={saveUnit} />}
    </section>
  );
}

function UnitCard({ unit, unitNumber, onEdit, onDelete, onAddZone }) {
  const shifts = unit.shifts || [];
  const zones = unit.zones || [];
  return (
    <article className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-indigo-100 bg-indigo-50/80 px-5 py-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-700">UNIT {String(unitNumber).padStart(2, '0')}</div>
          <h2 className="mt-1 text-lg font-bold text-slate-950">{unit.name}</h2>
          <div className="mt-1 text-xs text-slate-500">Created by {unit.createdBy || '—'}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SummaryPill>{zones.length} {zones.length === 1 ? 'Zone' : 'Zones'}</SummaryPill>
          <SummaryPill>{shifts.length} {shifts.length === 1 ? 'Shift' : 'Shifts'}</SummaryPill>
          <SummaryPill>Effective {prettyDate(unit.effectiveDate)}</SummaryPill>
          <button type="button" onClick={onAddZone} className="inline-flex items-center gap-1 rounded-full border border-blue-300 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"><Plus className="h-3.5 w-3.5" /> Add Zone</button>
          <button type="button" onClick={onDelete} title="Delete unit" className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-left text-xs">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
              <th className="border-b border-r border-slate-200 px-3 py-3 font-bold">Zone Name</th>
              <th className="border-b border-r border-slate-200 px-3 py-3 font-bold">Line Names</th>
              <th className="border-b border-r border-slate-200 px-3 py-3 font-bold">Shift</th>
              <th className="border-b border-r border-slate-200 px-3 py-3 font-bold">Work Start</th>
              <th className="border-b border-r border-slate-200 px-3 py-3 font-bold">Breaks</th>
              <th className="border-b border-r border-slate-200 px-3 py-3 font-bold">Work End</th>
              <th className="border-b border-slate-200 px-3 py-3 text-center font-bold">Action</th>
            </tr>
          </thead>
          <tbody>
            {zones.flatMap((zone, zoneIndex) => shifts.map((shift, shiftIndex) => (
              <tr key={`${zone.name}-${shift.number}`} className="text-slate-700 hover:bg-slate-50">
                {shiftIndex === 0 && <td rowSpan={Math.max(shifts.length, 1)} className="border-b border-r border-slate-200 px-3 py-3 font-semibold text-slate-800">{zone.name || `Zone ${zoneIndex + 1}`}</td>}
                {shiftIndex === 0 && <td rowSpan={Math.max(shifts.length, 1)} className="max-w-[300px] border-b border-r border-slate-200 px-3 py-3">{zone.lineNames?.length ? zone.lineNames.join(', ') : '—'}</td>}
                <td className="border-b border-r border-slate-200 px-3 py-3">Shift {shift.number}</td>
                <td className="border-b border-r border-slate-200 px-3 py-3">{prettyTime(shift.startTime)}</td>
                <td className="border-b border-r border-slate-200 px-3 py-2">
                  {shift.breaks?.length ? <div className="space-y-1">{shift.breaks.map((item, index) => <div key={`${item.name}-${index}`} className="whitespace-nowrap"><span className="font-semibold">{item.name}:</span> {prettyTime(item.startTime)}–{prettyTime(item.endTime)}</div>)}</div> : '—'}
                </td>
                <td className="border-b border-r border-slate-200 px-3 py-3">{prettyTime(shift.endTime)}</td>
                <td className="border-b border-slate-200 px-3 py-2 text-center">
                  {zoneIndex === 0 && shiftIndex === 0 && <button type="button" onClick={onEdit} title="Edit unit and shifts" className="rounded p-1.5 text-indigo-700 hover:bg-indigo-50"><Pencil className="h-4 w-4" /></button>}
                </td>
              </tr>
            ))) }
            {zones.length === 0 && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No zones added to this unit.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-2.5 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5" /> Shift schedules apply to all zones in this unit.</span>
        <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> Effective date: {prettyDate(unit.effectiveDate)}</span>
      </div>
    </article>
  );
}

function SummaryPill({ children }) {
  return <span className="rounded-full bg-indigo-100 px-3 py-1.5 text-[11px] font-semibold text-indigo-800">{children}</span>;
}

function UnitEditor({ editor, currentUser, onClose, onSave }) {
  const [form, setForm] = useState(() => editor.id ? cloneUnit(editor.value) : { ...newUnit(currentUser), ...editor.value });
  const [lineDrafts, setLineDrafts] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const updateField = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const setZone = (index, update) => setForm((current) => ({ ...current, zones: current.zones.map((zone, zoneIndex) => zoneIndex === index ? { ...zone, ...update } : zone) }));
  const setShift = (index, update) => setForm((current) => ({ ...current, shifts: current.shifts.map((shift, shiftIndex) => shiftIndex === index ? { ...shift, ...update } : shift) }));

  const resizeZones = (count) => {
    const safeCount = Math.min(50, Math.max(1, Number(count) || 1));
    setForm((current) => {
      const zones = [...current.zones];
      while (zones.length < safeCount) zones.push({ name: '', lineNames: [] });
      return { ...current, zones: zones.slice(0, safeCount) };
    });
  };

  const resizeShifts = (count) => {
    const safeCount = Math.min(3, Math.max(1, Number(count) || 1));
    setForm((current) => {
      const shifts = [...current.shifts];
      while (shifts.length < safeCount) shifts.push(makeShift(shifts.length + 1));
      return { ...current, shifts: shifts.slice(0, safeCount).map((shift, index) => ({ ...shift, number: index + 1 })) };
    });
  };

  const addLines = (index, raw) => {
    const incoming = raw.split(/[\n,]+/).map((line) => line.trim()).filter(Boolean);
    if (incoming.length) {
      setZone(index, { lineNames: [...new Set([...form.zones[index].lineNames, ...incoming])] });
      setLineDrafts((current) => ({ ...current, [index]: '' }));
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    const payload = {
      ...form,
      name: form.name.trim(),
      createdBy: form.createdBy.trim(),
      zones: form.zones.map((zone) => ({ ...zone, name: zone.name.trim(), lineNames: zone.lineNames.map((line) => line.trim()).filter(Boolean) }))
    };
    if (!payload.name || !payload.createdBy || !payload.effectiveDate) return setError('Unit name, created by, and effective date are required.');
    if (!payload.zones.length || payload.zones.some((zone) => !zone.name)) return setError('Enter a name for every zone.');
    if (payload.shifts.some((shift) => !shift.startTime || !shift.endTime)) return setError('Set a work start and end time for every shift.');
    setSaving(true);
    try {
      await onSave(payload);
    } catch (err) {
      setError(err.message || 'Unable to save unit.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/45 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <form onSubmit={submit} className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-7">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{editor.title}</h2>
            <p className="mt-0.5 text-xs text-slate-500">Set the unit identity, zones, and shift schedule.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
          {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Unit Name" required value={form.name} placeholder="e.g. Main Building A" onChange={(value) => updateField('name', value)} />
            <TextField label="Created By" required value={form.createdBy} placeholder="Person name" onChange={(value) => updateField('createdBy', value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-sm font-semibold text-slate-700">Number of Zones
              <input type="number" min="1" max="50" value={form.zones.length} onChange={(event) => resizeZones(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
            </label>
            <label className="block text-sm font-semibold text-slate-700">Shift Type
              <select value={form.shifts.length} onChange={(event) => resizeShifts(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100">
                {[1, 2, 3].map((count) => <option key={count} value={count}>{count} {count === 1 ? 'Shift' : 'Shifts'}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold text-slate-700">Effective Date
              <input type="date" required value={form.effectiveDate} onChange={(event) => updateField('effectiveDate', event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
            </label>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between"><h3 className="text-sm font-bold text-slate-900">Zones and Lines</h3><span className="text-xs text-slate-500">Press Enter after each line name</span></div>
            {form.zones.map((zone, index) => (
              <div key={index} className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
                <TextField label={`Zone ${index + 1} Name`} required value={zone.name} placeholder="e.g. Unit-1 Preparation" onChange={(value) => setZone(index, { name: value })} />
                <div>
                  <label className="block text-sm font-semibold text-slate-700">Line Names</label>
                  <input
                    value={lineDrafts[index] || ''}
                    onChange={(event) => setLineDrafts((current) => ({ ...current, [index]: event.target.value }))}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ',') {
                        event.preventDefault();
                        addLines(index, lineDrafts[index] || '');
                      }
                    }}
                    onBlur={(event) => { if (event.target.value.trim()) addLines(index, event.target.value); }}
                    placeholder="Type a line name and press Enter"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  />
                  {!!zone.lineNames.length && <div className="mt-2 flex flex-wrap gap-1.5">{zone.lineNames.map((line) => <span key={line} className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700">{line}<button type="button" onClick={() => setZone(index, { lineNames: zone.lineNames.filter((item) => item !== line) })} className="text-slate-400 hover:text-rose-600" aria-label={`Remove ${line}`}><X className="h-3 w-3" /></button></span>)}</div>}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Shift Hours and Breaks</h3>
            {form.shifts.map((shift, shiftIndex) => (
              <div key={shiftIndex} className="overflow-hidden rounded-xl border border-slate-200">
                <div className="flex items-center justify-between bg-slate-100 px-4 py-3">
                  <span className="text-sm font-bold text-slate-800">Shift {shiftIndex + 1}</span>
                  <button type="button" onClick={() => setShift(shiftIndex, { breaks: [...shift.breaks, { name: '', startTime: '', endTime: '' }] })} className="inline-flex items-center gap-1 rounded-lg border border-blue-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"><Plus className="h-3.5 w-3.5" /> Add Break</button>
                </div>
                <div className="grid gap-3 p-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-slate-600">Work Start
                    <input type="time" required value={shift.startTime} onChange={(event) => setShift(shiftIndex, { startTime: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-800" />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">Work End
                    <input type="time" required value={shift.endTime} onChange={(event) => setShift(shiftIndex, { endTime: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal text-slate-800" />
                  </label>
                  {shift.breaks.map((item, breakIndex) => (
                    <div key={breakIndex} className="sm:col-span-2 grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
                      <label className="block text-xs font-semibold text-slate-600">Break Name
                        <input value={item.name} onChange={(event) => updateBreak(setShift, shiftIndex, shift, breakIndex, { name: event.target.value })} placeholder="Lunch, Tea, Break" className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-800" />
                      </label>
                      <label className="block text-xs font-semibold text-slate-600">From
                        <input type="time" value={item.startTime} onChange={(event) => updateBreak(setShift, shiftIndex, shift, breakIndex, { startTime: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-800" />
                      </label>
                      <label className="block text-xs font-semibold text-slate-600">To
                        <input type="time" value={item.endTime} onChange={(event) => updateBreak(setShift, shiftIndex, shift, breakIndex, { endTime: event.target.value })} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-800" />
                      </label>
                      <button type="button" onClick={() => setShift(shiftIndex, { breaks: shift.breaks.filter((_, index) => index !== breakIndex) })} className="mb-1 rounded-lg p-2 text-rose-600 hover:bg-rose-50" title="Remove break"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  ))}
                  {!shift.breaks.length && <p className="sm:col-span-2 text-xs text-slate-400">No breaks added to this shift.</p>}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 bg-white px-5 py-4 sm:px-7">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
          <button type="submit" disabled={saving} className="rounded-lg bg-indigo-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-900 disabled:opacity-60">{saving ? 'Saving…' : editor.id ? 'Update Unit' : 'Add Unit'}</button>
        </div>
      </form>
    </div>
  );
}

function updateBreak(setShift, shiftIndex, shift, breakIndex, update) {
  setShift(shiftIndex, { breaks: shift.breaks.map((item, index) => index === breakIndex ? { ...item, ...update } : item) });
}

function TextField({ label, value, onChange, placeholder, required }) {
  return (
    <label className="block text-sm font-semibold text-slate-700">{label}{required && <span className="ml-1 text-rose-600">*</span>}
      <input value={value} required={required} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100" />
    </label>
  );
}
