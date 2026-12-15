import { useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, CheckCircle2, AlertTriangle } from 'lucide-react';
import { ddmmyyyyToISO, formatNum, PLAN_START_ISO } from '../utils/scheduler';

const TARGET_FIELDS = [
  { key: 'lineId', label: 'Line Number' },
  { key: 'style', label: 'Style Number', required: true },
  { key: 'ocNo', label: 'Order Number (OC NO)', required: true },
  { key: 'buyer', label: 'Buyer' },
  { key: 'ordQty', label: 'Overall Order Qty', required: true },
  { key: 'dailyPlannedQty', label: 'Daily Planned Qty' },
  { key: 'plannedStartDate', label: 'Planned Start Date' },
  { key: 'delDate', label: 'Delivery Date', required: true }
];

export default function ExcelImportTab({ importsHistory = [], onConfirmImport }) {
  const [fileName, setFileName] = useState('');
  const [sheetName, setSheetName] = useState('');
  const [headers, setHeaders] = useState([]);
  const [rawRows, setRawRows] = useState([]);
  const [mapping, setMapping] = useState({});
  const [importing, setImporting] = useState(false);

  const autoMapHeaders = (cols) => {
    const map = {};
    const findCol = (...patterns) => cols.find((c) => patterns.some((p) => c.toLowerCase().includes(p))) || '';
    map.lineId = findCol('line');
    map.style = findCol('style');
    map.ocNo = findCol('oc', 'order no', 'order number');
    map.buyer = findCol('buyer');
    map.ordQty = findCol('ord qty', 'order qty', 'overall', 'qty');
    map.dailyPlannedQty = findCol('daily', 'target', 'cap');
    map.plannedStartDate = findCol('start');
    map.delDate = findCol('del', 'delivery');
    return map;
  };

  const [matrixRows, setMatrixRows] = useState(null);
  const [matrixMeta, setMatrixMeta] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const wb = XLSX.read(ev.target.result, { type: 'array' });
      const firstSheet = wb.SheetNames[0];
      setSheetName(firstSheet);
      const sheet = wb.Sheets[firstSheet];

      // Check for 2-row multi-line matrix format (DATE | LINE - 1 | LINE-2 ... with IO.NO, STYLE NO, ORDER QTY, PLAN QTY)
      const aoa = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
      const row0 = (aoa[0] || []).map((c) => String(c).trim());
      const row1 = (aoa[1] || []).map((c) => String(c).trim().toUpperCase());
      const isMatrix = row0.some((c) => /line\s*-?\s*\d+/i.test(c)) && row1.some((c) => c.includes('IO.NO') || c.includes('STYLE NO'));

      if (isMatrix) {
        const lineBlocks = [];
        for (let col = 1; col < row0.length; col++) {
          const m = row0[col].match(/line\s*-?\s*(\d+)/i);
          if (m) {
            lineBlocks.push({ lineId: Number(m[1]), startCol: col });
          }
        }

        const orderMap = new Map();
        const dateRows = [];
        for (let r = 2; r < aoa.length; r++) {
          const row = aoa[r] || [];
          const rawDate = row[0];
          if (!rawDate) continue;
          const dateISO = normalizeDate(rawDate, PLAN_START_ISO);
          const cells = {};
          let totalPlanQty = 0;
          let hasAnyData = false;

          for (const blk of lineBlocks) {
            const ioNo = String(row[blk.startCol] || '').trim();
            const style = String(row[blk.startCol + 1] || '').trim();
            const ordQty = Number(String(row[blk.startCol + 2] || 0).replace(/,/g, '')) || 0;
            const planQty = Number(String(row[blk.startCol + 3] || 0).replace(/,/g, '')) || 0;
            if (!ioNo || !style || ordQty <= 0) continue;

            hasAnyData = true;
            cells[blk.lineId] = { ioNo, style, ordQty, planQty };
            totalPlanQty += planQty;

            const key = `${blk.lineId}|${ioNo}`;
            if (!orderMap.has(key)) {
              orderMap.set(key, {
                ocNo: ioNo,
                style,
                buyer: 'BUYER',
                ordQty,
                prodQty: ordQty,
                dailyPlannedQty: planQty || 500,
                plannedStartDate: dateISO,
                delDate: dateISO,
                lineId: blk.lineId,
                ordDate: PLAN_START_ISO,
                status: 'Open',
                valid: true
              });
            } else {
              const existing = orderMap.get(key);
              if (dateISO > existing.delDate) existing.delDate = dateISO;
            }
          }

          if (hasAnyData) {
            dateRows.push({ dateISO, cells, totalPlanQty });
          }
        }

        const extracted = Array.from(orderMap.values());
        setMatrixRows(extracted);
        setMatrixMeta({ lineBlocks, dateRows });
        setHeaders([]);
        setRawRows([]);
        return;
      }

      setMatrixRows(null);
      setMatrixMeta(null);
      const json = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      if (json.length > 0) {
        const cols = Object.keys(json[0]);
        setHeaders(cols);
        setRawRows(json);
        setMapping(autoMapHeaders(cols));
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const normalizeDate = (val, fallback) => {
    if (!val) return fallback;
    if (typeof val === 'number') {
      const dt = XLSX.SSF.parse_date_code(val);
      if (dt) return `${dt.y}-${String(dt.m).padStart(2, '0')}-${String(dt.d).padStart(2, '0')}`;
    }
    const str = String(val).trim();
    const mmmMatch = str.match(/^(\d{1,2})[-\s/]([A-Za-z]{3})(?:[-\s/](\d{2,4}))?$/);
    if (mmmMatch) {
      const months = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
      const mon = months[mmmMatch[2].toLowerCase()];
      if (mon) {
        const day = mmmMatch[1].padStart(2, '0');
        const yrRaw = mmmMatch[3];
        const defaultYr = (mon === '01' || mon === '02' || mon === '03') ? '2027' : '2026';
        const yr = yrRaw ? (yrRaw.length === 2 ? `20${yrRaw}` : yrRaw) : defaultYr;
        return `${yr}-${mon}-${day}`;
      }
    }
    return ddmmyyyyToISO(str);
  };

  const mappedRows = rawRows.map((r, idx) => {
    const ocNo = String(r[mapping.ocNo] || `XLS-${Date.now()}-${idx}`).trim();
    const style = String(r[mapping.style] || '').trim();
    const ordQty = Number(String(r[mapping.ordQty] || 0).replace(/,/g, '')) || 0;
    const delDate = normalizeDate(r[mapping.delDate], '2027-01-12');
    const lineRaw = String(r[mapping.lineId] || '').replace(/[^0-9]/g, '');
    const lineId = lineRaw ? Number(lineRaw) : null;
    const valid = Boolean(style && ordQty > 0);
    return {
      ocNo,
      style,
      buyer: String(r[mapping.buyer] || 'BUYER').trim(),
      ordQty,
      prodQty: ordQty,
      dailyPlannedQty: Number(String(r[mapping.dailyPlannedQty] || 0).replace(/,/g, '')) || null,
      plannedStartDate: mapping.plannedStartDate ? normalizeDate(r[mapping.plannedStartDate], PLAN_START_ISO) : null,
      delDate,
      lineId,
      ordDate: PLAN_START_ISO,
      status: 'Open',
      valid
    };
  });

  const validRows = matrixRows || mappedRows.filter((r) => r.valid);
  const unrecognizedColumns = headers.filter((h) => !Object.values(mapping).includes(h));

  const handleConfirm = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    try {
      await onConfirmImport({
        fileName,
        sheetName,
        totalRows: matrixRows ? matrixRows.length : rawRows.length,
        validRows: validRows.length,
        skippedRows: matrixRows ? 0 : rawRows.length - validRows.length,
        columnMapping: matrixRows ? { format: 'Multi-Line Matrix (DATE | LINE-N: IO.NO, STYLE NO, ORDER QTY, PLAN QTY)' } : mapping,
        unrecognizedColumns,
        rows: validRows
      });
      setMatrixRows(null);
      setRawRows([]);
      setHeaders([]);
      setFileName('');
    } finally {
      setImporting(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Excel Import &amp; Flexible Column Mapping</h2>
            <p className="text-xs text-slate-500">Upload `.xlsx` or `.xls` planning files. Existing data is preserved; unrecognized columns are tracked.</p>
          </div>
          <label className="cursor-pointer px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-2">
            <Upload className="w-4 h-4" />
            <span>Select Excel File</span>
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileChange} className="hidden" />
          </label>
        </div>

        {matrixRows && (
          <div className="space-y-4 pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700">
                Detected Multi-Line Matrix Format: <strong>{fileName}</strong> ({sheetName}) — {matrixRows.length} line-style orders extracted
              </span>
              <button
                onClick={handleConfirm}
                disabled={importing || matrixRows.length === 0}
                className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {importing ? 'Importing...' : `Confirm Import (${matrixRows.length} Orders)`}
              </button>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-lg max-h-80">
              <table className="w-full text-left text-[11px] border-collapse whitespace-nowrap">
                <thead className="bg-blue-50 border-b border-slate-300 font-bold text-slate-800 sticky top-0 z-10">
                  <tr>
                    <th rowSpan={2} className="px-2.5 py-2 border-r border-slate-300 text-center">DATE</th>
                    {matrixMeta?.lineBlocks.map((blk) => (
                      <th key={blk.lineId} colSpan={4} className="px-2 py-1.5 border-r border-b border-slate-300 text-center">
                        LINE - {blk.lineId}
                      </th>
                    ))}
                    <th rowSpan={2} className="px-2.5 py-2 text-center">TOTAL</th>
                  </tr>
                  <tr>
                    {matrixMeta?.lineBlocks.map((blk) => (
                      <>
                        <th key={`${blk.lineId}-io`} className="px-2 py-1 border-r border-slate-200 text-center">IO.NO</th>
                        <th key={`${blk.lineId}-st`} className="px-2 py-1 border-r border-slate-200 text-center">STYLE NO</th>
                        <th key={`${blk.lineId}-oq`} className="px-2 py-1 border-r border-slate-200 text-right">ORDER QTY</th>
                        <th key={`${blk.lineId}-pq`} className="px-2 py-1 border-r border-slate-300 text-right">PLAN QTY</th>
                      </>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {matrixMeta?.dateRows.slice(0, 60).map((dr, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="px-2.5 py-1.5 border-r border-slate-300 font-semibold text-center">{dr.dateISO}</td>
                      {matrixMeta.lineBlocks.map((blk) => {
                        const c = dr.cells[blk.lineId];
                        return (
                          <>
                            <td key={`${blk.lineId}-io`} className="px-2 py-1.5 border-r border-slate-200 text-center font-semibold text-blue-700">{c?.ioNo || ''}</td>
                            <td key={`${blk.lineId}-st`} className="px-2 py-1.5 border-r border-slate-200">{c?.style || ''}</td>
                            <td key={`${blk.lineId}-oq`} className="px-2 py-1.5 border-r border-slate-200 text-right">{c ? formatNum(c.ordQty) : ''}</td>
                            <td key={`${blk.lineId}-pq`} className="px-2 py-1.5 border-r border-slate-300 text-right font-semibold">{c ? formatNum(c.planQty) : ''}</td>
                          </>
                        );
                      })}
                      <td className="px-2.5 py-1.5 text-right font-bold text-slate-900">{formatNum(dr.totalPlanQty)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {headers.length > 0 && (
          <div className="space-y-4 pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700">
                File: <strong>{fileName}</strong> ({sheetName}) — {rawRows.length} rows detected
              </span>
              <span className="flex items-center gap-1.5 text-emerald-700 font-bold">
                <CheckCircle2 className="w-4 h-4" /> {validRows.length} Valid / {rawRows.length - validRows.length} Invalid
              </span>
            </div>

            {unrecognizedColumns.length > 0 && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Unrecognized columns preserved in import log: {unrecognizedColumns.join(', ')}</span>
              </div>
            )}

            {/* Column Mapping */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {TARGET_FIELDS.map((tf) => (
                <div key={tf.key}>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {tf.label} {tf.required && <span className="text-red-600">*</span>}
                  </label>
                  <select
                    value={mapping[tf.key] || ''}
                    onChange={(e) => setMapping((m) => ({ ...m, [tf.key]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  >
                    <option value="">-- Not Mapped --</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {/* Preview Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-lg max-h-64">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600 sticky top-0">
                  <tr>
                    <th className="px-3 py-2">Line</th>
                    <th className="px-3 py-2">OC NO</th>
                    <th className="px-3 py-2">Style</th>
                    <th className="px-3 py-2">Buyer</th>
                    <th className="px-3 py-2 text-right">Order Qty</th>
                    <th className="px-3 py-2">Delivery Date</th>
                    <th className="px-3 py-2">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mappedRows.slice(0, 30).map((r, i) => (
                    <tr key={i} className={r.valid ? '' : 'bg-red-50'}>
                      <td className="px-3 py-1.5">{r.lineId ? `Line ${r.lineId}` : '-'}</td>
                      <td className="px-3 py-1.5 font-semibold">{r.ocNo}</td>
                      <td className="px-3 py-1.5">{r.style || <span className="text-red-600">Missing</span>}</td>
                      <td className="px-3 py-1.5">{r.buyer}</td>
                      <td className="px-3 py-1.5 text-right">{formatNum(r.ordQty)}</td>
                      <td className="px-3 py-1.5">{r.delDate}</td>
                      <td className="px-3 py-1.5 font-bold">
                        {r.valid ? <span className="text-emerald-700">Valid</span> : <span className="text-red-700">Invalid</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleConfirm}
                disabled={importing || validRows.length === 0}
                className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {importing ? 'Importing...' : `Confirm Import (${validRows.length} Rows)`}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Import History */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200">
          <h3 className="text-xs font-bold text-slate-900">Import History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
              <tr>
                <th className="px-3 py-2">File Name</th>
                <th className="px-3 py-2">Sheet</th>
                <th className="px-3 py-2">Imported By</th>
                <th className="px-3 py-2 text-right">Valid / Total</th>
                <th className="px-3 py-2">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {importsHistory.length === 0 ? (
                <tr><td colSpan="5" className="px-4 py-4 text-center text-slate-400">No Excel imports recorded yet.</td></tr>
              ) : (
                importsHistory.map((imp) => (
                  <tr key={imp._id}>
                    <td className="px-3 py-2 font-semibold">{imp.fileName}</td>
                    <td className="px-3 py-2">{imp.sheetName}</td>
                    <td className="px-3 py-2">{imp.importedBy}</td>
                    <td className="px-3 py-2 text-right font-bold text-emerald-700">{imp.validRows} / {imp.totalRows}</td>
                    <td className="px-3 py-2 text-slate-500">{new Date(imp.createdAt).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
