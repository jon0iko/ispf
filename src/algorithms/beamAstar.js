import { createLogger } from '../utils/logger.js';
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

const logger = createLogger('algo:beam');

export function beamAstar(graph, startId, goalId, options = {}) {
  logStart(logger, graph, startId, goalId, options);

  logger.log('Beam A* checking nodes. startId:', startId, 'type:', typeof startId, '— goalId:', goalId, 'type:', typeof goalId);
  logger.log('graph.nodes type check — has startId?', graph.nodes.has(startId), '— has goalId?', graph.nodes.has(goalId));
  logger.log('First 5 node IDs in graph.nodes:', Array.from(graph.nodes.keys()).slice(0, 5));

  if (!graph.nodes.has(startId) || !graph.nodes.has(goalId)) {
    logger.error('Node not found! startId in graph:', graph.nodes.has(startId), '— goalId in graph:', graph.nodes.has(goalId));
    const result = finalResult([], [], Infinity, 0, 0);
    logEnd(logger, result, startId, goalId);
    return result;
  }

  if (startId === goalId) {
    const result = finalResult([startId], [startId], 0, 1, 1);
    logEnd(logger, result, startId, goalId);
    return result;
  }

  const beamWidthInput = Number(options.beamWidth ?? 50);
  const beamWidth = Math.min(500, Math.max(5, Number.isFinite(beamWidthInput) ? Math.floor(beamWidthInput) : 50));

  const parent = new Map([[startId, null]]);
  const bestG = new Map([[startId, 0]]);
  let beam = [{ nodeId: startId, g: 0, f: graph.heuristicDistance(startId, goalId) }];

  const visitedOrder = [];
  const visitedUnique = new Set([startId]);
  let nodesExpanded = 0;
  let iter = 0;

  while (beam.length > 0) {
    if (shouldStop(options)) {
      console.log('[Beam A*] Stopping due to timeout signal');
      return timeoutResult();
    }

    iter += 1;
    beam.sort((a, b) => a.f - b.f);
    logger.log('[Beam A*] Iteration:', iter, '— beam size:', beam.length, '— best f:', beam[0]?.f?.toFixed(1));

    const successors = new Map();

    for (const current of beam) {
      visitedOrder.push(current.nodeId);
      visitedUnique.add(current.nodeId);
      nodesExpanded += 1;
      logProgress(logger, nodesExpanded, beam.length);

      const neighbors = graph.adj.get(current.nodeId) || [];
      for (const edge of neighbors) {
        if (!validateNeighbor(graph, edge.to, logger)) {
          continue;
        }

        const g = current.g + edge.effective_weight;
        if (g >= (bestG.get(edge.to) ?? Infinity)) {
          continue;
        }

        bestG.set(edge.to, g);
        const h = graph.heuristicDistance(edge.to, goalId);
        const candidate = { nodeId: edge.to, g, f: g + h, parentId: current.nodeId };
        const existing = successors.get(edge.to);
        if (!existing || candidate.f < existing.f) {
          successors.set(edge.to, candidate);
          parent.set(edge.to, current.nodeId);
        }
      }
    }

    if (successors.has(goalId)) {
      const totalCost = bestG.get(goalId) ?? Infinity;
      const path = reconstructPath(parent, startId, goalId);
      const result = finalResult(path, visitedOrder, totalCost, nodesExpanded, visitedUnique.size);
      if (!Number.isFinite(result.totalCost)) {
        logger.error('Invalid totalCost:', result.totalCost, '— path:', result.path);
      }
      logEnd(logger, result, startId, goalId);
      return result;
    }

    beam = Array.from(successors.values())
      .sort((a, b) => a.f - b.f)
      .slice(0, beamWidth);
  }

  const result = finalResult([], visitedOrder, Infinity, nodesExpanded, visitedUnique.size);
  logEnd(logger, result, startId, goalId);
  return result;
}

export default beamAstar;
