import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import * as XLSX from 'xlsx';
import { formatNum, isoToDDMMYYYY, ddmmyyyyToISO, PLAN_START_ISO } from '../utils/scheduler';

export function DelayAlertOverlay({ alertData, onDismiss, onAutoPlace }) {
  if (!alertData) return null;
  const { subtitle, item, lineName, bestAlt, isShortfall } = alertData;
  const delayDays = Math.abs(item.bufferDays);
  const neededCap = Math.ceil(item.qty / Math.max(1, item.workingDays - delayDays));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 alert-backdrop-pulse backdrop-blur-sm">
      <div className="bg-white max-w-2xl w-full rounded-3xl shadow-2xl border-4 border-red-500 overflow-hidden">
        <div className="bg-red-600 text-white px-6 py-6 text-center">
          <div className="text-5xl sm:text-6xl mb-2 alert-emoji-anim">🚨 ⚠️ 🔴 🚢</div>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight uppercase">SHIPMENT DELAY ALERT!</h2>
          <p className="text-red-100 text-xs sm:text-sm font-semibold mt-1">{subtitle}</p>
        </div>
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500 font-medium">Style / OC No</div>
              <div className="font-extrabold text-slate-900 text-sm mt-0.5">{item.style}</div>
              <div className="text-[11px] text-slate-500">{item.ocNo}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-slate-500 font-medium">Expected vs Required</div>
              <div className="font-bold text-red-700 mt-0.5">End: {isoToDDMMYYYY(item.endDate)}</div>
              <div className="text-[11px] text-slate-600">Del: {isoToDDMMYYYY(item.delDate)}</div>
            </div>
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200">
              <div className="text-red-600 font-bold">Days Delayed</div>
              <div className="font-black text-red-700 text-xl mt-0.5">+{delayDays} Days</div>
              <div className="text-[11px] text-red-600">{lineName} ({formatNum(item.dailyCap)}/d)</div>
            </div>
          </div>

          {bestAlt && !isShortfall ? (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
              <strong>✨ AI Best Fit Found:</strong> Place <strong>{item.style}</strong> on <strong>{bestAlt.lineName}</strong> — completes on <strong>{isoToDDMMYYYY(bestAlt.endDate)}</strong> with <strong>+{bestAlt.bufferDays} days buffer</strong> before Delivery Date.
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
              <strong>⚠️ Capacity Boost Needed:</strong> To meet Delivery Date <strong>{isoToDDMMYYYY(item.delDate)}</strong>, increase daily output to at least <strong>{formatNum(neededCap)} pcs/day</strong> or split across 2 lines.
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-1">
            <button
              onClick={onDismiss}
              className="w-full sm:w-auto px-5 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors"
            >
              Dismiss & Keep Previous Plan
            </button>
            {bestAlt && !isShortfall && (
              <button
                onClick={onAutoPlace}
                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 transition-colors"
              >
                ✨ Auto-Place on Best AI Line
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AIOptimizerModal({ open, process, holidayCount, data, onClose, onApply }) {
  if (!open || !data) return null;

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white max-w-5xl w-full rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-6 py-4 bg-gradient-to-r from-[#0F172A] via-blue-900 to-indigo-900 text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base">✨ AI Optimized Production Plan ({process})</h3>
            <p className="text-xs text-blue-200">Earliest-Deadline-First (EDF) + Maximum Delivery Buffer across Lines 1–10</p>
          </div>
          <button onClick={onClose} className="text-slate-300 hover:text-white p-1"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 font-medium">
            {data.unplannedCount === 0
              ? `All Open orders are already scheduled for ${process}.`
              : `AI evaluated ${data.unplannedCount} unplanned styles across Lines 1–10 (skipping Sundays & ${holidayCount} holidays): ${data.fitCount} styles fit 100% On-Time.`}
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <tr>
                  <th className="px-3 py-2.5">Style / OC No</th>
                  <th className="px-3 py-2.5 text-right">Prod Qty</th>
                  <th className="px-3 py-2.5">Recommended Line</th>
                  <th className="px-3 py-2.5">Start Date</th>
                  <th className="px-3 py-2.5">End Date</th>
                  <th className="px-3 py-2.5">Delivery Date</th>
                  <th className="px-3 py-2.5 text-center">Buffer</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recommendations.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="px-4 py-6 text-center text-slate-400">No unplanned styles to optimize.</td>
                  </tr>
                ) : (
                  data.recommendations.map((r) => (
                    <tr key={r.ocNo} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-bold text-slate-900">
                        {r.style}
                        <div className="text-[10px] font-normal text-slate-500">{r.ocNo}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold">{formatNum(r.qty)}</td>
                      <td className={`px-3 py-2.5 font-bold ${r.lineId ? 'text-blue-700' : 'text-red-600'}`}>{r.lineName}</td>
                      <td className="px-3 py-2.5">{isoToDDMMYYYY(r.startDate)}</td>
                      <td className="px-3 py-2.5 font-semibold">{isoToDDMMYYYY(r.endDate)}</td>
                      <td className="px-3 py-2.5">{isoToDDMMYYYY(r.delDate)}</td>
                      <td className={`px-3 py-2.5 text-center font-bold ${r.bufferDays >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                        {r.bufferDays >= 0 ? `+${r.bufferDays}d` : `${r.bufferDays}d`}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.status === 'ON-TIME' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs text-slate-500">Locked rows in Plan Daily are automatically respected.</span>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-full bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100">
              Cancel
            </button>
            <button onClick={onApply} className="px-5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md">
              🚀 Apply AI Optimized Plan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function EditScheduledModal({ editData, onClose, onSave, onUnschedule }) {
  const [dailyCap, setDailyCap] = useState(1000);
  const [startDate, setStartDate] = useState('');
  const [mpDay, setMpDay] = useState(30);

  useEffect(() => {
    if (editData?.item) {
      setDailyCap(editData.item.dailyCap);
      setStartDate(editData.item.startDate);
      setMpDay(editData.item.mpDay);
    }
  }, [editData]);

  if (!editData) return null;
  const { process, lineId, item } = editData;

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white max-w-md w-full rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h3 className="font-bold text-sm text-slate-900">Edit Scheduled Style / Simulate Shortfall</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5 space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
            <div className="font-extrabold text-slate-900">{item.style} ({item.ocNo}) — Line {lineId}</div>
            <div className="text-slate-600">Prod Qty: <strong>{formatNum(item.qty)} pcs</strong> | Delivery: <strong className="text-red-600">{isoToDDMMYYYY(item.delDate)}</strong></div>
            <div className="text-slate-600">Current: {isoToDDMMYYYY(item.startDate)} → {isoToDDMMYYYY(item.endDate)} ({item.workingDays} working days)</div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Daily Output (pcs/day)</label>
              <input
                type="number"
                value={dailyCap}
                min="50"
                step="50"
                onChange={(e) => setDailyCap(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          </div>

          {process === 'Sewing' && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Sewing MP / Day (Operators)</label>
              <input
                type="number"
                value={mpDay}
                min="1"
                step="1"
                onChange={(e) => setMpDay(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          )}

          <p className="text-[11px] text-slate-500">Tip: Reducing Daily Output (e.g., 1000 → 700) tests whether this style or downstream styles miss their Delivery Date.</p>
          <div className="flex items-center justify-between pt-2">
            <button onClick={onUnschedule} className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 font-semibold border border-red-200">
              Unschedule to Dock
            </button>
            <div className="flex gap-2">
              <button onClick={onClose} className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancel</button>
              <button
                onClick={() => onSave({ dailyCap, startDate, mpDay })}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function QuickStyleModal({ open, onClose, onSubmit }) {
  const [ocNo, setOcNo] = useState('CTC/25-26/E/210');
  const [style, setStyle] = useState('NEW-10K-STYLE');
  const [buyer, setBuyer] = useState('FK');
  const [qty, setQty] = useState(10000);
  const [delDate, setDelDate] = useState('2026-12-30');

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({ ocNo: ocNo.trim(), style: style.trim(), buyer: buyer.trim(), qty: Number(qty) || 1000, delDate });
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white max-w-md w-full rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h3 className="font-bold text-sm text-slate-900">Quick Add Style to Unplanned Dock</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">OC NO</label>
              <input type="text" required value={ocNo} onChange={(e) => setOcNo(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Style No</label>
              <input type="text" required value={style} onChange={(e) => setStyle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Buyer</label>
              <input type="text" required value={buyer} onChange={(e) => setBuyer(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Prod Qty (Pcs)</label>
              <input type="number" required value={qty} min="100" onChange={(e) => setQty(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold" />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Required Delivery Date</label>
            <input type="date" required value={delDate} onChange={(e) => setDelDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold">Add to Dock</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function UploadModal({ target, onClose, onImport, onImportExcelRows }) {
  const [text, setText] = useState('');
  const [excelRows, setExcelRows] = useState(null);
  const [fileName, setFileName] = useState('');
  if (!target) return null;

  const normalizeExcelDate = (val, fallback = PLAN_START_ISO) => {
    if (!val) return fallback;
    if (typeof val === 'number') {
      const dt = XLSX.SSF.parse_date_code(val);
      if (dt) {
        return `${dt.y}-${String(dt.m).padStart(2, '0')}-${String(dt.d).padStart(2, '0')}`;
      }
    }
    return ddmmyyyyToISO(String(val));
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    if (/\.(xlsx|xls)$/i.test(file.name)) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const wb = XLSX.read(ev.target.result, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(sheet, { defval: '' });
        if (target === 'orders') {
          const mapped = json.map((row, idx) => {
            const get = (...keys) => {
              for (const k of Object.keys(row)) {
                if (keys.some((pattern) => k.toLowerCase().includes(pattern))) return row[k];
              }
              return '';
            };
            const ordQty = Number(String(get('ord qty', 'order qty', 'qty') || 1000).replace(/,/g, '')) || 1000;
            const prodQty = Number(String(get('prod qty', 'production qty') || ordQty).replace(/,/g, '')) || ordQty;
            return {
              buyer: String(get('buyer') || 'BUYER').trim(),
              dept: String(get('dept', 'department') || 'BOYS').trim(),
              merch: String(get('merch') || 'MERCH').trim(),
              type: String(get('ord type', 'order type', 'type') || 'EXPORT ORDER').trim(),
              ocNo: String(get('oc no', 'ocno', 'oc') || `CTC/XLS/${Date.now() + idx}`).trim(),
              style: String(get('style') || 'STYLE-XLS').trim(),
              po: String(get('po num', 'po') || '---').trim(),
              ordDate: normalizeExcelDate(get('ord date', 'order date'), PLAN_START_ISO),
              delDate: normalizeExcelDate(get('del date', 'delivery'), '2027-01-10'),
              ordQty,
              prodQty,
              uom: String(get('uom') || 'PCS').trim(),
              shipped: Number(String(get('shipped') || 0).replace(/,/g, '')) || 0,
              bal: Number(String(get('ship bal', 'bal') || ordQty).replace(/,/g, '')) || ordQty,
              unit: String(get('prod unit', 'unit') || 'HO').trim(),
              shipStatus: String(get('ship status') || 'PENDING').trim(),
              status: String(get('order status', 'status') || 'Open').trim() === 'Closed' ? 'Closed' : 'Open'
            };
          });
          setExcelRows(mapped);
          setText(`Loaded ${mapped.length} rows from Excel sheet "${wb.SheetNames[0]}". Click "Import Rows" to save.`);
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      setExcelRows(null);
      const reader = new FileReader();
      reader.onload = (ev) => setText(String(ev.target?.result || ''));
      reader.readAsText(file);
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white max-w-2xl w-full rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h3 className="font-bold text-sm text-slate-900">Upload Excel (.xlsx/.xls) or CSV / TSV ({target.toUpperCase()})</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-5 space-y-4 text-xs">
          <input
            type="file"
            accept=".xlsx,.xls,.csv,.tsv,.txt"
            onChange={handleFile}
            className="text-xs file:mr-3 file:py-2 file:px-3 file:rounded-full file:border-0 file:bg-blue-50 file:text-blue-700 file:font-semibold hover:file:bg-blue-100"
          />
          {excelRows && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
              ✅ Analyzed {fileName}: {excelRows.length} order rows ready to import into Orders In Hand.
            </div>
          )}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Or Paste Excel (Tab-Separated) / CSV Rows:</label>
            <textarea
              rows="6"
              value={text}
              onChange={(e) => {
                setExcelRows(null);
                setText(e.target.value);
              }}
              placeholder="Paste rows directly from Excel or CSV..."
              className="w-full p-3 rounded-xl border border-slate-300 font-mono text-[11px] focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold">Cancel</button>
            <button
              onClick={() => {
                if (excelRows && onImportExcelRows) onImportExcelRows(excelRows);
                else onImport(text);
              }}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
            >
              Import Rows
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GenericFormModal({ type, onClose, onSubmit }) {
  if (!type) return null;

  const titles = {
    orders: 'Add New Order (Orders In Hand)',
    colour: 'Add Colour Wise Quantity',
    invoice: 'Add Invoice Entry'
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    onSubmit(Object.fromEntries(fd.entries()));
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white max-w-lg w-full rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <h3 className="font-bold text-sm text-slate-900">{titles[type]}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3 text-xs max-h-[75vh] overflow-y-auto">
          {type === 'orders' && (
            <div className="grid grid-cols-2 gap-3">
              <div><label className="font-semibold">Buyername</label><input name="buyer" required defaultValue="MB" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">Buy Dept.</label><input name="dept" required defaultValue="BOYS" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">OC NO</label><input name="ocNo" required defaultValue="CTC/25-26/E/260" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">Styleno</label><input name="style" required defaultValue="ST-260" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">Prod Qty Pcs</label><input type="number" name="ordQty" required defaultValue="5000" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">Del Date</label><input type="date" name="delDate" required defaultValue="2027-01-06" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
            </div>
          )}
          {type === 'colour' && (
            <div className="grid grid-cols-2 gap-3">
              <div><label className="font-semibold">OC NO</label><input name="ocNo" required defaultValue="CTC/25-26/E/115" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">Style No</label><input name="style" required defaultValue="B3260" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">Combo</label><input name="combo" required defaultValue="NAVY BLUE" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">Color</label><input name="color" required defaultValue="19-4024 TCX NAVY" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">Order Qty</label><input type="number" name="ordQty" required defaultValue="1500" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">Production Qty</label><input type="number" name="prodQty" required defaultValue="1575" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
            </div>
          )}
          {type === 'invoice' && (
            <div className="grid grid-cols-2 gap-3">
              <div><label className="font-semibold">INVNO</label><input name="invNo" required defaultValue="CTC/25-26/EX060" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">Inv Date</label><input type="date" name="invDate" required defaultValue="2026-12-11" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">Consignee</label><input name="consignee" required defaultValue="APPAREL LLC" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">OC NO</label><input name="ocNo" required defaultValue="CTC/25-26/E/115" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">Qty (PCS)</label><input type="number" name="qtyPcs" required defaultValue="1000" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
              <div><label className="font-semibold">Net Amt in INR (₹)</label><input type="number" name="netInr" required defaultValue="250000" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-300" /></div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white font-bold">Save</button>
          </div>
        </form>
      </div>
    </div>
  );
}
