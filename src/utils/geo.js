import { createLogger } from './logger.js';

const logger = createLogger('geo');

export function pointInPolygon(lat, lon, polygon) {
  let inside = false;
  const n = polygon.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [yi, xi] = polygon[i];
    const [yj, xj] = polygon[j];
    const intersect = (yi > lat) !== (yj > lat) &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) {
      inside = !inside;
    }
  }
  return inside;
}

export function edgeMidpoint(nodeA, nodeB) {
  return {
    lat: (nodeA.lat + nodeB.lat) / 2,
    lon: (nodeA.lon + nodeB.lon) / 2
  };
}

export function haversine(a, b) {
  const R = 6371000;
  const phi1 = (a.lat * Math.PI) / 180;
  const phi2 = (b.lat * Math.PI) / 180;
  const dPhi = ((b.lat - a.lat) * Math.PI) / 180;
  const dLambda = ((b.lon - a.lon) * Math.PI) / 180;
  const x =
    Math.sin(dPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) ** 2;
  const dist = R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));

  if (Number.isNaN(dist)) {
    logger.error('haversine returned NaN for:', a, b);
    return 0;
  }

  return dist;
}

export function withinRadius(node, reference, radiusMeters) {
  return haversine(node, reference) <= radiusMeters;
}
