import greedy from './greedy.js';
import astar from './astar.js';
import weightedAstar from './weightedAstar.js';
import bidirectionalAstar from './bidirectionalAstar.js';
import idastar from './idastar.js';
import beamAstar from './beamAstar.js';

export const ALGORITHM_DEFINITIONS = [
  { key: 'greedy', label: 'Greedy Best-First', run: greedy },
  { key: 'astar', label: 'A*', run: astar },
  { key: 'wAstar', label: 'Weighted A*', run: weightedAstar },
  { key: 'bidirectionalAstar', label: 'Bidirectional A*', run: bidirectionalAstar },
  { key: 'idastar', label: 'IDA*', run: idastar },
  { key: 'beamAstar', label: 'Beam A*', run: beamAstar }
];

export const ALL_ALGORITHM_KEYS = ALGORITHM_DEFINITIONS.map((a) => a.key);

export const ALGORITHM_MAP = Object.fromEntries(
  ALGORITHM_DEFINITIONS.map((algo) => [algo.key, algo])
);
