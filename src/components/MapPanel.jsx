import { forwardRef, useImperativeHandle, useState, useMemo } from 'react';
import L from 'leaflet';
import { 
  MapContainer, Marker, Pane, Polyline, TileLayer, 
  Tooltip, CircleMarker, Circle, useMapEvents 
} from 'react-leaflet';
import html2canvas from 'html2canvas'; // <-- NEW IMPORT
import { createLogger } from '../utils/logger.js';
import { ALGO_COLORS } from '../store/constants.js';
import useStore from '../store/useStore.js';

const logger = createLogger('ui:map');

const markerIcon = (color) => L.divIcon({
  className: 'custom-pin',
  html: `<div style="background:${color};width:14px;height:14px;border-radius:50%;border:2px solid white;box-shadow:0 0 0 1px rgba(0,0,0,0.15)"></div>`,
  iconSize: [14, 14], iconAnchor: [7, 7]
});

function nearestNode(graph, lat, lon) {
  if (!graph) return null;
  let best = null;
  let bestDist = Infinity;
  for (const node of graph.nodes.values()) {
    const dLat = node.lat - lat;
    const dLon = node.lon - lon;
    const d = dLat * dLat + dLon * dLon;
    if (d < bestDist) { bestDist = d; best = node; }
  }
  return best;
}

function ClickHandler({ graph, pickRole, onPickNode }) {
  useMapEvents({
    click(e) {
      if (!pickRole) return;
      const node = nearestNode(graph, e.latlng.lat, e.latlng.lng);
      if (!node) return;
      onPickNode(pickRole, node.id);
    }
  });
  return null;
}

