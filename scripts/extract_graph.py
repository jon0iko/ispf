import json
import logging
import math
import hashlib
import pickle
from pathlib import Path

import networkx as nx
import osmnx as ox

logging.basicConfig(level=logging.DEBUG, format='[graph-extract] %(levelname)s: %(message)s')
logger = logging.getLogger('graph-extract')

TARGET_MIN = 1000
TARGET_MAX = 1500
FALLBACK_LENGTH = 50.0
CACHE_DIR = Path(__file__).resolve().parent / 'cache'

LANDMARK_POINTS = [
    ('Shahbag', 23.7388, 90.3959),
    ('Gulshan 1 Circle', 23.7809, 90.4168),
    ('Mirpur 10 Circle', 23.8067, 90.3686),
    ('Motijheel', 23.7270, 90.4175),
    ('Uttara Sector 3', 23.8740, 90.3961),
    ('Farmgate', 23.7577, 90.3903),
    ('Banani', 23.7936, 90.4066),
    ('Dhanmondi 27', 23.7482, 90.3659),
    ('Mohakhali', 23.7780, 90.3979),
    ('Sadarghat', 23.7096, 90.4074),
    ('Jatrabari', 23.7101, 90.4342),
    ('Badda', 23.7805, 90.4254),
    ('Rampura', 23.7560, 90.4272),
    ('Wari', 23.7182, 90.4217),
    ('Demra', 23.7093, 90.4712),
    ('Airport', 23.8434, 90.3978),
    ('Kuril', 23.8218, 90.4233),
    ('Uttara House Building', 23.8748, 90.3985),
    ('Khilgaon', 23.7496, 90.4248),
    ('Tejgaon', 23.7638, 90.3916),
    ('Panthapath', 23.7514, 90.3853),
    ('Science Lab', 23.7395, 90.3793),
    ('Gabtoli', 23.7830, 90.3430),
    ('Azimpur', 23.7277, 90.3840),
    ('Bashundhara Gate', 23.8159, 90.4238)
]


def _get_cache_path(key):
    """Get cache file path for a given key."""
    hash_name = hashlib.sha256(key.encode()).hexdigest()
    return CACHE_DIR / f"{hash_name}.pkl"


def _load_from_cache(key):
    """Load graph from cache if available."""
    cache_path = _get_cache_path(key)
    if cache_path.exists():
        try:
            logger.info(f"Loading from cache: {key}")
            with open(cache_path, 'rb') as f:
                return pickle.load(f)
        except Exception as e:
            logger.warning(f"Failed to load from cache: {e}")
    return None


def _save_to_cache(key, g):
    """Save graph to cache."""
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cache_path = _get_cache_path(key)
    try:
        logger.info(f"Saving to cache: {key}")
        with open(cache_path, 'wb') as f:
            pickle.dump(g, f)
    except Exception as e:
        logger.warning(f"Failed to save to cache: {e}")


def _largest_strong_component(g):
    try:
        return ox.utils_graph.get_largest_component(g, strongly=True)
    except Exception:
        scc = max(nx.strongly_connected_components(g), key=len)
        return g.subgraph(scc).copy()


def _assign_base_weights(g):
    for u, v, key, data in g.edges(keys=True, data=True):
        if 'length' not in data:
            logger.warning(f"Edge {u}→{v} has no 'length' attribute, using fallback 50.0m")
        data['base_weight'] = float(data.get('length', FALLBACK_LENGTH))


def _validate_weights(g):
    for u, v, key, data in g.edges(keys=True, data=True):
        assert data['base_weight'] > 0, (
            f"Non-positive base_weight on edge {u}→{v}: {data['base_weight']}"
        )
    logger.info('All edge weight validations passed.')


