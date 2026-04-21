import { createLogger } from '../utils/logger.js';
import { edgeMidpoint, pointInPolygon, withinRadius } from '../utils/geo.js';
import { TRAFFIC_ZONES } from './zones.js';
import { FLOOD_ZONES } from './floodZones.js';

const logger = createLogger('modifiers');

const trafficTable = {
  low: 1.2,
  moderate: 1.8,
  heavy: 3.0,
  gridlock: 6.0
};

const floodTable = {
  minor: 2.0,
  moderate: 5.0,
  severe: 999.0
};

function getZonePolygon(map, key) {
  return map[key] || null;
}

function edgeInSelectedZones(edgeData, zoneMap, selectedZones) {
  if (!selectedZones || selectedZones.length === 0) {
    return false;
  }

  for (const zoneKey of selectedZones) {
    const polygon = getZonePolygon(zoneMap, zoneKey);
    if (!polygon) {
      continue;
    }
    if (pointInPolygon(edgeData.mid.lat, edgeData.mid.lon, polygon)) {
      return true;
    }
  }

  return false;
}

function scoreToMultiplier(score) {
  if (score <= 20) {
    return 1.0;
  }
  if (score <= 40) {
    return 1.3;
  }
  if (score <= 60) {
    return 1.8;
  }
  if (score <= 80) {
    return 2.5;
  }
  return 4.0;
}

function hourGlobalMultiplier(hour) {
  if (hour >= 0 && hour <= 5) {
    return 1.1;
  }
  if (hour >= 6 && hour <= 7) {
    return 1.4;
  }
  if (hour >= 8 && hour <= 10) {
    return 2.8;
  }
  if (hour >= 11 && hour <= 13) {
    return 1.5;
  }
  if (hour >= 14 && hour <= 15) {
    return 2.2;
  }
  if (hour >= 16 && hour <= 19) {
    return 3.2;
  }
  if (hour >= 20 && hour <= 22) {
    return 1.6;
  }
  return 1.1;
}

function pathToEdgeSet(path) {
  const set = new Set();
  for (let i = 0; i < path.length - 1; i += 1) {
    set.add(`${path[i]}->${path[i + 1]}`);
  }
  return set;
}

function findEdgeDataBetween(edgeRecords, fromId, toId) {
  return edgeRecords.find((e) => e.from === fromId && e.to === toId) || null;
}

function computeCorridorFromUcs(graph, startId, endId) {
  if (!startId || !endId) {
    return { path: [], edgeSet: new Set(), nodes: [] };
  }

  const dist = new Map([[startId, 0]]);
  const parent = new Map([[startId, null]]);
  const visited = new Set();
  const queue = [{ id: startId, g: 0 }];

  while (queue.length > 0) {
    queue.sort((a, b) => a.g - b.g);
    const current = queue.shift();

    if (visited.has(current.id)) {
      continue;
    }
    visited.add(current.id);

    if (current.id === endId) {
      break;
    }

    const neighbors = graph.adj.get(current.id) || [];
    for (const edge of neighbors) {
      const tentative = (dist.get(current.id) ?? Infinity) + edge.base_weight;
      if (tentative < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, tentative);
        parent.set(edge.to, current.id);
        queue.push({ id: edge.to, g: tentative });
      }
    }
  }

  if (!parent.has(endId)) {
    return { path: [], edgeSet: new Set(), nodes: [] };
  }

  const path = [];
  let cur = endId;
  while (cur !== null && cur !== undefined) {
    path.unshift(cur);
    if (cur === startId) {
      break;
    }
    cur = parent.get(cur) ?? null;
  }

  if (path[0] !== startId || path[path.length - 1] !== endId) {
    return { path: [], edgeSet: new Set(), nodes: [] };
  }

  return {
    path,
    edgeSet: pathToEdgeSet(path),
    nodes: path
  };
}

export function buildModifierContext(graph) {
  const edgeRecords = [];

  for (const [fromId, neighbors] of graph.adj.entries()) {
    const nodeA = graph.nodes.get(fromId);
    for (const edge of neighbors) {
      const nodeB = graph.nodes.get(edge.to);
      if (!nodeA || !nodeB) {
        continue;
      }

      edgeRecords.push({
        from: fromId,
        to: edge.to,
        base_weight: edge.base_weight,
        mid: edgeMidpoint(nodeA, nodeB),
        fromNode: nodeA,
        toNode: nodeB
      });
    }
  }

  return {
    edgeRecords,
    totalEdges: edgeRecords.length,
    emergencyCache: null,
    vipCache: null
  };
}

