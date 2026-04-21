import { create } from 'zustand';
import { ALGO_LABELS } from './constants.js';

const useStore = create((set) => ({
  graph: null,
  graphData: null,
  landmarks: [],
  startNodeId: null,
  endNodeId: null,

  selectedAlgorithms: Object.keys(ALGO_LABELS),
  algorithmOptions: {
    wAstar: { weight: 1.5 },
    beamAstar: { beamWidth: 50 }
  },

  baselineResults: {},
  modifiedResults: {},
  isRunning: false,
  runError: null,
  invariantWarning: false,

  // Expanded Modifiers State
  modifiers: {
    trafficHazard: { active: false, centerNodeId: null, radius: 1000, severity: 5.0 },
    floodZone: { active: false, centerNodeId: null, radius: 1500, severity: 8.0 },
    globalWeather: { active: false, value: 1.0 },
    timeOfDay: { active: false, hour: 12 } 
  },

  activeTab: 'algorithms',
  showBaseline: true,

  setGraph: (graph, graphData) => set({ graph, graphData }),
  setLandmarks: (landmarks) => set({ landmarks }),
  setStartNodeId: (id) => set({ startNodeId: id }),
  setEndNodeId: (id) => set({ endNodeId: id }),

  setSelectedAlgorithms: (keys) => set({ selectedAlgorithms: keys }),
  setAlgorithmOption: (algo, opts) =>
    set((state) => ({
      algorithmOptions: {
        ...state.algorithmOptions,
        [algo]: { ...state.algorithmOptions[algo], ...opts }
      }
    })),

  setBaselineResults: (results) => set({ baselineResults: results }),
  setModifiedResults: (results) => set({ modifiedResults: results }),

  setProgressResult: (runMode, algorithm, result) =>
    set((state) => {
      const key = runMode === 'baseline' ? 'baselineResults' : 'modifiedResults';
      return { [key]: { ...state[key], [algorithm]: result } };
    }),

  setIsRunning: (isRunning) => set({ isRunning }),
  setRunError: (runError) => set({ runError }),
  setInvariantWarning: (invariantWarning) => set({ invariantWarning }),

  setModifiers: (modifiers) => set({ modifiers }),
  updateModifier: (key, patch) =>
    set((state) => ({
      modifiers: {
        ...state.modifiers,
        [key]: { ...state.modifiers[key], ...patch }
      }
    })),

  setActiveTab: (tab) => set({ activeTab: tab }),
  setShowBaseline: (show) => set({ showBaseline: show }),

  clearProgress: (runMode) =>
    set((state) => {
      if (runMode === 'baseline') return { baselineResults: {} };
      if (runMode === 'modified') return { modifiedResults: {} };
      return { baselineResults: {}, modifiedResults: {} };
    })
}));

export default useStore;