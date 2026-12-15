import { useState } from 'react';
import { computeLineSchedule, formatNum, isoToDDMMYYYY } from '../utils/scheduler';

export default function DashboardTab({ state, onNavigate }) {
  const [lineFilter, setLineFilter] = useState('ALL');
  const [deliveryFilter, setDeliveryFilter] = useState('ALL');

  const todayISO = new Date().toISOString().slice(0, 10);
  const actualByOc = {};
  (state.dailyProduction || []).forEach((d) => {
    actualByOc[d.ocNo] = (actualByOc[d.ocNo] || 0) + Number(d.actualQty || 0);
  });

  const lineSummaries = state.lines.map((line) => {
    const sched = computeLineSchedule(state, line.id, 'Sewing');
    const plannedTotal = sched.items.reduce((s, i) => s + i.qty, 0);
    const actualTotal = sched.items.reduce((s, i) => s + (actualByOc[i.ocNo] || 0), 0);
    const running = sched.items.find((i) => i.startDate <= todayISO && i.endDate >= todayISO) || sched.items[0] || null;
    const delayedCount = sched.items.filter((i) => i.isDelayed).length;
    return { line, sched, plannedTotal, actualTotal, running, delayedCount };
  });

  const allScheduledItems = lineSummaries.flatMap((ls) =>
    ls.sched.items.map((it) => ({ ...it, lineId: ls.line.id, lineName: ls.line.name, actual: actualByOc[it.ocNo] || 0 }))
  );

  const filteredItems = allScheduledItems.filter((it) => {
    if (lineFilter !== 'ALL' && String(it.lineId) !== lineFilter) return false;
    if (deliveryFilter === 'DELAYED' && !it.isDelayed) return false;
    if (deliveryFilter === 'AT_RISK' && (it.isDelayed || it.bufferDays > 2)) return false;
    if (deliveryFilter === 'ON_TRACK' && (it.isDelayed || it.bufferDays <= 2)) return false;
    return true;
  });

  const activeOrders = state.orders.filter((o) => o.status === 'Open').length;
  const completedOrders = state.orders.filter((o) => o.status === 'Closed').length;
  const runningStyles = lineSummaries.filter((l) => l.running).length;
  const upcomingStyles = Math.max(0, allScheduledItems.length - runningStyles);
  const delayedOrders = allScheduledItems.filter((i) => i.isDelayed).length;
  const criticalOrders = allScheduledItems.filter((i) => i.isDelayed && Math.abs(i.bufferDays) >= 3).length;
  const atRiskOrders = allScheduledItems.filter((i) => !i.isDelayed && i.bufferDays <= 2).length;
  const readyNextStage = allScheduledItems.filter((i) => i.actual >= i.qty).length;

  const kpis = [
    { label: 'Total Production Lines', value: state.lines.length, tone: 'text-slate-900' },
    { label: 'Total Active Orders', value: activeOrders, tone: 'text-slate-900' },
    { label: 'Running Styles', value: runningStyles, tone: 'text-emerald-700' },
    { label: 'Upcoming Styles', value: upcomingStyles, tone: 'text-slate-900' },
    { label: 'Completed Orders', value: completedOrders, tone: 'text-emerald-700' },
    { label: 'Delayed Orders', value: delayedOrders, tone: delayedOrders > 0 ? 'text-red-700' : 'text-slate-900' },
    { label: 'Critical Orders', value: criticalOrders, tone: criticalOrders > 0 ? 'text-red-700' : 'text-slate-900' },
    { label: 'Orders at Risk', value: atRiskOrders, tone: atRiskOrders > 0 ? 'text-amber-700' : 'text-slate-900' },
    { label: 'Ready for Next Stage', value: readyNextStage, tone: 'text-emerald-700' }
  ];

  return (
    <section className="space-y-4">
      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Planning Dashboard</h2>
          <p className="text-[11px] text-slate-500">Calculated from imported planning data and synchronized IoT production records.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={lineFilter}
            onChange={(e) => setLineFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium"
          >
            <option value="ALL">All Lines</option>
            {state.lines.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
          <select
            value={deliveryFilter}
            onChange={(e) => setDeliveryFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium"
          >
            <option value="ALL">All Delivery Status</option>
            <option value="ON_TRACK">On Track (Green)</option>
            <option value="AT_RISK">At Risk (Amber)</option>
            <option value="DELAYED">Delayed (Red)</option>
          </select>
        </div>
      </div>

      {/* 9 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-2.5">
        {kpis.map((k) => (
          <div key={k.label} className="bg-white rounded-xl border border-slate-200 p-3">
            <div className="text-[10px] font-semibold text-slate-500 leading-tight">{k.label}</div>
            <div className={`text-xl font-black mt-1 ${k.tone}`}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Line-wise Performance & Planned vs Actual */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900">Line-wise Production Performance &amp; Capacity Utilization</h3>
            <button onClick={() => onNavigate('planning')} className="text-[11px] font-semibold text-blue-600 hover:underline">
              Open Line Planning
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <tr>
                  <th className="px-3 py-2">Line</th>
                  <th className="px-3 py-2">Running Style</th>
                  <th className="px-3 py-2 text-right">Planned Qty</th>
                  <th className="px-3 py-2 text-right">Actual (IoT)</th>
                  <th className="px-3 py-2 text-right">Daily Cap</th>
                  <th className="px-3 py-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lineSummaries.map((ls) => (
                  <tr key={ls.line.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2 font-bold text-slate-900">{ls.line.name}</td>
                    <td className="px-3 py-2">{ls.running ? `${ls.running.style} (${ls.running.ocNo})` : <span className="text-slate-400">Idle</span>}</td>
                    <td className="px-3 py-2 text-right font-semibold">{formatNum(ls.plannedTotal)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{formatNum(ls.actualTotal)}</td>
                    <td className="px-3 py-2 text-right">{formatNum(ls.line.cap.Sewing)}/d</td>
                    <td className="px-3 py-2 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        ls.delayedCount > 0 ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {ls.delayedCount > 0 ? `${ls.delayedCount} Delayed` : 'On Track'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Delayed & At-Risk Summary */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900">Order Delivery Status ({filteredItems.length})</h3>
            <button onClick={() => onNavigate('alerts')} className="text-[11px] font-semibold text-blue-600 hover:underline">
              View Alerts
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
            {filteredItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">No matching scheduled orders.</div>
            ) : (
              filteredItems.map((it) => (
                <div key={`${it.lineId}-${it.ocNo}`} className="px-4 py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{it.style} <span className="font-normal text-slate-500">({it.lineName})</span></div>
                    <div className="text-[11px] text-slate-500">
                      {it.ocNo} • Forecast: {isoToDDMMYYYY(it.endDate)} • Del: {isoToDDMMYYYY(it.delDate)}
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    it.isDelayed
                      ? 'bg-red-100 text-red-700'
                      : it.bufferDays <= 2
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {it.isDelayed ? `${Math.abs(it.bufferDays)}d Late` : `+${it.bufferDays}d Buffer`}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
