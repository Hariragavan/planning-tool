import { useState } from 'react';
import { Plus, Search, Upload } from 'lucide-react';
import { formatINR, formatINRLakhsCrores, formatNum, isoToDDMMYYYY } from '../utils/scheduler';

export default function InvoiceTab({ invoices, onOpenUpload, onOpenManual }) {
  const [search, setSearch] = useState('');
  const rows = invoices.filter((i) =>
    `${i.invNo} ${i.consignee} ${i.ocNo} ${i.currency}`.toLowerCase().includes(search.toLowerCase())
  );

  let totalInr = 0;
  let totalPcs = 0;
  let exportInr = 0;
  let domInr = 0;
  invoices.forEach((i) => {
    totalInr += Number(i.netInr) || 0;
    totalPcs += Number(i.qtyPcs) || 0;
    if (i.currency === 'INR') domInr += Number(i.netInr) || 0;
    else exportInr += Number(i.netInr) || 0;
  });

  return (
    <section className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs">
          <div className="text-xs text-slate-500 font-semibold">Total Invoices</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{invoices.length}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs">
          <div className="text-xs text-slate-500 font-semibold">Total Shipped Pcs</div>
          <div className="text-2xl font-black text-blue-600 mt-1">{formatNum(totalPcs)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs">
          <div className="text-xs text-slate-500 font-semibold">Total Net Amount (₹ INR)</div>
          <div className="text-2xl font-black text-emerald-600 mt-1">{formatINRLakhsCrores(totalInr)}</div>
          <div className="text-[11px] text-slate-400 font-medium">{formatINR(totalInr)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs">
          <div className="text-xs text-slate-500 font-semibold">Export vs Domestic</div>
          <div className="text-xs font-bold text-slate-800 mt-1.5">
            Export: <span className="text-blue-600">{formatINRLakhsCrores(exportInr)}</span>
          </div>
          <div className="text-xs font-bold text-slate-800">
            Domestic: <span className="text-amber-600">{formatINRLakhsCrores(domInr)}</span>
          </div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search INVNO, Consignee, OC NO, Currency..."
            className="w-full pl-10 pr-3 py-2 text-xs rounded-full border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenUpload}
            className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 border border-slate-300 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" /> Bulk Paste Upload
          </button>
          <button
            onClick={onOpenManual}
            className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Manual Entry
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
              <tr>
                <th className="px-3 py-3">INVNO</th>
                <th className="px-3 py-3">Inv Date</th>
                <th className="px-3 py-3">Buyername</th>
                <th className="px-3 py-3">GST No</th>
                <th className="px-3 py-3">Consignee</th>
                <th className="px-3 py-3">OC NO</th>
                <th className="px-3 py-3">Uom</th>
                <th className="px-3 py-3 text-right">Ord Qty</th>
                <th className="px-3 py-3 text-right">Qty (in PCS)</th>
                <th className="px-3 py-3">Currency</th>
                <th className="px-3 py-3 text-right">Rate in FC</th>
                <th className="px-3 py-3 text-right">Ex.Rate</th>
                <th className="px-3 py-3 text-right">Amount</th>
                <th className="px-3 py-3 text-right">CGST</th>
                <th className="px-3 py-3 text-right">SGST</th>
                <th className="px-3 py-3 text-right">IGST</th>
                <th className="px-3 py-3 text-right">Net Amount</th>
                <th className="px-3 py-3 text-right">Net Amt.in.INR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((i, idx) => (
                <tr key={i._id || idx} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-bold text-blue-700">{i.invNo}</td>
                  <td className="px-3 py-2.5">{isoToDDMMYYYY(i.invDate)}</td>
                  <td className="px-3 py-2.5">{i.buyer}</td>
                  <td className="px-3 py-2.5 font-mono text-[11px]">{i.gst}</td>
                  <td className="px-3 py-2.5 font-semibold">{i.consignee}</td>
                  <td className="px-3 py-2.5">{i.ocNo}</td>
                  <td className="px-3 py-2.5">{i.uom}</td>
                  <td className="px-3 py-2.5 text-right">{formatNum(i.ordQty)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{formatNum(i.qtyPcs)}</td>
                  <td className="px-3 py-2.5"><span className="px-2 py-0.5 rounded bg-slate-100 font-bold">{i.currency}</span></td>
                  <td className="px-3 py-2.5 text-right">{i.rateFc}</td>
                  <td className="px-3 py-2.5 text-right">{i.exRate}</td>
                  <td className="px-3 py-2.5 text-right">{formatNum(i.amount)}</td>
                  <td className="px-3 py-2.5 text-right">{i.cgst}</td>
                  <td className="px-3 py-2.5 text-right">{i.sgst}</td>
                  <td className="px-3 py-2.5 text-right">{i.igst}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{formatNum(i.netAmt)}</td>
                  <td className="px-3 py-2.5 text-right font-bold text-emerald-700">{formatINR(i.netInr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
