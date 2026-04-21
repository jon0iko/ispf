import { useEffect, useRef, useState } from 'react';
import { GraphModel } from './graph/GraphModel.js';
import useStore from './store/useStore.js';
import NodePicker from './components/NodePicker.jsx';
import AlgorithmSelector from './components/AlgorithmSelector.jsx';
import ModifierPanel from './components/ModifierPanel.jsx';
import ResultsPanel from './components/ResultsPanel.jsx';
import ComparisonChart from './components/ComparisonChart.jsx';
import MapPanel from './components/MapPanel.jsx';

function workerUrl() { return new URL('./workers/searchWorker.js', import.meta.url); }

export default function App() {
  const store = useStore();
  const [selectedAlgorithm, setSelectedAlgorithm] = useState(null);
  
  // NEW: State to track what the user is currently trying to click on the map
  const [pickRole, setPickRole] = useState(null); 
  
  const workerRef = useRef(null);
  const mapPanelRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      try {
        console.log("Fetching graph.json...");
        const graphRes = await fetch('/graph.json');
        const data = await graphRes.json();
        if (!cancelled) {
          console.log(`Graph loaded successfully: ${data.nodes.length} nodes, ${data.edges.length} edges.`);
          store.setGraph(new GraphModel(data), data);
        }
      } catch (err) {
        console.error("Graph fetch failed:", err);
        store.setRunError('Failed to load graph data.');
      }
    }
    bootstrap();
    return () => { cancelled = true; workerRef.current?.terminate(); };
  }, []);

  const runAll = (runMode) => {
    console.log(`\n--- Starting Algorithm Run: [${runMode.toUpperCase()}] ---`);
    if (!store.graphData || !store.startNodeId || !store.endNodeId) {
      console.warn("Missing graphData, startNodeId, or endNodeId");
      return;
    }
    
    const finalModifiers = runMode === 'baseline'
      ? { 
          trafficHazard: { active: false, centerNodeId: null, radius: 1000, severity: 5.0 },
          floodZone: { active: false, centerNodeId: null, radius: 1500, severity: 8.0 },
          globalWeather: { active: false, value: 1.0 },
          timeOfDay: { active: false, hour: 12 } 
        }
      : store.modifiers;

    store.setIsRunning(true);
    store.setRunError(null);
    store.clearProgress(runMode);
    workerRef.current?.terminate();
    
    const worker = new Worker(workerUrl(), { type: 'module' });
    workerRef.current = worker;

    worker.onmessage = (e) => {
      if (e.data.type === 'PROGRESS') store.setProgressResult(e.data.runMode, e.data.algorithm, e.data.result);
      if (e.data.type === 'DONE') {
        if (e.data.runMode === 'baseline') store.setBaselineResults(e.data.allResults);
        else store.setModifiedResults(e.data.allResults);
        store.setIsRunning(false);
      }
      if (e.data.type === 'ERROR') {
        store.setRunError(`Worker Error: ${e.data.error}`);
        store.setIsRunning(false);
      }
    };

    worker.onerror = (err) => {
      store.setRunError(`Fatal Worker Crash: ${err.message}`);
      store.setIsRunning(false);
    };

    worker.postMessage({
      type: 'RUN_ALL',
      graphData: store.graphData,
      startId: store.startNodeId, 
      goalId: store.endNodeId,
      modifiers: finalModifiers,
      algorithmOptions: store.algorithmOptions,
      selectedAlgorithms: store.selectedAlgorithms,
      runMode
    });
  };

  const downloadRouteText = () => {
    if (!selectedAlgorithm) return alert("Select an algorithm from the results table first.");
    const activeResults = store.showBaseline ? store.baselineResults : store.modifiedResults;
    const result = activeResults[selectedAlgorithm];
    
    if (!result || !result.path) return alert("No path found for this algorithm.");

    const text = `--- Route ---\nAlgorithm: ${selectedAlgorithm}\nTotal Cost: ${result.totalCost.toFixed(2)}m\nNodes Expanded: ${result.nodesExpanded}\n\nOptimal Path Sequence:\n` 
      + result.path.map(id => `Node ${id}`).join(' -> ');

    const blob = new Blob([text], { type: 'text/plain' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Route_${selectedAlgorithm}.txt`;
    link.click();
  };

  return (
    <div className="flex h-screen flex-col">
      <header className="border-b border-slate-200 bg-white/80 px-4 py-3 flex justify-between items-center">
        <h1 className="text-lg font-bold text-slate-800">Informed Search Pathfinder</h1>
        <div className="space-x-2">
           <button onClick={() => mapPanelRef.current?.takeSnapshot()} className="text-xs bg-slate-800 text-white px-3 py-1.5 rounded font-semibold hover:bg-slate-700">Take Map Snapshot</button>
           <button onClick={downloadRouteText} className="text-xs bg-slate-200 text-slate-800 px-3 py-1.5 rounded font-semibold border border-slate-300 hover:bg-slate-300">Download Route (.txt)</button>
        </div>
      </header>

      <main className="grid flex-1 grid-cols-[390px_1fr] gap-3 p-3">
        <aside className="space-y-3 overflow-y-auto pr-1">
          <div className="grid grid-cols-2 rounded-xl border border-slate-200 bg-panel p-1 text-xs">
            <button className={`rounded px-2 py-1.5 font-semibold ${store.activeTab === 'algorithms' ? 'bg-indigo-600 text-white' : 'text-slate-700'}`} onClick={() => store.setActiveTab('algorithms')}>Algorithms</button>
            <button className={`rounded px-2 py-1.5 font-semibold ${store.activeTab === 'modifiers' ? 'bg-indigo-600 text-white' : 'text-slate-700'}`} onClick={() => store.setActiveTab('modifiers')}>Heuristics</button>
          </div>

          <NodePicker 
            graph={store.graph} 
            startNodeId={store.startNodeId} 
            endNodeId={store.endNodeId} 
            onStartChange={store.setStartNodeId} 
            onEndChange={store.setEndNodeId}
            pickRole={pickRole} 
            setPickRole={setPickRole}
          />

          {store.activeTab === 'algorithms' ? (
            <>
              <AlgorithmSelector selectedAlgorithms={store.selectedAlgorithms} onChange={store.setSelectedAlgorithms} options={store.algorithmOptions} onOptionChange={store.setAlgorithmOption} />
              <div className="grid grid-cols-2 gap-2">
                <button disabled={!store.startNodeId || !store.endNodeId || store.isRunning} className="rounded bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50 hover:bg-emerald-700" onClick={() => runAll('baseline')}>RUN Baseline</button>
                <button className="rounded bg-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-300" onClick={() => store.setShowBaseline(!store.showBaseline)}>{store.showBaseline ? 'Show Modified' : 'Show Baseline'}</button>
              </div>
            </>
          ) : (
            <ModifierPanel 
              modifiers={store.modifiers} 
              onChange={store.updateModifier} 
              onRunModified={() => runAll('modified')} 
              graph={store.graph}
              pickRole={pickRole}           // Passed down to allow picking
              setPickRole={setPickRole}     // Passed down to allow picking
            />
          )}

          <ResultsPanel baselineResults={store.baselineResults} modifiedResults={store.modifiedResults} onSelectAlgorithm={setSelectedAlgorithm} selectedAlgorithm={selectedAlgorithm} />
          <ComparisonChart baselineResults={store.baselineResults} modifiedResults={store.modifiedResults} />
        </aside>

        <section className="relative">
          <MapPanel 
            ref={mapPanelRef} 
            graph={store.graph} 
            startNodeId={store.startNodeId} 
            endNodeId={store.endNodeId} 
            baselineResults={store.baselineResults} 
            modifiedResults={store.modifiedResults} 
            showBaseline={store.showBaseline} 
            selectedAlgorithm={selectedAlgorithm} 
            pickRole={pickRole} 
            onPickNode={(role, id) => {
              // Master Map Click Handler
              if (role === 'start') store.setStartNodeId(id);
              if (role === 'end') store.setEndNodeId(id);
              if (role === 'trafficHazard') store.updateModifier('trafficHazard', { centerNodeId: id });
              if (role === 'floodZone') store.updateModifier('floodZone', { centerNodeId: id });
              setPickRole(null); // Turn off picking mode after click
            }}
          />
          
          {/* Helpful overlay when a picking mode is active */}
          {pickRole && (
             <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-slate-800 text-white px-4 py-2 rounded-full shadow-lg font-bold text-sm pointer-events-none z-[1000] animate-pulse">
               Click anywhere on the map to place {pickRole}...
             </div>
          )}
        </section>
      </main>
    </div>
  );
}