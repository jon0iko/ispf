import { ALL_ALGORITHM_KEYS } from '../algorithms/index.js';

export const ALGO_COLORS = {
  greedy: '#FFEB3B',
  astar: '#E91E63',
  wAstar: '#795548',
  bidirAstar: '#607D8B',
  idastar: '#8BC34A',
  beamAstar: '#FF5722'
};

export const ALGO_LABELS = {
  greedy: 'Greedy Best-First',
  astar: 'A* Search',
  wAstar: 'Weighted A*',
  bidirAstar: 'Bidirectional A*',
  idastar: 'IDA*',
  beamAstar: 'Beam A*'
};

export const DEFAULT_ALGORITHMS = [...ALL_ALGORITHM_KEYS];
