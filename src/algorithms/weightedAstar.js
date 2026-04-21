import { createLogger } from '../utils/logger.js';
import { MinHeap } from '../utils/MinHeap.js';
import {
  finalResult,
  logEnd,
  logProgress,
  logStart,
  reconstructPath,
  shouldStop,
  timeoutResult,
  validateNeighbor
} from './shared.js';

const logger = createLogger('algo:wastar');

export function weightedAstar(graph, startId, goalId, options = {}) {
  logStart(logger, graph, startId, goalId, options);

  if (!graph.nodes.has(startId) || !graph.nodes.has(goalId)) {
    const result = finalResult([], [], Infinity, 0, 0);
    logEnd(logger, result, startId, goalId);
    return result;
  }

  const weightInput = Number(options.weight ?? 1.5);
  const weight = Math.min(5, Math.max(1, Number.isFinite(weightInput) ? weightInput : 1.5));

  const frontier = new MinHeap((a, b) => {
    if (a.f === b.f) {
      return a.h - b.h;
    }
    return a.f - b.f;
  });

  const h0 = graph.haversineDistance(startId, goalId);
  frontier.push({ nodeId: startId, g: 0, h: h0, f: h0 * weight });

  const gScore = new Map([[startId, 0]]);
  const parent = new Map([[startId, null]]);
  const closed = new Set();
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
      const totalCost = gScore.get(goalId) ?? Infinity;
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

      const tentativeG = (gScore.get(current.nodeId) ?? Infinity) + edge.effective_weight;
      if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
        gScore.set(edge.to, tentativeG);
        parent.set(edge.to, current.nodeId);
        const h = graph.haversineDistance(edge.to, goalId);
        frontier.push({ nodeId: edge.to, g: tentativeG, h, f: tentativeG + weight * h });
      }
    }
  }

  const result = finalResult([], visitedOrder, Infinity, nodesExpanded, closed.size);
  logEnd(logger, result, startId, goalId);
  return result;
}

export default weightedAstar;