def _export_graph_json(g, output_path):
    nodes_out = []
    for node_id, data in g.nodes(data=True):
        osmid = data.get('osmid', node_id)
        if isinstance(osmid, (list, tuple)):
            osmid = osmid[0]
        node_name = data.get('name')
        nodes_out.append(
            {
                'id': str(node_id),
                'lat': float(data['y']),
                'lon': float(data['x']),
                'label': str(node_name) if node_name is not None else None,
            }
        )

    edges_out = []
    for u, v, key, data in g.edges(keys=True, data=True):
        edges_out.append(
            {
                'from': str(u),
                'to': str(v),
                'base_weight': float(data['base_weight']),
            }
        )

    output = {'nodes': nodes_out, 'edges': edges_out}
    output_path.write_text(json.dumps(output, ensure_ascii=True, indent=2), encoding='utf-8')
    logger.info(f"Exported {len(nodes_out)} nodes and {len(edges_out)} edges to graph.json")
    return nodes_out


def _nearest_node_id(g, lat, lon):
    node_id = ox.distance.nearest_nodes(g, X=lon, Y=lat)
    return str(node_id)


def _export_landmarks_json(g, output_path):
    landmarks_out = []
    for name, lat, lon in LANDMARK_POINTS:
        try:
            node_id = _nearest_node_id(g, lat, lon)
            landmarks_out.append({'name': name, 'node_id': node_id})
        except Exception as e:
            logger.warning(f"Could not map landmark {name} to graph: {e}")

    output_path.write_text(json.dumps(landmarks_out, ensure_ascii=True, indent=2), encoding='utf-8')
    logger.info(f"Exported {len(landmarks_out)} landmarks to landmarks.json")


def main():
    root = Path(__file__).resolve().parents[1]
    public_dir = root / 'public'
    public_dir.mkdir(parents=True, exist_ok=True)

    cache_key = "dhaka_core_graph_v2"
    g = _load_from_cache(cache_key)

    if g is None:
        logger.info('Downloading Dhaka core graph from OSM...')
        
        # 1. Query outward from a central point rather than downloading the whole district.
        # Coordinates for Home
        center_point = (23.822928251614552, 90.37233620398445)

        try:
            # 2. A 3000m radius natively yields ~1,500-2,000 nodes after simplification.
            # Using the default 'drive' network ensures the graph stays strongly connected.
            g = ox.graph_from_point(
                center_point,
                dist=3000,
                network_type='drive',
                simplify=False
            )
            _save_to_cache(cache_key, g)
        except Exception as e:
            logger.error(f"Download failed: {e}", exc_info=True)
            return

    logger.info(f"Raw graph: {len(g.nodes)} nodes, {len(g.edges)} edges")

    # 3. Simplify and extract the largest connected component
    g = ox.simplify_graph(g)
    g = ox.project_graph(g, to_crs='EPSG:4326')
    g = _largest_strong_component(g)

    logger.info(f"After SCC: {len(g.nodes)} nodes, {len(g.edges)} edges")

    # 4. If the graph is still slightly too large, trim it safely by dropping 
    # the nodes furthest from the center point, which preserves the core connectivity.
    if len(g.nodes) > TARGET_MAX:
        logger.info("Graph larger than target, trimming outer edges...")
        
        # Calculate distances from the center point for all nodes
        center_node = ox.distance.nearest_nodes(g, X=90.3903, Y=23.7577)
        distances = nx.single_source_shortest_path_length(g, center_node)
        
        # Sort nodes by distance (hops) from the center and keep the closest TARGET_MAX nodes
        sorted_nodes = sorted(distances.items(), key=lambda x: x[1])
        kept_nodes = [node for node, dist in sorted_nodes[:TARGET_MAX]]
        
        g = g.subgraph(kept_nodes).copy()
        g = _largest_strong_component(g) # Ensure it stays connected after trimming
        logger.info(f"After trimming: {len(g.nodes)} nodes")

    # 5. Apply weights and export
    _assign_base_weights(g)
    _validate_weights(g)

    _export_graph_json(g, public_dir / 'graph.json')
    _export_landmarks_json(g, public_dir / 'landmarks.json')


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        logger.error(f'Fatal error: {exc}', exc_info=True)
        raise