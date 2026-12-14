import { useState } from 'react';
import { Plus, Search, Upload } from 'lucide-react';
import { formatNum } from '../utils/scheduler';

export default function ColourWiseTab({ colourWise, onOpenUpload, onOpenManual }) {
  const [search, setSearch] = useState('');
  const rows = colourWise.filter((c) =>
    `${c.ocNo} ${c.style} ${c.combo} ${c.color} ${c.desc}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section className="space-y-4">
      <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search OC NO, Style No, Combo, Color..."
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
                <th className="px-3 py-3">Factory</th>
                <th className="px-3 py-3">OC NO</th>
                <th className="px-3 py-3">Style No</th>
                <th className="px-3 py-3">Process</th>
                <th className="px-3 py-3">Style Description</th>
                <th className="px-3 py-3">MP</th>
                <th className="px-3 py-3">Combo</th>
                <th className="px-3 py-3">Color</th>
                <th className="px-3 py-3">Sizes</th>
                <th className="px-3 py-3 text-right">Order Qty</th>
                <th className="px-3 py-3 text-right">Production Qty</th>
                <th className="px-3 py-3 text-right">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((c, idx) => (
                <tr key={c._id || idx} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5">{c.factory}</td>
                  <td className="px-3 py-2.5 font-bold text-blue-700">{c.ocNo}</td>
                  <td className="px-3 py-2.5 font-semibold">{c.style}</td>
                  <td className="px-3 py-2.5">{c.process}</td>
                  <td className="px-3 py-2.5">{c.desc}</td>
                  <td className="px-3 py-2.5">{c.mp}</td>
                  <td className="px-3 py-2.5">{c.combo}</td>
                  <td className="px-3 py-2.5 font-medium">{c.color}</td>
                  <td className="px-3 py-2.5">{c.sizes}</td>
                  <td className="px-3 py-2.5 text-right">{formatNum(c.ordQty)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">{formatNum(c.prodQty)}</td>
                  <td className="px-3 py-2.5 text-right">{c.rate || '---'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
