import { useMemo } from 'react';

export default function ModifierPanel({ modifiers, onChange, onRunModified, graph, pickRole, setPickRole }) {
  const patch = (section, patchValue) => onChange(section, patchValue);

  const nodeOptions = useMemo(() => {
    if (!graph) return [];
    return Array.from(graph.nodes.values()).map(n => n.id);
  }, [graph]);

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-panel p-3 shadow-sm text-xs">
      <h3 className="text-sm font-semibold text-slate-700">Heuristic Formulation</h3>

      <div className="bg-slate-800 text-green-400 p-2 rounded text-[11px] font-mono leading-relaxed">
        <div className="mt-1 text-indigo-300">
          P = (Traffic-1) + (Flood-1) + (Weather-1) + (Time-1)
        </div>
        <div className="mt-1">h(n) = Euclid + (P * Euclid)</div>
      </div>

      <div className="space-y-4 pt-2 h-[450px] overflow-y-auto pr-1">
        
        {/* 1. Traffic Hazard */}
        <div className="space-y-2 p-2 border border-rose-200 bg-rose-50 rounded">
          <label className="flex items-center gap-2 font-semibold text-rose-700">
            <input type="checkbox" checked={modifiers.trafficHazard.active} onChange={(e) => patch('trafficHazard', { active: e.target.checked })} />
            Traffic Hazard (Red Zone)
          </label>
          
          {/* Updated Epicenter Selection UI */}
          <div className="flex gap-1">
            <select 
              value={modifiers.trafficHazard.centerNodeId || ''} 
              onChange={(e) => patch('trafficHazard', { centerNodeId: e.target.value })} 
              disabled={!modifiers.trafficHazard.active} 
              className="flex-1 rounded border border-rose-200 px-2 py-1 bg-white"
            >
              <option value="">— Select Epicenter —</option>
              {nodeOptions.map(id => <option key={`haz-${id}`} value={id}>Node {id}</option>)}
            </select>
            <button
              type="button"
              disabled={!modifiers.trafficHazard.active}
              className={`rounded px-2 text-xs font-bold transition-colors ${
                pickRole === 'trafficHazard' ? 'bg-rose-600 text-white' : 'bg-rose-200 text-rose-800 hover:bg-rose-300'
              } disabled:opacity-50`}
              onClick={() => setPickRole(pickRole === 'trafficHazard' ? null : 'trafficHazard')}
            >
              {pickRole === 'trafficHazard' ? 'Picking...' : 'Pick'}
            </button>
          </div>

          <label className="block text-slate-600">Radius: {modifiers.trafficHazard.radius}m
            <input type="range" min={100} max={3000} step={100} value={modifiers.trafficHazard.radius} disabled={!modifiers.trafficHazard.active} onChange={(e) => patch('trafficHazard', { radius: Number(e.target.value) })} className="w-full" />
          </label>
          <label className="block text-slate-600">Severity: {modifiers.trafficHazard.severity.toFixed(1)}x
            <input type="range" min={1.5} max={15.0} step={0.5} value={modifiers.trafficHazard.severity} disabled={!modifiers.trafficHazard.active} onChange={(e) => patch('trafficHazard', { severity: Number(e.target.value) })} className="w-full" />
          </label>
        </div>

        {/* 2. Flood Zone */}
        <div className="space-y-2 p-2 border border-blue-200 bg-blue-50 rounded">
          <label className="flex items-center gap-2 font-semibold text-blue-700">
            <input type="checkbox" checked={modifiers.floodZone.active} onChange={(e) => patch('floodZone', { active: e.target.checked })} />
            Waterlogged Area (Blue Zone)
          </label>

          {/* Updated Epicenter Selection UI */}
          <div className="flex gap-1">
            <select 
              value={modifiers.floodZone.centerNodeId || ''} 
              onChange={(e) => patch('floodZone', { centerNodeId: e.target.value })} 
              disabled={!modifiers.floodZone.active} 
              className="flex-1 rounded border border-blue-200 px-2 py-1 bg-white"
            >
              <option value="">— Select Flood Center —</option>
              {nodeOptions.map(id => <option key={`fld-${id}`} value={id}>Node {id}</option>)}
            </select>
            <button
              type="button"
              disabled={!modifiers.floodZone.active}
              className={`rounded px-2 text-xs font-bold transition-colors ${
                pickRole === 'floodZone' ? 'bg-blue-600 text-white' : 'bg-blue-200 text-blue-800 hover:bg-blue-300'
              } disabled:opacity-50`}
              onClick={() => setPickRole(pickRole === 'floodZone' ? null : 'floodZone')}
            >
              {pickRole === 'floodZone' ? 'Picking...' : 'Pick'}
            </button>
          </div>

          <label className="block text-slate-600">Radius: {modifiers.floodZone.radius}m
            <input type="range" min={100} max={3000} step={100} value={modifiers.floodZone.radius} disabled={!modifiers.floodZone.active} onChange={(e) => patch('floodZone', { radius: Number(e.target.value) })} className="w-full" />
          </label>
          <label className="block text-slate-600">Severity: {modifiers.floodZone.severity.toFixed(1)}x
            <input type="range" min={2.0} max={20.0} step={1.0} value={modifiers.floodZone.severity} disabled={!modifiers.floodZone.active} onChange={(e) => patch('floodZone', { severity: Number(e.target.value) })} className="w-full" />
          </label>
        </div>

        {/* 3. Global Weather */}
        <div className="space-y-1 p-2 border border-slate-200 rounded">
          <label className="flex items-center gap-2 font-semibold text-slate-700">
            <input type="checkbox" checked={modifiers.globalWeather.active} onChange={(e) => patch('globalWeather', { active: e.target.checked })} />
            Monsoon/Rain Severity: {modifiers.globalWeather.value.toFixed(1)}x
          </label>
          <input type="range" min={1.0} max={3.0} step={0.1} value={modifiers.globalWeather.value} disabled={!modifiers.globalWeather.active} onChange={(e) => patch('globalWeather', { value: Number(e.target.value) })} className="w-full" />
        </div>

        {/* 4. Time of Day */}
        <div className="space-y-1 p-2 border border-slate-200 rounded">
          <label className="flex items-center gap-2 font-semibold text-slate-700">
            <input type="checkbox" checked={modifiers.timeOfDay.active} onChange={(e) => patch('timeOfDay', { active: e.target.checked })} />
            Time of Day: {modifiers.timeOfDay.hour}:00
          </label>
          <input type="range" min={0} max={23} step={1} value={modifiers.timeOfDay.hour} disabled={!modifiers.timeOfDay.active} onChange={(e) => patch('timeOfDay', { hour: Number(e.target.value) })} className="w-full" />
          {modifiers.timeOfDay.active && (modifiers.timeOfDay.hour >= 17 && modifiers.timeOfDay.hour <= 20) && <p className="text-[10px] text-amber-600 mt-1">Evening Rush Hour Penalty Applied (4.0x)</p>}
          {modifiers.timeOfDay.active && (modifiers.timeOfDay.hour >= 8 && modifiers.timeOfDay.hour <= 10) && <p className="text-[10px] text-amber-600 mt-1">Morning Rush Hour Penalty Applied (3.0x)</p>}
        </div>

      </div>

      <button type="button" className="w-full mt-2 rounded bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700" onClick={onRunModified}>
        Apply & Re-Run Algorithms
      </button>
    </div>
  );
}