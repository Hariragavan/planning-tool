import { useState } from 'react';
import { isoToDDMMYYYY } from '../utils/scheduler';

export default function HolidaysTab({ holidays, onAddHoliday, onDeleteHoliday }) {
  const [date, setDate] = useState('');
  const [name, setName] = useState('');

  const sorted = [...holidays].sort((a, b) => a.date.localeCompare(b.date));

  const handleAdd = () => {
    if (!date) return;
    onAddHoliday(date, name.trim() || 'Factory Holiday');
    setDate('');
    setName('');
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Factory Holidays Calendar</h3>
          <p className="text-xs text-slate-500">Adding or deleting a holiday immediately recalculates all 10 lines on the Gantt board.</p>
        </div>
        <div className="flex flex-wrap sm:flex-nowrap gap-2">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none"
          />
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Holiday Name (e.g., Pongal)"
            className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-blue-500 outline-none"
          />
          <button
            onClick={handleAdd}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
          >
            Add
          </button>
        </div>
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
          {sorted.map((h) => (
            <div key={h.date} className="px-4 py-2.5 flex items-center justify-between text-xs bg-white hover:bg-slate-50">
              <div>
                <span className="font-bold text-slate-900">{isoToDDMMYYYY(h.date)}</span>
                <span className="text-slate-500 ml-2">{h.name}</span>
              </div>
              <button
                onClick={() => onDeleteHoliday(h.date)}
                className="text-red-600 hover:text-red-800 font-bold"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2.5">CTC Planning Golden Rules</h3>
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950 space-y-1.5">
          <p><strong>1. Automatic Non-Working Day Skip:</strong> Every Sunday and every Holiday listed on the left is automatically shaded grey and skipped in Cutting, Sewing, and Checking.</p>
          <p><strong>2. Strict Delivery Date Protection:</strong> Dragging a style onto a line that pushes completion past Delivery Date is blocked with a Full-Screen Shipment Delay Alert.</p>
          <p><strong>3. Shortfall Cascade Detection:</strong> Reducing daily output on a scheduled bar immediately recalculates all downstream styles on that line and alerts if any shipment is delayed.</p>
          <p><strong>4. Locked Row Protection:</strong> Any row locked in <em>Plan Daily &amp; MP</em> is preserved during AI Auto-Plan.</p>
        </div>
      </div>
    </section>
  );
}
