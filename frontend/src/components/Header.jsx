import { useState } from 'react';
import { Bell, ChevronDown, LogOut } from 'lucide-react';

const PRIMARY_TABS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'excel', label: 'Excel Import' },
  { id: 'planning', label: 'Line Planning' },
  { id: 'monitoring', label: 'Production Monitoring' },
  { id: 'studio', label: 'Visual & Dynamic Planning' },
  { id: 'ai', label: 'AI Assistant' }
];

const MORE_TABS = [
  { id: 'orders', label: 'Order Management' },
  { id: 'alerts', label: 'Alerts & Notifications' },
  { id: 'reports', label: 'Reports' },
  { id: 'masters', label: 'Masters' },
  { id: 'settings', label: 'Master Settings' }
];

export default function Header({ activeTab, onSwitchTab, user, alertCount = 0, onLogout }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const isMoreActive = MORE_TABS.some((t) => t.id === activeTab);

  return (
    <header className="sticky top-0 z-30 w-full bg-white border-b border-slate-200 shadow-xs">
      <div className="max-w-[1920px] mx-auto px-4 lg:px-6 h-14 flex items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-black text-xs">
            CTC
          </div>
          <div className="leading-tight hidden sm:block">
            <h1 className="text-xs font-extrabold text-slate-900">Smart Sewing Planner</h1>
            <p className="text-[10px] text-slate-500">Production Intelligence</p>
          </div>
        </div>

        {/* Compact Top Navigation (No Left Sidebar) */}
        <nav className="hidden lg:flex items-center gap-1">
          {PRIMARY_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => onSwitchTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                activeTab === t.id
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}

          {/* More Dropdown */}
          <div className="relative">
            <button
              onClick={() => setMoreOpen((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors ${
                isMoreActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span>More</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {moreOpen && (
              <div
                onMouseLeave={() => setMoreOpen(false)}
                className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl border border-slate-200 shadow-lg py-1.5 z-50"
              >
                {MORE_TABS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      onSwitchTab(t.id);
                      setMoreOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2 text-xs font-semibold flex items-center justify-between ${
                      activeTab === t.id ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span>{t.label}</span>
                    {t.id === 'alerts' && alertCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold">
                        {alertCount}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </nav>

        {/* Right: Alerts Badge + User + Logout */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onSwitchTab('alerts')}
            className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            title="Alerts & Notifications"
          >
            <Bell className="w-4 h-4" />
            {alertCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[9px] font-bold">
                {alertCount}
              </span>
            )}
          </button>
          <span className="hidden md:inline text-xs font-semibold text-slate-700 px-2">
            {user?.fullName || user?.username} ({user?.role})
          </span>
          <button
            onClick={onLogout}
            title="Sign Out"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-red-600"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Horizontal Scroll Nav */}
      <div className="lg:hidden px-4 pb-2 flex items-center gap-1.5 overflow-x-auto">
        {[...PRIMARY_TABS, ...MORE_TABS].map((t) => (
          <button
            key={t.id}
            onClick={() => onSwitchTab(t.id)}
            className={`shrink-0 px-3 py-1 rounded-lg text-xs font-semibold ${
              activeTab === t.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
    </header>
  );
}
