import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertCircle, Clock3, RefreshCw } from 'lucide-react';
import { api } from '../api/client';
import { formatNum, isoToDDMMYYYY } from '../utils/scheduler';

const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

export default function ProductionMonitoringTab() {
  const [production, setProduction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const refreshProduction = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const snapshot = await api.getLiveProduction(new Date().toISOString().slice(0, 10));
      setProduction(snapshot);
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to load live production data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    refreshProduction();
    const timer = window.setInterval(() => refreshProduction(), REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [refreshProduction]);

  const hours = production?.hours || [];
  const rows = production?.rows || [];

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <Activity className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Live Production by Hour</h2>
                <p className="text-xs text-slate-500">Floor output from the live production API</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
              <span>Production date: <strong className="text-slate-700">{production?.date ? isoToDDMMYYYY(production.date) : isoToDDMMYYYY(new Date().toISOString().slice(0, 10))}</strong></span>
              <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" />Auto refresh every 5 minutes</span>
              {production?.fetchedAt && <span>Updated {new Date(production.fetchedAt).toLocaleTimeString()}</span>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => refreshProduction(true)}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-wait disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Refreshing…' : 'Refresh now'}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div><strong>Live data refresh failed.</strong> {error}{production && <span className="block pt-1 text-red-600">Showing the last successful snapshot.</span>}</div>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div>
            <h3 className="text-xs font-bold text-slate-900">Line and style output</h3>
            <p className="mt-0.5 text-[11px] text-slate-500">Hourly cells show pieces reported for each line and style.</p>
          </div>
          {production && <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">{rows.length} styles · {formatNum(production.totalPcs)} pcs</span>}
        </div>
        <div className="max-h-[calc(100vh-310px)] overflow-auto">
          <table className="w-full min-w-max border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="sticky left-0 z-20 min-w-24 border-r border-slate-200 bg-slate-50 px-4 py-3">Line</th>
                <th className="min-w-40 px-4 py-3">Style name / code</th>
                {hours.map((hour) => <th key={hour} className="min-w-24 px-4 py-3 text-right">{hour.toUpperCase()}</th>)}
                <th className="min-w-28 border-l border-slate-200 px-4 py-3 text-right">Total pieces</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={3 + hours.length} className="px-4 py-12 text-center text-slate-500">Loading live production data…</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={3 + hours.length} className="px-4 py-12 text-center text-slate-500">{error ? 'Production data is unavailable.' : 'No line output was reported for this date.'}</td></tr>
              ) : rows.map((row) => (
                <tr key={`${row.lineId}-${row.style}`} className="hover:bg-blue-50/40">
                  <td className="sticky left-0 border-r border-slate-100 bg-white px-4 py-3 font-bold text-slate-800">Line {row.lineId}</td>
                  <td className="px-4 py-3 font-semibold text-slate-700">{row.style}</td>
                  {hours.map((hour) => {
                    const output = Number(row.hourly?.[hour]) || 0;
                    return <td key={hour} className={`px-4 py-3 text-right font-semibold tabular-nums ${output ? 'text-blue-700' : 'text-slate-300'}`}>{formatNum(output)}</td>;
                  })}
                  <td className="border-l border-slate-100 px-4 py-3 text-right font-black tabular-nums text-slate-900">{formatNum(row.totalPcs)}</td>
                </tr>
              ))}
            </tbody>
            {rows.length > 0 && (
              <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-800">
                <tr>
                  <td colSpan={2} className="sticky left-0 bg-slate-50 px-4 py-3">Total output</td>
                  {hours.map((hour) => {
                    const total = rows.reduce((sum, row) => sum + (Number(row.hourly?.[hour]) || 0), 0);
                    return <td key={hour} className="px-4 py-3 text-right tabular-nums">{formatNum(total)}</td>;
                  })}
                  <td className="border-l border-slate-200 px-4 py-3 text-right tabular-nums">{formatNum(production.totalPcs)}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </section>
  );
}
