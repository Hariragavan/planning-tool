import { Plus, RotateCcw } from 'lucide-react';

const TABS = [
  { id: 'planning', label: 'Line Planner (10 Lines)' },
  { id: 'orders', label: 'Orders In Hand' },
  { id: 'colour', label: 'Colour Wise Qty' },
  { id: 'invoice', label: 'Invoice Register' },
  { id: 'daily', label: 'Plan Daily & MP' },
  { id: 'holidays', label: 'Holidays' }
];

export default function Header({ activeTab, onSwitchTab, onNewOrder, onOpenAI, onReset }) {
  return (
    <header className="sticky top-0 z-30 w-full bg-[#0F172A] text-white border-b border-slate-800 shadow-lg">
      <div className="max-w-[1920px] mx-auto px-4 lg:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-black text-white text-base shadow-md shadow-blue-600/30">
            CTC
          </div>
          <div className="leading-tight">
            <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-white">CTC Planning Tool</h1>
            <p className="text-[11px] text-slate-400 font-medium">Smart Line & AI Scheduler</p>
          </div>
        </div>

        <nav className="hidden xl:flex items-center gap-1 bg-slate-800/80 p-1 rounded-full border border-slate-700/80">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => onSwitchTab(t.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                activeTab === t.id
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/70'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={onNewOrder}
            className="px-3.5 py-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Order</span>
          </button>
          <button
            onClick={onOpenAI}
            className="ai-glow-btn px-4 py-2 rounded-full text-white text-xs font-bold flex items-center gap-1.5 transition-all"
          >
            <span>✨</span>
            <span>AI Optimize Plan</span>
          </button>
          <button
            onClick={onReset}
            title="Reset Demo Data"
            className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white border border-slate-700 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="xl:hidden px-4 pb-2.5 flex items-center gap-1.5 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => onSwitchTab(t.id)}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold ${
              activeTab === t.id ? 'bg-blue-600 text-white' : 'text-slate-300 bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
    </header>
  );
}
