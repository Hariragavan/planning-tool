import { computeLineSchedule, isoToDDMMYYYY } from '../utils/scheduler';

export default function AlertsTab({ state, onOpenLinePlanner, onResolveAlert }) {
  const liveAlerts = [];
  state.lines.forEach((line) => {
    const sched = computeLineSchedule(state, line.id, 'Sewing');
    sched.items.forEach((it) => {
      if (it.isDelayed) {
        liveAlerts.push({
          id: `live-delay-${line.id}-${it.ocNo}`,
          severity: 'RED',
          category: 'Order Delivery Delayed',
          ocNo: it.ocNo,
          style: it.style,
          lineId: line.id,
          originalDelDate: it.delDate,
          forecastEndDate: it.endDate,
          delayDays: Math.abs(it.bufferDays),
          reason: `${line.name} forecast completion (${isoToDDMMYYYY(it.endDate)}) exceeds delivery date (${isoToDDMMYYYY(it.delDate)}).`,
          suggestedAction: 'Reassign to an alternative line or increase daily capacity.'
        });
      } else if (it.bufferDays <= 2) {
        liveAlerts.push({
          id: `live-risk-${line.id}-${it.ocNo}`,
          severity: 'AMBER',
          category: 'Order Delivery Risk',
          ocNo: it.ocNo,
          style: it.style,
          lineId: line.id,
          originalDelDate: it.delDate,
          forecastEndDate: it.endDate,
          delayDays: 0,
          reason: `Tight buffer (+${it.bufferDays} days) on ${line.name}.`,
          suggestedAction: 'Monitor daily IoT output closely.'
        });
      }
    });
  });

  const savedAlerts = (state.alerts || []).filter((a) => !a.resolved);

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Alerts &amp; Notifications ({liveAlerts.length + savedAlerts.length})</h2>
          <p className="text-xs text-slate-500">RED = Critical delay, AMBER = Tight buffer / risk, GREEN = On track.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
        {liveAlerts.length === 0 && savedAlerts.length === 0 ? (
          <div className="p-8 text-center text-xs text-emerald-700 font-semibold">
            All scheduled orders are currently GREEN (On Track).
          </div>
        ) : (
          [...liveAlerts, ...savedAlerts].map((a) => (
            <div key={a._id || a.id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    a.severity === 'RED' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {a.severity}
                  </span>
                  <span className="text-xs font-bold text-slate-900">{a.category}</span>
                  <span className="text-xs text-slate-500">• {a.style} ({a.ocNo}) • Line {a.lineId}</span>
                </div>
                <p className="text-xs text-slate-600">{a.reason}</p>
                <p className="text-[11px] text-slate-500">Suggested Action: {a.suggestedAction}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={onOpenLinePlanner}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-100"
                >
                  Open Planner
                </button>
                {a._id && (
                  <button
                    onClick={() => onResolveAlert(a._id)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                  >
                    Resolve
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
