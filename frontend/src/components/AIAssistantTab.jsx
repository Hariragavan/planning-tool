import { useState } from 'react';
import { computeLineSchedule, formatNum, isoToDDMMYYYY, simulateDropOnLine } from '../utils/scheduler';

export default function AIAssistantTab({ state, onAssignToLine }) {
  const [selectedOc, setSelectedOc] = useState(state.orders.find((o) => o.status === 'Open')?.ocNo || '');
  const selectedOrder = state.orders.find((o) => o.ocNo === selectedOc);

  const evaluations = selectedOrder
    ? state.lines.map((line) => {
        const currentSched = computeLineSchedule(state, line.id, 'Sewing');
        const sim = simulateDropOnLine(state, line.id, selectedOrder.ocNo, 'Sewing');
        const hasDelayedExisting = currentSched.items.some((i) => i.isDelayed);
        let status = 'RECOMMENDED';
        let explanation = `Fits on ${line.name} starting ${isoToDDMMYYYY(sim.droppedItem.startDate)} and finishes ${isoToDDMMYYYY(sim.droppedItem.endDate)} with +${sim.droppedItem.bufferDays} days buffer.`;

        if (hasDelayedExisting) {
          status = 'NOT_RECOMMENDED';
          explanation = `${line.name} already has a delayed order in its queue.`;
        } else if (!sim.fits) {
          status = 'ALTERNATIVE';
          explanation = `Misses delivery date (${isoToDDMMYYYY(selectedOrder.delDate)}) by ${Math.abs(sim.droppedItem.bufferDays)} days at ${formatNum(line.cap.Sewing)}/day. Additional daily capacity required.`;
        }

        return {
          line,
          sim,
          status,
          explanation
        };
      }).sort((a, b) => b.sim.droppedItem.bufferDays - a.sim.droppedItem.bufferDays)
    : [];

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">AI Planning Assistant (Deterministic Cross-Line Engine)</h2>
          <p className="text-xs text-slate-500">Evaluates every sewing line with explainable feasibility, delivery buffer, and capacity impact. Works 100% offline.</p>
        </div>
        <select
          value={selectedOc}
          onChange={(e) => setSelectedOc(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white min-w-[260px]"
        >
          {state.orders.filter((o) => o.status === 'Open').map((o) => (
            <option key={o.ocNo} value={o.ocNo}>
              {o.style} ({o.ocNo}) — {formatNum(o.prodQty || o.ordQty)} pcs • Del: {isoToDDMMYYYY(o.delDate)}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
              <tr>
                <th className="px-3 py-2.5">Line</th>
                <th className="px-3 py-2.5">Recommendation</th>
                <th className="px-3 py-2.5">Start → End</th>
                <th className="px-3 py-2.5 text-center">Buffer</th>
                <th className="px-3 py-2.5">AI Explanation</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {evaluations.map(({ line, sim, status, explanation }) => (
                <tr key={line.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-bold text-slate-900">{line.name}</td>
                  <td className="px-3 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      status === 'RECOMMENDED'
                        ? 'bg-emerald-100 text-emerald-700'
                        : status === 'ALTERNATIVE'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-red-100 text-red-700'
                    }`}>
                      {status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">{isoToDDMMYYYY(sim.droppedItem.startDate)} → {isoToDDMMYYYY(sim.droppedItem.endDate)}</td>
                  <td className={`px-3 py-2.5 text-center font-bold ${sim.droppedItem.bufferDays >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {sim.droppedItem.bufferDays >= 0 ? `+${sim.droppedItem.bufferDays}d` : `${sim.droppedItem.bufferDays}d`}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{explanation}</td>
                  <td className="px-3 py-2.5 text-right">
                    {status === 'RECOMMENDED' && (
                      <button
                        onClick={() => onAssignToLine(line.id, selectedOrder.ocNo)}
                        className="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold"
                      >
                        Assign
                      </button>
                    )}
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
