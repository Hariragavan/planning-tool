import React, { useEffect, useState } from 'react';
import { Plus, MinusCircle, Copy, Save, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import SmartSetupPanel from './SmartSetupPanel';

const createEmptyRow = () => ({
  deviceNo: '',
  operationName: '',
  freq: 1,
  machine: '',
  smv: '',
  operatorEfficiency: ''
});

export default function PlanningFormTab({ state, onToast }) {
  const [obList, setObList] = useState([]);
  const [styleList, setStyleList] = useState([]);
  const [plan, setPlan] = useState({
    eName: 'Esstee',
    entryNo: 'Ess/NRE/26/1152',
    ocnNo: 'Ess/E/26/1152',
    startHr: '08:30 AM',
    endHr: '07:15 PM',
    workingMins: 600,
    unitName: 'Esstee',
    floorName: 'Unit-1 Preparation',
    lineName: '10',
    buyer: '',
    orderQty: '',
    department: '',
    product: '',
    styleNo: '',
    styleName: '',
    category: 'Men',
    difficulty: 'Normal',
    noOfWs: '',
    createdBy: '',
    noOfMc: '',
    mcSmv: '',
    targettedEfficiency: '',
    noOfOperators: '',
    pDate: new Date().toISOString().slice(0, 10)
  });

  const [rows, setRows] = useState(() => Array.from({ length: 11 }, createEmptyRow));
  const [cloneStyle, setCloneStyle] = useState('029751');
  const [cloneCount, setCloneCount] = useState(2);
  const [smartSetup, setSmartSetup] = useState(null);
  const [loadingSetup, setLoadingSetup] = useState(false);

  const fetchSmartSetup = async (styleInput, catOverride, diffOverride) => {
    const s = String(styleInput || plan.styleName || plan.styleNo || '').trim();
    if (!s) return;
    setLoadingSetup(true);
    try {
      const res = await api.getSmartSetup(s, plan.lineName, catOverride || plan.category, diffOverride || plan.difficulty);
      setSmartSetup(res);
    } catch (err) {
      onToast?.(err.message || 'Failed to fetch Smart Setup', 'error');
    } finally {
      setLoadingSetup(false);
    }
  };

  const handleApplyApprovedSetup = (setup, acceptedOps) => {
    const totalSam = acceptedOps.reduce((s, o) => s + (Number(o.sam) || 0), 0);
    const totalMp = acceptedOps.reduce((s, o) => s + (Number(o.manpower) || 0), 0);
    setPlan((prev) => ({
      ...prev,
      buyer: setup.styleInfo?.buyer || prev.buyer,
      orderQty: setup.styleInfo?.orderQty || prev.orderQty,
      styleName: setup.styleInfo?.styleName || prev.styleName,
      mcSmv: totalSam > 0 ? totalSam.toFixed(2) : prev.mcSmv,
      noOfOperators: totalMp > 0 ? totalMp : prev.noOfOperators
    }));
    if (acceptedOps.length > 0) {
      setRows(
        acceptedOps.map((o) => ({
          deviceNo: '',
          operationName: o.operationName || '',
          freq: 1,
          machine: o.machineType || '',
          smv: o.sam ?? '',
          operatorEfficiency: plan.targettedEfficiency || 100
        }))
      );
    }
    onToast?.(`Applied ${acceptedOps.length} approved operation(s) to Plan`, 'success');
  };

  useEffect(() => {
    api.getObMaster().then((data) => {
      if (Array.isArray(data)) setObList(data);
    }).catch(() => {});
    api.getStyleMaster().then((data) => {
      if (Array.isArray(data)) setStyleList(data.filter((s) => s.status === 'Active'));
    }).catch(() => {});
  }, []);

  const workingHours = (Number(plan.workingMins) || 600) / 60;
  const eff = Number(plan.targettedEfficiency) || 100;
  const mcSmv = Number(plan.mcSmv) || 0;
  const operators = Number(plan.noOfOperators) || 0;

  const targetPerHr =
    mcSmv > 0 && operators > 0
      ? Math.round(((operators * 60) / mcSmv) * (eff / 100))
      : '';
  const targetPerDay =
    targetPerHr !== '' ? Math.round(targetPerHr * workingHours) : '';

  const updatePlan = (key, val) => setPlan((prev) => ({ ...prev, [key]: val }));

  const updateRow = (idx, key, val) => {
    setRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const next = { ...r, [key]: val };
        if (key === 'operationName') {
          const matched = obList.find((o) => o.operation === val);
          if (matched && !next.smv) next.smv = matched.smv;
        }
        return next;
      })
    );
  };

  const addRow = () => setRows((prev) => [...prev, createEmptyRow()]);
  const removeRow = (idx) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleClone = () => {
    const count = Math.max(1, Number(cloneCount) || 1);
    const base = rows[0] || createEmptyRow();
    setRows((prev) => [...prev, ...Array.from({ length: count }, () => ({ ...base }))]);
    onToast?.(`Cloned ${count} row(s)`, 'success');
  };

  const handleSave = (e) => {
    e.preventDefault();
    onToast?.('Planning form saved', 'success');
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Plan Details */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-800">Plan Details</h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchSmartSetup(plan.styleNo)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Smart Setup
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700"
            >
              <Save className="w-3.5 h-3.5" />
              Save Plan
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left summary block */}
          <div className="lg:col-span-3 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1.5">
            <div className="flex justify-between"><span className="text-slate-500">E-Name</span><span className="font-semibold text-slate-800">: {plan.eName}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Entry No.</span><span className="font-semibold text-slate-800">: {plan.entryNo}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">OCN No.</span><span className="font-semibold text-slate-800">: {plan.ocnNo}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Start Hr</span><span className="font-semibold text-slate-800">: {plan.startHr}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">End Hr</span><span className="font-semibold text-slate-800">: {plan.endHr}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Working(mins)</span><span className="font-semibold text-slate-800">: {plan.workingMins}</span></div>
          </div>

          {/* Right 6-column form grid */}
          <div className="lg:col-span-9 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Unit Name</label>
              <select value={plan.unitName} onChange={(e) => updatePlan('unitName', e.target.value)} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                <option value="Esstee">Esstee</option>
                <option value="Esstee Unit-1">Esstee Unit-1</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Buyer</label>
              <input type="text" value={plan.buyer} onChange={(e) => updatePlan('buyer', e.target.value)} placeholder="Buyer" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Product</label>
              <input type="text" value={plan.product} onChange={(e) => updatePlan('product', e.target.value)} placeholder="Product" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">No. of WS</label>
              <input type="number" value={plan.noOfWs} onChange={(e) => updatePlan('noOfWs', e.target.value)} placeholder="No. of WS" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">M/C SMV</label>
              <input type="number" step="0.01" value={plan.mcSmv} onChange={(e) => updatePlan('mcSmv', e.target.value)} placeholder="M/C SMV" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Target/hrs</label>
              <input type="text" readOnly value={targetPerHr} className="w-full px-2.5 py-1.5 text-xs border border-emerald-200 rounded-lg bg-emerald-50 font-semibold text-emerald-800" />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Floor Name</label>
              <select value={plan.floorName} onChange={(e) => updatePlan('floorName', e.target.value)} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                <option value="Unit-1 Preparation">Unit-1 Preparation</option>
                <option value="Floor 1">Floor 1</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Order Qty.</label>
              <input type="number" value={plan.orderQty} onChange={(e) => updatePlan('orderQty', e.target.value)} placeholder="Order Qty." className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Style No.</label>
              <input type="text" value={plan.styleNo} onChange={(e) => updatePlan('styleNo', e.target.value)} onBlur={(e) => fetchSmartSetup(e.target.value)} placeholder="Style No." className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Created By</label>
              <input type="text" value={plan.createdBy} onChange={(e) => updatePlan('createdBy', e.target.value)} placeholder="Created By" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Targetted Efficiency</label>
              <input type="number" value={plan.targettedEfficiency} onChange={(e) => updatePlan('targettedEfficiency', e.target.value)} placeholder="%" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">P. Date</label>
              <input type="date" value={plan.pDate} onChange={(e) => updatePlan('pDate', e.target.value)} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Line Name</label>
              <select value={plan.lineName} onChange={(e) => updatePlan('lineName', e.target.value)} className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
                {(state?.lines || []).map((l) => (
                  <option key={l.id} value={String(l.id)}>{l.id}</option>
                ))}
                {(!state?.lines || state.lines.length === 0) && <option value="10">10</option>}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Department</label>
              <input type="text" value={plan.department} onChange={(e) => updatePlan('department', e.target.value)} placeholder="Department" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Style Name</label>
              <input
                type="text"
                list="style-master-names"
                value={plan.styleName}
                onChange={(e) => updatePlan('styleName', e.target.value)}
                onBlur={(e) => fetchSmartSetup(e.target.value)}
                placeholder="Select or type Style Name"
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
              <datalist id="style-master-names">
                {Array.from(new Set(styleList.map((s) => s.styleName))).map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Category</label>
              <select
                value={plan.category}
                onChange={(e) => {
                  updatePlan('category', e.target.value);
                  if (plan.styleName || plan.styleNo) fetchSmartSetup(plan.styleName || plan.styleNo, e.target.value, plan.difficulty);
                }}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="Kids">Kids</option>
                <option value="Men">Men</option>
                <option value="Women">Women</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Difficulty</label>
              <select
                value={plan.difficulty}
                onChange={(e) => {
                  updatePlan('difficulty', e.target.value);
                  if (plan.styleName || plan.styleNo) fetchSmartSetup(plan.styleName || plan.styleNo, plan.category, e.target.value);
                }}
                className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="Normal">Normal</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">No. of M/C</label>
              <input type="number" value={plan.noOfMc} onChange={(e) => updatePlan('noOfMc', e.target.value)} placeholder="No. of M/C" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">No. of Operators</label>
              <input type="number" value={plan.noOfOperators} onChange={(e) => updatePlan('noOfOperators', e.target.value)} placeholder="No. of Operators" className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Target/day</label>
              <input type="text" readOnly value={targetPerDay} className="w-full px-2.5 py-1.5 text-xs border border-emerald-200 rounded-lg bg-emerald-50 font-semibold text-emerald-800" />
            </div>
          </div>
        </div>
      </div>

      {/* Smart Production Setup Suggestions */}
      {(loadingSetup || smartSetup) && (
        <SmartSetupPanel
          setup={smartSetup}
          loading={loadingSetup}
          onApplyApproved={handleApplyApprovedSetup}
          onClose={() => setSmartSetup(null)}
        />
      )}

      {/* Operation Details */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-sm font-bold text-slate-800">Operation Details</h2>
          <div className="flex items-center gap-2">
            <select value={cloneStyle} onChange={(e) => setCloneStyle(e.target.value)} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white">
              <option value="029751">029751</option>
              {(state?.orders || []).map((o) => (
                <option key={o.ocNo} value={o.style || o.ocNo}>{o.style || o.ocNo}</option>
              ))}
            </select>
            <input type="number" min="1" value={cloneCount} onChange={(e) => setCloneCount(e.target.value)} className="w-14 px-2 py-1.5 text-xs border border-slate-300 rounded-lg" />
            <button type="button" onClick={handleClone} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200">
              <Copy className="w-3.5 h-3.5" />
              Clone
            </button>
            <button type="button" onClick={addRow} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800">
              <Plus className="w-3.5 h-3.5" />
              Add Row
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-blue-50 text-slate-700 border-b border-slate-200">
                <th className="px-2 py-2 font-semibold text-center w-12">S.No.</th>
                <th className="px-2 py-2 font-semibold">Device No.</th>
                <th className="px-2 py-2 font-semibold">Operation Name</th>
                <th className="px-2 py-2 font-semibold w-20">Freq</th>
                <th className="px-2 py-2 font-semibold">Machine</th>
                <th className="px-2 py-2 font-semibold w-20">SMV</th>
                <th className="px-2 py-2 font-semibold w-24">Target/Hr</th>
                <th className="px-2 py-2 font-semibold w-28">Operator Efficiency</th>
                <th className="px-2 py-2 font-semibold w-28">Targetted Qty</th>
                <th className="px-2 py-2 font-semibold text-center w-16">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row, idx) => {
                const smvVal = Number(row.smv) || 0;
                const opEff = Number(row.operatorEfficiency) || 100;
                const freqVal = Number(row.freq) || 1;
                const rowTargetHr = smvVal > 0 ? Math.round(((60 / smvVal) * (opEff / 100)) / freqVal) : '';
                const rowTargetQty = rowTargetHr !== '' ? Math.round(rowTargetHr * workingHours) : '';

                return (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="px-2 py-1.5 text-center text-slate-500">{idx + 1}</td>
                    <td className="px-2 py-1.5">
                      <input type="text" value={row.deviceNo} onChange={(e) => updateRow(idx, 'deviceNo', e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded" />
                    </td>
                    <td className="px-2 py-1.5">
                      <select value={row.operationName} onChange={(e) => updateRow(idx, 'operationName', e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded bg-white">
                        <option value="">--Select Operation--</option>
                        {obList.map((o) => (
                          <option key={o._id} value={o.operation}>{o.operation}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-1.5">
                      <input type="number" min="1" value={row.freq} onChange={(e) => updateRow(idx, 'freq', e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded" />
                    </td>
                    <td className="px-2 py-1.5">
                      <input type="text" value={row.machine} onChange={(e) => updateRow(idx, 'machine', e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded" />
                    </td>
                    <td className="px-2 py-1.5">
                      <input type="number" step="0.01" value={row.smv} onChange={(e) => updateRow(idx, 'smv', e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded" />
                    </td>
                    <td className="px-2 py-1.5">
                      <input type="text" readOnly value={rowTargetHr} className="w-full px-2 py-1 border border-emerald-200 rounded bg-emerald-50 font-semibold text-emerald-800" />
                    </td>
                    <td className="px-2 py-1.5">
                      <input type="number" value={row.operatorEfficiency} onChange={(e) => updateRow(idx, 'operatorEfficiency', e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded" />
                    </td>
                    <td className="px-2 py-1.5">
                      <input type="text" readOnly value={rowTargetQty} className="w-full px-2 py-1 border border-emerald-200 rounded bg-emerald-50 font-semibold text-emerald-800" />
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      <button type="button" onClick={() => removeRow(idx)} className="text-slate-600 hover:text-red-600" title="Remove row">
                        <MinusCircle className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </form>
  );
}
