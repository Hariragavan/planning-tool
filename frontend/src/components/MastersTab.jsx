import { useState } from 'react';
import { Clock3, Layers, Wrench } from 'lucide-react';
import OperationBulletinSection from './OperationBulletinSection';
import OperationMasterSection from './OperationMasterSection';
import SmvMasterSection from './SmvMasterSection';
import ThreadConsumptionSection from './ThreadConsumptionSection';

const MASTER_TABS = [
  { id: 'smv', label: 'SMV Master', icon: Clock3 },
  { id: 'operations', label: 'Operation Master', icon: Wrench },
  { id: 'ob-thread', label: 'OB & Thread Consumption', icon: Layers }
];

export default function MastersTab({ onToast }) {
  const [activeTab, setActiveTab] = useState('smv');
  const [obThreadTab, setObThreadTab] = useState('ob');

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-600">Production setup</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Master Data</h1>
          <p className="mt-1 text-sm text-slate-500">Maintain operation standards, style SAM values, and production consumption.</p>
        </div>
      </header>

      <nav className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2" aria-label="Master data sections">
        {MASTER_TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${activeTab === id ? 'bg-indigo-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
            aria-current={activeTab === id ? 'page' : undefined}
          >
            <Icon className="h-4 w-4" />{label}
          </button>
        ))}
      </nav>

      {activeTab === 'smv' && <SmvMasterSection onToast={onToast} />}
      {activeTab === 'operations' && <OperationMasterSection onToast={onToast} />}
      {activeTab === 'ob-thread' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
            {[
              { id: 'ob', label: 'Operation Bulletin' },
              { id: 'thread', label: 'Thread Consumption' }
            ].map((item) => (
              <button key={item.id} type="button" onClick={() => setObThreadTab(item.id)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${obThreadTab === item.id ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                {item.label}
              </button>
            ))}
          </div>
          {obThreadTab === 'ob' ? <OperationBulletinSection onToast={onToast} /> : <ThreadConsumptionSection onToast={onToast} />}
        </div>
      )}
    </section>
  );
}
