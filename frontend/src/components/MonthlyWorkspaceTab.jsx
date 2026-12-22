import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar, Plus, CheckCircle2, RefreshCw, Sparkles, Check, X, History, Lock
} from 'lucide-react';
import { api } from '../api/client';

export default function MonthlyWorkspaceTab({ state, onToast }) {
  const [plans, setPlans] = useState([]);
  const [activePlan, setActivePlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ganttMode, setGanttMode] = useState('monthly'); // 'monthly' | 'rolling20' | '3m' | '6m' | '12m' | 'mrp' | 'tna' | 'scenario'
  const [lineFilter, setLineFilter] = useState('ALL');
  const [mrpData, setMrpData] = useState({ totalThreadDemand: 0, rows: [] });
  const [tnaList, setTnaList] = useState([]);
  const [effDelta, setEffDelta] = useState(5);
  const [mpDelta, setMpDelta] = useState(0);
  const [scenarioRes, setScenarioRes] = useState(null);

  // New Monthly Plan modal/form
  const [showNewPlan, setShowNewPlan] = useState(false);
  const [newPlan, setNewPlan] = useState({
    planName: `Plan ${new Date().toISOString().slice(0, 7)}`,
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    factory: 'HO',
    floor: 'Floor 1'
  });

  // Add Allocation form
  const [allocForm, setAllocForm] = useState({
    lineId: String(state?.lines?.[0]?.id || 1),
    styleNumber: '',
    styleName: '',
    category: 'Men',
    orderNo: '',
    orderQty: 1000,
    plannedQty: 1000,
    sam: 0,
    efficiency: 70,
    workingMinutes: 480,
    allocatedManpower: 15,
    startDate: new Date().toISOString().slice(0, 10),
    deliveryDate: '',
    priority: 'Medium'
  });

  const loadPlans = async () => {
    setLoading(true);
    try {
      const data = await api.getMonthlyPlans();
      const list = Array.isArray(data) ? data : [];
      setPlans(list);
      if (list.length > 0 && !activePlan) setActivePlan(list[0]);
    } catch (err) {
      onToast?.(err.message || 'Failed to load monthly plans', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const handleCreatePlan = async (e) => {
    e.preventDefault();
    try {
      const created = await api.createMonthlyPlan(newPlan);
      setPlans((p) => [created, ...p]);
      setActivePlan(created);
      setShowNewPlan(false);
      onToast?.('Monthly plan created', 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to create plan', 'error');
    }
  };

  const handleFetchMasterForStyle = async (styleNo) => {
    if (!styleNo.trim()) return;
    try {
      const res = await api.getSmartSetup(styleNo.trim(), allocForm.lineId, allocForm.category);
      if (res) {
        setAllocForm((p) => ({
          ...p,
          styleName: res.styleInfo?.styleName || p.styleName,
          sam: Number(res.capacity?.totalObSam || p.sam || 0),
          allocatedManpower: Number(res.manpower?.requiredOperators || p.allocatedManpower || 15)
        }));
        onToast?.('Loaded Master Data suggestions', 'success');
      }
    } catch {
      // ignore
    }
  };

  // Required Manpower = (PlannedQty * SAM) / (WorkingMinutes * Efficiency)
  const reqManpower = useMemo(() => {
    const sam = Number(allocForm.sam) || 0;
    const qty = Number(allocForm.plannedQty) || 0;
    const mins = Number(allocForm.workingMinutes) || 480;
    const eff = (Number(allocForm.efficiency) || 70) / 100;
    if (sam <= 0 || qty <= 0) return 0;
    const dailyTarget = Math.round(((Number(allocForm.allocatedManpower) || 15) * mins * eff) / sam);
    return Math.ceil((Math.min(qty, dailyTarget || qty) * sam) / (mins * eff));
  }, [allocForm]);

  const handleAddAllocation = async (e) => {
    e.preventDefault();
    if (!activePlan) return;
    const sam = Number(allocForm.sam) || 0;
    const mins = Number(allocForm.workingMinutes) || 480;
    const eff = (Number(allocForm.efficiency) || 70) / 100;
    const mp = Number(allocForm.allocatedManpower) || 15;
    const dailyTarget = sam > 0 ? Math.max(1, Math.round((mp * mins * eff) / sam)) : 500;
    const days = Math.max(1, Math.ceil((Number(allocForm.plannedQty) || 0) / dailyTarget));
    const endDate = new Date(new Date(allocForm.startDate).getTime() + (days - 1) * 86400000).toISOString().slice(0, 10);

    const nextAllocs = [
      ...(activePlan.allocations || []),
      {
        ...allocForm,
        lineId: Number(allocForm.lineId),
        orderQty: Number(allocForm.orderQty) || 0,
        plannedQty: Number(allocForm.plannedQty) || 0,
        sam,
        efficiency: Number(allocForm.efficiency) || 70,
        workingMinutes: mins,
        requiredManpower: reqManpower,
        allocatedManpower: mp,
        dailyTarget,
        endDate,
        actualQty: 0
      }
    ];

    try {
      const updated = await api.updateMonthlyPlan(activePlan._id, { allocations: nextAllocs, status: 'Calculated' });
      setActivePlan(updated);
      setPlans((p) => p.map((x) => (x._id === updated._id ? updated : x)));

      // Also sync to Order & Schedule so it appears on Visual Planning Gantt chart
      await api.createOrder({
        ocNo: allocForm.styleNumber.trim(),
        style: allocForm.styleNumber.trim(),
        buyer: 'PLAN',
        qty: Number(allocForm.plannedQty) || 1000,
        ordQty: Number(allocForm.orderQty) || Number(allocForm.plannedQty) || 1000,
        prodQty: Number(allocForm.plannedQty) || 1000,
        bal: Number(allocForm.plannedQty) || 1000,
        delDate: allocForm.deliveryDate || endDate,
        status: 'Open'
      }).catch(() => {});

      await api.assignSchedule({
        process: 'Sewing',
        lineId: Number(allocForm.lineId),
        ocNo: allocForm.styleNumber.trim(),
        qty: Number(allocForm.plannedQty) || 1000,
        daily: dailyTarget,
        mp,
        startDate: allocForm.startDate
      }).catch(() => {});

      onToast?.('Style added to monthly plan & Visual Planning Gantt', 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to add style', 'error');
    }
  };

  const handleConfirmBaseline = async () => {
    if (!activePlan) return;
    try {
      const updated = await api.confirmMonthlyPlan(activePlan._id);
      setActivePlan(updated);
      setPlans((p) => p.map((x) => (x._id === updated._id ? updated : x)));
      onToast?.('Monthly baseline confirmed and locked', 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to confirm plan', 'error');
    }
  };

  const handleSyncIot = async () => {
    if (!activePlan) return;
    try {
      const res = await api.syncMonthlyPlanIot(activePlan._id);
      setActivePlan(res.plan);
      setPlans((p) => p.map((x) => (x._id === res.plan._id ? res.plan : x)));
      onToast?.(`IoT synced (${res.liveDate}). Unmatched: ${res.unmatchedIot?.length || 0}`, 'success');
    } catch (err) {
      onToast?.(err.message || 'IoT sync failed', 'error');
    }
  };

  const handleReviewSuggestion = async (sugId, status) => {
    if (!activePlan) return;
    try {
      const updated = await api.reviewMonthlySuggestion(activePlan._id, sugId, { status });
      setActivePlan(updated);
      setPlans((p) => p.map((x) => (x._id === updated._id ? updated : x)));
      onToast?.(`Suggestion ${status}`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to update suggestion', 'error');
    }
  };

  const allocs = useMemo(() => {
    const list = activePlan?.allocations || [];
    if (lineFilter === 'ALL') return list;
    return list.filter((a) => String(a.lineId) === lineFilter);
  }, [activePlan, lineFilter]);

  const kpis = useMemo(() => {
    const totalPlanned = allocs.reduce((s, a) => s + (Number(a.plannedQty) || 0), 0);
    const totalActual = allocs.reduce((s, a) => s + (Number(a.actualQty) || 0), 0);
    const remaining = Math.max(0, totalPlanned - totalActual);
    const ach = totalPlanned > 0 ? Math.round((totalActual / totalPlanned) * 100) : 0;
    const linesCount = new Set(allocs.map((a) => a.lineId)).size;
    return { totalPlanned, totalActual, remaining, ach, linesCount, activeStyles: allocs.length };
  }, [allocs]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-indigo-600" />
            Production Line Planning (Monthly Workspace)
          </h1>
          <p className="text-sm text-slate-500">
            Centralized monthly planning, manpower & capacity, Gantt schedule, baseline protection, and IoT rescheduling.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activePlan?._id || ''}
            onChange={(e) => setActivePlan(plans.find((p) => p._id === e.target.value) || null)}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
          >
            {plans.map((p) => (
              <option key={p._id} value={p._id}>{p.planName} ({p.status})</option>
            ))}
          </select>
          <button type="button" onClick={() => setShowNewPlan((v) => !v)} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg">
            <Plus className="w-3.5 h-3.5" /> New Monthly Plan
          </button>
          {activePlan && activePlan.status !== 'Confirmed' && (
            <button type="button" onClick={handleConfirmBaseline} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg">
              <Lock className="w-3.5 h-3.5" /> Confirm Baseline
            </button>
          )}
          {activePlan && (
            <button type="button" onClick={handleSyncIot} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50">
              <RefreshCw className="w-3.5 h-3.5" /> Sync IoT Actuals
            </button>
          )}
        </div>
      </div>

      {/* Dashboard KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
        {[
          { label: 'Monthly Planned', val: kpis.totalPlanned.toLocaleString() },
          { label: 'Actual Production', val: kpis.totalActual.toLocaleString() },
          { label: 'Remaining Qty', val: kpis.remaining.toLocaleString() },
          { label: 'Achievement %', val: `${kpis.ach}%` },
          { label: 'Active Lines', val: kpis.linesCount },
          { label: 'Active Styles', val: kpis.activeStyles }
        ].map((c) => (
          <div key={c.label} className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm">
            <div className="text-[11px] text-slate-500">{c.label}</div>
            <div className="text-lg font-bold text-slate-900">{c.val}</div>
          </div>
        ))}
      </div>

      {showNewPlan && (
        <form onSubmit={handleCreatePlan} className="bg-white border border-indigo-200 rounded-xl p-4 shadow-sm grid grid-cols-2 sm:grid-cols-6 gap-3 items-end text-xs">
          <input type="text" required placeholder="Plan Name" value={newPlan.planName} onChange={(e) => setNewPlan({ ...newPlan, planName: e.target.value })} className="px-2.5 py-1.5 border rounded-lg" />
          <input type="number" min="1" max="12" required value={newPlan.month} onChange={(e) => setNewPlan({ ...newPlan, month: e.target.value })} className="px-2.5 py-1.5 border rounded-lg" />
          <input type="number" required value={newPlan.year} onChange={(e) => setNewPlan({ ...newPlan, year: e.target.value })} className="px-2.5 py-1.5 border rounded-lg" />
          <input type="date" required value={newPlan.startDate} onChange={(e) => setNewPlan({ ...newPlan, startDate: e.target.value })} className="px-2.5 py-1.5 border rounded-lg" />
          <input type="date" required value={newPlan.endDate} onChange={(e) => setNewPlan({ ...newPlan, endDate: e.target.value })} className="px-2.5 py-1.5 border rounded-lg" />
          <button type="submit" className="px-3 py-1.5 font-semibold text-white bg-indigo-600 rounded-lg">Create Plan</button>
        </form>
      )}

      {/* Planning Input & Master Data Suggestions */}
      {activePlan && (
        <form onSubmit={handleAddAllocation} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <div className="flex justify-between items-center text-xs font-bold text-slate-800">
            <span className="flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-indigo-600" /> Add Style to {activePlan.planName}</span>
            <span className="text-slate-500 font-normal">Req. Manpower: <strong>{reqManpower}</strong></span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
            <select value={allocForm.lineId} onChange={(e) => setAllocForm({ ...allocForm, lineId: e.target.value })} className="px-2 py-1.5 border rounded-lg bg-white">
              {(state?.lines || []).map((l) => <option key={l.id} value={String(l.id)}>Line {l.id}</option>)}
              {(!state?.lines || state.lines.length === 0) && <option value="1">Line 1</option>}
            </select>
            <input type="text" required placeholder="Style Number *" value={allocForm.styleNumber} onChange={(e) => setAllocForm({ ...allocForm, styleNumber: e.target.value })} onBlur={(e) => handleFetchMasterForStyle(e.target.value)} className="px-2 py-1.5 border rounded-lg" />
            <input type="number" required placeholder="Planned Qty *" value={allocForm.plannedQty} onChange={(e) => setAllocForm({ ...allocForm, plannedQty: e.target.value })} className="px-2 py-1.5 border rounded-lg" />
            <input type="number" step="0.01" placeholder="SAM (min)" value={allocForm.sam} onChange={(e) => setAllocForm({ ...allocForm, sam: e.target.value })} className="px-2 py-1.5 border rounded-lg" />
            <input type="date" required value={allocForm.startDate} onChange={(e) => setAllocForm({ ...allocForm, startDate: e.target.value })} className="px-2 py-1.5 border rounded-lg" />
            <button type="submit" className="px-3 py-1.5 font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800">Add to Plan</button>
          </div>
        </form>
      )}

      {/* Monthly / Rolling 20-Day Schedule Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
          <div className="flex gap-2">
            <button type="button" onClick={() => setGanttMode('monthly')} className={`px-3 py-1 text-xs font-semibold rounded-lg ${ganttMode === 'monthly' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>Monthly View</button>
            <button type="button" onClick={() => setGanttMode('rolling20')} className={`px-3 py-1 text-xs font-semibold rounded-lg ${ganttMode === 'rolling20' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>Rolling 20-Day View</button>
            <button type="button" onClick={() => setGanttMode('3m')} className={`px-3 py-1 text-xs font-semibold rounded-lg ${ganttMode === '3m' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>3-Month</button>
            <button type="button" onClick={() => setGanttMode('6m')} className={`px-3 py-1 text-xs font-semibold rounded-lg ${ganttMode === '6m' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>6-Month</button>
            <button type="button" onClick={() => setGanttMode('12m')} className={`px-3 py-1 text-xs font-semibold rounded-lg ${ganttMode === '12m' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'}`}>12-Month</button>
            <button type="button" onClick={() => { setGanttMode('mrp'); api.getMrpRequirements().then(setMrpData).catch(() => {}); }} className={`px-3 py-1 text-xs font-semibold rounded-lg ${ganttMode === 'mrp' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'}`}>MRP</button>
            <button type="button" onClick={() => { setGanttMode('tna'); api.getTnaActivities().then((d) => setTnaList(Array.isArray(d) ? d : [])).catch(() => {}); }} className={`px-3 py-1 text-xs font-semibold rounded-lg ${ganttMode === 'tna' ? 'bg-amber-700 text-white' : 'bg-slate-100 text-slate-600'}`}>T&amp;A</button>
            <button type="button" onClick={() => setGanttMode('scenario')} className={`px-3 py-1 text-xs font-semibold rounded-lg ${ganttMode === 'scenario' ? 'bg-indigo-700 text-white' : 'bg-slate-100 text-slate-600'}`}>What-If Scenario</button>
          </div>
          <select value={lineFilter} onChange={(e) => setLineFilter(e.target.value)} className="px-2.5 py-1 text-xs border rounded-lg bg-white">
            <option value="ALL">All Lines</option>
            {Array.from(new Set((activePlan?.allocations || []).map((a) => String(a.lineId)))).map((lid) => (
              <option key={lid} value={lid}>Line {lid}</option>
            ))}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2">Line</th>
                <th className="px-3 py-2">Style</th>
                <th className="px-3 py-2">Planned Qty</th>
                <th className="px-3 py-2">Daily Target</th>
                <th className="px-3 py-2">Actual (IoT)</th>
                <th className="px-3 py-2">Start → End</th>
                <th className="px-3 py-2">Manpower</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="px-3 py-6 text-center text-slate-400">Loading...</td></tr>
              ) : allocs.length === 0 ? (
                <tr><td colSpan={7} className="px-3 py-6 text-center text-slate-400">No styles scheduled in this monthly plan yet.</td></tr>
              ) : allocs.map((a, i) => (
                <tr key={a._id || i} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-medium">Line {a.lineId}</td>
                  <td className="px-3 py-2 font-semibold text-indigo-700">{a.styleNumber}</td>
                  <td className="px-3 py-2">{a.plannedQty}</td>
                  <td className="px-3 py-2">{a.dailyTarget}</td>
                  <td className="px-3 py-2 font-semibold text-emerald-700">{a.actualQty || 0}</td>
                  <td className="px-3 py-2">{a.startDate} → {a.endDate}</td>
                  <td className="px-3 py-2">{a.allocatedManpower} (Req: {a.requiredManpower})</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Long-Term 3/6/12-Month Demand vs Capacity */}
      {['3m', '6m', '12m'].includes(ganttMode) && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2">
          <div className="text-xs font-bold text-slate-800">
            {ganttMode.toUpperCase()} Master Planning — Demand vs Factory Capacity
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {Array.from({ length: ganttMode === '3m' ? 3 : ganttMode === '6m' ? 6 : 12 }, (_, idx) => {
              const d = new Date(new Date().getFullYear(), new Date().getMonth() + idx, 1);
              const label = d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
              const mNum = d.getMonth() + 1;
              const yNum = d.getFullYear();
              const matched = plans.filter((p) => p.month === mNum && p.year === yNum);
              const demand = matched.reduce((s, p) => s + (p.allocations || []).reduce((a, x) => a + (Number(x.plannedQty) || 0), 0), 0);
              const cap = (state?.lines || []).reduce((s, l) => s + (Number(l.cap?.Sewing) || 800) * 26, 0) || 200000;
              const util = cap > 0 ? Math.round((demand / cap) * 100) : 0;
              return (
                <div key={label} className="border border-slate-200 rounded-lg p-2.5">
                  <div className="font-semibold text-slate-800">{label}</div>
                  <div className="text-slate-500">Demand: <strong>{demand.toLocaleString()}</strong></div>
                  <div className={util > 100 ? 'text-rose-600 font-semibold' : 'text-emerald-700 font-semibold'}>
                    Load: {util}%
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MRP Panel */}
      {ganttMode === 'mrp' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2 text-xs">
          <div className="font-bold text-slate-800">Material Requirements Planning (Total Thread Demand: {mrpData.totalThreadDemand} m)</div>
          {(mrpData.rows || []).length === 0 ? (
            <div className="text-slate-400">No active materials in Material Master.</div>
          ) : (
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase">
                <tr><th className="px-2 py-1.5">Code</th><th className="px-2 py-1.5">Material</th><th className="px-2 py-1.5">Demand</th><th className="px-2 py-1.5">Net Avail</th><th className="px-2 py-1.5">Shortage</th><th className="px-2 py-1.5">Readiness</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mrpData.rows.map((m) => (
                  <tr key={m._id}>
                    <td className="px-2 py-1.5 font-mono">{m.materialCode}</td>
                    <td className="px-2 py-1.5 font-medium">{m.materialName}</td>
                    <td className="px-2 py-1.5">{m.demand} {m.unit}</td>
                    <td className="px-2 py-1.5">{m.netAvailable} {m.unit}</td>
                    <td className={`px-2 py-1.5 font-semibold ${m.shortage > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{m.shortage}</td>
                    <td className="px-2 py-1.5">{m.readinessPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* T&A Critical Path Panel */}
      {ganttMode === 'tna' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2 text-xs">
          <div className="font-bold text-slate-800">Pre-Production Critical Path (T&amp;A) ({tnaList.length})</div>
          {tnaList.length === 0 ? (
            <div className="text-slate-400">No T&amp;A activities recorded yet.</div>
          ) : (
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase">
                <tr><th className="px-2 py-1.5">OC / Style</th><th className="px-2 py-1.5">Activity</th><th className="px-2 py-1.5">Dept</th><th className="px-2 py-1.5">Planned</th><th className="px-2 py-1.5">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tnaList.map((t) => (
                  <tr key={t._id}>
                    <td className="px-2 py-1.5 font-medium">{t.ocNo} ({t.styleNumber})</td>
                    <td className="px-2 py-1.5">{t.activityName}</td>
                    <td className="px-2 py-1.5">{t.department}</td>
                    <td className="px-2 py-1.5">{t.plannedCompletion || '-'}</td>
                    <td className="px-2 py-1.5 font-semibold">{t.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* What-If Scenario Simulator */}
      {ganttMode === 'scenario' && activePlan && (
        <div className="bg-white border border-indigo-200 rounded-xl p-4 shadow-sm space-y-3 text-xs">
          <div className="font-bold text-indigo-900">What-If Scenario Simulator (Isolated — Does Not Modify Live Plan)</div>
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Efficiency Delta (%)</label>
              <input type="number" value={effDelta} onChange={(e) => setEffDelta(e.target.value)} className="w-28 px-2 py-1.5 border rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Manpower Delta (%)</label>
              <input type="number" value={mpDelta} onChange={(e) => setMpDelta(e.target.value)} className="w-28 px-2 py-1.5 border rounded-lg" />
            </div>
            <button
              type="button"
              onClick={() => api.simulateMonthlyScenario(activePlan._id, { efficiencyDeltaPct: effDelta, manpowerDeltaPct: mpDelta }).then(setScenarioRes).catch(() => {})}
              className="px-3.5 py-1.5 font-semibold text-white bg-indigo-600 rounded-lg"
            >
              Run Simulation
            </button>
          </div>
          {scenarioRes && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
              {scenarioRes.simulatedAllocs.map((s, i) => (
                <div key={i} className="border rounded-lg p-2">
                  <div className="font-semibold">Line {s.lineId} — {s.styleNumber}</div>
                  <div>Original: {s.originalDaily}/day → Simulated: <strong className="text-indigo-700">{s.simulatedDaily}/day</strong> ({s.simulatedDays}d)</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Rescheduling Suggestions */}
      {activePlan?.rescheduleSuggestions?.length > 0 && (
        <div className="bg-white border border-amber-200 rounded-xl p-4 shadow-sm space-y-2">
          <div className="text-xs font-bold text-amber-800">Dynamic Rescheduling Suggestions</div>
          {activePlan.rescheduleSuggestions.map((s) => (
            <div key={s._id} className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-100 pb-2">
              <div>
                <strong>Line {s.lineId} — {s.styleNumber}</strong>: {s.originalEnd} → <strong className="text-indigo-700">{s.suggestedEnd}</strong> ({s.reason}) [{s.status}]
              </div>
              {s.status === 'Pending' && (
                <div className="flex gap-1.5">
                  <button type="button" onClick={() => handleReviewSuggestion(s._id, 'Approved')} className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-600 text-white rounded"><Check className="w-3 h-3" /> Approve</button>
                  <button type="button" onClick={() => handleReviewSuggestion(s._id, 'Rejected')} className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-600 text-white rounded"><X className="w-3 h-3" /> Reject</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Revision History */}
      {activePlan?.revisions?.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-1 text-xs">
          <div className="font-bold text-slate-800 flex items-center gap-1.5"><History className="w-4 h-4" /> Revision History (Baseline Protected)</div>
          {activePlan.revisions.map((r, i) => (
            <div key={i} className="text-slate-600">Rev #{r.revisionNumber} — Line {r.lineId} {r.styleNumber}: {r.originalValue} → <strong>{r.revisedValue}</strong> ({r.reason})</div>
          ))}
        </div>
      )}
    </div>
  );
}
