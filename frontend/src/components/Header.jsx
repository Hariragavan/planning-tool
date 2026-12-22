import {
  Activity,
  BarChart3,
  Bell,
  Boxes,
  CalendarDays,
  ChevronLeft,
  ClipboardList,
  Factory,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Settings2,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';

const NAV_GROUPS = [
  {
    label: 'OVERVIEW',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }]
  },
  {
    label: 'PLANNING',
    items: [
      { id: 'excel', label: 'Excel Import', icon: FileSpreadsheet },
      { id: 'planning', label: 'Line Planning', icon: CalendarDays },
      { id: 'monthly-workspace', label: 'Production Line Planning', icon: CalendarDays },
      { id: 'studio', label: 'Visual Planning', icon: Boxes },
      { id: 'ai', label: 'AI Assistant', icon: Sparkles }
    ]
  },
  {
    label: 'OPERATIONS',
    items: [
      { id: 'monitoring', label: 'Production Monitoring', icon: Activity },
      { id: 'orders', label: 'Order Management', icon: ClipboardList },
      { id: 'alerts', label: 'Alerts', icon: Bell },
      { id: 'reports', label: 'Reports', icon: BarChart3 }
    ]
  },
  {
    label: 'MASTERS',
    items: [
      { id: 'masters', label: 'Master Data', icon: Factory },
      { id: 'settings', label: 'Master Settings', icon: Settings2 }
    ]
  }
];

export default function Header({ activeTab, onSwitchTab, user, alertCount = 0, onLogout, expanded, onToggle }) {
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-white transition-[width] duration-200 ${expanded ? 'w-64' : 'w-[76px]'}`}
      aria-label="Main navigation"
    >
      <div className={`flex h-[72px] shrink-0 items-center border-b border-slate-100 ${expanded ? 'justify-between px-4' : 'justify-center px-2'}`}>
        {expanded && (
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-950 text-xs font-black tracking-wide text-white">CTC</div>
            <div className="min-w-0 leading-tight">
              <h1 className="truncate text-sm font-extrabold text-slate-900">Smart Sewing Planner</h1>
              <p className="mt-1 text-[10px] font-medium text-slate-500">Production Intelligence</p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={onToggle}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          aria-label={expanded ? 'Collapse navigation' : 'Expand navigation'}
          title={expanded ? 'Collapse navigation' : 'Expand navigation'}
        >
          {expanded ? <PanelLeftClose className="h-5 w-5" /> : <PanelLeftOpen className="h-5 w-5" />}
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {NAV_GROUPS.map((group) => (
          <section key={group.label}>
            {expanded ? (
              <h2 className="mb-2 px-3 text-[10px] font-bold tracking-[0.14em] text-slate-400">{group.label}</h2>
            ) : (
              <div className="mx-auto mb-2 h-px w-8 bg-slate-200" aria-hidden="true" />
            )}
            <div className="space-y-1">
              {group.items.map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSwitchTab(id)}
                    className={`group flex w-full items-center rounded-xl py-2.5 text-left text-sm font-semibold transition-colors ${expanded ? 'gap-3 px-3' : 'justify-center px-2'} ${active ? 'bg-indigo-50 text-indigo-800' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'}`}
                    title={expanded ? undefined : label}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon className={`h-[18px] w-[18px] shrink-0 ${active ? 'text-indigo-700' : 'text-slate-400 group-hover:text-slate-600'}`} />
                    {expanded && <span className="min-w-0 flex-1 truncate">{label}</span>}
                    {id === 'alerts' && alertCount > 0 && (
                      <span className={`${expanded ? 'ml-auto' : 'absolute ml-5 -mt-5'} min-w-5 rounded-full bg-rose-600 px-1.5 py-0.5 text-center text-[10px] font-bold leading-none text-white`}>
                        {alertCount > 99 ? '99+' : alertCount}
                      </span>
                    )}
                    {active && expanded && <ChevronLeft className="h-3.5 w-3.5 rotate-180 text-indigo-400" />}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </nav>

      <div className={`shrink-0 border-t border-slate-100 p-3 ${expanded ? '' : 'flex flex-col items-center'}`}>
        <div className={`mb-2 flex min-h-10 items-center ${expanded ? 'gap-2.5 px-2' : 'justify-center'}`}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold uppercase text-slate-700">
            {(user?.fullName || user?.username || 'U').slice(0, 1)}
          </div>
          {expanded && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-800">{user?.fullName || user?.username}</p>
              <p className="mt-0.5 truncate text-[10px] capitalize text-slate-500">{user?.role}</p>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onLogout}
          className={`flex w-full items-center rounded-lg py-2 text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-700 ${expanded ? 'gap-2.5 px-3' : 'justify-center'}`}
          title="Sign out"
        >
          <LogOut className="h-4 w-4" />
          {expanded && 'Sign out'}
        </button>
      </div>
    </aside>
  );
}
