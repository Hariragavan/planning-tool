import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { formatNum, isoToDDMMYYYY } from '../utils/scheduler';

export default function ProductionMonitoringTab({ state, onSyncIoT, onRecordManualProduction }) {
  const [syncing, setSyncing] = useState(false);
  const [lineId, setLineId] = useState(1);
  const [ocNo, setOcNo] = useState(state.orders[0]?.ocNo || '');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [actualQty, setActualQty] = useState(850);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await onSyncIoT();
    } finally {
      setSyncing(false);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const order = state.orders.find((o) => o.ocNo === ocNo);
    await onRecordManualProduction({
      lineId: Number(lineId),
      ocNo,
      style: order?.style || '',
      date,
      actualQty: Number(actualQty) || 0
    });
  };

  const lastLog = state.syncLogs?.[0];

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">IoT Production Monitoring</h2>
          <p className="text-xs text-slate-500">
            Last Sync: {lastLog ? `${lastLog.status} (${new Date(lastLog.createdAt).toLocaleString()}) — ${lastLog.message}` : 'Never synced'}
          </p>
        </div>
        <button
          onClick={handleSync}
          disabled={syncing}
          className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-2 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          <span>{syncing ? 'Syncing IoT...' : 'Sync IoT Now'}</span>
        </button>
      </div>

      {/* Manual Actual Production Entry (when IoT is offline) */}
      <form onSubmit={handleManualSubmit} className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Line</label>
          <select value={lineId} onChange={(e) => setLineId(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white">
            {state.lines.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Order (OC NO)</label>
          <select value={ocNo} onChange={(e) => setOcNo(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white">
            {state.orders.map((o) => <option key={o.ocNo} value={o.ocNo}>{o.ocNo} ({o.style})</option>)}
          </select>
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-300" />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Actual Output (Pcs)</label>
          <input type="number" min="0" value={actualQty} onChange={(e) => setActualQty(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-bold" />
        </div>
        <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
          Record Actual
        </button>
      </form>

      {/* Daily Production Records */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200">
          <h3 className="text-xs font-bold text-slate-900">Synchronized &amp; Recorded Daily Production ({state.dailyProduction?.length || 0})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
              <tr>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Line</th>
                <th className="px-3 py-2">OC NO</th>
                <th className="px-3 py-2">Style</th>
                <th className="px-3 py-2 text-right">Total Output (Pcs)</th>
                <th className="px-3 py-2">Hourly Output (H1–H10)</th>
                <th className="px-3 py-2">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(state.dailyProduction || []).length === 0 ? (
                <tr><td colSpan="7" className="px-4 py-6 text-center text-slate-400">No IoT or manual production records yet. Click Sync IoT Now or record actuals above.</td></tr>
              ) : (
                state.dailyProduction.map((d) => (
                  <tr key={d._id || `${d.lineId}-${d.ocNo}-${d.date}`}>
                    <td className="px-3 py-2 font-semibold">{isoToDDMMYYYY(d.date)}</td>
                    <td className="px-3 py-2 font-bold">Line {d.lineId}</td>
                    <td className="px-3 py-2 text-blue-700 font-medium">{d.ocNo}</td>
                    <td className="px-3 py-2 font-semibold">{d.style}</td>
                    <td className="px-3 py-2 text-right font-black text-slate-900">{formatNum(d.actualQty)}</td>
                    <td className="px-3 py-2 text-[11px] text-slate-600">
                      {Array.isArray(d.hourlyOutput) && d.hourlyOutput.length > 0
                        ? d.hourlyOutput.map((v, idx) => `H${idx + 1}:${v}`).join(' · ')
                        : '-'}
                    </td>
                    <td className="px-3 py-2 uppercase text-[10px] font-bold text-slate-500">{d.source}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
