import { useEffect, useState, useCallback } from 'react';
import { api } from './api/client';
import {
  PLAN_START_ISO,
  computeLineSchedule,
  simulateDropOnLine,
  findBestAlternativeLine,
  computeAIRecommendations,
  ddmmyyyyToISO,
  isoToDDMMYYYY,
  formatNum
} from './utils/scheduler';
import Header from './components/Header';
import LinePlanner from './components/LinePlanner';
import OrdersTab from './components/OrdersTab';
import ColourWiseTab from './components/ColourWiseTab';
import InvoiceTab from './components/InvoiceTab';
import PlanDailyTab from './components/PlanDailyTab';
import HolidaysTab from './components/HolidaysTab';
import {
  DelayAlertOverlay,
  AIOptimizerModal,
  EditScheduledModal,
  QuickStyleModal,
  UploadModal,
  GenericFormModal
} from './components/Modals';

export default function App() {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [activeTab, setActiveTab] = useState('planning');
  const [activeProcess, setActiveProcess] = useState('Sewing');
  const [dockSearch, setDockSearch] = useState('');

  const [delayAlert, setDelayAlert] = useState(null);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [editScheduled, setEditScheduled] = useState(null);
  const [quickStyleOpen, setQuickStyleOpen] = useState(false);
  const [uploadTarget, setUploadTarget] = useState(null);
  const [genericFormType, setGenericFormType] = useState(null);
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((msg, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const refreshState = useCallback(async () => {
    try {
      const data = await api.getState();
      setState(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshState();
  }, [refreshState]);

  const handleReset = async () => {
    const data = await api.resetDemo();
    setState(data);
    showToast('Demo data restored!', 'info');
  };

  const handleDropStyleOnLine = async (lineId, ocNo) => {
    const sim = simulateDropOnLine(state, lineId, ocNo, activeProcess);
    const line = state.lines.find((l) => l.id === lineId);
    if (sim.fits) {
      await api.assignSchedule({ process: activeProcess, lineId, ocNo });
      await refreshState();
      showToast(`✅ Scheduled ${sim.droppedItem.style} on ${line.name} (+${sim.droppedItem.bufferDays}d buffer)`, 'success');
    } else {
      const bestAlt = findBestAlternativeLine(state, ocNo, activeProcess, lineId);
      setDelayAlert({
        subtitle: `LINE REJECTED — ${line.name.toUpperCase()} MISSES DELIVERY DATE`,
        item: sim.droppedItem,
        lineName: line.name,
        lineId,
        ocNo,
        bestAlt,
        isShortfall: false
      });
    }
  };

  const handleAutoPlaceSuggested = async () => {
    if (!delayAlert?.bestAlt) return;
    await api.assignSchedule({
      process: activeProcess,
      lineId: delayAlert.bestAlt.lineId,
      ocNo: delayAlert.ocNo
    });
    const bestLineId = delayAlert.bestAlt.lineId;
    setDelayAlert(null);
    await refreshState();
    showToast(`✨ Auto-placed on Line ${bestLineId} — 100% On-Time!`, 'success');
  };

  const handleUpdateLineCap = async (lineId, process, newVal) => {
    const val = Math.max(100, Number(newVal) || 800);
    const testState = {
      ...state,
      lines: state.lines.map((l) => (l.id === lineId ? { ...l, cap: { ...l.cap, [process]: val } } : l))
    };
    const check = computeLineSchedule(testState, lineId, process);
    const line = state.lines.find((l) => l.id === lineId);

    if (!check.allOnTime) {
      const delayedItem = check.items.find((i) => i.isDelayed);
      setDelayAlert({
        subtitle: `CAPACITY DROP ON ${line.name.toUpperCase()} CAUSES SHIPMENT DELAY`,
        item: delayedItem,
        lineName: line.name,
        lineId,
        ocNo: delayedItem.ocNo,
        bestAlt: null,
        isShortfall: true
      });
    } else {
      await api.updateLineCap(lineId, process, val);
      await refreshState();
      showToast(`${line.name} capacity updated to ${formatNum(val)} pcs/day.`, 'success');
    }
  };

  const handleOpenEditScheduled = (process, lineId, index, ocNo) => {
    const sched = computeLineSchedule(state, lineId, process);
    const item = sched.items[index];
    if (item) setEditScheduled({ process, lineId, index, ocNo, item });
  };

  const handleSaveScheduledEdit = async ({ dailyCap, startDate, mpDay }) => {
    const { process, lineId, index } = editScheduled;
    const testQueue = state.schedules[process][lineId].map((entry, idx) =>
      idx === index
        ? {
            ...entry,
            dailyCapOverride: Math.max(50, Number(dailyCap) || 500),
            startOverride: startDate || null,
            mpOverride: process === 'Sewing' ? Math.max(1, Number(mpDay) || 30) : entry.mpOverride
          }
        : entry
    );
    const check = computeLineSchedule(state, lineId, process, testQueue);
    setEditScheduled(null);

    if (!check.allOnTime) {
      const delayedItem = check.items.find((i) => i.isDelayed);
      setDelayAlert({
        subtitle: `OUTPUT / START CHANGE CAUSED SHIPMENT DELAY ON LINE ${lineId}`,
        item: delayedItem,
        lineName: `Line ${lineId}`,
        lineId,
        ocNo: delayedItem.ocNo,
        bestAlt: null,
        isShortfall: true
      });
    } else {
      await api.updateSchedule(process, lineId, index, {
        dailyCapOverride: Math.max(50, Number(dailyCap) || 500),
        startOverride: startDate || null,
        mpOverride: process === 'Sewing' ? Math.max(1, Number(mpDay) || 30) : null
      });
      await refreshState();
      showToast('Schedule updated — 100% On-Time!', 'success');
    }
  };

  const handleUnschedule = async () => {
    const { process, lineId, index } = editScheduled;
    await api.deleteSchedule(process, lineId, index);
    setEditScheduled(null);
    await refreshState();
    showToast('Style returned to Unplanned Dock.', 'info');
  };

  const aiData = state && aiModalOpen ? computeAIRecommendations(state, activeProcess) : null;

  const handleApplyAIPlan = async () => {
    if (!aiData) return;
    const assignments = aiData.recommendations.filter((r) => r.lineId).map((r) => ({ ocNo: r.ocNo, lineId: r.lineId }));
    await api.applyAIPlan(activeProcess, assignments);
    setAiModalOpen(false);
    await refreshState();
    showToast(`🚀 AI Plan applied! ${assignments.length} styles scheduled on-time.`, 'success');
  };

  const handleQuickStyleSubmit = async ({ ocNo, style, buyer, qty, delDate }) => {
    await api.createOrder({
      buyer,
      dept: 'BOYS',
      merch: 'PLANNER',
      type: 'EXPORT ORDER',
      ocNo,
      style,
      po: style,
      ordDate: PLAN_START_ISO,
      delDate,
      ordQty: qty,
      prodQty: qty,
      uom: 'PCS',
      shipped: 0,
      bal: qty,
      unit: 'HO',
      shipStatus: 'PENDING',
      status: 'Open'
    });
    setQuickStyleOpen(false);
    await refreshState();
    showToast(`Added ${style} (${formatNum(qty)} pcs) to Unplanned Dock!`, 'success');
  };

  const handleGenericSubmit = async (vals) => {
    if (genericFormType === 'orders') {
      const qty = Number(vals.ordQty) || 1000;
      await api.createOrder({
        buyer: vals.buyer,
        dept: vals.dept,
        merch: 'USER',
        type: 'EXPORT ORDER',
        ocNo: vals.ocNo,
        style: vals.style,
        po: vals.style,
        ordDate: PLAN_START_ISO,
        delDate: vals.delDate,
        ordQty: qty,
        prodQty: qty,
        uom: 'PCS',
        shipped: 0,
        bal: qty,
        unit: 'HO',
        shipStatus: 'PENDING',
        status: 'Open'
      });
    } else if (genericFormType === 'colour') {
      await api.createColourWise({
        factory: 'HO',
        ocNo: vals.ocNo,
        style: vals.style,
        process: 'CUTTING',
        desc: 'GARMENT',
        mp: 'YES',
        combo: vals.combo,
        color: vals.color,
        sizes: '---',
        ordQty: Number(vals.ordQty),
        prodQty: Number(vals.prodQty),
        rate: ''
      });
    } else if (genericFormType === 'invoice') {
      const inr = Number(vals.netInr) || 0;
      const pcs = Number(vals.qtyPcs) || 0;
      await api.createInvoice({
        invNo: vals.invNo,
        invDate: vals.invDate,
        buyer: 'MB',
        gst: '33ANSPR3067K1ZE',
        consignee: vals.consignee,
        ocNo: vals.ocNo,
        uom: 'PCS',
        ordQty: pcs,
        qtyPcs: pcs,
        currency: 'USD',
        rateFc: 2.5,
        exRate: 85,
        amount: Math.round(inr / 85),
        cgst: 0,
        sgst: 0,
        igst: 0,
        netAmt: Math.round(inr / 85),
        netInr: inr
      });
    }
    setGenericFormType(null);
    await refreshState();
    showToast('Record saved successfully!', 'success');
  };

  const handleBulkImport = async (raw) => {
    const lines = raw.trim().split(/\r?\n/).filter((l) => l.trim());
    const rows = [];
    lines.forEach((line, idx) => {
      const cols = line.includes('\t') ? line.split('\t') : line.split(',');
      if (idx === 0 && /buyer|oc no|invno|factory/i.test(cols[0] + cols[1])) return;
      if (uploadTarget === 'orders' && cols.length >= 6) {
        const qty = Number(String(cols[9] || cols[5] || '1000').replace(/,/g, '')) || 1000;
        rows.push({
          buyer: cols[0] || 'BUYER',
          dept: cols[1] || 'BOYS',
          merch: cols[2] || 'MERCH',
          type: cols[3] || 'EXPORT ORDER',
          ocNo: cols[4] || `CTC/IMP/${Date.now() + idx}`,
          style: cols[5] || 'STYLE-IMP',
          po: cols[6] || '---',
          ordDate: ddmmyyyyToISO(cols[7]),
          delDate: ddmmyyyyToISO(cols[8] || '2027-01-10'),
          ordQty: qty,
          prodQty: Number(String(cols[10] || qty).replace(/,/g, '')) || qty,
          uom: cols[11] || 'PCS',
          shipped: 0,
          bal: qty,
          unit: 'HO',
          shipStatus: 'PENDING',
          status: 'Open'
        });
      } else if (uploadTarget === 'colour' && cols.length >= 4) {
        rows.push({
          factory: cols[0] || 'HO',
          ocNo: cols[1] || '---',
          style: cols[2] || '---',
          process: cols[3] || 'CUTTING',
          desc: cols[4] || 'GARMENT',
          mp: cols[5] || 'YES',
          combo: cols[6] || '---',
          color: cols[7] || '---',
          sizes: cols[8] || '---',
          ordQty: Number(String(cols[9] || '0').replace(/,/g, '')) || 0,
          prodQty: Number(String(cols[10] || '0').replace(/,/g, '')) || 0,
          rate: cols[11] || ''
        });
      } else if (uploadTarget === 'invoice' && cols.length >= 5) {
        rows.push({
          invNo: cols[0] || 'INV',
          invDate: ddmmyyyyToISO(cols[1]),
          buyer: cols[2] || 'MB',
          gst: cols[3] || '---',
          consignee: cols[4] || 'CONSIGNEE',
          ocNo: cols[5] || '---',
          uom: cols[6] || 'PCS',
          ordQty: Number(cols[7]) || 0,
          qtyPcs: Number(cols[8]) || 0,
          currency: cols[9] || 'USD',
          rateFc: Number(cols[10]) || 0,
          exRate: Number(cols[11]) || 85,
          amount: Number(cols[12]) || 0,
          cgst: Number(cols[13]) || 0,
          sgst: Number(cols[14]) || 0,
          igst: Number(cols[15]) || 0,
          netAmt: Number(cols[16]) || 0,
          netInr: Number(String(cols[17] || '0').replace(/,/g, '')) || 0
        });
      }
    });

    if (rows.length > 0) {
      if (uploadTarget === 'orders') await api.bulkOrders(rows);
      if (uploadTarget === 'colour') await api.bulkColourWise(rows);
      if (uploadTarget === 'invoice') await api.bulkInvoices(rows);
      await refreshState();
      showToast(`Imported ${rows.length} rows into ${uploadTarget}!`, 'success');
    }
    setUploadTarget(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6FA] text-slate-600 text-sm font-semibold">
        Loading CTC Planning Tool...
      </div>
    );
  }

  if (error || !state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6FA] p-4">
        <div className="bg-white p-6 rounded-2xl border border-red-200 max-w-md text-center space-y-3">
          <h2 className="text-base font-bold text-red-700">Backend Connection Error</h2>
          <p className="text-xs text-slate-600">{error || 'Unable to reach Express/MongoDB API at /api/state'}</p>
          <button onClick={refreshState} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        activeTab={activeTab}
        onSwitchTab={setActiveTab}
        onNewOrder={() => setGenericFormType('orders')}
        onOpenAI={() => setAiModalOpen(true)}
        onReset={handleReset}
      />

      <main className="flex-1 w-full max-w-[1920px] mx-auto px-4 lg:px-6 py-5 space-y-5">
        {activeTab === 'planning' && (
          <LinePlanner
            state={state}
            dockSearch={dockSearch}
            onDockSearchChange={setDockSearch}
            onOpenQuickStyle={() => setQuickStyleOpen(true)}
            onDropStyleOnLine={handleDropStyleOnLine}
            onUpdateLineCap={handleUpdateLineCap}
            onEditScheduledBar={handleOpenEditScheduled}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersTab
            orders={state.orders}
            onSendToPlanner={(ocNo) => {
              setActiveTab('planning');
              setDockSearch(ocNo);
              showToast(`Showing ${ocNo} in Planner!`, 'info');
            }}
            onOpenUpload={() => setUploadTarget('orders')}
            onOpenManual={() => setGenericFormType('orders')}
          />
        )}

        {activeTab === 'colour' && (
          <ColourWiseTab
            colourWise={state.colourWise}
            onOpenUpload={() => setUploadTarget('colour')}
            onOpenManual={() => setGenericFormType('colour')}
          />
        )}

        {activeTab === 'invoice' && (
          <InvoiceTab
            invoices={state.invoices}
            onOpenUpload={() => setUploadTarget('invoice')}
            onOpenManual={() => setGenericFormType('invoice')}
          />
        )}

        {activeTab === 'daily' && (
          <PlanDailyTab
            state={state}
            onUpdateDailyQty={async (lockKey, qty) => {
              await api.upsertLockedDaily(lockKey, qty, true);
              await refreshState();
              showToast('Planned Qty updated & row locked!', 'info');
            }}
            onToggleDailyLock={async (lockKey, currentQty) => {
              if (state.lockedDaily?.[lockKey]) await api.deleteLockedDaily(lockKey);
              else await api.upsertLockedDaily(lockKey, currentQty, true);
              await refreshState();
            }}
          />
        )}

        {activeTab === 'holidays' && (
          <HolidaysTab
            holidays={state.holidays}
            onAddHoliday={async (date, name) => {
              await api.addHoliday(date, name);
              await refreshState();
              showToast(`Holiday ${isoToDDMMYYYY(date)} added — all 10 lines recalculated!`, 'success');
            }}
            onDeleteHoliday={async (date) => {
              await api.deleteHoliday(date);
              await refreshState();
              showToast('Holiday removed — schedules recalculated.', 'info');
            }}
          />
        )}
      </main>

      <DelayAlertOverlay
        alertData={delayAlert}
        onDismiss={() => setDelayAlert(null)}
        onAutoPlace={handleAutoPlaceSuggested}
      />

      <AIOptimizerModal
        open={aiModalOpen}
        process={activeProcess}
        holidayCount={state.holidays.length}
        data={aiData}
        onClose={() => setAiModalOpen(false)}
        onApply={handleApplyAIPlan}
      />

      <EditScheduledModal
        editData={editScheduled}
        onClose={() => setEditScheduled(null)}
        onSave={handleSaveScheduledEdit}
        onUnschedule={handleUnschedule}
      />

      <QuickStyleModal
        open={quickStyleOpen}
        onClose={() => setQuickStyleOpen(false)}
        onSubmit={handleQuickStyleSubmit}
      />

      <UploadModal
        target={uploadTarget}
        onClose={() => setUploadTarget(null)}
        onImport={handleBulkImport}
        onImportExcelRows={async (rows) => {
          if (rows?.length) {
            await api.bulkOrders(rows);
            await refreshState();
            showToast(`Imported ${rows.length} Excel rows into Orders In Hand!`, 'success');
          }
          setUploadTarget(null);
        }}
      />

      <GenericFormModal
        type={genericFormType}
        onClose={() => setGenericFormType(null)}
        onSubmit={handleGenericSubmit}
      />

      <div className="fixed bottom-5 right-5 z-50 space-y-2 pointer-events-none">
        {toasts.map((t) => {
          const colors = {
            success: 'bg-emerald-600 text-white',
            info: 'bg-slate-900 text-white',
            error: 'bg-red-600 text-white'
          };
          return (
            <div key={t.id} className={`pointer-events-auto px-4 py-3 rounded-xl shadow-lg text-xs font-semibold ${colors[t.type] || colors.info}`}>
              {t.msg}
            </div>
          );
        })}
      </div>
    </div>
  );
}