function computeTrafficMultipliers(ctx, modifiers) {
  const multipliers = new Map();
  let affectedCount = 0;

  const active = modifiers?.traffic?.active;
  const selectedZones = modifiers?.traffic?.zones || [];
  const multiplierValue = trafficTable[modifiers?.traffic?.level] ?? 1.8;

  for (const edge of ctx.edgeRecords) {
    const key = `${edge.from}->${edge.to}`;
    let value = 1.0;
    if (active && edgeInSelectedZones(edge, TRAFFIC_ZONES, selectedZones)) {
      value = multiplierValue;
      affectedCount += 1;
    }
    multipliers.set(key, value);
  }

  logger.log(
    '[traffic] Applied to',
    affectedCount,
    '/',
    ctx.totalEdges,
    'edges — multiplier:',
    multiplierValue,
    '— zones:',
    selectedZones
  );

  return multipliers;
}

function computeEmergencyMultipliers(graph, ctx, modifiers) {
  const multipliers = new Map();

  for (const edge of ctx.edgeRecords) {
    multipliers.set(`${edge.from}->${edge.to}`, 1.0);
  }

  if (!modifiers?.emergency?.active) {
    logger.log('[emergency] Corridor:', 0, 'edges blocked (999) —', 0, 'nearby edges diverted (3.0)');
    return multipliers;
  }

  const corridorStart = modifiers.emergency.corridorStart;
  const corridorEnd = modifiers.emergency.corridorEnd;

  const needsRecompute =
    !ctx.emergencyCache ||
    ctx.emergencyCache.corridorStart !== corridorStart ||
    ctx.emergencyCache.corridorEnd !== corridorEnd;

  if (needsRecompute) {
    const result = computeCorridorFromUcs(graph, corridorStart, corridorEnd);
    ctx.emergencyCache = {
      corridorStart,
      corridorEnd,
      ...result
    };
  }

  const corridor = ctx.emergencyCache;

  if (!corridor.path.length) {
    logger.warn(
      '[emergency] UCS found no corridor path — modifier has no effect. corridorStart:',
      corridorStart,
      'corridorEnd:',
      corridorEnd
    );
    return multipliers;
  }

  const corridorNodePoints = corridor.nodes
    .map((id) => graph.nodes.get(id))
    .filter(Boolean);

  let nearbyCount = 0;
  for (const edge of ctx.edgeRecords) {
    const key = `${edge.from}->${edge.to}`;
    if (corridor.edgeSet.has(key)) {
      multipliers.set(key, 999.0);
      continue;
    }

    const close = corridorNodePoints.some((node) => withinRadius(edge.mid, node, 200));
    if (close) {
      multipliers.set(key, 3.0);
      nearbyCount += 1;
    }
  }

  logger.log(
    '[emergency] Corridor:',
    corridor.edgeSet.size,
    'edges blocked (999) —',
    nearbyCount,
    'nearby edges diverted (3.0)'
  );

  return multipliers;
}

function computeVipMultipliers(graph, ctx, modifiers) {
  const multipliers = new Map();

  for (const edge of ctx.edgeRecords) {
    multipliers.set(`${edge.from}->${edge.to}`, 1.0);
  }

  if (!modifiers?.vip?.active) {
    logger.log('[vip] Route:', 0, 'edges — severity:', modifiers?.vip?.severity ?? 'partial', '— closed edges:', 0, '— nearby:', 0);
    return multipliers;
  }

  const routeStart = modifiers.vip.routeStart;
  const routeEnd = modifiers.vip.routeEnd;
  const severity = modifiers.vip.severity ?? 'partial';

  const needsRecompute =
    !ctx.vipCache ||
    ctx.vipCache.routeStart !== routeStart ||
    ctx.vipCache.routeEnd !== routeEnd;

  if (needsRecompute) {
    const result = computeCorridorFromUcs(graph, routeStart, routeEnd);
    ctx.vipCache = {
      routeStart,
      routeEnd,
      ...result
    };
  }

  const route = ctx.vipCache;

  if (!route.path.length) {
    logger.warn('[vip] UCS found no VIP route path — modifier has no effect');
    return multipliers;
  }

  const closeValue = severity === 'full' ? 999.0 : 4.0;
  const nearbyValue = severity === 'full' ? 3.0 : 2.0;
  const routePoints = route.nodes
    .map((id) => graph.nodes.get(id))
    .filter(Boolean);

  let closedCount = 0;
  let nearbyCount = 0;

  for (const edge of ctx.edgeRecords) {
    const key = `${edge.from}->${edge.to}`;
    if (route.edgeSet.has(key)) {
      multipliers.set(key, closeValue);
      closedCount += 1;
      continue;
    }

    const close = routePoints.some((node) => withinRadius(edge.mid, node, 150));
    if (close) {
      multipliers.set(key, nearbyValue);
      nearbyCount += 1;
    }
  }

  logger.log(
    '[vip] Route:',
    route.edgeSet.size,
    'edges — severity:',
    severity,
    '— closed edges:',
    closedCount,
    '— nearby:',
    nearbyCount
  );

  return multipliers;
}

