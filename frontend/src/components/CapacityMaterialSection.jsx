import React, { useEffect, useState } from 'react';
import { Plus, Gauge, Package } from 'lucide-react';
import { api } from '../api/client';

export default function CapacityMaterialSection({ onToast }) {
  const [profiles, setProfiles] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [profForm, setProfForm] = useState({ profileName: '', day1Pct: 50, day2Pct: 60, day3Pct: 68, steadyStatePct: 75, changeoverMinutes: 60 });
  const [matForm, setMatForm] = useState({ materialCode: '', materialName: '', category: 'Thread', unit: 'meters', availableStock: 0, incomingPoQty: 0 });

  useEffect(() => {
    Promise.all([api.getEfficiencyProfiles(), api.getMaterials()])
      .then(([p, m]) => {
        setProfiles(Array.isArray(p) ? p : []);
        setMaterials(Array.isArray(m) ? m : []);
      })
      .catch(() => {});
  }, []);

  const addProfile = async (e) => {
    e.preventDefault();
    try {
      const created = await api.createEfficiencyProfile(profForm);
      setProfiles((p) => [...p, created]);
      setProfForm({ profileName: '', day1Pct: 50, day2Pct: 60, day3Pct: 68, steadyStatePct: 75, changeoverMinutes: 60 });
      onToast?.('Efficiency profile added', 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to add profile', 'error');
    }
  };

  const addMaterial = async (e) => {
    e.preventDefault();
    try {
      const created = await api.createMaterial(matForm);
      setMaterials((m) => [...m, created]);
      setMatForm({ materialCode: '', materialName: '', category: 'Thread', unit: 'meters', availableStock: 0, incomingPoQty: 0 });
      onToast?.('Material added', 'success');
    } catch (err) {
      onToast?.(err.message || 'Failed to add material', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Efficiency Profiles */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <Gauge className="w-4 h-4 text-indigo-600" />
          Efficiency Profiles & Learning Curves
        </h2>
        <form onSubmit={addProfile} className="grid grid-cols-2 sm:grid-cols-7 gap-2 text-xs items-end">
          <input type="text" required placeholder="Profile Name" value={profForm.profileName} onChange={(e) => setProfForm({ ...profForm, profileName: e.target.value })} className="px-2 py-1.5 border rounded-lg sm:col-span-2" />
          <input type="number" placeholder="Day 1 %" value={profForm.day1Pct} onChange={(e) => setProfForm({ ...profForm, day1Pct: e.target.value })} className="px-2 py-1.5 border rounded-lg" title="Day 1 %" />
          <input type="number" placeholder="Day 2 %" value={profForm.day2Pct} onChange={(e) => setProfForm({ ...profForm, day2Pct: e.target.value })} className="px-2 py-1.5 border rounded-lg" title="Day 2 %" />
          <input type="number" placeholder="Day 3 %" value={profForm.day3Pct} onChange={(e) => setProfForm({ ...profForm, day3Pct: e.target.value })} className="px-2 py-1.5 border rounded-lg" title="Day 3 %" />
          <input type="number" placeholder="Steady %" value={profForm.steadyStatePct} onChange={(e) => setProfForm({ ...profForm, steadyStatePct: e.target.value })} className="px-2 py-1.5 border rounded-lg" title="Steady State %" />
          <button type="submit" className="inline-flex items-center justify-center gap-1 px-3 py-1.5 font-semibold text-white bg-indigo-600 rounded-lg"><Plus className="w-3.5 h-3.5" /> Add</button>
        </form>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          {profiles.map((p) => (
            <div key={p._id} className="border rounded-lg p-2.5 flex justify-between items-center">
              <span className="font-semibold">{p.profileName}</span>
              <span className="text-slate-600">{p.day1Pct}% → {p.day2Pct}% → {p.day3Pct}% → <strong>{p.steadyStatePct}%</strong></span>
            </div>
          ))}
        </div>
      </div>

      {/* Material Master & Inventory */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <Package className="w-4 h-4 text-emerald-600" />
          Material Master & Inventory (MRP)
        </h2>
        <form onSubmit={addMaterial} className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs items-end">
          <input type="text" required placeholder="Code *" value={matForm.materialCode} onChange={(e) => setMatForm({ ...matForm, materialCode: e.target.value })} className="px-2 py-1.5 border rounded-lg" />
          <input type="text" required placeholder="Material Name *" value={matForm.materialName} onChange={(e) => setMatForm({ ...matForm, materialName: e.target.value })} className="px-2 py-1.5 border rounded-lg" />
          <select value={matForm.category} onChange={(e) => setMatForm({ ...matForm, category: e.target.value })} className="px-2 py-1.5 border rounded-lg bg-white">
            {['Fabric', 'Thread', 'Trims', 'Accessories', 'Labels', 'Packaging'].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input type="number" placeholder="Available Stock" value={matForm.availableStock} onChange={(e) => setMatForm({ ...matForm, availableStock: e.target.value })} className="px-2 py-1.5 border rounded-lg" />
          <input type="number" placeholder="Incoming PO" value={matForm.incomingPoQty} onChange={(e) => setMatForm({ ...matForm, incomingPoQty: e.target.value })} className="px-2 py-1.5 border rounded-lg" />
          <button type="submit" className="inline-flex items-center justify-center gap-1 px-3 py-1.5 font-semibold text-white bg-emerald-600 rounded-lg"><Plus className="w-3.5 h-3.5" /> Add</button>
        </form>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2">Available</th>
                <th className="px-3 py-2">Incoming PO</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {materials.map((m) => (
                <tr key={m._id}>
                  <td className="px-3 py-2 font-mono">{m.materialCode}</td>
                  <td className="px-3 py-2 font-medium">{m.materialName}</td>
                  <td className="px-3 py-2">{m.category}</td>
                  <td className="px-3 py-2 font-semibold text-emerald-700">{m.availableStock} {m.unit}</td>
                  <td className="px-3 py-2">{m.incomingPoQty} {m.unit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
