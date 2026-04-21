import { createLogger } from '../utils/logger.js';
import { GraphModel } from '../graph/GraphModel.js';

import greedy from '../algorithms/greedy.js';
import astar from '../algorithms/astar.js';
import weightedAstar from '../algorithms/weightedAstar.js';
import bidirectionalAstar from '../algorithms/bidirectionalAstar.js';
import idastar from '../algorithms/idastar.js';
import beamAstar from '../algorithms/beamAstar.js';

const logger = createLogger('worker');

const ALGORITHMS = {
  greedy,
  astar,
  wAstar: weightedAstar,
  bidirAstar: bidirectionalAstar,
  idastar,
  beamAstar
};

self.onmessage = async (event) => {
  const { type, graphData, startId, goalId, modifiers, algorithmOptions, selectedAlgorithms, runMode } = event.data;

  if (type !== 'RUN_ALL') return;

  try {
    const graph = new GraphModel(graphData);
    graph.applyModifiers(modifiers);

    const results = {};

    for (const algoKey of selectedAlgorithms) {
      if (!ALGORITHMS[algoKey]) continue;

      try {
        const result = ALGORITHMS[algoKey](graph, startId, goalId, algorithmOptions[algoKey] || {});
        results[algoKey] = result;
        self.postMessage({ type: 'PROGRESS', algorithm: algoKey, result, runMode });
      } catch (err) {
        logger.error(`Algorithm ${algoKey} failed:`, err);
      }
    }

    self.postMessage({ type: 'DONE', allResults: results, runMode });
  } catch (err) {
    self.postMessage({ type: 'ERROR', error: err.message });
  }
};