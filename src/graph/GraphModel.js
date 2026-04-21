import { createLogger } from '../utils/logger.js';
import { haversine } from '../utils/geo.js';

const logger = createLogger('graph');

export class GraphModel {
  constructor(graphJSON) {
    this.nodes = new Map();
    this.adj = new Map();
    this.radj = new Map();
    this.activeModifiers = null;
    this.idMap = new Map();

    // Always use the FIRST instantiation approach: normalize to sequential IDs for consistency
    let counter = 1;
    for (const node of graphJSON.nodes) {
      const oldId = String(node.id);
      const newId = String(counter++);
      this.idMap.set(oldId, newId);

      this.nodes.set(newId, {
        id: newId, lat: Number(node.lat), lon: Number(node.lon), label: `Node ${newId}`
      });
      this.adj.set(newId, []);
      this.radj.set(newId, []);
    }

    logger.log('Constructor called with', graphJSON.nodes.length, 'nodes and', graphJSON.edges.length, 'edges');
    logger.log('Remapped IDs: first 5:', Array.from(this.idMap.entries()).slice(0, 5));

    let edgesAdded = 0;
    for (const edge of graphJSON.edges) {
      const from = this.idMap.get(String(edge.from));
      const to = this.idMap.get(String(edge.to));

      if (!from || !to) {
        logger.warn('Edge references non-existent node:', { oldFrom: edge.from, oldTo: edge.to, remappedFrom: from, remappedTo: to });
        continue;
      }

      const baseWeight = Number(edge.base_weight);
      const safeBase = Number.isFinite(baseWeight) && baseWeight > 0 ? baseWeight : 1;

      this.adj.get(from).push({ to, base_weight: safeBase, effective_weight: safeBase });
      this.radj.get(to).push({ to: from, base_weight: safeBase, effective_weight: safeBase });
      edgesAdded++;
    }
    
    logger.log('Adjacency list built. Edges added:', edgesAdded, '— Sample adj entry for node "1":', this.adj.get('1')?.slice(0, 3));
  }

  // Helper to determine Peak Hour multiplier
  getTimeMultiplier(hour) {
    if (hour >= 8 && hour <= 10) return 3.0; // Morning Rush
    if (hour >= 17 && hour <= 20) return 4.0; // Evening Rush
    if (hour >= 13 && hour <= 15) return 1.5; // School closure rush
    return 1.0; // Normal
  }

  applyModifiers(modifiers) {
    this.activeModifiers = modifiers;
    
    const weatherMult = modifiers.globalWeather.active ? modifiers.globalWeather.value : 1.0;
    const timeMult = modifiers.timeOfDay.active ? this.getTimeMultiplier(modifiers.timeOfDay.hour) : 1.0;
    
    const traffic = modifiers.trafficHazard;
    const flood = modifiers.floodZone;
    
    const trafficCenterNode = (traffic.active && traffic.centerNodeId) ? this.nodes.get(String(traffic.centerNodeId)) : null;
    const floodCenterNode = (flood.active && flood.centerNodeId) ? this.nodes.get(String(flood.centerNodeId)) : null;

    for (const [fromId, neighbors] of this.adj.entries()) {
      const fromNode = this.nodes.get(fromId);
      
      let trafficLocalMult = 1.0;
      let floodLocalMult = 1.0;

      if (trafficCenterNode && this.haversineDistance(fromNode.id, trafficCenterNode.id) <= traffic.radius) {
        trafficLocalMult = traffic.severity;
      }
      if (floodCenterNode && this.haversineDistance(fromNode.id, floodCenterNode.id) <= flood.radius) {
        floodLocalMult = flood.severity;
      }

      // Multiplicative True Cost: g(n)
      const combinedMultiplier = trafficLocalMult * floodLocalMult * weatherMult * timeMult;

      for (const edge of neighbors) {
        edge.effective_weight = edge.base_weight * combinedMultiplier;
        
        const rev = this.radj.get(edge.to) || [];
        const revEdge = rev.find((r) => r.to === fromId);
        if (revEdge) revEdge.effective_weight = edge.effective_weight;
      }
    }
  }

  resetModifiers() {
    this.activeModifiers = null;
    for (const [fromId, neighbors] of this.adj.entries()) {
      for (const edge of neighbors) {
        edge.effective_weight = edge.base_weight;
        const rev = this.radj.get(edge.to) || [];
        const revEdge = rev.find((r) => r.to === fromId);
        if (revEdge) revEdge.effective_weight = edge.base_weight;
      }
    }
  }

  haversineDistance(nodeIdA, nodeIdB) {
    const a = this.nodes.get(String(nodeIdA));
    const b = this.nodes.get(String(nodeIdB));
    if (!a || !b) return 0;
    return haversine(a, b);
  }

  // Additive Penalty to remain admissible
  heuristicDistance(nodeIdA, nodeIdB) {
    const baseEuclid = this.haversineDistance(nodeIdA, nodeIdB);
    if (!this.activeModifiers) return baseEuclid;

    const m = this.activeModifiers;
    
    // Calculate effective values for the current state
    // Note: To be perfectly admissible, the heuristic must assume the WORST case for localized zones 
    // unless it specifically checks if the node is in the zone. To keep it fast, we check if the active node is in a zone.
    const fromNode = this.nodes.get(String(nodeIdA));
    
    let t = 1.0, f = 1.0;
    if (m.trafficHazard.active && m.trafficHazard.centerNodeId) {
       const tc = this.nodes.get(String(m.trafficHazard.centerNodeId));
       if (haversine(fromNode, tc) <= m.trafficHazard.radius) t = m.trafficHazard.severity;
    }
    if (m.floodZone.active && m.floodZone.centerNodeId) {
       const fc = this.nodes.get(String(m.floodZone.centerNodeId));
       if (haversine(fromNode, fc) <= m.floodZone.radius) f = m.floodZone.severity;
    }

    const w = m.globalWeather.active ? m.globalWeather.value : 1.0;
    const time = m.timeOfDay.active ? this.getTimeMultiplier(m.timeOfDay.hour) : 1.0;

    // Additive Risk Penalty Formulation
    const riskPenalty = (t - 1) + (f - 1) + (w - 1) + (time - 1);
    
    return baseEuclid + (riskPenalty * baseEuclid);
  }
}

export default GraphModel;