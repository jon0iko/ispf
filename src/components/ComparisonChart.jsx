import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { ALGO_LABELS } from '../store/constants.js';

export default function ComparisonChart({ baselineResults, modifiedResults }) {
  const [mode, setMode] = useState('grouped');
  const keys = Object.keys(ALGO_LABELS);
  const data = keys.map((key) => ({
    name: ALGO_LABELS[key],
    baselineCost: Number.isFinite(baselineResults[key]?.totalCost)
      ? baselineResults[key].totalCost
      : 0,
    modifiedCost: Number.isFinite(modifiedResults[key]?.totalCost)
      ? modifiedResults[key].totalCost
      : 0,
    baselineExpanded: baselineResults[key]?.nodesExpanded ?? 0,
    modifiedExpanded: modifiedResults[key]?.nodesExpanded ?? 0
  }));

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-panel p-3 shadow-sm">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-700">Comparison Charts</h3>
        <div className="flex gap-2 text-xs">
          <button
            onClick={() => setMode('baseline')}
            className={`px-2 py-1 rounded ${
              mode === 'baseline' ? 'bg-indigo-600 text-white' : 'bg-slate-200'
            }`}
          >
            Baseline
          </button>
          <button
            onClick={() => setMode('modified')}
            className={`px-2 py-1 rounded ${
              mode === 'modified' ? 'bg-indigo-600 text-white' : 'bg-slate-200'
            }`}
          >
            Modified
          </button>
          <button
            onClick={() => setMode('grouped')}
            className={`px-2 py-1 rounded ${
              mode === 'grouped' ? 'bg-indigo-600 text-white' : 'bg-slate-200'
            }`}
          >
            Both
          </button>
        </div>
      </div>

      {(mode === 'grouped' || mode === 'baseline') && (
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 40 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" angle={-25} textAnchor="end" interval={0} height={60} />
              <YAxis />
              <Tooltip />
              <Legend />
              {mode === 'grouped' && <Bar dataKey="baselineCost" name="Baseline Cost" fill="#2563eb" />}
              {mode === 'grouped' && <Bar dataKey="modifiedCost" name="Modified Cost" fill="#ef4444" />}
              {mode === 'baseline' && <Bar dataKey="baselineCost" name="Baseline Cost" fill="#2563eb" />}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {(mode === 'grouped' || mode === 'modified') && (
        <div className="h-52">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 40 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" angle={-25} textAnchor="end" interval={0} height={60} />
              <YAxis />
              <Tooltip />
              <Legend />
              {mode === 'grouped' && <Bar dataKey="baselineExpanded" name="Baseline Expanded" fill="#10b981" />}
              {mode === 'grouped' && <Bar dataKey="modifiedExpanded" name="Modified Expanded" fill="#f97316" />}
              {mode === 'modified' && <Bar dataKey="modifiedExpanded" name="Modified Expanded" fill="#f97316" />}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
