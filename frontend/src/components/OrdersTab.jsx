import { useState } from 'react';
import { Plus, Search, Upload } from 'lucide-react';
import { formatNum, isoToDDMMYYYY } from '../utils/scheduler';

export default function OrdersTab({ orders, onSendToPlanner, onOpenUpload, onOpenManual }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const rows = orders.filter((o) => {
    if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
    return `${o.buyer} ${o.ocNo} ${o.style} ${o.merch} ${o.po}`.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <section className="space-y-4">
      <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Buyer, OC NO, Style, PO, Merchandiser..."
              className="w-full pl-10 pr-3 py-2 text-xs rounded-full border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 text-xs rounded-full border border-slate-300 bg-white font-medium"
          >
            <option value="ALL">All Order Status</option>
            <option value="Open">Open</option>
            <option value="Closed">Closed</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenUpload}
            className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 border border-slate-300 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" /> Paste CSV / TSV Bulk Upload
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
                <th className="px-3 py-3">Action</th>
                <th className="px-3 py-3">Buyername</th>
                <th className="px-3 py-3">Buy Dept.</th>
                <th className="px-3 py-3">Merchandiser</th>
                <th className="px-3 py-3">Ord Type</th>
                <th className="px-3 py-3">OC NO</th>
                <th className="px-3 py-3">Styleno</th>
                <th className="px-3 py-3">PO Num</th>
                <th className="px-3 py-3">Ord Date</th>
                <th className="px-3 py-3">Del Date</th>
                <th className="px-3 py-3 text-right">Ord Qty Pcs</th>
                <th className="px-3 py-3 text-right">Prod Qty Pcs</th>
                <th className="px-3 py-3">Uom</th>
                <th className="px-3 py-3 text-right">Shipped Qty</th>
                <th className="px-3 py-3 text-right">Ship Bal</th>
                <th className="px-3 py-3">Prod Unit</th>
                <th className="px-3 py-3">Ship status</th>
                <th className="px-3 py-3">Order Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((o) => (
                <tr key={o.ocNo} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5">
                    {o.status === 'Open' ? (
                      <button
                        onClick={() => onSendToPlanner(o.ocNo)}
                        className="px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white text-[10px] font-bold border border-blue-200 transition-colors"
                      >
                        Send to Planner
                      </button>
                    ) : (
                      <span className="text-slate-400 text-[10px]">Closed</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-semibold">{o.buyer}</td>
                  <td className="px-3 py-2.5">{o.dept}</td>
                  <td className="px-3 py-2.5">{o.merch}</td>
                  <td className="px-3 py-2.5">{o.type}</td>
                  <td className="px-3 py-2.5 font-bold text-blue-700">{o.ocNo}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">{o.style}</td>
                  <td className="px-3 py-2.5">{o.po}</td>
                  <td className="px-3 py-2.5">{isoToDDMMYYYY(o.ordDate)}</td>
                  <td className="px-3 py-2.5 font-bold text-red-600">{isoToDDMMYYYY(o.delDate)}</td>
                  <td className="px-3 py-2.5 text-right">{formatNum(o.ordQty)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{formatNum(o.prodQty)}</td>
                  <td className="px-3 py-2.5">{o.uom}</td>
                  <td className="px-3 py-2.5 text-right">{formatNum(o.shipped)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{formatNum(o.bal)}</td>
                  <td className="px-3 py-2.5">{o.unit}</td>
                  <td className="px-3 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${o.shipStatus === 'SHIPPED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {o.shipStatus}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${o.status === 'Open' ? 'bg-blue-100 text-blue-800' : 'bg-slate-200 text-slate-700'}`}>
                      {o.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
