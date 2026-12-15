import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { computeLineSchedule, formatNum, isoToDDMMYYYY } from '../utils/scheduler';

export default function LinePlanningTab({ state }) {
  const [expandedLine, setExpandedLine] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const actualByOc = {};
  (state.dailyProduction || []).forEach((d) => {
    actualByOc[d.ocNo] = (actualByOc[d.ocNo] || 0) + Number(d.actualQty || 0);
  });

  const rows = state.lines.map((line) => {
    const sched = computeLineSchedule(state, line.id, 'Sewing');
    const current = sched.items[0] || null;
    const next = sched.items[1] || null;
    const actualQty = current ? (actualByOc[current.ocNo] || 0) : 0;
    const remainingQty = current ? Math.max(0, current.qty - actualQty) : 0;
    return { line, sched, current, next, actualQty, remainingQty };
  }).filter((r) => {
    if (statusFilter === 'DELAYED') return r.sched.items.some((i) => i.isDelayed);
    if (statusFilter === 'ON_TRACK') return r.sched.allOnTime;
    return true;
  });

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Line Planning (Original Plan vs Revised Forecast vs Actual)</h2>
          <p className="text-xs text-slate-500">Click any line row to expand its complete style timeline.</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium bg-white"
        >
          <option value="ALL">All Lines</option>
          <option value="ON_TRACK">On Track</option>
          <option value="DELAYED">Delayed</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
              <tr>
                <th className="px-3 py-2.5">Line</th>
                <th className="px-3 py-2.5">Current Running Style</th>
                <th className="px-3 py-2.5">Order No</th>
                <th className="px-3 py-2.5 text-right">Total Qty</th>
                <th className="px-3 py-2.5 text-right">Daily Plan</th>
                <th className="px-3 py-2.5 text-right">Actual (IoT)</th>
                <th className="px-3 py-2.5 text-right">Remaining</th>
                <th className="px-3 py-2.5">Start Date</th>
                <th className="px-3 py-2.5">Forecast End</th>
                <th className="px-3 py-2.5">Delivery Date</th>
                <th className="px-3 py-2.5">Next Upcoming</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ line, sched, current, next, actualQty, remainingQty }) => {
                const isOpen = expandedLine === line.id;
                return (
                  <>
                    <tr
                      key={line.id}
                      onClick={() => setExpandedLine(isOpen ? null : line.id)}
                      className="hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="px-3 py-2.5 font-bold text-slate-900 flex items-center gap-1">
                        {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                        {line.name}
                      </td>
                      <td className="px-3 py-2.5 font-semibold">{current ? current.style : <span className="text-slate-400">Idle</span>}</td>
                      <td className="px-3 py-2.5 text-blue-700 font-medium">{current ? current.ocNo : '-'}</td>
                      <td className="px-3 py-2.5 text-right">{current ? formatNum(current.qty) : '-'}</td>
                      <td className="px-3 py-2.5 text-right">{current ? formatNum(current.dailyCap) : formatNum(line.cap.Sewing)}</td>
                      <td className="px-3 py-2.5 text-right font-semibold">{formatNum(actualQty)}</td>
                      <td className="px-3 py-2.5 text-right font-semibold">{formatNum(remainingQty)}</td>
                      <td className="px-3 py-2.5">{current ? isoToDDMMYYYY(current.startDate) : '-'}</td>
                      <td className="px-3 py-2.5 font-semibold">{current ? isoToDDMMYYYY(current.endDate) : '-'}</td>
                      <td className="px-3 py-2.5">{current ? isoToDDMMYYYY(current.delDate) : '-'}</td>
                      <td className="px-3 py-2.5">{next ? `${next.style} (${isoToDDMMYYYY(next.startDate)})` : '-'}</td>
                      <td className="px-3 py-2.5">
                        {current ? (
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            current.isDelayed ? 'bg-red-100 text-red-700' : current.bufferDays <= 2 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'
                          }`}>
                            {current.isDelayed ? 'Delayed' : current.bufferDays <= 2 ? 'At Risk' : 'On Track'}
                          </span>
                        ) : (
                          <span className="text-slate-400">Available</span>
                        )}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr key={`${line.id}-exp`} className="bg-slate-50">
                        <td colSpan="12" className="px-6 py-3">
                          <div className="text-[11px] font-bold text-slate-700 mb-2">Complete Timeline for {line.name} ({sched.items.length} styles)</div>
                          {sched.items.length === 0 ? (
                            <div className="text-xs text-slate-400">No styles assigned to {line.name}.</div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                              {sched.items.map((it) => (
                                <div key={it.ocNo} className="bg-white p-2.5 rounded-lg border border-slate-200 text-xs">
                                  <div className="font-bold text-slate-900">{it.style} ({it.ocNo})</div>
                                  <div className="text-slate-500">Qty: {formatNum(it.qty)} | {isoToDDMMYYYY(it.startDate)} → {isoToDDMMYYYY(it.endDate)}</div>
                                  <div className="text-slate-500">Delivery: {isoToDDMMYYYY(it.delDate)} ({it.bufferDays >= 0 ? `+${it.bufferDays}d` : `${it.bufferDays}d`})</div>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
