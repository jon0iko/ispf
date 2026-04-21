export function reconstructPath(parent, startId, goalId) {
  const path = [];
  let current = goalId;
  while (current !== null && current !== undefined) {
    path.unshift(current);
    if (current === startId) {
      break;
    }
    current = parent.get(current) ?? null;
  }

  if (path[0] !== startId || path[path.length - 1] !== goalId) {
    return [];
  }

  return path;
}

export function pathCost(graph, path, logger) {
  let cost = 0;
  for (let i = 0; i < path.length - 1; i += 1) {
    const neighbors = graph.adj.get(path[i]) || [];
    const edge = neighbors.find((e) => e.to === path[i + 1]);
    if (!edge) {
      logger.error('pathCost: missing edge', path[i], '→', path[i + 1]);
      return Infinity;
    }
    cost += edge.effective_weight;
  }
  return cost;
}

export function shouldStop(options) {
  return typeof options?.shouldAbort === 'function' && options.shouldAbort();
}

export function timeoutResult() {
  return {
    path: [],
    visitedOrder: [],
    totalCost: Infinity,
    nodesExpanded: 0,
    nodesVisited: 0,
    pathLength: 0,
    found: false,
    timedOut: true
  };
}

export function finalResult(path, visitedOrder, totalCost, nodesExpanded, nodesVisited) {
  return {
    path,
    visitedOrder,
    totalCost,
    nodesExpanded,
    nodesVisited,
    pathLength: path.length,
    found: path.length > 0
  };
}

export function logStart(logger, graph, startId, goalId, options) {
  logger.log('START — startId:', startId, 'goalId:', goalId, 'options:', options);
  logger.log('graph.adj size:', graph.adj.size, 'nodes');
}

export function logProgress(logger, nodesExpanded, frontierSize) {
  if (nodesExpanded % 100 === 0 && nodesExpanded > 0) {
    logger.log(`Progress: ${nodesExpanded} nodes expanded, frontier size: ${frontierSize}`);
  }
}

export function logEnd(logger, result, startId, goalId) {
  logger.log(
    'END — found:',
    result.found,
    'pathLength:',
    result.pathLength,
    'totalCost:',
    result.totalCost.toFixed(1),
    'm',
    'nodesExpanded:',
    result.nodesExpanded,
    'nodesVisited:',
    result.nodesVisited
  );

  if (!result.found) {
    logger.warn('No path found between', startId, 'and', goalId);
  }

  if (!Number.isFinite(result.totalCost) && result.found) {
    logger.error('Invalid totalCost:', result.totalCost, '— path:', result.path);
  }
}

export function validateNeighbor(graph, neighborId, logger) {
  if (!graph.nodes.has(neighborId)) {
    logger.error('Neighbor ID not found in graph.nodes:', neighborId, '— skipping');
    return false;
  }
  return true;
}