function computeRoadConditionMultipliers(ctx, modifiers) {
  const multipliers = new Map();
  const zoneScores = modifiers?.roadCondition?.zoneScores || {};
  let affectedCount = 0;

  for (const edge of ctx.edgeRecords) {
    const key = `${edge.from}->${edge.to}`;
    let maxScore = 0;

    for (const [zone, polygon] of Object.entries(TRAFFIC_ZONES)) {
      const score = Number(zoneScores[zone] ?? 0);
      if (score > maxScore && pointInPolygon(edge.mid.lat, edge.mid.lon, polygon)) {
        maxScore = score;
      }
    }

    const multiplier = modifiers?.roadCondition?.active ? scoreToMultiplier(maxScore) : 1.0;
    if (multiplier > 1.0) {
      affectedCount += 1;
    }
    multipliers.set(key, multiplier);
  }

  logger.log('[roadCondition] Zone scores:', JSON.stringify(zoneScores), '— affected edges:', affectedCount);
  return multipliers;
}

function computeTimeOfDayMultipliers(ctx, modifiers) {
  const multipliers = new Map();
  const hour = Number.isInteger(modifiers?.timeOfDay?.hour) ? modifiers.timeOfDay.hour : 8;
  const active = modifiers?.timeOfDay?.active;
  const globalMult = active ? hourGlobalMultiplier(hour) : 1.0;

  let zoneBonusCount = 0;
  for (const edge of ctx.edgeRecords) {
    const key = `${edge.from}->${edge.to}`;
    let bonus = 1.0;

    if (active) {
      const inMotijheel = pointInPolygon(edge.mid.lat, edge.mid.lon, TRAFFIC_ZONES.motijheel);
      const inGulshan = pointInPolygon(edge.mid.lat, edge.mid.lon, TRAFFIC_ZONES.gulshanBanani);

      if (inMotijheel && hour >= 8 && hour <= 10) {
        bonus = Math.max(bonus, 1.5);
      }
      if (inMotijheel && hour >= 16 && hour <= 19) {
        bonus = Math.max(bonus, 1.3);
      }
      if (inGulshan && hour >= 8 && hour <= 10) {
        bonus = Math.max(bonus, 1.4);
      }
      if (inGulshan && hour >= 17 && hour <= 19) {
        bonus = Math.max(bonus, 1.5);
      }
    }

    if (bonus > 1.0) {
      zoneBonusCount += 1;
    }

    multipliers.set(key, globalMult * bonus);
  }

  logger.log('[timeOfDay] Hour:', hour, '— global multiplier:', globalMult, '— zone bonus edges:', zoneBonusCount);
  return multipliers;
}

function computeFloodMultipliers(ctx, modifiers) {
  const multipliers = new Map();
  const active = modifiers?.flood?.active;
  const severity = modifiers?.flood?.severity ?? 'moderate';
  const selectedZones = modifiers?.flood?.zones || [];

  const value = floodTable[severity] ?? 5.0;

  let impassableCount = 0;
  let slowCount = 0;

  for (const edge of ctx.edgeRecords) {
    const key = `${edge.from}->${edge.to}`;
    let multiplier = 1.0;

    if (active && edgeInSelectedZones(edge, FLOOD_ZONES, selectedZones)) {
      multiplier = value;
      if (multiplier >= 999) {
        impassableCount += 1;
      } else {
        slowCount += 1;
      }
    }

    multipliers.set(key, multiplier);
  }

  logger.log(
    '[flood] Severity:',
    severity,
    '— zones:',
    selectedZones,
    '— impassable edges (999):',
    impassableCount,
    '— slow edges:',
    slowCount
  );

  return multipliers;
}

export function computeModifierMultipliers(graph, modifiers, ctx) {
  const traffic = computeTrafficMultipliers(ctx, modifiers);
  const emergency = computeEmergencyMultipliers(graph, ctx, modifiers);
  const vip = computeVipMultipliers(graph, ctx, modifiers);
  const roadCondition = computeRoadConditionMultipliers(ctx, modifiers);
  const timeOfDay = computeTimeOfDayMultipliers(ctx, modifiers);
  const flood = computeFloodMultipliers(ctx, modifiers);

  const combined = new Map();

  for (const edge of ctx.edgeRecords) {
    const key = `${edge.from}->${edge.to}`;
    combined.set(key, {
      traffic: traffic.get(key) ?? 1.0,
      emergency: emergency.get(key) ?? 1.0,
      vip: vip.get(key) ?? 1.0,
      roadCondition: roadCondition.get(key) ?? 1.0,
      timeOfDay: timeOfDay.get(key) ?? 1.0,
      flood: flood.get(key) ?? 1.0
    });
  }

  return combined;
}

export function getEdgeContext(ctx, from, to) {
  return findEdgeDataBetween(ctx.edgeRecords, from, to);
}
