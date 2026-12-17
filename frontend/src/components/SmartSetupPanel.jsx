import React, { useState } from 'react';
import {
  Sparkles, ChevronDown, ChevronRight, Check, X, RotateCcw, AlertTriangle, CheckCircle2
} from 'lucide-react';

export default function SmartSetupPanel({ setup, loading, onApplyApproved, onClose }) {
  const [expanded, setExpanded] = useState({
    style: true,
    operations: true,
    machines: false,
    manpower: false,
    thread: false,
    attachments: false,
    capacity: true
  });

  // Track per-operation state: 'pending' | 'accepted' | 'rejected'
  const [opStates, setOpStates] = useState({});
  const [opEdits, setOpEdits] = useState({});
  const [showReview, setShowReview] = useState(false);

  if (loading) {
    return (
      <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 text-xs text-indigo-700 font-medium">
        Fetching Smart Production Setup from Master Data...
      </div>
    );
  }

  if (!setup) return null;

  const ops = setup.operations || [];
  const getOpStatus = (idx) => opStates[idx] || 'pending';
  const getOpVal = (idx, field, orig) =>
    opEdits[idx]?.[field] !== undefined ? opEdits[idx][field] : orig;
  const isModified = (idx) => Boolean(opEdits[idx] && Object.keys(opEdits[idx]).length > 0);

  const handleEditOp = (idx, field, val) => {
    setOpEdits((prev) => ({ ...prev, [idx]: { ...(prev[idx] || {}), [field]: val } }));
    setOpStates((prev) => ({ ...prev, [idx]: 'accepted' }));
  };

  const restoreOp = (idx) => {
    setOpEdits((prev) => {
      const copy = { ...prev };
      delete copy[idx];
      return copy;
    });
  };

  const acceptAll = () => {
    const next = {};
    ops.forEach((_, i) => { next[i] = 'accepted'; });
    setOpStates(next);
  };

  const rejectAll = () => {
    const next = {};
    ops.forEach((_, i) => { next[i] = 'rejected'; });
    setOpStates(next);
  };

  const resetAll = () => {
    setOpStates({});
    setOpEdits({});
  };

  const acceptedOps = ops
    .map((op, idx) => ({
      ...op,
      sequence: getOpVal(idx, 'sequence', op.sequence),
      sam: Number(getOpVal(idx, 'sam', op.sam)),
      machineType: getOpVal(idx, 'machineType', op.machineType),
      manpower: Number(getOpVal(idx, 'manpower', op.manpower)),
      _status: getOpStatus(idx),
      _modified: isModified(idx)
    }))
    .filter((o) => o._status === 'accepted');

  const toggleSection = (key) => setExpanded((p) => ({ ...p, [key]: !p[key] }));

  return (
    <div className="bg-white border-2 border-indigo-200 rounded-xl p-4 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            Smart Production Setup Suggestions — {setup.styleInfo?.styleNumber}
          </h3>
          <p className="text-xs text-slate-500">
            Review, accept, edit, or reject Master Data suggestions before applying to your plan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={acceptAll} className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100">
            Accept All
          </button>
          <button type="button" onClick={rejectAll} className="px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100">
            Reject All
          </button>
          <button type="button" onClick={resetAll} className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200">
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
          <button type="button" onClick={() => setShowReview(true)} className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700">
            <CheckCircle2 className="w-3.5 h-3.5" /> Review & Apply ({acceptedOps.length})
          </button>
          {onClose && (
            <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {setup.missingData?.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-xs text-amber-800 space-y-0.5">
          <div className="font-semibold flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Missing Master Data Warnings:</div>
          {setup.missingData.map((m, i) => <div key={i}>• {m}</div>)}
        </div>
      )}

      {setup.isSimilarOb && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-2.5 text-xs text-blue-800">
          Note: Showing <strong>Similar Style OB</strong> reference ({setup.obSource}). No exact style OB was found.
        </div>
      )}

      {/* 1. Style Details */}
      <Section title="1. Style Details" source={setup.styleInfo?.source} open={expanded.style} onToggle={() => toggleSection('style')}>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
          <div><span className="text-slate-500">Style No:</span> <strong>{setup.styleInfo?.styleNumber}</strong></div>
          <div><span className="text-slate-500">Style Name:</span> <strong>{setup.styleInfo?.styleName || '-'}</strong></div>
          <div><span className="text-slate-500">Category:</span> <strong>{setup.styleInfo?.productCategory || '-'}</strong></div>
          <div><span className="text-slate-500">Buyer:</span> <strong>{setup.styleInfo?.buyer || '-'}</strong></div>
          <div><span className="text-slate-500">Order Qty:</span> <strong>{setup.styleInfo?.orderQty ?? '-'}</strong></div>
        </div>
      </Section>

      {/* 2. Operation Setup */}
      <Section title={`2. Operation Setup (${ops.length})`} source={setup.obSource || 'Missing'} open={expanded.operations} onToggle={() => toggleSection('operations')}>
        {ops.length === 0 ? (
          <div className="text-xs text-slate-400">No operations found in OB Master for this style.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-2 py-1.5">Seq</th>
                  <th className="px-2 py-1.5">Op Code / Name</th>
                  <th className="px-2 py-1.5">Machine</th>
                  <th className="px-2 py-1.5">SAM</th>
                  <th className="px-2 py-1.5">Manpower</th>
                  <th className="px-2 py-1.5">Status</th>
                  <th className="px-2 py-1.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ops.map((op, idx) => {
                  const st = getOpStatus(idx);
                  const mod = isModified(idx);
                  return (
                    <tr key={idx} className={st === 'rejected' ? 'opacity-40 bg-rose-50/30' : st === 'accepted' ? 'bg-emerald-50/30' : ''}>
                      <td className="px-2 py-1.5">{getOpVal(idx, 'sequence', op.sequence)}</td>
                      <td className="px-2 py-1.5 font-medium">{op.operationNumber} — {op.operationName}</td>
                      <td className="px-2 py-1.5">
                        <input
                          type="text"
                          value={getOpVal(idx, 'machineType', op.machineType)}
                          onChange={(e) => handleEditOp(idx, 'machineType', e.target.value)}
                          className="w-28 px-1.5 py-0.5 border border-slate-300 rounded"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="number"
                          step="0.01"
                          value={getOpVal(idx, 'sam', op.sam)}
                          onChange={(e) => handleEditOp(idx, 'sam', e.target.value)}
                          className="w-16 px-1.5 py-0.5 border border-slate-300 rounded"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="number"
                          step="0.5"
                          value={getOpVal(idx, 'manpower', op.manpower)}
                          onChange={(e) => handleEditOp(idx, 'manpower', e.target.value)}
                          className="w-14 px-1.5 py-0.5 border border-slate-300 rounded"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <span className="text-[11px] font-medium">
                          {st} {mod && <span className="text-amber-600">(Modified)</span>}
                        </span>
                      </td>
                      <td className="px-2 py-1.5 text-right space-x-1">
                        <button type="button" onClick={() => setOpStates((p) => ({ ...p, [idx]: 'accepted' }))} className="p-1 text-emerald-600 hover:bg-emerald-50 rounded" title="Accept"><Check className="w-3.5 h-3.5 inline" /></button>
                        <button type="button" onClick={() => setOpStates((p) => ({ ...p, [idx]: 'rejected' }))} className="p-1 text-rose-600 hover:bg-rose-50 rounded" title="Reject"><X className="w-3.5 h-3.5 inline" /></button>
                        {mod && (
                          <button type="button" onClick={() => restoreOp(idx)} className="p-1 text-slate-500 hover:bg-slate-100 rounded" title="Restore Original"><RotateCcw className="w-3.5 h-3.5 inline" /></button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {/* 3. Machine Requirements */}
      <Section title="3. Machine Requirements" source="Machine Master" open={expanded.machines} onToggle={() => toggleSection('machines')}>
        {setup.machineRequirements?.length === 0 ? (
          <div className="text-xs text-slate-400">No machine requirements calculated.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            {setup.machineRequirements.map((m, i) => (
              <div key={i} className="border border-slate-200 rounded-lg p-2 flex justify-between">
                <span><strong>{m.machineType}</strong> (Req: {m.requiredQty}, Avail: {m.availableQty})</span>
                {m.shortage > 0 && <span className="text-rose-600 font-semibold">Short: {m.shortage}</span>}
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* 4. Manpower Requirements */}
      <Section title="4. Manpower Requirements" source={setup.manpower?.source} open={expanded.manpower} onToggle={() => toggleSection('manpower')}>
        <div className="flex gap-6 text-xs">
          <span>Required Operators: <strong>{setup.manpower?.requiredOperators ?? '-'}</strong></span>
          <span>Available Operators: <strong>{setup.manpower?.availableOperators ?? '-'}</strong></span>
          {setup.manpower?.shortage > 0 && <span className="text-rose-600 font-semibold">Shortage: {setup.manpower.shortage}</span>}
        </div>
      </Section>

      {/* 5. Thread Requirements */}
      <Section title="5. Thread Requirements" source={setup.threadRequirements?.source} open={expanded.thread} onToggle={() => toggleSection('thread')}>
        <div className="flex gap-6 text-xs">
          <span>Per Garment: <strong>{setup.threadRequirements?.totalPerGarment ?? 0} m</strong></span>
          <span>Total Estimated: <strong>{setup.threadRequirements?.totalEstimated ?? '-'} m</strong></span>
        </div>
      </Section>

      {/* 6. Attachment Requirements */}
      <Section title="6. Attachment & Folder Requirements" source={setup.attachments?.source} open={expanded.attachments} onToggle={() => toggleSection('attachments')}>
        <div className="text-xs text-slate-400">No attachments configured in Attachment & Folder Master.</div>
      </Section>

      {/* 7. Production Capacity */}
      <Section title="7. Production Capacity" source={setup.capacity?.source} open={expanded.capacity} onToggle={() => toggleSection('capacity')}>
        <div className="flex gap-6 text-xs">
          <span>Total OB SAM: <strong>{setup.capacity?.totalObSam ?? '-'}</strong></span>
          <span>Line Capacity / Day: <strong>{setup.capacity?.lineCapPerDay ?? '-'}</strong></span>
        </div>
      </Section>

      {/* Final Review Modal */}
      {showReview && (
        <div className="bg-slate-50 border border-indigo-300 rounded-xl p-4 space-y-3">
          <div className="text-sm font-bold text-slate-900">Final Setup Review</div>
          <div className="text-xs text-slate-600 space-y-1">
            <div>• Accepted Operations: <strong>{acceptedOps.length}</strong></div>
            <div>• Manually Modified: <strong>{acceptedOps.filter((o) => o._modified).length}</strong></div>
            <div>• Rejected Operations: <strong>{ops.filter((_, i) => getOpStatus(i) === 'rejected').length}</strong></div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                onApplyApproved(setup, acceptedOps);
                setShowReview(false);
              }}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700"
            >
              Confirm & Apply to Plan
            </button>
            <button type="button" onClick={() => setShowReview(false)} className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ title, source, open, onToggle, children }) {
  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden">
      <button type="button" onClick={onToggle} className="w-full px-3 py-2 bg-slate-50 flex items-center justify-between text-xs font-semibold text-slate-800 hover:bg-slate-100">
        <span className="flex items-center gap-1.5">
          {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          {title}
        </span>
        <span className="text-[11px] font-normal text-slate-500">Source: {source}</span>
      </button>
      {open && <div className="p-3 bg-white">{children}</div>}
    </div>
  );
}
