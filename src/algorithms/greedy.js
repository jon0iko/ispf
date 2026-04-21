import { createLogger } from '../utils/logger.js';
import { MinHeap } from '../utils/MinHeap.js';
import {
  finalResult,
  logEnd,
  logProgress,
  logStart,
  pathCost,
  reconstructPath,
  shouldStop,
  timeoutResult,
  validateNeighbor
} from './shared.js';

const logger = createLogger('algo:greedy');

export function greedy(graph, startId, goalId, options = {}) {
  logStart(logger, graph, startId, goalId, options);

  if (!graph.nodes.has(startId) || !graph.nodes.has(goalId)) {
    const result = finalResult([], [], Infinity, 0, 0);
    logEnd(logger, result, startId, goalId);
    return result;
  }

  const frontier = new MinHeap((a, b) => a.h - b.h);
  frontier.push({ nodeId: startId, h: graph.haversineDistance(startId, goalId) });

  const parent = new Map([[startId, null]]);
  const closed = new Set();
  const bestH = new Map([[startId, graph.haversineDistance(startId, goalId)]]);
  const visitedOrder = [];
  let nodesExpanded = 0;

  while (!frontier.isEmpty()) {
    if (shouldStop(options)) {
      return timeoutResult();
    }

    const current = frontier.pop();
    if (!current || closed.has(current.nodeId)) {
      continue;
    }

    closed.add(current.nodeId);
    visitedOrder.push(current.nodeId);
    nodesExpanded += 1;
    logProgress(logger, nodesExpanded, frontier.size);

    if (current.nodeId === goalId) {
      const path = reconstructPath(parent, startId, goalId);
      const totalCost = pathCost(graph, path, logger);
      const result = finalResult(path, visitedOrder, totalCost, nodesExpanded, closed.size);
      if (!Number.isFinite(result.totalCost)) {
        logger.error('Invalid totalCost:', result.totalCost, '— path:', result.path);
      }
      logEnd(logger, result, startId, goalId);
      return result;
    }

    const neighbors = graph.adj.get(current.nodeId) || [];
    for (const edge of neighbors) {
      if (!validateNeighbor(graph, edge.to, logger)) {
        continue;
      }
      if (closed.has(edge.to)) {
        continue;
      }

      const h = graph.haversineDistance(edge.to, goalId);
      if (h < (bestH.get(edge.to) ?? Infinity)) {
        bestH.set(edge.to, h);
        parent.set(edge.to, current.nodeId);
        frontier.push({ nodeId: edge.to, h });
      }
    }
  }

  const result = finalResult([], visitedOrder, Infinity, nodesExpanded, closed.size);
  logEnd(logger, result, startId, goalId);
  return result;
}

export default greedy;
