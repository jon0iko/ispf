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

const logger = createLogger('algo:idastar');

export function idastar(graph, startId, goalId, options = {}) {
  logStart(logger, graph, startId, goalId, options);

  logger.log('IDA* checking nodes. startId:', startId, 'type:', typeof startId, '— goalId:', goalId, 'type:', typeof goalId);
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

  const startH = graph.heuristicDistance(startId, goalId);
  let threshold = startH;
  const thresholdCap = startH * 10;
  const visitedOrder = [];
  const uniqueVisited = new Set();
  let nodesExpanded = 0;

  while (threshold <= thresholdCap) {
    if (shouldStop(options)) {
      return timeoutResult();
    }

    logger.log('[IDA*] Threshold:', threshold.toFixed(1), '— cumulative nodesExpanded:', nodesExpanded);

    let minExceed = Infinity;
    const parent = new Map([[startId, null]]);
    const pathSet = new Set([startId]);
    const stack = [{ nodeId: startId, g: 0, neighbors: null, index: 0 }];

    while (stack.length > 0) {
      if (shouldStop(options)) {
        console.log('[IDA*] Stopping due to timeout signal');
        return timeoutResult();
      }

      const frame = stack[stack.length - 1];

      if (frame.neighbors === null) {
        const f = frame.g + graph.heuristicDistance(frame.nodeId, goalId);
        if (f > threshold) {
          if (f < minExceed) {
            minExceed = f;
          }
          pathSet.delete(frame.nodeId);
          stack.pop();
          continue;
        }

        nodesExpanded += 1;
        uniqueVisited.add(frame.nodeId);
        visitedOrder.push(frame.nodeId);
        logProgress(logger, nodesExpanded, stack.length);

        if (frame.nodeId === goalId) {
          const path = reconstructPath(parent, startId, goalId);
          const result = finalResult(path, visitedOrder, frame.g, nodesExpanded, uniqueVisited.size);
          if (!Number.isFinite(result.totalCost)) {
            logger.error('Invalid totalCost:', result.totalCost, '— path:', result.path);
          }
          logEnd(logger, result, startId, goalId);
          return result;
        }

        frame.neighbors = graph.adj.get(frame.nodeId) || [];
      }

      if (frame.index >= frame.neighbors.length) {
        pathSet.delete(frame.nodeId);
        stack.pop();
        continue;
      }

      const edge = frame.neighbors[frame.index];
      frame.index += 1;

      if (!validateNeighbor(graph, edge.to, logger)) {
        continue;
      }

      if (pathSet.has(edge.to)) {
        continue;
      }

      if (stack.length >= 10000) {
        console.log('[IDA*] Stack size:', stack.length, '— potential infinite path detected, skipping further expansion');
        logger.warn('[IDA*] Stack cap hit');
        continue;
      }

      parent.set(edge.to, frame.nodeId);
      pathSet.add(edge.to);
      stack.push({
        nodeId: edge.to,
        g: frame.g + edge.effective_weight,
        neighbors: null,
        index: 0
      });
    }

    if (!Number.isFinite(minExceed)) {
      break;
    }

    threshold = minExceed;
  }

  const result = finalResult([], visitedOrder, Infinity, nodesExpanded, uniqueVisited.size);
  logEnd(logger, result, startId, goalId);
  return result;
}

export default idastar;