const MapPanel = forwardRef(({ graph, startNodeId, endNodeId, baselineResults, modifiedResults, showBaseline, selectedAlgorithm, pickRole, onPickNode }, ref) => {
  const store = useStore();
  const [mapInstance, setMapInstance] = useState(null);
  const [isSnapshotting, setIsSnapshotting] = useState(false);

  // FIX: Robust DOM-to-Image Snapshot Generator
  useImperativeHandle(ref, () => ({
    takeSnapshot: async () => {
      if (!mapInstance) return;
      console.log("Starting Snapshot Generation...");
      setIsSnapshotting(true);
      
      // Wait 1.5 seconds for React to mount all nodes and Leaflet to settle
      setTimeout(async () => {
        try {
          const mapContainer = mapInstance.getContainer();
          
          // html2canvas stitches the <img> tiles, <canvas> paths, and <div> markers together
          const canvas = await html2canvas(mapContainer, {
            useCORS: true,       // Crucial for loading OpenStreetMap tiles
            allowTaint: false,
            backgroundColor: '#f8fafc',
            ignoreElements: (element) => {
              // Hide the zoom (+/-) buttons from the final screenshot to make it look clean
              return element.classList.contains('leaflet-control-zoom');
            }
          });

          const link = document.createElement('a');
          link.download = `Dhaka_Pathfinder_Lab_Snapshot_${Date.now()}.png`;
          link.href = canvas.toDataURL('image/png');
          link.click();
          console.log("Snapshot successfully exported.");
          
        } catch (error) {
          console.error("Snapshot failed:", error);
          alert("Failed to generate snapshot. See console for details.");
        } finally {
          // Immediately unmount the heavy temporary nodes to prevent lag
          setIsSnapshotting(false); 
        }
      }, 1500);
    }
  }));

  const edgeCoordinates = useMemo(() => {
    if (!graph) return [];
    const coords = [];
    for (const [fromId, neighbors] of graph.adj.entries()) {
      const fromNode = graph.nodes.get(fromId);
      for (const edge of neighbors) {
        const toNode = graph.nodes.get(edge.to);
        if (fromNode && toNode) {
          coords.push([[fromNode.lat, fromNode.lon], [toNode.lat, toNode.lon]]);
        }
      }
    }
    return coords;
  }, [graph]);

  return (
    <div className="h-full min-h-[650px] overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-lg">
      <MapContainer 
        center={[23.8103, 90.4125]} 
        zoom={13} 
        preferCanvas={true} 
        style={{ height: '100%', width: '100%' }} 
        ref={setMapInstance}
      >
        {/* FIX: Added crossOrigin="anonymous" so the browser allows the snapshot to capture the tiles */}
        <TileLayer 
          attribution='&copy; OpenStreetMap' 
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" 
          crossOrigin="anonymous"
        />

        {graph && isSnapshotting && (
          <Pane name="snapshot-nodes" style={{ zIndex: 500 }}>
            {Array.from(graph.nodes.values()).map(node => (
              <CircleMarker 
                key={`snap-${node.id}`} 
                center={[node.lat, node.lon]} 
                radius={2.5} 
                pathOptions={{ color: '#334155', fillColor: '#334155', fillOpacity: 1, opacity: 1 }} 
              />
            ))}
          </Pane>
        )}

        {graph && edgeCoordinates.length > 0 && (
          <Pane name="edges" style={{ zIndex: 200 }}>
            <Polyline positions={edgeCoordinates} pathOptions={{ color: '#cbd5e1', weight: 1, opacity: 0.5 }} />
          </Pane>
        )}

        {(store.modifiers.trafficHazard.active && store.modifiers.trafficHazard.centerNodeId && graph?.nodes.get(String(store.modifiers.trafficHazard.centerNodeId))) && (
          <Pane name="hazard-zone" style={{ zIndex: 400 }}>
            <Circle 
              center={[graph.nodes.get(String(store.modifiers.trafficHazard.centerNodeId)).lat, graph.nodes.get(String(store.modifiers.trafficHazard.centerNodeId)).lon]} 
              radius={store.modifiers.trafficHazard.radius} 
              pathOptions={{ color: '#e11d48', fillColor: '#f43f5e', fillOpacity: 0.2, weight: 2, dashArray: '5, 5' }} 
            />
          </Pane>
        )}

        {(store.modifiers.floodZone.active && store.modifiers.floodZone.centerNodeId && graph?.nodes.get(String(store.modifiers.floodZone.centerNodeId))) && (
          <Pane name="flood-zone" style={{ zIndex: 401 }}>
            <Circle 
              center={[graph.nodes.get(String(store.modifiers.floodZone.centerNodeId)).lat, graph.nodes.get(String(store.modifiers.floodZone.centerNodeId)).lon]} 
              radius={store.modifiers.floodZone.radius} 
              pathOptions={{ color: '#2563eb', fillColor: '#3b82f6', fillOpacity: 0.2, weight: 2, dashArray: '5, 5' }} 
            />
          </Pane>
        )}

        {graph && startNodeId && graph.nodes.get(startNodeId) && (
          <Marker position={[graph.nodes.get(startNodeId).lat, graph.nodes.get(startNodeId).lon]} icon={markerIcon('#16a34a')}>
            <Tooltip>Start Node</Tooltip>
          </Marker>
        )}
        {graph && endNodeId && graph.nodes.get(endNodeId) && (
          <Marker position={[graph.nodes.get(endNodeId).lat, graph.nodes.get(endNodeId).lon]} icon={markerIcon('#dc2626')}>
            <Tooltip>End Node</Tooltip>
          </Marker>
        )}

        {graph && selectedAlgorithm && (showBaseline ? baselineResults[selectedAlgorithm] : modifiedResults[selectedAlgorithm]) && (() => {
           const result = showBaseline ? baselineResults[selectedAlgorithm] : modifiedResults[selectedAlgorithm];
           if (!result || !result.path) return null;
           
           const pathLatLngs = result.path.map(id => graph.nodes.get(id)).filter(Boolean).map(n => [n.lat, n.lon]);
           const color = ALGO_COLORS[selectedAlgorithm] || '#0ea5e9';

           return (
             <Pane name="optimal-path" style={{ zIndex: 600 }}>
               <Polyline positions={pathLatLngs} pathOptions={{ color, weight: 5, opacity: 1 }} />
             </Pane>
           );
        })()}

        <ClickHandler graph={graph} pickRole={pickRole} onPickNode={onPickNode} />
      </MapContainer>
    </div>
  );
});

export default MapPanel;