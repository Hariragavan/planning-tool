import { useState } from 'react';
import { computeLineSchedule, isoToDDMMYYYY } from '../utils/scheduler';

export default function PlanDailyTab({ state, onUpdateDailyQty, onToggleDailyLock }) {
  const [procFilter, setProcFilter] = useState('ALL');
  const [lineFilter, setLineFilter] = useState('ALL');

  const allRows = [];
  const mpByDate = {};

  ['Cutting', 'Sewing', 'Checking'].forEach((proc) => {
    state.lines.forEach((line) => {
      const sched = computeLineSchedule(state, line.id, proc);
      sched.items.forEach((item) => {
        item.dailyBreakdown.forEach((d) => {
          if (proc === 'Sewing') mpByDate[d.date] = (mpByDate[d.date] || 0) + Number(item.mpDay);
          if ((procFilter === 'ALL' || procFilter === proc) && (lineFilter === 'ALL' || String(line.id) === lineFilter)) {
            allRows.push({
              ...d,
              process: proc,
              lineId: line.id,
              lineName: line.name,
              ocNo: item.ocNo,
              style: item.style,
              mp: proc === 'Sewing' ? item.mpDay : '-'
            });
          }
        });
      });
    });
  });

  allRows.sort((a, b) => a.date.localeCompare(b.date) || a.lineId - b.lineId);
  const mpDates = Object.keys(mpByDate).sort().slice(0, 14);

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-5">
        <h3 className="text-sm font-bold text-slate-900 mb-1">Sewing Manpower Calendar (Daily MP Rollup across Lines 1–10)</h3>
        <p className="text-xs text-slate-500 mb-3">Total Sewing operators required per working day (Sundays & Holidays automatically skipped).</p>
        <div className="flex gap-2.5 overflow-x-auto pb-2">
          {mpDates.length === 0 ? (
            <div className="text-xs text-slate-400">No sewing schedules yet.</div>
          ) : (
            mpDates.map((dt) => (
              <div key={dt} className="min-w-[105px] p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center shrink-0">
                <div className="text-[10px] font-semibold text-slate-500">{isoToDDMMYYYY(dt)}</div>
                <div className="text-base font-black text-blue-700 mt-0.5">{mpByDate[dt]}</div>
                <div className="text-[10px] text-slate-400">Operators</div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Plan Daily Breakdown (Inline Edit & 🔒 Row Lock)</h3>
            <p className="text-xs text-slate-500">Locked rows are highlighted in amber and protected from being overwritten during AI Auto-Plan.</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={procFilter}
              onChange={(e) => setProcFilter(e.target.value)}
              className="px-3.5 py-1.5 text-xs rounded-full border border-slate-300 bg-white font-medium"
            >
              <option value="ALL">All Processes</option>
              <option value="Cutting">Cutting</option>
              <option value="Sewing">Sewing</option>
              <option value="Checking">Checking</option>
            </select>
            <select
              value={lineFilter}
              onChange={(e) => setLineFilter(e.target.value)}
              className="px-3.5 py-1.5 text-xs rounded-full border border-slate-300 bg-white font-medium"
            >
              <option value="ALL">All Lines</option>
              {state.lines.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto max-h-[540px]">
          <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold sticky top-0 z-10">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Line</th>
                <th className="px-4 py-3">Process</th>
                <th className="px-4 py-3">OC NO</th>
                <th className="px-4 py-3">Style No</th>
                <th className="px-4 py-3 text-right">Planned Qty (Inline Edit)</th>
                <th className="px-4 py-3 text-right">Sewing MP/Day</th>
                <th className="px-4 py-3 text-center">Lock Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allRows.slice(0, 150).map((r) => (
                <tr key={r.lockKey} className={`hover:bg-slate-50 ${r.locked ? 'bg-amber-50/70' : ''}`}>
                  <td className="px-4 py-2 font-semibold">{isoToDDMMYYYY(r.date)}</td>
                  <td className="px-4 py-2 font-semibold">{r.lineName}</td>
                  <td className="px-4 py-2">{r.process}</td>
                  <td className="px-4 py-2 text-blue-700 font-medium">{r.ocNo}</td>
                  <td className="px-4 py-2">{r.style}</td>
                  <td className="px-4 py-2 text-right">
                    <input
                      type="number"
                      defaultValue={r.qty}
                      key={`${r.lockKey}-${r.qty}`}
                      min="0"
                      step="50"
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val) && val !== r.qty) {
                          onUpdateDailyQty(r.lockKey, val);
                        }
                      }}
                      className="w-24 px-2 py-1 text-right rounded-lg border border-slate-300 font-bold text-xs bg-white"
                    />
                  </td>
                  <td className="px-4 py-2 text-right font-semibold">{r.mp}</td>
                  <td className="px-4 py-2 text-center">
                    <button
                      onClick={() => onToggleDailyLock(r.lockKey, r.qty)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-colors ${
                        r.locked
                          ? 'bg-amber-500 text-white border-amber-600'
                          : 'bg-white text-slate-500 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      {r.locked ? '🔒 Locked' : '🔓 Unlocked'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
