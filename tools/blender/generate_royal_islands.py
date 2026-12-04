"""Generate the V19 background-only island composites and their binary receipt."""

import argparse
import hashlib
import json
from pathlib import Path
from random import Random
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import bpy

from core import reset_scene
from export_assets import export_glb
from royal_island_landscape import LANDFORMS, cascade, edge_wall, finishes, ground, stone_watercourse


OUT = HERE.parents[1] / '.v19-raw-assets.local'
SEED = 10425058
TIERS = {'distant': 0, 'low': 1, 'balanced': 2, 'high': 3}
PHASES = ('foundation', 'architecture', 'landscape', 'final')


def author(id, m, tier, stage, rng):
    land = LANDFORMS[id]
    objects = ground(m, land, (16, 20, 32, 40)[tier], rng)
    for span in land.terraces:
        objects += edge_wall(m, land, span, tier)
    if tier and land.outlet:
        variant = 'right' if id == 'eastcourt' else 'left'
        objects += stone_watercourse(m, id, variant, tier, stage >= 2)
    if id == 'aqueduct':
        # The upper run spills through the center arch into the surface basin.
        objects += cascade('right', (0,.66,3.62), (0,-1.02,.11), 1.10, .53)

    if stage >= 1:
        from royal_island_architecture import build_landmark
        objects += build_landmark(id, m, tier, stage)
    if stage >= 2:
        from royal_island_gardens import plant_landmark
        objects += plant_landmark(id, m, land, tier, rng)
    if stage >= 3:
        from royal_island_gardens import bake_contact_tints
        bake_contact_tints(objects, m)
    return objects


def arguments():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out-dir', type=Path, default=OUT)
    parser.add_argument('--tiers', default='high,balanced,low,distant')
    parser.add_argument('--phase', choices=PHASES, default='final')
    return parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])


def main():
    args = arguments()
    assets = []
    stage = PHASES.index(args.phase)
    for detail in dict.fromkeys(args.tiers.split(',')):
        tier = TIERS[detail]
        materials, batches = finishes(256 if tier >= 2 else 128)
        for index, id in enumerate(LANDFORMS):
            if not tier and id not in ('westgate', 'eastcourt'):
                continue
            reset_scene()
            objects = author(id, materials, tier, stage, Random(SEED + index*109))
            for obj in objects:
                if obj.type == 'MESH':
                    if obj.data.validate():
                        raise ValueError(f'{id} {detail}: invalid authored mesh {obj.name}')
                    obj.data.materials[0] = batches[obj.data.materials[0]]
            asset_id = f'royal-island-v19-{id}'
            suffix = '' if detail == 'high' else f'-{detail}'
            # These distant meshes already have purpose-built silhouettes. The
            # older exporter would apply its generic decimator to 'distant'.
            record = export_glb(objects, args.out_dir / f'{asset_id}{suffix}.glb', asset_id,
                                'silhouette' if not tier else detail, SEED,
                                {'landmark': id, 'phase': args.phase, 'detail': detail})
            record['tier'] = detail
            assets.append(record)
            for data in list(bpy.data.meshes):
                if data.users == 0:
                    bpy.data.meshes.remove(data)
    sources = ['generate_royal_islands.py', 'royal_island_landscape.py', 'royal_island_architecture.py',
               'royal_island_gardens.py', 'core.py', 'export_assets.py']
    manifest = {
        'schemaVersion': 1,
        'generator': f'tools/blender/{Path(__file__).name}',
        'phase': args.phase,
        'blenderVersion': bpy.app.version_string,
        'seed': SEED,
        'license': 'MIT',
        'sourceHashes': {f'tools/blender/{name}': hashlib.sha256((HERE / name).read_bytes().replace(b'\r\n', b'\n')).hexdigest()
                         for name in sources if (HERE / name).is_file()},
        'scope': 'V19 scenic islands only',
        'assets': assets,
    }
    (args.out_dir / 'royal-islands-v19-manifest.json').write_text(json.dumps(manifest, indent=2)+'\n', encoding='utf-8')


if __name__ == '__main__':
    main()
