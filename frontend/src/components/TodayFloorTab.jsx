import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, CheckCircle2, AlertTriangle, Activity, Layers, ArrowRight } from 'lucide-react';
import { api } from '../api/client';

export default function TodayFloorTab({ state, onRefreshState, onNavigate }) {
  const [liveRows, setLiveRows] = useState([]);
  const [liveDate, setLiveDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [msg, setMsg] = useState('');

  const loadLive = async () => {
    setLoading(true);
    try {
      const res = await api.getLiveProduction();
      setLiveRows(Array.isArray(res?.rows) ? res.rows : []);
      setLiveDate(res?.date || new Date().toISOString().slice(0, 10));
    } catch {
      setLiveRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLive();
  }, []);

  const floorRows = useMemo(() => {
    const lines = state?.lines || [];
    const schedules = state?.schedules?.Sewing || {};
    const liveByLine = new Map();
    liveRows.forEach((r) => {
      const lid = Number(String(r.lineId || r.lineNo || '').match(/\d+/)?.[0] || 0);
      if (!lid) return;
      if (!liveByLine.has(lid)) liveByLine.set(lid, []);
      liveByLine.get(lid).push(r);
    });

    return lines.map((line) => {
      const schedList = schedules[line.id] || [];
      const currentSched = schedList[0] || null;
      const target = Number(currentSched?.daily || line.cap?.Sewing || 900);
      const liveList = liveByLine.get(line.id) || [];
      const actual = liveList.reduce((s, r) => s + Number(r.totalPcs ?? r.totalPieces ?? 0), 0);
      const runningStyle = liveList.map((r) => r.style || r.styleNo).filter(Boolean).join(', ') || currentSched?.ocNo || '-';
      const remaining = Math.max(0, target - actual);
      const pct = target > 0 ? Math.round((actual / target) * 100) : 0;
      return {
        lineId: line.id,
        lineName: line.name || `Line ${line.id}`,
        style: runningStyle,
        target,
        actual,
        remaining,
        pct
      };
    });
  }, [state, liveRows]);

  const totals = useMemo(() => {
    const target = floorRows.reduce((s, r) => s + r.target, 0);
    const actual = floorRows.reduce((s, r) => s + r.actual, 0);
    const remaining = Math.max(0, target - actual);
    const pct = target > 0 ? Math.round((actual / target) * 100) : 0;
    return { target, actual, remaining, pct };
  }, [floorRows]);

  const handleAutoRollover = async () => {
    setSyncing(true);
    setMsg('');
    try {
      const res = await api.syncLiveRollover();
      setMsg(`Synced ${res.liveDate}: ${res.updatedCount} line(s) rolled over to next working day.`);
      if (onRefreshState) await onRefreshState();
      await loadLive();
    } catch (err) {
      setMsg(err.message || 'Rollover sync failed');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Today's Floor — Live IoT vs. Target</h1>
          <p className="text-sm text-slate-500">
            Date: <strong>{liveDate || 'Today'}</strong> • Real-time floor output compared against today's planned targets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadLive}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh IoT
          </button>
          <button
            type="button"
            onClick={handleAutoRollover}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 disabled:opacity-50"
          >
            <Activity className="w-3.5 h-3.5" />
            {syncing ? 'Syncing...' : 'Auto-Rollover Remaining'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate?.('studio')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700"
          >
            <Layers className="w-3.5 h-3.5" />
            Open 10-Line Plan
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {msg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-xs font-medium">
          {msg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="text-xs text-slate-500">Today's Total Target</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{totals.target.toLocaleString()} pcs</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="text-xs text-slate-500">Live IoT Output</div>
          <div className="text-2xl font-bold text-indigo-600 mt-1">{totals.actual.toLocaleString()} pcs</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="text-xs text-slate-500">Remaining Today</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{totals.remaining.toLocaleString()} pcs</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm">
          <div className="text-xs text-slate-500">Floor Achievement</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{totals.pct}%</div>
        </div>
      </div>

      {/* Floor Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Line</th>
                <th className="px-4 py-3">Running Style</th>
                <th className="px-4 py-3">Today's Target</th>
                <th className="px-4 py-3">Live IoT Output</th>
                <th className="px-4 py-3">Remaining</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {floorRows.map((r) => (
                <tr key={r.lineId} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{r.lineName}</td>
                  <td className="px-4 py-3 font-medium text-indigo-700">{r.style}</td>
                  <td className="px-4 py-3">{r.target.toLocaleString()}</td>
                  <td className="px-4 py-3 font-bold text-slate-900">{r.actual.toLocaleString()}</td>
                  <td className="px-4 py-3 text-amber-700 font-medium">{r.remaining.toLocaleString()}</td>
                  <td className="px-4 py-3">
                    {r.pct >= 100 ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Completed ({r.pct}%)
                      </span>
                    ) : r.actual > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700">
                        <AlertTriangle className="w-3.5 h-3.5" /> Running ({r.pct}%)
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-500">
                        Idle
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
