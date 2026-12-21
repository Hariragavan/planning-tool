import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api/client';

const emptyColor = () => ({ color: '', quantity: '' });
const emptyRow = () => ({ operationRef: '', operationId: '', operationName: '', machineRef: '', machineName: '', kidsSam: 0, womensSam: 0, mensSam: 0 });
const total = (rows, field) => (rows || []).reduce((sum, row) => sum + (Number(row[field]) || 0), 0);
const optionName = (op) => `${op.operationName} — ${op.defaultMachineType || 'No machine'} [${op.operationCode}]`;

export default function SmvMasterSection({ onToast }) {
  const [items, setItems] = useState([]);
  const [operations, setOperations] = useState([]);
  const [machines, setMachines] = useState([]);
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState('');
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newStyle, setNewStyle] = useState({ smvType: '', styleNumber: '', ioNumber: '', poNumber: '', colors: [emptyColor()] });
  const [rowDraft, setRowDraft] = useState(null);
  const [cloneSource, setCloneSource] = useState('');

  const load = async () => {
    try {
      const [styles, ops, ms] = await Promise.all([api.getSmvMaster(), api.getOperationMaster(), api.getMachineMaster()]);
      setItems(Array.isArray(styles) ? styles : []);
      setOperations(Array.isArray(ops) ? ops.filter((x) => x.status === 'Active') : []);
      setMachines(Array.isArray(ms) ? ms.filter((x) => x.status === 'Active') : []);
    } catch (err) { onToast?.(err.message || 'Unable to load styles', 'error'); }
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? items.filter((x) => `${x.smvType} ${x.styleNumber} ${x.ioNumber} ${x.poNumber}`.toLowerCase().includes(q)) : items;
  }, [items, search]);

  const persist = async (id, patch) => {
    const current = items.find((x) => x._id === id);
    if (!current) return;
    const payload = { ...current, ...patch };
    try {
      setSaving(true);
      const updated = await api.updateSmvMaster(id, payload);
      setItems((all) => all.map((x) => x._id === id ? updated : x));
    } catch (err) { onToast?.(err.message || 'Unable to save style', 'error'); await load(); }
    finally { setSaving(false); }
  };

  const createStyle = async (event) => {
    event.preventDefault();
    try {
      setSaving(true);
      const created = await api.createSmvMaster({ ...newStyle, rows: [] });
      setItems((all) => [...all, created]); setExpanded(created._id); setCreating(false);
      setNewStyle({ smvType: '', styleNumber: '', ioNumber: '', poNumber: '', colors: [emptyColor()] });
      onToast?.('Style created', 'success');
    } catch (err) { onToast?.(err.message || 'Unable to create style', 'error'); }
    finally { setSaving(false); }
  };

  const addRow = (style) => setRowDraft({ styleId: style._id, row: emptyRow() });
  const chooseOperation = (styleId, operationId) => {
    const op = operations.find((x) => x._id === operationId);
    const machine = op && machines.find((x) => x._id === op.machineRef || x.machineName === op.defaultMachineType);
    setRowDraft((d) => ({ ...d, row: { ...d.row, operationRef: op?._id || '', operationId: op?.operationId || '', operationName: op?.operationName || '', machineRef: machine?._id || '', machineName: machine?.machineName || op?.defaultMachineType || '' } }));
  };
  const saveRow = async () => {
    const style = items.find((x) => x._id === rowDraft?.styleId);
    const row = rowDraft?.row;
    if (!style || !row?.operationRef || !row.machineName) return onToast?.('Choose an operation and machine', 'error');
    if (![row.kidsSam, row.womensSam, row.mensSam].some((x) => Number(x) > 0)) return onToast?.('Enter at least one SAM value', 'error');
    await persist(style._id, { rows: [...(style.rows || []), { ...row, kidsSam: Number(row.kidsSam) || 0, womensSam: Number(row.womensSam) || 0, mensSam: Number(row.mensSam) || 0 }] });
    setRowDraft(null);
  };
  const cloneStyle = async () => {
    const source = items.find((x) => x._id === cloneSource);
    if (!source || !window.confirm(`Clone style ${source.styleNumber || source.smvType}?`)) return;
    const name = window.prompt('Name for the cloned style:', `${source.smvType} Copy`);
    if (!name?.trim()) return;
    try {
      setSaving(true);
      const created = await api.createSmvMaster({ smvType: name.trim(), styleNumber: '', ioNumber: source.ioNumber || '', poNumber: source.poNumber || '', colors: source.colors || [], rows: source.rows || [] });
      setItems((all) => [...all, created]); setExpanded(created._id); setCloneSource('');
      onToast?.('Style cloned. Edit its details and table below.', 'success');
    } catch (err) { onToast?.(err.message || 'Unable to clone style', 'error'); }
    finally { setSaving(false); }
  };

  const removeRow = (style, index) => {
    if (!window.confirm('Delete this operation row?')) return;
    persist(style._id, { rows: style.rows.filter((_, i) => i !== index) });
  };
  const removeStyle = async (style) => {
    if (!window.confirm(`Delete style “${style.smvType}” and all its operation rows?`)) return;
    try { await api.deleteSmvMaster(style._id); setItems((all) => all.filter((x) => x._id !== style._id)); if (expanded === style._id) setExpanded(''); onToast?.('Style deleted', 'success'); }
    catch (err) { onToast?.(err.message || 'Unable to delete style', 'error'); }
  };

  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-bold text-slate-900">Styles</h2><p className="mt-1 text-xs text-slate-500">Manage style details, color quantities, and operation SAM values.</p></div><div className="flex flex-wrap items-end gap-2"><label className="text-[10px] font-semibold text-slate-500">Copy style<select value={cloneSource} onChange={(e)=>setCloneSource(e.target.value)} className="mt-1 block min-w-40 rounded-lg border bg-white px-2.5 py-2 text-xs"><option value="">Select style number</option>{items.map((x)=><option key={x._id} value={x._id}>{x.styleNumber || x.smvType}</option>)}</select></label><button disabled={!cloneSource||saving} onClick={cloneStyle} className="rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 disabled:opacity-50">Clone</button><button onClick={() => setCreating((v) => !v)} className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-4 w-4" />Add new style</button></div></div>
    {creating && <form onSubmit={createStyle} className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[['smvType','Style name'],['styleNumber','Style number'],['ioNumber','IO number'],['poNumber','PO number']].map(([key,label])=><label key={key} className="text-xs font-semibold text-slate-700">{label}<input required={key==='smvType'} value={newStyle[key]} onChange={(e)=>setNewStyle({...newStyle,[key]:e.target.value})} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" /></label>)}</div><div className="space-y-2"><div className="text-xs font-semibold text-slate-700">Colors and quantities</div>{newStyle.colors.map((color,i)=><div key={i} className="flex gap-2"><input placeholder="Color" value={color.color} onChange={(e)=>setNewStyle({...newStyle,colors:newStyle.colors.map((x,j)=>j===i?{...x,color:e.target.value}:x)})} className="w-full rounded-lg border bg-white px-3 py-2 text-xs"/><input type="number" min="0" placeholder="Quantity" value={color.quantity} onChange={(e)=>setNewStyle({...newStyle,colors:newStyle.colors.map((x,j)=>j===i?{...x,quantity:e.target.value}:x)})} className="w-36 rounded-lg border bg-white px-3 py-2 text-xs"/>{i===newStyle.colors.length-1&&<button type="button" title="Add color" onClick={()=>setNewStyle({...newStyle,colors:[...newStyle.colors,emptyColor()]})} className="rounded-lg border bg-white px-3 text-indigo-700"><Plus className="h-4 w-4"/></button>}</div>)}</div><button disabled={saving} className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white">{saving?'Saving…':'Create style'}</button></form>}
    <div className="rounded-xl border border-slate-200 bg-white"><div className="flex flex-wrap items-center justify-between gap-3 border-b p-3"><span className="text-xs font-bold text-slate-800">Styles ({filtered.length})</span><label className="relative w-full sm:w-64"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"/><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search styles…" className="w-full rounded-lg border py-2 pl-8 pr-3 text-xs"/></label></div>
      {filtered.map((style,index)=><article key={style._id} className="border-b last:border-0"><div className="flex flex-wrap items-center gap-3 px-4 py-3"><span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-100 text-xs font-bold">{index+1}</span><button onClick={()=>setExpanded(expanded===style._id?'':style._id)} className="min-w-32 flex-1 text-left text-sm font-bold">{style.smvType==='Basic Style SMV'?'Style 1':style.smvType}<span className="block text-[10px] font-normal text-slate-500">{style.styleNumber} {style.ioNumber&&`· IO ${style.ioNumber}`} {style.poNumber&&`· PO ${style.poNumber}`}</span></button><div className="grid min-w-[230px] flex-1 grid-cols-3 gap-2">{[['Kids','kidsSam'],['Womens','womensSam'],['Mens','mensSam']].map(([label,key])=><div key={key} className="rounded-lg border bg-slate-50 px-2 py-1.5"><span className="block text-[9px] uppercase text-slate-500">{label} SAM</span><b>{total(style.rows,key).toFixed(2)}</b></div>)}</div><button onClick={()=>setExpanded(expanded===style._id?'':style._id)} className="p-2">{expanded===style._id?<ChevronUp className="h-4 w-4"/>:<ChevronDown className="h-4 w-4"/>}</button></div>
      {expanded===style._id&&<div className="space-y-3 border-t bg-slate-50/60 p-3"><div className="grid gap-2 sm:grid-cols-4"><InlineField label="Style name" value={style.smvType==='Basic Style SMV'?'Style 1':style.smvType} onSave={(v)=>persist(style._id,{smvType:v})}/><InlineField label="Style number" value={style.styleNumber||''} onSave={(v)=>persist(style._id,{styleNumber:v})}/><InlineField label="IO number" value={style.ioNumber||''} onSave={(v)=>persist(style._id,{ioNumber:v})}/><InlineField label="PO number" value={style.poNumber||''} onSave={(v)=>persist(style._id,{poNumber:v})}/></div>
      <div className="space-y-1"><div className="text-[10px] font-bold uppercase text-slate-500">Colors and quantities</div>{(style.colors?.length?style.colors:[{color:'',quantity:0}]).map((c,i)=><div key={i} className="grid grid-cols-[1fr_140px_36px] gap-2"><InlineField label="Color" value={c.color||''} onSave={(v)=>persist(style._id,{colors:(style.colors||[]).map((x,j)=>j===i?{...x,color:v}:x)})}/><InlineField label="Quantity" type="number" value={c.quantity??0} onSave={(v)=>persist(style._id,{colors:(style.colors||[]).map((x,j)=>j===i?{...x,quantity:Number(v)||0}:x)})}/><button title="Remove color" onClick={()=>persist(style._id,{colors:(style.colors||[]).filter((_,j)=>j!==i)})} className="mt-4 text-rose-600"><Trash2 className="h-4 w-4"/></button></div>)}<button onClick={()=>persist(style._id,{colors:[...(style.colors||[]),emptyColor()]})} className="inline-flex items-center gap-1 text-xs text-indigo-700"><Plus className="h-3.5 w-3.5"/>Add color</button></div>
      <div className="overflow-x-auto rounded-lg border bg-white"><table className="w-full min-w-[720px] text-left text-xs"><thead className="bg-slate-100 text-[10px] uppercase text-slate-500"><tr>{['S.No','Operation','Machine','Kids SAM','Womens SAM','Mens SAM',''].map((x,i)=><th key={i} className="px-2 py-2">{x}</th>)}</tr></thead><tbody className="divide-y">{(style.rows||[]).map((row,i)=><tr key={row._id||i}><td className="px-2 py-2">{i+1}</td><td className="px-2 py-1"><SearchSelect value={row.operationName} options={operations.map((op)=>op.operationName)} placeholder="Search operation" onSelect={(name)=>{const op=operations.find((x)=>x.operationName===name);if(!op)return;const m=machines.find((x)=>x._id===op.machineRef||x.machineName===op.defaultMachineType);persist(style._id,{rows:style.rows.map((r,j)=>j===i?{...r,operationRef:op._id,operationId:op.operationId,operationName:op.operationName,machineRef:m?._id||'',machineName:m?.machineName||op.defaultMachineType||''}:r)})}} /></td><td className="px-2 py-1"><SearchSelect value={row.machineName} options={machines.map((m)=>m.machineName)} placeholder="Search machine" onSelect={(name)=>{const m=machines.find((x)=>x.machineName===name);persist(style._id,{rows:style.rows.map((r,j)=>j===i?{...r,machineRef:m?._id||'',machineName:m?.machineName||''}:r)})}} /></td>{[['kidsSam','Kids'],['womensSam','Womens'],['mensSam','Mens']].map(([key,label])=><td key={key} className="px-2 py-1"><SamInput label={label} value={row[key]??0} onCommit={(value)=>persist(style._id,{rows:style.rows.map((r,j)=>j===i?{...r,[key]:value}:r)})} /></td>)}<td className="px-2 py-1"><button title="Delete operation row" onClick={()=>removeRow(style,i)} className="rounded p-1 text-rose-600"><Trash2 className="h-4 w-4"/></button></td></tr>)}
      {rowDraft?.styleId===style._id&&<tr><td className="px-2 py-1">{(style.rows||[]).length+1}</td><td className="px-2 py-1"><SearchSelect value={rowDraft.row.operationName} options={operations.map((op)=>op.operationName)} placeholder="Search operation" onSelect={(name)=>{const op=operations.find((x)=>x.operationName===name);if(op)chooseOperation(style._id,op._id)}} /></td><td className="px-2 py-1"><SearchSelect value={rowDraft.row.machineName} options={machines.map((m)=>m.machineName)} placeholder="Search machine" onSelect={(name)=>{const m=machines.find((x)=>x.machineName===name);setRowDraft({...rowDraft,row:{...rowDraft.row,machineRef:m?._id||'',machineName:m?.machineName||''}})}} /></td>{[['kidsSam','Kids'],['womensSam','Womens'],['mensSam','Mens']].map(([k,l])=><td key={k} className="px-2 py-1"><input aria-label={`${l} SAM`} type="number" min="0" step="0.01" value={rowDraft.row[k]} onFocus={(e)=>e.target.select()} onChange={(e)=>setRowDraft({...rowDraft,row:{...rowDraft.row,[k]:e.target.value}})} className="w-20 rounded border px-2 py-1"/></td>)}<td className="px-2 py-1"><button onClick={saveRow} className="text-indigo-700">Save</button></td></tr>}</tbody></table></div><div className="flex items-center justify-between"><button onClick={()=>rowDraft?.styleId===style._id?saveRow():addRow(style)} className="inline-flex items-center gap-1 rounded-lg border bg-white px-3 py-2 text-xs font-semibold text-indigo-700"><Plus className="h-3.5 w-3.5"/>Add row</button><button onClick={()=>removeStyle(style)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600"><Trash2 className="h-3.5 w-3.5"/>Delete style</button></div>
      </div>}</article>)}
      {filtered.length===0&&<div className="p-6 text-center text-xs text-slate-400">No styles found.</div>}
    </div>{saving&&<span className="text-[10px] text-slate-400">Saving…</span>}</div>;
}

function InlineField({label,value,onSave,type='text'}) { const [draft,setDraft]=useState(value); useEffect(()=>setDraft(value),[value]); return <label className="block text-[10px] font-semibold text-slate-500">{label}<input type={type} min={type==='number'?'0':undefined} value={draft} onFocus={type==='number'?(e)=>e.target.select():undefined} onChange={(e)=>setDraft(e.target.value)} onBlur={()=>{if(String(draft)!==String(value)) onSave(draft)}} className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"/></label>; }

function SearchSelect({ value, options, placeholder, onSelect }) {
  const [query, setQuery] = useState(value || '');
  const [open, setOpen] = useState(false);
  useEffect(() => setQuery(value || ''), [value]);
  const matches = open && query === (value || '') ? options : options.filter((option) => option.toLowerCase().includes(query.toLowerCase()));
  const choose = (option) => { setQuery(option); setOpen(false); onSelect(option); };
  return <div className="relative"><input value={query} onFocus={()=>setOpen(true)} onBlur={()=>setTimeout(()=>setOpen(false),120)} onChange={(e)=>{setQuery(e.target.value);setOpen(true)}} onKeyDown={(e)=>{if(e.key==='Escape')setOpen(false);if(e.key==='Enter'&&matches.length===1){e.preventDefault();choose(matches[0])}}} placeholder={placeholder} className="w-full rounded border px-2 py-1"/><ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"/>{open&&<div className="absolute z-30 mt-1 max-h-48 w-full overflow-auto rounded border border-slate-200 bg-white py-1 shadow-lg">{matches.length?matches.map((option)=><button type="button" key={option} onMouseDown={(e)=>e.preventDefault()} onClick={()=>choose(option)} className="block w-full px-2 py-1.5 text-left text-xs hover:bg-indigo-50">{option}</button>):<div className="px-2 py-2 text-xs text-slate-400">No matches</div>}</div>}</div>;
}

function SamInput({label,value,onCommit}) {
  const [draft,setDraft]=useState(String(Number(value)||0));
  useEffect(()=>setDraft(String(Number(value)||0)),[value]);
  return <input aria-label={`${label} SAM`} type="number" min="0" step="0.01" value={draft} onFocus={(e)=>e.target.select()} onChange={(e)=>setDraft(e.target.value)} onBlur={()=>{const parsed=Number(draft);onCommit(Number.isFinite(parsed)&&parsed>=0?parsed:0)}} className="w-24 rounded border px-2 py-1 text-right"/>;
}
