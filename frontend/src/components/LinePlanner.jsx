import { useEffect, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Calendar, Layers, Plus, Search, RefreshCw, Sparkles, CheckCircle2, Upload } from 'lucide-react';
import { api } from '../api/client';
import {
  PLAN_START_ISO,
  GANTT_DAYS,
  addDaysISO,
  diffDaysISO,
  isoToDDMMYYYY,
  isoToShortLabel,
  getHolidayName,
  isWorkingDay,
  formatNum,
  computeLineSchedule,
  simulateDropOnLine
} from '../utils/scheduler';

export default function LinePlanner({
  state,
  dockSearch,
  onDockSearchChange,
  onOpenQuickStyle,
  onDropStyleOnLine,
  onUpdateLineCap,
  onEditScheduledBar,
  onRefreshState
}) {
  const activeProcess = 'Sewing';
  const [draggedOcNo, setDraggedOcNo] = useState(null);
  const [dragPreview, setDragPreview] = useState({});
  const [syncingIot, setSyncingIot] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [liveStyleKeys, setLiveStyleKeys] = useState(null);

  // Master-Driven Guided Planner state
  const [showPlanner, setShowPlanner] = useState(false);
  const [planStyle, setPlanStyle] = useState('');
  const [planQty, setPlanQty] = useState(1000);
  const [planStart, setPlanStart] = useState(new Date().toISOString().slice(0, 10));
  const [planDelDate, setPlanDelDate] = useState(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
  const [planLineId, setPlanLineId] = useState('1');
  const [planDaily, setPlanDaily] = useState(800);
  const [masterInfo, setMasterInfo] = useState(null);
  const [placingPlan, setPlacingPlan] = useState(false);
  const linePlanFileRef = useRef(null);

  const handleImportLinePlanExcel = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSyncingIot(true);
    setSyncMsg('');
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

      // Detect LINE - 1 .. LINE - 6 blocks (each 4 cols: IO.NO, STYLE NO, ORDER QTY, PLAN QTY)
      const lineBlocks = [];
      const row0 = matrix[0] || [];
      row0.forEach((cell, colIdx) => {
        const m = String(cell || '').toUpperCase().match(/LINE\s*-?\s*(\d+)/);
        if (m) lineBlocks.push({ lineId: Number(m[1]), col: colIdx });
      });

      const seen = new Map();
      for (let r = 2; r < matrix.length; r++) {
        const row = matrix[r] || [];
        for (const blk of lineBlocks) {
          const ioNo = String(row[blk.col] || '').trim();
          const styleNo = String(row[blk.col + 1] || '').trim();
          const orderQty = Number(row[blk.col + 2]) || 0;
          const planQty = Number(row[blk.col + 3]) || 0;
          if (!styleNo || orderQty <= 0) continue;
          const key = `${blk.lineId}-${ioNo || styleNo}`;
          if (!seen.has(key)) {
            seen.set(key, { lineId: blk.lineId, ocNo: styleNo, style: styleNo, qty: orderQty, daily: planQty || 500 });
          }
        }
      }

      let count = 0;
      for (const item of seen.values()) {
        await api.createOrder({
          ocNo: item.ocNo,
          style: item.style,
          buyer: 'LINE-PLAN',
          qty: item.qty,
          ordQty: item.qty,
          prodQty: item.qty,
          bal: item.qty,
          delDate: new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10),
          status: 'Open'
        }).catch(() => {});
        await api.assignSchedule({
          process: activeProcess,
          lineId: item.lineId,
          ocNo: item.ocNo,
          qty: item.qty,
          daily: item.daily,
          mp: 30,
          startDate: PLAN_START_ISO
        }).catch(() => {});
        count++;
      }
      setSyncMsg(`Imported ${count} line-style schedules from Excel`);
      if (onRefreshState) await onRefreshState();
    } catch (err) {
      setSyncMsg(err.message || 'Line Plan Excel import failed');
    } finally {
      setSyncingIot(false);
    }
  };

  const handleFetchMasterForPlan = async (styleVal) => {
    const s = String(styleVal || planStyle).trim();
    if (!s) return;
    try {
      const res = await api.getSmartSetup(s, planLineId);
      setMasterInfo(res);
      const sam = Number(res?.capacity?.totalObSam || 0);
      const ops = Number(res?.manpower?.requiredOperators || 15);
      if (sam > 0) {
        setPlanDaily(Math.round(((ops * 600) / sam) * 0.7));
      }
    } catch {
      setMasterInfo(null);
    }
  };

  const handlePlaceOnGantt = async (e) => {
    e.preventDefault();
    if (!planStyle.trim()) return;
    setPlacingPlan(true);
    try {
      await api.createOrder({
        ocNo: planStyle.trim(),
        style: planStyle.trim(),
        buyer: masterInfo?.styleInfo?.buyer || 'PLAN',
        qty: Number(planQty) || 1000,
        ordQty: Number(planQty) || 1000,
        prodQty: Number(planQty) || 1000,
        bal: Number(planQty) || 1000,
        delDate: planDelDate,
        status: 'Open'
      });
      await api.assignSchedule({
        process: activeProcess,
        lineId: Number(planLineId),
        ocNo: planStyle.trim(),
        qty: Number(planQty) || 1000,
        daily: Number(planDaily) || 800,
        mp: Number(masterInfo?.manpower?.requiredOperators || 30),
        startDate: planStart
      });
      setShowPlanner(false);
      setPlanStyle('');
      setMasterInfo(null);
      setSyncMsg(`Placed ${planStyle.trim()} on Line ${planLineId} starting ${planStart}`);
      if (onRefreshState) await onRefreshState();
    } catch (err) {
      setSyncMsg(err.message || 'Failed to place on Gantt');
    } finally {
      setPlacingPlan(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const live = await api.getLiveProduction();
        const rows = Array.isArray(live?.rows) ? live.rows : [];
        if (active && rows.length > 0) {
          setLiveStyleKeys(new Set(rows.map((r) => String(r.style || r.styleNo || '').trim().toLowerCase()).filter(Boolean)));
        }
      } catch {
        // ignore if live API unavailable
      }
    })();
    return () => { active = false; };
  }, []);

  const isLiveStyle = (ocNo) => {
    if (!liveStyleKeys || liveStyleKeys.size === 0) return true;
    const ord = state.orders.find((o) => o.ocNo === ocNo);
    const styleKey = String(ord?.style || ocNo || '').trim().toLowerCase();
    const ocKey = String(ocNo || '').trim().toLowerCase();
    return liveStyleKeys.has(styleKey) || liveStyleKeys.has(ocKey);
  };

  const handleSyncIotRollover = async () => {
    setSyncingIot(true);
    setSyncMsg('');
    try {
      const res = await api.syncLiveRollover();
      setSyncMsg(`IoT Synced (${res.liveDate}): ${res.updatedCount} style(s) rolled over`);
      if (onRefreshState) await onRefreshState();
    } catch (err) {
      setSyncMsg(err.message || 'IoT sync failed');
    } finally {
      setSyncingIot(false);
    }
  };

  const handleAutoSchedule = async (ocNo) => {
    try {
      await api.autoScheduleStyle({ ocNo, process: activeProcess });
      if (onRefreshState) await onRefreshState();
    } catch (err) {
      setSyncMsg(err.message || 'Auto-schedule failed');
    }
  };

  let totalScheduled = 0;
  let onTimeCount = 0;
  let totalPlannedPcs = 0;
  let totalMP = 0;
  const assignedOcSet = new Set();

  const lineSchedules = state.lines.map((line) => {
    const sched = computeLineSchedule(state, line.id, activeProcess);
    totalMP += Number(line.mp);
    sched.items = sched.items.filter((it) => isLiveStyle(it.ocNo));
    sched.items.forEach((it) => {
      assignedOcSet.add(it.ocNo);
      totalScheduled++;
      if (!it.isDelayed) onTimeCount++;
      totalPlannedPcs += it.qty;
    });
    return sched;
  });

  // Start Gantt from today's date (15-12-2026)
  const ganttStartISO = PLAN_START_ISO;

  const dates = [];
  for (let i = 0; i < GANTT_DAYS; i++) dates.push(addDaysISO(ganttStartISO, i));

  const allUnplanned = state.orders.filter((o) => o.status === 'Open' && !assignedOcSet.has(o.ocNo));
  const filteredUnplanned = allUnplanned.filter((o) =>
    `${o.ocNo} ${o.style} ${o.buyer} ${o.dept}`.toLowerCase().includes(dockSearch.toLowerCase())
  );

  const onTimePct = totalScheduled === 0 ? 100 : Math.round((onTimeCount / totalScheduled) * 100);
  const totalDailyCap = state.lines.reduce((s, l) => s + (l.cap[activeProcess] || 0), 0);

  const handleDragStart = (e, ocNo) => {
    setDraggedOcNo(ocNo);
    e.dataTransfer.setData('text/plain', ocNo);
    e.currentTarget.classList.add('dragging-card');
  };

  const handleDragEnd = (e) => {
    e.currentTarget.classList.remove('dragging-card');
    setDraggedOcNo(null);
    setDragPreview({});
  };

  const handleLineDragOver = (e, lineId) => {
    e.preventDefault();
    if (!draggedOcNo) return;
    const sim = simulateDropOnLine(state, lineId, draggedOcNo, activeProcess);
    setDragPreview({
      [lineId]: {
        fits: sim.fits,
        text: sim.fits
          ? `✅ Fits! Finishes ${isoToDDMMYYYY(sim.droppedItem.endDate)} (${sim.droppedItem.bufferDays} days buffer before Delivery)`
          : `❌ Delay! Misses Delivery (${isoToDDMMYYYY(sim.droppedItem.delDate)}) by ${Math.abs(sim.droppedItem.bufferDays)} days — Drop Blocked!`
      }
    });
  };

  const handleLineDragLeave = (lineId) => {
    setDragPreview((prev) => {
      if (!prev[lineId]) return prev;
      const next = { ...prev };
      delete next[lineId];
      return next;
    });
  };

  const handleLineDrop = (e, lineId) => {
    e.preventDefault();
    const ocNo = e.dataTransfer.getData('text/plain') || draggedOcNo;
    setDragPreview({});
    if (ocNo) onDropStyleOnLine(lineId, ocNo);
  };

  return (
    <section className="space-y-4">
      {/* Top Control Strip */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-4 flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-4 py-2 rounded-full text-xs font-bold bg-blue-600 text-white shadow-sm">
            🧵 Sewing Line Planner
          </span>
          <span className="hidden md:inline-flex items-center gap-1.5 ml-2 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-[11px] font-medium text-slate-600">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            Plan Start: <strong className="text-slate-900">{isoToDDMMYYYY(PLAN_START_ISO)}</strong> (Sundays & Holidays Auto-Skipped)
          </span>
          <button
            type="button"
            onClick={() => linePlanFileRef.current?.click()}
            disabled={syncingIot}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 text-white hover:bg-slate-900 disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            Import Line Plan Excel
          </button>
          <input ref={linePlanFileRef} type="file" accept=".xlsx,.xls" onChange={handleImportLinePlanExcel} className="hidden" />
          <button
            type="button"
            onClick={() => setShowPlanner((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {showPlanner ? 'Close New Plan' : 'New Style Plan (Master)'}
          </button>
          <button
            type="button"
            onClick={handleSyncIotRollover}
            disabled={syncingIot}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingIot ? 'animate-spin' : ''}`} />
            {syncingIot ? 'Syncing IoT...' : 'Sync Live IoT Rollover'}
          </button>
          {syncMsg && <span className="text-xs font-medium text-emerald-700">{syncMsg}</span>}
        </div>

        {/* Compact KPI Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[10px] text-slate-500 font-semibold">Active Lines</div>
            <div className="text-sm font-black text-slate-900">10 Lines</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[10px] text-slate-500 font-semibold">Scheduled</div>
            <div className="text-sm font-black text-slate-900">{totalScheduled} Orders</div>
          </div>
          <div className={`px-3 py-2 rounded-xl border ${onTimePct === 100 ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
            <div className={`text-[10px] font-semibold ${onTimePct === 100 ? 'text-emerald-700' : 'text-red-700'}`}>On-Time %</div>
            <div className={`text-sm font-black ${onTimePct === 100 ? 'text-emerald-700' : 'text-red-700'}`}>{onTimePct}%</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-blue-50 border border-blue-200">
            <div className="text-[10px] text-blue-700 font-semibold">Unplanned Pool</div>
            <div className="text-sm font-black text-blue-700">{allUnplanned.length} Styles</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-[10px] text-slate-500 font-semibold">Planned Pcs</div>
            <div className="text-sm font-black text-slate-900">{formatNum(totalPlannedPcs)}</div>
          </div>
          <div className="px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200">
            <div className="text-[10px] text-indigo-700 font-semibold">{activeProcess === 'Sewing' ? 'Total MP/Day' : 'Daily Cap'}</div>
            <div className="text-sm font-black text-indigo-700">
              {activeProcess === 'Sewing' ? `${totalMP} Ops` : `${formatNum(totalDailyCap)}/d`}
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Unplanned Styles Dock */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
                Upcoming Styles Dock (Drag &amp; Drop)
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-100 text-blue-700">{allUnplanned.length}</span>
              </h2>
              <p className="text-[11px] text-slate-500">Drag any style card below directly onto Lines 1–10. Green = Fits on time, Red = Blocked Delay.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={dockSearch}
                onChange={(e) => onDockSearchChange(e.target.value)}
                placeholder="Filter style, OC, buyer..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-full border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 w-48 sm:w-56"
              />
            </div>
            <button
              onClick={onOpenQuickStyle}
              className="px-3.5 py-1.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Quick Add Style
            </button>
          </div>
        </div>

        <div className="p-3.5 flex items-stretch gap-3 overflow-x-auto bg-[#F8FAFC]">
          {filteredUnplanned.length === 0 ? (
            <div className="w-full py-4 text-center text-xs text-slate-400 font-medium">
              🎉 No unplanned styles waiting in the dock for {activeProcess}.
            </div>
          ) : (
            filteredUnplanned.map((o) => (
              <div
                key={o.ocNo}
                draggable
                onDragStart={(e) => handleDragStart(e, o.ocNo)}
                onDragEnd={handleDragEnd}
                className="w-60 shrink-0 cursor-grab active:cursor-grabbing bg-white p-3 rounded-xl border border-slate-200 shadow-xs hover:border-blue-500 hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-extrabold text-xs text-slate-900 truncate">{o.style}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 shrink-0">{o.buyer}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium truncate">{o.ocNo}</div>
                </div>
                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-slate-800">{formatNum(o.prodQty || o.ordQty)} pcs</span>
                  <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-700 font-bold border border-red-200">
                    Del: {isoToDDMMYYYY(o.delDate)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleAutoSchedule(o.ocNo);
                  }}
                  className="mt-2 w-full inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md"
                >
                  <Sparkles className="w-3 h-3" />
                  Auto-Schedule
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Full-Width 10-Line Gantt Board */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              10-Line Production Gantt Schedule — <span className="text-blue-600">{activeProcess}</span>
            </h2>
            <p className="text-xs text-slate-500">Click any scheduled bar to adjust Daily Output (pcs/day), Start Date, MP/Day, or unschedule. Grey columns = Sundays / Holidays.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
            <span className="flex items-center gap-1.5 text-emerald-700"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> On-Time (≥3d buffer)</span>
            <span className="flex items-center gap-1.5 text-amber-700"><span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> Tight (0–2d buffer)</span>
            <span className="flex items-center gap-1.5 text-red-700"><span className="w-2.5 h-2.5 rounded-full bg-red-500"></span> Delayed</span>
            <span className="flex items-center gap-1.5 text-slate-500"><span className="w-3 h-3 rounded border border-slate-300 non-working-col"></span> Sun / Holiday</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[1380px]">
            {/* Calendar Header */}
            <div className="flex border-b border-slate-200 bg-slate-50 sticky top-0 z-20">
              <div className="w-48 shrink-0 px-3 py-3 border-r border-slate-200 text-xs font-bold text-slate-600 flex items-center">
                Production Line
              </div>
              <div className="flex-1 flex">
                {dates.map((d) => {
                  const info = isoToShortLabel(d);
                  const hol = getHolidayName(d, state.holidays);
                  const nonWork = info.isSun || !!hol;
                  return (
                    <div
                      key={d}
                      title={hol || d}
                      className={`flex-1 min-w-[40px] py-2 px-0.5 text-center border-r border-slate-200 ${
                        nonWork ? 'non-working-col text-slate-400' : 'bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="text-[9px] font-bold uppercase">{hol ? 'HOL' : info.day}</div>
                      <div className="text-xs font-extrabold leading-tight">{info.num}</div>
                      <div className="text-[9px] opacity-75">{info.mon}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 10 Line Rows */}
            <div>
              {lineSchedules.map((sched) => {
                const line = sched.line;
                const preview = dragPreview[line.id];
                const dropCls = preview ? (preview.fits ? 'line-drop-valid' : 'line-drop-invalid') : '';

                return (
                  <div
                    key={line.id}
                    onDragOver={(e) => handleLineDragOver(e, line.id)}
                    onDragLeave={() => handleLineDragLeave(line.id)}
                    onDrop={(e) => handleLineDrop(e, line.id)}
                    className={`flex border-b border-slate-200 transition-colors hover:bg-slate-50/60 relative ${dropCls}`}
                  >
                    <div className="w-48 shrink-0 px-3 py-2.5 border-r border-slate-200 bg-white flex flex-col justify-center gap-1 z-20">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                          <span className="w-6 h-6 rounded-lg bg-[#0F172A] text-white text-[10px] font-bold flex items-center justify-center">
                            L{line.id}
                          </span>
                          {line.name}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">{line.mp} MP</span>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-slate-500">
                        <span>Cap:</span>
                        <input
                          type="number"
                          defaultValue={line.cap[activeProcess]}
                          key={`${line.id}-${activeProcess}-${line.cap[activeProcess]}`}
                          min="100"
                          step="50"
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (val && val !== line.cap[activeProcess]) {
                              onUpdateLineCap(line.id, activeProcess, val);
                            }
                          }}
                          className="w-16 px-1.5 py-0.5 rounded border border-slate-300 text-[11px] font-bold text-slate-800 bg-slate-50"
                        />
                        <span>/day</span>
                      </div>
                    </div>

                    <div className="flex-1 relative h-16 flex">
                      {dates.map((d) => (
                        <div
                          key={d}
                          className={`flex-1 min-w-[40px] border-r border-slate-100 h-full ${
                            !isWorkingDay(d, state.holidays) ? 'non-working-col' : ''
                          }`}
                        />
                      ))}

                      {sched.items.map((it) => {
                        const startIdx = Math.max(0, diffDaysISO(ganttStartISO, it.startDate));
                        const endIdx = Math.min(GANTT_DAYS - 1, diffDaysISO(ganttStartISO, it.endDate));
                        if (startIdx >= GANTT_DAYS) return null;
                        const spanCols = Math.max(1, endIdx - startIdx + 1);
                        const leftPct = (startIdx / GANTT_DAYS) * 100;
                        const widthPct = (spanCols / GANTT_DAYS) * 100;

                        let barCls = 'bg-emerald-500 hover:bg-emerald-600 text-white border-emerald-600';
                        let tagTxt = `+${it.bufferDays}d`;
                        if (it.isDelayed) {
                          barCls = 'bg-red-500 hover:bg-red-600 text-white border-red-700';
                          tagTxt = `${Math.abs(it.bufferDays)}d LATE`;
                        } else if (it.bufferDays <= 2) {
                          barCls = 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600';
                        }

                        return (
                          <div
                            key={`${it.ocNo}-${it.index}`}
                            onClick={() => onEditScheduledBar(activeProcess, line.id, it.index, it.ocNo)}
                            style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                            title={`${it.style} (${it.ocNo}) | ${formatNum(it.qty)} pcs @ ${formatNum(it.dailyCap)}/d | ${isoToDDMMYYYY(it.startDate)} → ${isoToDDMMYYYY(it.endDate)} | Del: ${isoToDDMMYYYY(it.delDate)}`}
                            className={`absolute top-2 bottom-2 px-2.5 py-1 rounded-xl border shadow-sm cursor-pointer transition-all flex flex-col justify-center overflow-hidden z-10 ${barCls}`}
                          >
                            <div className="flex items-center justify-between gap-1 leading-tight">
                              <span className="font-extrabold text-[11px] truncate">{it.style}</span>
                              <span className="px-1.5 py-0.5 rounded bg-black/20 text-[9px] font-bold shrink-0">{tagTxt}</span>
                            </div>
                            <div className="text-[10px] opacity-90 truncate">
                              {formatNum(it.qty)} pcs • {it.workingDays}d ({isoToDDMMYYYY(it.startDate).slice(0, 5)}→{isoToDDMMYYYY(it.endDate).slice(0, 5)})
                            </div>
                          </div>
                        );
                      })}

                      {preview && (
                        <div
                          className={`absolute inset-x-2 bottom-1 z-30 text-[11px] font-bold px-3 py-1 rounded-lg shadow-md pointer-events-none text-white ${
                            preview.fits ? 'bg-emerald-600' : 'bg-red-600'
                          }`}
                        >
                          {preview.text}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
