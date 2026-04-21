import { createLogger } from '../utils/logger.js';
import { MinHeap } from '../utils/MinHeap.js';
import {
  finalResult,
  logEnd,
  logProgress,
  logStart,
  shouldStop,
  timeoutResult,
  validateNeighbor
} from './shared.js';

const logger = createLogger('algo:bidirastar');

function reconstructForward(parentF, startId, meet) {
  const out = [];
  let cur = meet;
  while (cur !== null && cur !== undefined) {
    out.unshift(cur);
    if (cur === startId) {
      break;
    }
    cur = parentF.get(cur) ?? null;
  }
  return out[0] === startId ? out : [];
}

function reconstructBackward(parentB, meet, goalId) {
  const out = [];
  let cur = meet;
  while (cur !== null && cur !== undefined) {
    out.push(cur);
    if (cur === goalId) {
      break;
    }
    cur = parentB.get(cur) ?? null;
  }
  return out[out.length - 1] === goalId ? out : [];
}

function expandOne({
  frontier,
  closed,
  gScore,
  otherG,
  parent,
  graphAdj,
  heuristic,
  graph,
  visit,
  nodesExpandedRef,
  best
}) {
  const current = frontier.pop();
  if (!current || closed.has(current.nodeId)) {
    return;
  }

  closed.add(current.nodeId);
  visit(current.nodeId);
  nodesExpandedRef.value += 1;
  logProgress(logger, nodesExpandedRef.value, frontier.size);

  const gHere = gScore.get(current.nodeId) ?? Infinity;
  if (otherG.has(current.nodeId)) {
    const candidate = gHere + (otherG.get(current.nodeId) ?? Infinity);
    if (candidate < best.cost) {
      best.cost = candidate;
      best.meet = current.nodeId;
    }
  }

  const neighbors = graphAdj.get(current.nodeId) || [];
  for (const edge of neighbors) {
    if (!validateNeighbor(graph, edge.to, logger)) {
      continue;
    }
    if (closed.has(edge.to)) {
      continue;
    }

    const tentative = gHere + edge.effective_weight;
    if (tentative < (gScore.get(edge.to) ?? Infinity)) {
      gScore.set(edge.to, tentative);
      parent.set(edge.to, current.nodeId);
      const h = heuristic(edge.to);
      frontier.push({ nodeId: edge.to, g: tentative, h, f: tentative + h });
    }
  }
}

export function bidirectionalAstar(graph, startId, goalId, options = {}) {
  logStart(logger, graph, startId, goalId, options);

  if (!graph.nodes.has(startId) || !graph.nodes.has(goalId)) {
    const result = finalResult([], [], Infinity, 0, 0);
    logEnd(logger, result, startId, goalId);
    return result;
  }

  const cmp = (a, b) => {
    if (a.f === b.f) {
      return a.h - b.h;
    }
    return a.f - b.f;
  };

  const frontierF = new MinHeap(cmp);
  const frontierB = new MinHeap(cmp);

  const hStart = graph.heuristicDistance(startId, goalId);
  const hGoal = graph.heuristicDistance(goalId, startId);

  frontierF.push({ nodeId: startId, g: 0, h: hStart, f: hStart });
  frontierB.push({ nodeId: goalId, g: 0, h: hGoal, f: hGoal });

  const gF = new Map([[startId, 0]]);
  const gB = new Map([[goalId, 0]]);
  const parentF = new Map([[startId, null]]);
  const parentB = new Map([[goalId, null]]);
  const closedF = new Set();
  const closedB = new Set();
  const visitedOrder = [];
  const nodesExpandedRef = { value: 0 };
  const best = { cost: Infinity, meet: null };

  while (!frontierF.isEmpty() && !frontierB.isEmpty()) {
    if (shouldStop(options)) {
      return timeoutResult();
    }

    const minFF = frontierF.peek()?.f ?? Infinity;
    const minFB = frontierB.peek()?.f ?? Infinity;
    if (minFF + minFB >= best.cost) {
      break;
    }

    expandOne({
      frontier: frontierF,
      closed: closedF,
      gScore: gF,
      otherG: gB,
      parent: parentF,
      graphAdj: graph.adj,
      heuristic: (id) => graph.heuristicDistance(id, goalId),
      graph,
      visit: (id) => visitedOrder.push(id),
      nodesExpandedRef,
      best
    });

    const minFF2 = frontierF.peek()?.f ?? Infinity;
    const minFB2 = frontierB.peek()?.f ?? Infinity;
    if (minFF2 + minFB2 >= best.cost) {
      break;
    }

    expandOne({
      frontier: frontierB,
      closed: closedB,
      gScore: gB,
      otherG: gF,
      parent: parentB,
      graphAdj: graph.radj,
      heuristic: (id) => graph.heuristicDistance(id, startId),
      graph,
      visit: (id) => visitedOrder.push(id),
      nodesExpandedRef,
      best
    });
  }

  if (!best.meet) {
    const result = finalResult([], visitedOrder, Infinity, nodesExpandedRef.value, new Set([...closedF, ...closedB]).size);
    logEnd(logger, result, startId, goalId);
    return result;
  }

  const pathF = reconstructForward(parentF, startId, best.meet);
  const pathB = reconstructBackward(parentB, best.meet, goalId);
  const path = pathF.length > 0 && pathB.length > 0 ? [...pathF, ...pathB.slice(1)] : [];

  const result = finalResult(path, visitedOrder, best.cost, nodesExpandedRef.value, new Set([...closedF, ...closedB]).size);
  if (!Number.isFinite(result.totalCost) && result.found) {
    logger.error('Invalid totalCost:', result.totalCost, '— path:', result.path);
  }
  logEnd(logger, result, startId, goalId);
  return result;
}

export default bidirectionalAstar;
