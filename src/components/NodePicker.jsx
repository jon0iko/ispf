import { useMemo } from 'react';

export default function NodePicker({ graph, startNodeId, endNodeId, onStartChange, onEndChange, pickRole, setPickRole }) {
  
  // Generate options 1 to N
  const options = useMemo(() => {
    if (!graph) return [];
    return Array.from(graph.nodes.values()).map(node => ({
      value: node.id,
      label: node.label
    }));
  }, [graph]);

  const isSameNode = startNodeId && endNodeId && startNodeId === endNodeId;

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-panel p-3 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-700">Lab Node Selection</h3>
      
      {isSameNode && (
        <div className="rounded bg-red-50 border border-red-200 px-2 py-1 text-xs text-red-700">
          ⚠ Start and end nodes must be different
        </div>
      )}

      {/* Start Node Selection */}
      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-600">Start Node</label>
        <div className="flex gap-1">
          <select
            value={startNodeId || ''}
            onChange={(e) => onStartChange(e.target.value || null)}
            className="flex-1 w-full rounded border border-slate-300 px-2 py-1 text-xs bg-white"
          >
            <option value="">— Select Start Node —</option>
            {options.map((o) => (
              <option key={`start-${o.value}`} value={o.value} disabled={o.value === endNodeId}>{o.label}</option>
            ))}
          </select>
          <button
            type="button"
            className={`rounded px-3 text-xs font-bold transition-colors ${
              pickRole === 'start' ? 'bg-emerald-600 text-white' : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
            }`}
            onClick={() => setPickRole(pickRole === 'start' ? null : 'start')}
          >
            {pickRole === 'start' ? 'Picking...' : 'Pick'}
          </button>
        </div>
      </div>

      {/* End Node Selection */}
      <div className="space-y-1">
        <label className="block text-xs font-medium text-slate-600">End Node</label>
        <div className="flex gap-1">
          <select
            value={endNodeId || ''}
            onChange={(e) => onEndChange(e.target.value || null)}
            className="flex-1 w-full rounded border border-slate-300 px-2 py-1 text-xs bg-white"
          >
            <option value="">— Select End Node —</option>
            {options.map((o) => (
              <option key={`end-${o.value}`} value={o.value} disabled={o.value === startNodeId}>{o.label}</option>
            ))}
          </select>
          <button
            type="button"
            className={`rounded px-3 text-xs font-bold transition-colors ${
              pickRole === 'end' ? 'bg-red-600 text-white' : 'bg-red-100 text-red-800 hover:bg-red-200'
            }`}
            onClick={() => setPickRole(pickRole === 'end' ? null : 'end')}
          >
            {pickRole === 'end' ? 'Picking...' : 'Pick'}
          </button>
        </div>
      </div>
    </div>
  );
}