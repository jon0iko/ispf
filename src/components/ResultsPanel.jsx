import { ALGO_LABELS } from '../store/constants.js';

function fmtCost(value) {
  if (!Number.isFinite(value)) {
    return '∞';
  }
  return value.toFixed(1);
}

function deltaPct(a, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || a === 0) {
    return 'n/a';
  }
  const p = ((b - a) / a) * 100;
  const sign = p >= 0 ? '+' : '';
  return `${sign}${p.toFixed(1)}%`;
}

function getCostColor(value, allValues) {
  if (!Number.isFinite(value)) return 'bg-slate-50';
  const finite = allValues.filter(Number.isFinite);
  if (finite.length === 0) return 'bg-slate-50';
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  if (min === max) return 'bg-slate-50';
  const ratio = (value - min) / (max - min);
  if (ratio < 0.25) return 'bg-green-100';
  if (ratio < 0.5) return 'bg-yellow-100';
  if (ratio < 0.75) return 'bg-orange-100';
  return 'bg-red-100';
}

function getExpandedColor(value, allValues) {
  if (value === 0) return 'bg-slate-50';
  const nonzero = allValues.filter(v => v > 0);
  if (nonzero.length === 0) return 'bg-slate-50';
  const min = Math.min(...nonzero);
  const max = Math.max(...nonzero);
  if (min === max) return 'bg-slate-50';
  const ratio = (value - min) / (max - min);
  if (ratio < 0.25) return 'bg-blue-100';
  if (ratio < 0.5) return 'bg-cyan-100';
  if (ratio < 0.75) return 'bg-indigo-100';
  return 'bg-violet-100';
}

export default function ResultsPanel({
  baselineResults,
  modifiedResults,
  onSelectAlgorithm,
  selectedAlgorithm
}) {
  const keys = Object.keys(ALGO_LABELS);
  const allCosts = keys.flatMap(k => [baselineResults[k]?.totalCost, modifiedResults[k]?.totalCost]);
  const allExpanded = keys.flatMap(k => [baselineResults[k]?.nodesExpanded ?? 0, modifiedResults[k]?.nodesExpanded ?? 0]);

  return (
    <div className="rounded-xl border border-slate-200 bg-panel p-3 shadow-sm">
      <h3 className="mb-2 text-sm font-semibold text-slate-700">Results</h3>
      <div className="max-h-72 overflow-auto">
        <table className="min-w-full text-xs">
          <thead className="sticky top-0 bg-white">
            <tr className="text-left text-slate-600">
              <th className="px-2 py-1">Algorithm</th>
              <th className="px-2 py-1">Mode</th>
              <th className="px-2 py-1">Found</th>
              <th className="px-2 py-1">Path</th>
              <th className="px-2 py-1">Cost (m)</th>
              <th className="px-2 py-1">Expanded</th>
              <th className="px-2 py-1">Visited</th>
              <th className="px-2 py-1">Time (ms)</th>
              <th className="px-2 py-1">Delta Cost</th>
            </tr>
          </thead>
          <tbody>
            {keys.map((key) => {
              const base = baselineResults[key] || null;
              const mod = modifiedResults[key] || null;

              const row = (mode, data, primary) => (
                <tr
                  key={`${key}-${mode}`}
                  className={`cursor-pointer border-t border-slate-100 ${
                    selectedAlgorithm === key ? 'bg-indigo-50' : ''
                  }`}
                  onClick={() => onSelectAlgorithm(key)}
                >
                  <td className="px-2 py-1">{primary ? ALGO_LABELS[key] : ''}</td>
                  <td className="px-2 py-1">{mode}</td>
                  <td className="px-2 py-1">{data?.timedOut ? '⏱ Timeout' : data?.found ? '✓' : '✗'}</td>
                  <td className="px-2 py-1">{data?.pathLength ?? 0}</td>
                  <td className={`px-2 py-1 ${getCostColor(data?.totalCost, allCosts)}`}>{fmtCost(data?.totalCost ?? Infinity)}</td>
                  <td className={`px-2 py-1 ${getExpandedColor(data?.nodesExpanded ?? 0, allExpanded)}`}>{data?.nodesExpanded ?? 0}</td>
                  <td className="px-2 py-1">{data?.nodesVisited ?? 0}</td>
                  <td className="px-2 py-1">{data?.executionTime ?? '—'}</td>
                  <td className="px-2 py-1">{primary ? '' : deltaPct(base?.totalCost, mod?.totalCost)}</td>
                </tr>
              );

              return (
                <>
                  {row('baseline', base, true)}
                  {row('modified', mod, false)}
                </>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
