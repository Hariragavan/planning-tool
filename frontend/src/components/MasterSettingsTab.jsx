import { useState } from 'react';
import HolidaysTab from './HolidaysTab';

export default function MasterSettingsTab({ state, onSaveSettings, onAddHoliday, onDeleteHoliday, onCreateUser }) {
  const s = state.settings || {};
  const [iotEnabled, setIotEnabled] = useState(Boolean(s.iotConfig?.enabled));
  const [iotUrl, setIotUrl] = useState(s.iotConfig?.baseUrl || '');
  const [iotKey, setIotKey] = useState(s.iotConfig?.apiKey || '');
  const [tnaEnabled, setTnaEnabled] = useState(Boolean(s.tnaConfig?.enabled));
  const [tnaUrl, setTnaUrl] = useState(s.tnaConfig?.baseUrl || '');
  const [easyFactor, setEasyFactor] = useState(s.difficultyFactors?.Easy ?? 1.1);
  const [medFactor, setMedFactor] = useState(s.difficultyFactors?.Medium ?? 1.0);
  const [hardFactor, setHardFactor] = useState(s.difficultyFactors?.Hard ?? 0.8);

  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState('planner');

  const handleSave = (e) => {
    e.preventDefault();
    onSaveSettings({
      difficultyFactors: { Easy: Number(easyFactor), Medium: Number(medFactor), Hard: Number(hardFactor) },
      iotConfig: { enabled: iotEnabled, baseUrl: iotUrl.trim(), apiKey: iotKey.trim(), syncIntervalMinutes: 15 },
      tnaConfig: { enabled: tnaEnabled, baseUrl: tnaUrl.trim() }
    });
  };

  return (
    <section className="space-y-5">
      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">IoT &amp; Future T&amp;A Integration Settings</h3>
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={iotEnabled} onChange={(e) => setIotEnabled(e.target.checked)} />
            Enable IoT Production API Sync
          </label>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">IoT API Base URL</label>
            <input type="url" value={iotUrl} onChange={(e) => setIotUrl(e.target.value)} placeholder="http://localhost:4000" className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">IoT API Key (Optional)</label>
            <input type="password" value={iotKey} onChange={(e) => setIotKey(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>
          <hr className="my-2" />
          <label className="flex items-center gap-2 font-semibold">
            <input type="checkbox" checked={tnaEnabled} onChange={(e) => setTnaEnabled(e.target.checked)} />
            Enable Future T&amp;A Stage-Tracking Adapter
          </label>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">T&amp;A API Base URL</label>
            <input type="url" value={tnaUrl} onChange={(e) => setTnaUrl(e.target.value)} placeholder="http://localhost:4500" className="w-full px-3 py-2 rounded-lg border border-slate-300" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Style Difficulty Capacity Multipliers</h3>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Easy</label>
              <input type="number" step="0.05" value={easyFactor} onChange={(e) => setEasyFactor(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Medium</label>
              <input type="number" step="0.05" value={medFactor} onChange={(e) => setMedFactor(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Hard</label>
              <input type="number" step="0.05" value={hardFactor} onChange={(e) => setHardFactor(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300" />
            </div>
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-slate-900 text-white font-bold">
            Save Settings
          </button>

          <hr className="my-3" />
          <h4 className="font-bold text-slate-900">User &amp; Role Management ({state.users?.length || 0})</h4>
          <div className="flex flex-wrap gap-2">
            <input type="text" placeholder="Username" value={newUsername} onChange={(e) => setNewUsername(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-300" />
            <input type="text" placeholder="Full Name" value={newFullName} onChange={(e) => setNewFullName(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-300" />
            <select value={newRole} onChange={(e) => setNewRole(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white">
              <option value="admin">admin</option>
              <option value="planner">planner</option>
              <option value="supervisor">supervisor</option>
              <option value="viewer">viewer</option>
            </select>
            <button
              type="button"
              onClick={() => {
                if (newUsername.trim()) {
                  onCreateUser({ username: newUsername.trim(), fullName: newFullName.trim() || newUsername.trim(), role: newRole });
                  setNewUsername('');
                  setNewFullName('');
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
            >
              Add User
            </button>
          </div>
        </div>
      </form>

      <HolidaysTab holidays={state.holidays} onAddHoliday={onAddHoliday} onDeleteHoliday={onDeleteHoliday} />
    </section>
  );
}
