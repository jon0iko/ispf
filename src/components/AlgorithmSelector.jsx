import { ALGO_COLORS, ALGO_LABELS } from '../store/constants.js';

export default function AlgorithmSelector({ selectedAlgorithms, onChange, options, onOptionChange }) {
  const toggle = (key) => {
    if (selectedAlgorithms.includes(key)) {
      onChange(selectedAlgorithms.filter((x) => x !== key));
    } else {
      onChange([...selectedAlgorithms, key]);
    }
  };

  const keys = Object.keys(ALGO_LABELS);

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-panel p-3 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-700">Informed Search Algorithms</h3>
      
      <div className="grid grid-cols-1 gap-2">
        {keys.map((key) => (
          <label key={key} className="flex cursor-pointer items-center gap-2 rounded border border-slate-200 p-2 text-xs">
            <input type="checkbox" checked={selectedAlgorithms.includes(key)} onChange={() => toggle(key)} />
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ALGO_COLORS[key] }} />
            <span className="font-semibold">{ALGO_LABELS[key]}</span>
          </label>
        ))}
      </div>

      <div className="space-y-2 text-xs pt-2 border-t border-slate-200">
        <label className="block">
          Weighted A* Epsilon (w): {(options.wAstar?.weight ?? 1.5).toFixed(1)}
          <input type="range" min={1} max={5} step={0.1} value={options.wAstar?.weight ?? 1.5}
            onChange={(e) => onOptionChange('wAstar', { weight: Number(e.target.value) })} className="mt-1 w-full" />
        </label>
        <label className="block">
          Beam Search Width: {options.beamAstar?.beamWidth ?? 50}
          <input type="range" min={5} max={500} step={1} value={options.beamAstar?.beamWidth ?? 50}
            onChange={(e) => onOptionChange('beamAstar', { beamWidth: Number(e.target.value) })} className="mt-1 w-full" />
        </label>
      </div>
    </div>
  );
}