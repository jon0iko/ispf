# Dhaka City Pathfinding Visualizer

Interactive React + Leaflet application for comparing 12 search algorithms on a directed Dhaka road graph with weighted scenario modifiers (traffic, emergency, VIP movement, road condition, time-of-day, flood zones).

## Highlights

- 12 hand-coded algorithms in JavaScript (no external pathfinding library)
- Web Worker execution for non-blocking UI
- Baseline vs modified run comparison
- Animated visited-node playback
- Strict invariant protection: all modifier multipliers are clamped to >= 1.0
- Namespaced debug logger in every required module

## Project Structure

- [src/App.jsx](src/App.jsx)
- [src/graph/GraphModel.js](src/graph/GraphModel.js)
- [src/modifiers/modifierDefinitions.js](src/modifiers/modifierDefinitions.js)
- [src/workers/searchWorker.js](src/workers/searchWorker.js)
- [src/algorithms](src/algorithms)
- [scripts/extract_graph.py](scripts/extract_graph.py)

## Startup

```bash
# 1. Install Python deps
cd scripts && pip install -r requirements.txt

# 2. Generate graph data (run once, ~2–5 min)
python extract_graph.py
# Watch terminal for [graph-extract] WARNING lines — these indicate missing OSM data.

# 3. Install JS deps
cd .. && npm install

# 4. Start dev server
npm run dev
# Open http://localhost:5173

# 5. Enable debug logging in browser DevTools console:
localStorage.setItem('debug', '*'); location.reload();
# Selective namespaces:
localStorage.setItem('debug', 'algo:astar,algo:ucs,modifiers'); location.reload();
# Silence all:
localStorage.setItem('debug', ''); location.reload();
```

## Notes

- The repository includes a tiny placeholder graph in [public/graph.json](public/graph.json) so the app can run immediately.
- Replace it by running [scripts/extract_graph.py](scripts/extract_graph.py) to produce real Dhaka data.


Add: localStorage.setItem('debug', '*'); location.reload();