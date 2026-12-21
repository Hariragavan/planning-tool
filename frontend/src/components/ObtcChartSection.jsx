import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { Plus, Trash2, Upload, Download, Save } from 'lucide-react';
import { OBTC_MACHINE_FACTORS, parseObtcWorkbook } from '../utils/obtcParser';
import { api } from '../api/client';

const MACHINE_OPTIONS = [...new Set(['TABLE', ...Object.keys(OBTC_MACHINE_FACTORS)])];
const fmt = (value, digits = 2) => Number(value || 0).toFixed(digits);

const createEmptyOp = (seq = 1) => ({
  sNo: seq,
  operation: '',
  machine: 'SNLS',
  seamLength: 0,
  frequency: 1,
  threadType: 'B',
  smv: 0,
  attachment: '-',
  allocatedWs: 1,
  allocatedMc: 1
});

export default function ObtcChartSection({ onToast }) {
  const [header, setHeader] = useState({
    description: '',
    buyer: '',
    styleNo: '',
    factory: 'HO',
    preparedOn: new Date().toISOString().slice(0, 10),
    preparedBy: '',
    workingMin: 600,
    operators: 15,
    allowance: 1.2
  });

  const [rows, setRows] = useState([createEmptyOp(1)]);
  const [saving, setSaving] = useState(false);
  const [obId, setObId] = useState('');
  const [loadedStyleNo, setLoadedStyleNo] = useState('');
  const [obStatus, setObStatus] = useState('');
  const [loadStyleNo, setLoadStyleNo] = useState('');
  const fileRef = useRef(null);

  const calc = useMemo(() => {
    let machineSmv = 0;
    let manualSmv = 0;
    let totalAllocWs = 0;
    let totalAllocMc = 0;

    const activeRows = rows.filter((row) => String(row.operation || '').trim());
    activeRows.forEach((r) => {
      const smv = Number(r.smv) || 0;
      const ws = Number(r.allocatedWs) || 0;
      const mc = Number(r.allocatedMc) || 0;
      if (String(r.machine).toUpperCase() === 'TABLE') manualSmv += smv;
      else machineSmv += smv;
      totalAllocWs += ws;
      totalAllocMc += mc;
    });

    const totalSmv = machineSmv + manualSmv;
    const ops = Number(header.operators) || 0;
    const wMin = Number(header.workingMin) || 0;
    const allowance = Number.isFinite(Number(header.allowance)) ? Number(header.allowance) : 0;

    const target100 = machineSmv > 0 && wMin > 0 ? (ops * wMin) / machineSmv : 0;
    const target70 = target100 * 0.7;
    const targetHr70 = target70 / 10;

    let totalNeedleCm = 0;
    let totalLooperCm = 0;
    let bodyCm = 0;
    let contrastCm = 0;

    const computedRows = rows.map((r, idx) => {
      const smv = Number(r.smv) || 0;
      const seam = Number(r.seamLength) || 0;
      const ws = Number(r.allocatedWs) || 0;
      const mf = OBTC_MACHINE_FACTORS[String(r.machine).toUpperCase()] || { factor: 0, needlePct: 0, looperPct: 0 };

      const wsReqd = wMin > 0 ? (target100 * smv) / wMin : 0;
      const balancedPcsHr = smv > 0 ? (60 / smv) * ws : 0;
      const diff = balancedPcsHr - targetHr70;

      const threadFactorCm = seam * mf.factor * (Number(r.frequency) || 0);
      const needleCm = threadFactorCm * mf.needlePct;
      const looperCm = threadFactorCm * mf.looperPct;

      if (String(r.operation || '').trim()) {
        totalNeedleCm += needleCm;
        totalLooperCm += looperCm;
        if (String(r.threadType).toUpperCase() === 'B') bodyCm += threadFactorCm;
        if (String(r.threadType).toUpperCase() === 'C') contrastCm += threadFactorCm;
      }

      return { ...r, sNo: idx + 1, wsReqd, tgtHr70: targetHr70, balancedPcsHr, diff, threadFactorCm, needleCm, looperCm };
    });

    const totalConsCm = totalNeedleCm + totalLooperCm;
    const consMtrs = (totalConsCm / 100) * allowance;
    const contrastMtrs = Number(((contrastCm / 100) * allowance).toFixed(2));
    const bodyMtrs = Number(((bodyCm / 100) * allowance).toFixed(2));

    // Machine Summary
    const summaryMap = new Map();
    activeRows.forEach((r) => {
      const m = String(r.machine || '').toUpperCase();
      if (!m || m === 'TABLE') return;
      if (!summaryMap.has(m)) summaryMap.set(m, { machine: m, mp: 0, mc: 0, sam: 0 });
      const e = summaryMap.get(m);
      e.mp += Number(r.allocatedWs) || 0;
      e.mc += Number(r.allocatedMc) || 0;
      e.sam += Number(r.smv) || 0;
    });
    const manualRows = activeRows.filter((r) => String(r.machine || '').toUpperCase() === 'TABLE');

    return {
      machineSmv: Number(machineSmv.toFixed(2)),
      manualSmv: Number(manualSmv.toFixed(2)),
      totalSmv: Number(totalSmv.toFixed(2)),
      target100: Number(target100.toFixed(4)),
      target70: Number(target70.toFixed(4)),
      targetHr70: Number(targetHr70.toFixed(4)),
      totalAllocWs: Number(totalAllocWs.toFixed(1)),
      totalAllocMc: Number(totalAllocMc.toFixed(2)),
      totalNeedleCm: Number(totalNeedleCm.toFixed(2)),
      totalLooperCm: Number(totalLooperCm.toFixed(2)),
      totalConsCm: Number(totalConsCm.toFixed(2)),
      consMtrs: Number(consMtrs.toFixed(2)),
      contrastMtrs,
      bodyMtrs,
      computedRows,
      machineSummary: Array.from(summaryMap.values())
        .map((entry) => ({ ...entry, sam: Number(entry.sam.toFixed(2)), mp: Number(entry.mp.toFixed(2)), mc: Number(entry.mc.toFixed(2)) })),
      manualSummary: {
        mp: Number(manualRows.reduce((sum, row) => sum + (Number(row.allocatedWs) || 0), 0).toFixed(2)),
        mc: Number(manualRows.reduce((sum, row) => sum + (Number(row.allocatedMc) || 0), 0).toFixed(2)),
        sam: Number(manualSmv.toFixed(2))
      }
    };
  }, [rows, header]);

  const updateRow = (idx, key, val) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [key]: val } : r)));
  };

  const handleUploadExcel = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const obtc = parseObtcWorkbook(buf);
      if (!obtc || obtc.operations.length === 0) {
        onToast?.('No valid OB&TC operation rows found in Excel', 'error');
        return;
      }
      setHeader((p) => ({
        ...p,
        styleNo: obtc.styleNumber || p.styleNo,
        description: obtc.styleDescription || p.description,
        buyer: obtc.buyer || p.buyer,
        factory: obtc.factory || p.factory,
        preparedOn: obtc.preparedOn || p.preparedOn,
        preparedBy: obtc.preparedBy || p.preparedBy,
        workingMin: obtc.workingMin || p.workingMin,
        operators: obtc.operators || p.operators,
        allowance: obtc.allowance || p.allowance
      }));
      setObId('');
      setObStatus('');
      setLoadedStyleNo('');
      setRows(
        obtc.operations.map((o, i) => ({
          sNo: i + 1,
          operation: o.operationName,
          machine: o.machineType || 'SNLS',
          seamLength: o.seamLengthCm || 0,
          threadType: o.threadType || 'B',
          smv: o.sam || 0,
          attachment: o.operationDescription?.replace('Attachment: ', '') || '-',
          frequency: o.frequency ?? 1,
          allocatedWs: o.manpower ?? 1,
          allocatedMc: o.allocatedMc ?? 1
        }))
      );
      onToast?.(`Loaded ${obtc.operations.length} operations from OB&TC sheet`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Excel upload failed', 'error');
    }
  };

  const handleLoad = async () => {
    const styleNumber = loadStyleNo.trim();
    if (!styleNumber) return onToast?.('Enter a style number to load', 'error');
    try {
      const found = await api.getOperationBulletins(`?styleNumber=${encodeURIComponent(styleNumber)}`);
      const ob = Array.isArray(found) ? found.find((item) => item.styleNumber.toLowerCase() === styleNumber.toLowerCase()) : null;
      if (!ob) return onToast?.(`No OB&TC chart found for ${styleNumber}`, 'error');
      setObId(ob._id);
      setLoadedStyleNo(ob.styleNumber);
      setObStatus(ob.status || 'Draft');
      setHeader({
        description: ob.styleDescription || '', buyer: ob.buyer || '', styleNo: ob.styleNumber,
        factory: ob.obtc?.factory || 'HO', preparedOn: ob.obtc?.preparedOn || ob.effectiveDate || '',
        preparedBy: ob.obtc?.preparedBy || '', workingMin: ob.obtc?.workingMin ?? 600,
        operators: ob.obtc?.operators ?? 15, allowance: ob.obtc?.allowance ?? 1.2
      });
      setRows((ob.operations || []).map((op, index) => ({
        sNo: index + 1, operation: op.operationName, machine: op.machineType || 'TABLE',
        seamLength: op.seamLengthCm ?? 0, frequency: op.frequency ?? 1, threadType: op.threadType || 'B', smv: op.sam ?? 0,
        attachment: op.attachment || op.operationDescription?.replace(/^Attachment:\s*/, '') || '-',
        allocatedWs: op.allocatedWs ?? op.manpower ?? 1, allocatedMc: op.allocatedMc ?? 1
      })));
      onToast?.(`Loaded OB&TC chart for ${ob.styleNumber}`, 'success');
    } catch (err) { onToast?.(err.message || 'Unable to load OB&TC chart', 'error'); }
  };

  const handleNew = () => {
    setObId(''); setLoadedStyleNo(''); setObStatus(''); setLoadStyleNo('');
    setHeader({ description: '', buyer: '', styleNo: '', factory: 'HO', preparedOn: new Date().toISOString().slice(0, 10), preparedBy: '', workingMin: 600, operators: 15, allowance: 1.2 });
    setRows([createEmptyOp(1)]);
  };

  const handleSave = async () => {
    if (!header.styleNo.trim()) {
      onToast?.('Style No is required to save', 'error');
      return;
    }
    if (!rows.some((row) => String(row.operation || '').trim())) {
      onToast?.('Add at least one operation before saving', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        styleNumber: header.styleNo,
        styleDescription: header.description,
        buyer: header.buyer,
        productCategory: header.description,
        effectiveDate: header.preparedOn,
        obtc: {
          factory: header.factory,
          preparedOn: header.preparedOn,
          preparedBy: header.preparedBy,
          workingMin: Number(header.workingMin) || 0,
          operators: Number(header.operators) || 0,
          allowance: Number(header.allowance) || 0,
          machineSmv: calc.machineSmv,
          manualSmv: calc.manualSmv,
          totalSmv: calc.totalSmv,
          target100: calc.target100,
          target70: calc.target70,
          targetHr70: calc.targetHr70,
          allocatedWs: calc.totalAllocWs,
          allocatedMc: calc.totalAllocMc,
          needleCm: calc.totalNeedleCm,
          looperCm: calc.totalLooperCm,
          totalConsumptionCm: calc.totalConsCm,
          totalConsumptionM: calc.consMtrs,
          bodyConsumptionM: calc.bodyMtrs,
          contrastConsumptionM: calc.contrastMtrs,
          machineSummary: calc.machineSummary,
          manualSummary: calc.manualSummary
        },
        operations: calc.computedRows.filter((r) => String(r.operation || '').trim()).map((r) => ({
          sequence: r.sNo,
          operationNumber: `OP-${String(r.sNo).padStart(2, '0')}`,
          operationName: r.operation || `Operation ${r.sNo}`,
          machineType: r.machine,
          stitchType: r.machine,
          sam: Number(r.smv) || 0,
          manpower: Number(r.allocatedWs) || 1,
          seamLengthCm: Number(r.seamLength) || 0,
          frequency: Number(r.frequency) || 0,
          threadType: r.threadType,
          attachment: r.attachment === '-' ? '' : r.attachment,
          allocatedWs: Number(r.allocatedWs) || 0,
          allocatedMc: Number(r.allocatedMc) || 0,
          requiredWs: r.wsReqd,
          targetPerHour: r.tgtHr70,
          balancedPcsPerHour: r.balancedPcsHr,
          balanceDifference: r.diff,
          threadFactorCm: r.threadFactorCm,
          needleCm: r.needleCm,
          looperCm: r.looperCm,
          remarks: `Seam: ${r.seamLength}cm | Thread: ${r.threadType}`
        }))
      };
      let saved;
      const editingExisting = !!obId && header.styleNo.trim().toLowerCase() === loadedStyleNo.toLowerCase();
      if (editingExisting && obStatus !== 'Approved') saved = await api.updateOperationBulletin(obId, payload);
      else if (editingExisting) {
        const revision = await api.duplicateOperationBulletin(obId);
        saved = await api.updateOperationBulletin(revision._id, payload);
      } else saved = await api.createOperationBulletin(payload);
      if (saved?._id) { setObId(saved._id); setLoadedStyleNo(header.styleNo.trim()); setObStatus(saved.status || 'Draft'); }
      onToast?.(`${editingExisting ? 'Updated' : 'Saved'} OB & Thread Consumption for ${header.styleNo}`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const ws = XLSX.utils.json_to_sheet(
      calc.computedRows.map((r) => ({
        'S.NO': r.sNo,
        OPERATION: r.operation,
        MACHINE: r.machine,
        'SEAM LENGTH (CM)': r.seamLength,
        'THREAD TYPE': r.threadType,
        'MACHINE SMV': r.smv,
        ATTACHMENT: r.attachment,
        'NO.OF W/S REQD': r.wsReqd,
        'ALLOCATED W/S': r.allocatedWs,
        'ALLOCATED MC': r.allocatedMc,
        'TGT/HR 70%': r.tgtHr70,
        'BALANCED PCS/HR': r.balancedPcsHr,
        DIFF: r.diff,
        'THREAD FACTOR (CM)': r.threadFactorCm,
        'NEEDLE (CM)': r.needleCm,
        'LOOPER (CM)': r.looperCm
      }))
    );
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'OB&TC CHART');
    const summary = XLSX.utils.json_to_sheet([
      { Metric: 'Style Number', Value: header.styleNo },
      { Metric: 'Description', Value: header.description },
      { Metric: 'Buyer', Value: header.buyer },
      { Metric: 'Factory', Value: header.factory },
      { Metric: 'Prepared On', Value: header.preparedOn },
      { Metric: 'Prepared By', Value: header.preparedBy },
      { Metric: 'Machine SMV', Value: calc.machineSmv },
      { Metric: 'Manual SMV', Value: calc.manualSmv },
      { Metric: 'Total SMV', Value: calc.totalSmv },
      { Metric: 'Target @100%', Value: calc.target100 },
      { Metric: 'Target @70%', Value: calc.target70 },
      { Metric: 'Target per hour @70%', Value: calc.targetHr70 },
      { Metric: 'Needle consumption (cm)', Value: calc.totalNeedleCm },
      { Metric: 'Looper consumption (cm)', Value: calc.totalLooperCm },
      { Metric: 'Total consumption (cm)', Value: calc.totalConsCm },
      { Metric: 'Total consumption (m)', Value: calc.consMtrs },
      { Metric: 'Body consumption (m)', Value: calc.bodyMtrs },
      { Metric: 'Contrast consumption (m)', Value: calc.contrastMtrs }
    ]);
    XLSX.utils.book_append_sheet(wb, summary, 'Summary');
    XLSX.writeFile(wb, `${header.styleNo || 'OBTC'}-chart.xlsx`);
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-800 text-white px-4 py-2.5 rounded-xl">
        <div className="text-sm font-bold tracking-wide">OPERATION BULLETIN & THREAD CONSUMPTION (OB&TC CHART)</div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleNew} className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-600">New chart</button>
          <input value={loadStyleNo} onChange={(e) => setLoadStyleNo(e.target.value)} placeholder="Load style no." className="w-28 rounded-lg border border-slate-600 bg-slate-700 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-300" />
          <button type="button" onClick={handleLoad} className="rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-600">Load</button>
          <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 rounded-lg hover:bg-emerald-700">
            <Upload className="w-3.5 h-3.5" /> Upload OB&TC Excel
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls" onChange={handleUploadExcel} className="hidden" />
          <button type="button" onClick={handleExport} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-700 rounded-lg hover:bg-slate-600">
            <Download className="w-3.5 h-3.5" /> Export Excel
          </button>
          <button type="button" onClick={handleSave} disabled={saving} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50">
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save OB&TC'}
          </button>
        </div>
      </div>

      {/* Header Grid (matches rows 3-8) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Description</label>
          <input type="text" value={header.description} onChange={(e) => setHeader({ ...header, description: e.target.value })} placeholder="ROUND NECK TEE" className="w-full px-2 py-1 border rounded" />
        </div>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Buyer</label>
          <input type="text" value={header.buyer} onChange={(e) => setHeader({ ...header, buyer: e.target.value })} placeholder="GUESS" className="w-full px-2 py-1 border rounded" />
        </div>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Style No *</label>
          <input type="text" value={header.styleNo} onChange={(e) => setHeader({ ...header, styleNo: e.target.value })} placeholder="Q6GIB9" className="w-full px-2 py-1 border rounded font-semibold" />
        </div>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Working Min</label>
          <input type="number" value={header.workingMin} onChange={(e) => setHeader({ ...header, workingMin: e.target.value })} className="w-full px-2 py-1 border rounded" />
        </div>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">No. of Operators</label>
          <input type="number" value={header.operators} onChange={(e) => setHeader({ ...header, operators: e.target.value })} className="w-full px-2 py-1 border rounded" />
        </div>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Allowance Factor</label>
          <input type="number" step="0.05" value={header.allowance} onChange={(e) => setHeader({ ...header, allowance: e.target.value })} className="w-full px-2 py-1 border rounded" />
        </div>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Factory</label>
          <input type="text" value={header.factory} onChange={(e) => setHeader({ ...header, factory: e.target.value })} className="w-full px-2 py-1 border rounded" />
        </div>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Prepared On</label>
          <input type="date" value={header.preparedOn} onChange={(e) => setHeader({ ...header, preparedOn: e.target.value })} className="w-full px-2 py-1 border rounded" />
        </div>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Prepared By</label>
          <input type="text" value={header.preparedBy} onChange={(e) => setHeader({ ...header, preparedBy: e.target.value })} className="w-full px-2 py-1 border rounded" />
        </div>
        {/* Auto-calculated KPIs */}
        <div className="bg-blue-50 p-2 rounded border border-blue-100"><span className="text-slate-500">Total SMV:</span> <strong>{fmt(calc.totalSmv)}</strong> (M/C {fmt(calc.machineSmv)} + Manual {fmt(calc.manualSmv)})</div>
        <div className="bg-blue-50 p-2 rounded border border-blue-100"><span className="text-slate-500">Target @100%:</span> <strong>{fmt(calc.target100)}</strong> | @70%: <strong>{fmt(calc.target70)}</strong> ({fmt(calc.targetHr70)}/hr)</div>
        <div className="bg-blue-50 p-2 rounded border border-blue-100"><span className="text-slate-500">Alloc W/S:</span> <strong>{calc.totalAllocWs}</strong> | M/Cs: <strong>{calc.totalAllocMc}</strong></div>
        <div className="bg-emerald-50 p-2 rounded border border-emerald-100"><span className="text-slate-500">Needle / Looper:</span> <strong>{fmt(calc.totalNeedleCm)}</strong> / <strong>{fmt(calc.totalLooperCm)}</strong> cm</div>
        <div className="bg-emerald-50 p-2 rounded border border-emerald-100"><span className="text-slate-500">Total Consumption:</span> <strong>{fmt(calc.consMtrs)} m</strong> ({fmt(calc.totalConsCm)} cm)</div>
        <div className="bg-emerald-50 p-2 rounded border border-emerald-100"><span className="text-slate-500">Body / Contrast:</span> <strong>{fmt(calc.bodyMtrs)}m</strong> / <strong>{fmt(calc.contrastMtrs)}m</strong></div>
      </div>

      {/* Operation & Thread Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-3 border-b border-slate-200 flex justify-between items-center">
          <span className="text-xs font-bold text-slate-800">Operation & Thread Consumption Table ({rows.length})</span>
          <button type="button" onClick={() => setRows((p) => [...p, createEmptyOp(p.length + 1)])} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-indigo-600 rounded-lg">
            <Plus className="w-3.5 h-3.5" /> Add Row
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[11px] text-left border-collapse">
            <thead className="bg-blue-100 text-slate-800 uppercase">
              <tr>
                <th className="px-2 py-2">S.No</th>
                <th className="px-2 py-2">Operation</th>
                <th className="px-2 py-2">Machine</th>
                <th className="px-2 py-2">Seam (cm)</th>
                <th className="px-2 py-2">Freq.</th>
                <th className="px-2 py-2">Type</th>
                <th className="px-2 py-2">SMV</th>
                <th className="px-2 py-2">Attachment</th>
                <th className="px-2 py-2">W/S Reqd</th>
                <th className="px-2 py-2">Alloc W/S</th>
                <th className="px-2 py-2">Alloc M/C</th>
                <th className="px-2 py-2">Tgt/Hr</th>
                <th className="px-2 py-2">Bal/Hr</th>
                <th className="px-2 py-2">Diff</th>
                <th className="px-2 py-2">Thread (cm)</th>
                <th className="px-2 py-2">Needle (cm)</th>
                <th className="px-2 py-2">Looper (cm)</th>
                <th className="px-2 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {calc.computedRows.map((r, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="px-2 py-1 text-slate-500">{r.sNo}</td>
                  <td className="px-2 py-1"><input type="text" value={r.operation} onChange={(e) => updateRow(idx, 'operation', e.target.value)} className="w-40 px-1.5 py-0.5 border rounded" /></td>
                  <td className="px-2 py-1">
                    <select value={r.machine} onChange={(e) => updateRow(idx, 'machine', e.target.value)} className="px-1.5 py-0.5 border rounded bg-white">
                      {MACHINE_OPTIONS.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </td>
                  <td className="px-2 py-1"><input type="number" min="0" value={r.seamLength} onChange={(e) => updateRow(idx, 'seamLength', e.target.value)} className="w-14 px-1.5 py-0.5 border rounded" /></td>
                  <td className="px-2 py-1"><input type="number" min="0" step="1" value={r.frequency ?? 1} onChange={(e) => updateRow(idx, 'frequency', e.target.value)} className="w-12 px-1.5 py-0.5 border rounded" /></td>
                  <td className="px-2 py-1">
                    <select value={r.threadType} onChange={(e) => updateRow(idx, 'threadType', e.target.value)} className="px-1 py-0.5 border rounded bg-white">
                      <option value="B">B</option>
                      <option value="C">C</option>
                      <option value="-">-</option>
                    </select>
                  </td>
                  <td className="px-2 py-1"><input type="number" step="0.01" min="0" value={r.smv} onChange={(e) => updateRow(idx, 'smv', e.target.value)} className="w-14 px-1.5 py-0.5 border rounded" /></td>
                  <td className="px-2 py-1"><input type="text" value={r.attachment} onChange={(e) => updateRow(idx, 'attachment', e.target.value)} className="w-24 px-1.5 py-0.5 border rounded" /></td>
                  <td className="px-2 py-1 text-slate-600">{r.wsReqd}</td>
                  <td className="px-2 py-1"><input type="number" step="0.5" min="0" value={r.allocatedWs} onChange={(e) => updateRow(idx, 'allocatedWs', e.target.value)} className="w-14 px-1.5 py-0.5 border rounded" /></td>
                  <td className="px-2 py-1"><input type="number" step="0.5" min="0" value={r.allocatedMc} onChange={(e) => updateRow(idx, 'allocatedMc', e.target.value)} className="w-14 px-1.5 py-0.5 border rounded" /></td>
                  <td className="px-2 py-1 text-slate-600">{r.tgtHr70}</td>
                  <td className="px-2 py-1 font-medium">{r.balancedPcsHr}</td>
                  <td className={`px-2 py-1 font-semibold ${r.diff < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>{r.diff}</td>
                  <td className="px-2 py-1 font-medium">{r.threadFactorCm}</td>
                  <td className="px-2 py-1">{r.needleCm}</td>
                  <td className="px-2 py-1">{r.looperCm}</td>
                  <td className="px-2 py-1">
                    <button type="button" onClick={() => rows.length > 1 && setRows((p) => p.filter((_, i) => i !== idx))} className="text-red-500 hover:text-red-700">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Machine Summary (matches rows 112-125) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="text-xs font-bold text-slate-800 mb-2">Sewing Machine Summary</div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {calc.machineSummary.map((m) => (
            <div key={m.machine} className="border border-slate-200 rounded-lg p-2 flex justify-between">
              <span className="font-semibold">{m.machine}</span>
              <span>M/P: {m.mp} | M/C: {m.mc} | SAM: {m.sam.toFixed(2)}</span>
            </div>
          ))}
          <div className="border border-amber-200 bg-amber-50 rounded-lg p-2 flex justify-between">
            <span className="font-semibold">Manual / Table</span>
            <span>M/P: {calc.manualSummary.mp} | M/C: {calc.manualSummary.mc} | SAM: {calc.manualSummary.sam.toFixed(2)}</span>
          </div>
        </div>
      </div>
      <details className="rounded-xl border border-slate-200 bg-white px-4 py-3">
        <summary className="cursor-pointer text-xs font-semibold text-slate-700">Machine thread factor reference</summary>
        <div className="mt-3 overflow-x-auto"><table className="w-full text-xs"><thead className="bg-slate-50 text-left text-[10px] uppercase text-slate-500"><tr><th className="p-2">Machine</th><th className="p-2">Needles</th><th className="p-2">Loopers</th><th className="p-2">Factor</th><th className="p-2">Needle share</th><th className="p-2">Looper share</th></tr></thead><tbody className="divide-y">{Object.entries(OBTC_MACHINE_FACTORS).map(([machine, factor])=><tr key={machine}><td className="p-2 font-medium">{machine}</td><td className="p-2">{factor.needles}</td><td className="p-2">{factor.loopers}</td><td className="p-2">{factor.factor}</td><td className="p-2">{(factor.needlePct*100).toFixed(0)}%</td><td className="p-2">{(factor.looperPct*100).toFixed(0)}%</td></tr>)}</tbody></table></div>
      </details>
    </div>
  );
}
