import { useState } from 'react';
import * as XLSX from 'xlsx';
import { Download, Printer } from 'lucide-react';
import { computeLineSchedule, formatNum, isoToDDMMYYYY } from '../utils/scheduler';

const REPORT_TABS = [
  { id: 'overall', label: 'A. Overall Orders' },
  { id: 'line', label: 'B. Line-wise' },
  { id: 'style', label: 'C. Style-wise' },
  { id: 'plan_actual', label: 'D. Plan vs Actual' },
  { id: 'delivery', label: 'E. Delivery Performance' },
  { id: 'status', label: 'F. Planning Status' },
  { id: 'history', label: 'G. Change History' }
];

export default function ReportsTab({ state }) {
  const [subTab, setSubTab] = useState('overall');

  const actualByOc = {};
  (state.dailyProduction || []).forEach((d) => {
    actualByOc[d.ocNo] = (actualByOc[d.ocNo] || 0) + Number(d.actualQty || 0);
  });

  const lineSchedules = state.lines.map((line) => computeLineSchedule(state, line.id, 'Sewing'));
  const allScheduled = lineSchedules.flatMap((s) =>
    s.items.map((it) => ({ ...it, lineId: s.line.id, lineName: s.line.name, actual: actualByOc[it.ocNo] || 0 }))
  );

  const exportExcel = () => {
    const rows = allScheduled.map((it) => ({
      Line: it.lineName,
      OC_NO: it.ocNo,
      Style: it.style,
      Order_Qty: it.qty,
      Actual_IoT: it.actual,
      Remaining: Math.max(0, it.qty - it.actual),
      Start_Date: it.startDate,
      Forecast_End: it.endDate,
      Delivery_Date: it.delDate,
      Buffer_Days: it.bufferDays,
      Status: it.isDelayed ? 'RED' : it.bufferDays <= 2 ? 'AMBER' : 'GREEN'
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sewing_Report');
    XLSX.writeFile(wb, `CTC_Sewing_Report_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Reports &amp; Analytics</h2>
          <p className="text-xs text-slate-500">Traceable to actual database records.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportExcel} className="px-3.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" /> Export Excel
          </button>
          <button onClick={() => window.print()} className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50">
            <Printer className="w-3.5 h-3.5" /> Print / PDF
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {REPORT_TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              subTab === t.id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {subTab === 'history' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <tr>
                  <th className="px-3 py-2">Version</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">User</th>
                  <th className="px-3 py-2">Summary</th>
                  <th className="px-3 py-2">Reason</th>
                  <th className="px-3 py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(state.scheduleVersions || []).length === 0 ? (
                  <tr><td colSpan="6" className="px-4 py-6 text-center text-slate-400">No schedule change history recorded yet.</td></tr>
                ) : (
                  state.scheduleVersions.map((v) => (
                    <tr key={v._id || v.version}>
                      <td className="px-3 py-2 font-bold">v{v.version}</td>
                      <td className="px-3 py-2 uppercase text-[10px] font-bold">{v.changeType}</td>
                      <td className="px-3 py-2">{v.changedBy}</td>
                      <td className="px-3 py-2">{v.summary}</td>
                      <td className="px-3 py-2 text-slate-500">{v.reason || '-'}</td>
                      <td className="px-3 py-2 text-slate-500">{new Date(v.createdAt).toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <tr>
                  <th className="px-3 py-2">Line</th>
                  <th className="px-3 py-2">Order No</th>
                  <th className="px-3 py-2">Style</th>
                  <th className="px-3 py-2 text-right">Order Qty</th>
                  <th className="px-3 py-2 text-right">Actual (IoT)</th>
                  <th className="px-3 py-2 text-right">Remaining</th>
                  <th className="px-3 py-2">Forecast End</th>
                  <th className="px-3 py-2">Delivery Date</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allScheduled.map((it) => (
                  <tr key={`${it.lineId}-${it.ocNo}`} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-semibold">{it.lineName}</td>
                    <td className="px-3 py-2 text-blue-700 font-medium">{it.ocNo}</td>
                    <td className="px-3 py-2 font-semibold">{it.style}</td>
                    <td className="px-3 py-2 text-right">{formatNum(it.qty)}</td>
                    <td className="px-3 py-2 text-right">{formatNum(it.actual)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{formatNum(Math.max(0, it.qty - it.actual))}</td>
                    <td className="px-3 py-2">{isoToDDMMYYYY(it.endDate)}</td>
                    <td className="px-3 py-2">{isoToDDMMYYYY(it.delDate)}</td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        it.isDelayed ? 'bg-red-100 text-red-700' : it.bufferDays <= 2 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {it.isDelayed ? 'RED' : it.bufferDays <= 2 ? 'AMBER' : 'GREEN'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
