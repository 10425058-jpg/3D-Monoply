import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ISLAND_BOARD_DOCK, ISLAND_BOARD_DOCK_Y } from '../src/components/3d/playerIslandLayout';
import { basinWater, createFoundationBedrock, createFoundationMasonry } from '../src/components/3d/royalFoundationGeometry';
import { aqueductFlow, createFoundationWater, overflowFlow } from '../src/components/3d/royalFoundationWater';
import { fantasyWorldFiles } from '../src/components/environment/environmentAssets';

test('the historic crown base is absent from every live scenery and preload tier', () => {
  for (const tier of ['low', 'balanced', 'high'] as const) {
    const files = fantasyWorldFiles(tier);
    assert.ok(files.every(file => !file.startsWith('crown-foundation')));
    assert.ok(files.some(file => file.startsWith('royal-island-left-final-v1')));
    assert.ok(files.some(file => file.startsWith('royal-island-right-final-v1')));
  }
});

test('the foundation bedrock is one closed surface with outward-facing triangles', () => {
  const rock = createFoundationBedrock();
  try {
    const position = rock.getAttribute('position');
    const index = rock.getIndex()!;
    const vertex = new THREE.Vector3();
    // The caps duplicate their rim vertices for clean normals. Test the welded perimeter.
    const key = (i: number) => vertex.fromBufferAttribute(position, i).toArray().map(value => value.toFixed(5)).join(',');
    const edges = new Map<string, { count: number; winding: number }>();
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), area = new THREE.Vector3();
    let volume = 0;
    for (let triangle = 0; triangle < index.count; triangle += 3) {
      const vertices = [index.getX(triangle), index.getX(triangle + 1), index.getX(triangle + 2)];
      a.fromBufferAttribute(position, vertices[0]);
      b.fromBufferAttribute(position, vertices[1]);
      c.fromBufferAttribute(position, vertices[2]);
      volume += a.dot(area.crossVectors(b, c)) / 6;
      assert.ok(area.crossVectors(b.sub(a), c.sub(a)).lengthSq() > 1e-8, 'Degenerate rock triangle');
      for (let edge = 0; edge < 3; edge++) {
        const from = key(vertices[edge]), to = key(vertices[(edge + 1) % 3]);
        const id = [from, to].sort().join('|');
        const entry = edges.get(id) ?? { count: 0, winding: 0 };
        entry.count++;
        entry.winding += from < to ? 1 : -1;
        edges.set(id, entry);
      }
    }
    assert.ok(volume > 0);
    assert.ok([...edges.values()].every(({ count, winding }) => count === 2 && winding === 0));
    rock.computeBoundingBox();
    assert.ok(rock.boundingBox!.min.y >= -5.22);
    assert.ok(rock.boundingBox!.max.x < 11.74);
  } finally {
    rock.dispose();
  }
});

test('the remodeled dock meets every unchanged player-island chain plate', () => {
  const { masonry, gilding } = createFoundationMasonry();
  try {
    const mesh = new THREE.Mesh(masonry);
    const height = ISLAND_BOARD_DOCK_Y;
    for (const [x, z] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const direction = new THREE.Vector3(x, 0, z);
      const plate = direction.clone().multiplyScalar(ISLAND_BOARD_DOCK + 1);
      plate.y = height;
      const ray = new THREE.Raycaster(plate, direction.negate());
      const hit = ray.intersectObject(mesh)[0];
      assert.ok(hit && hit.distance > .75 && hit.distance < 1.30, 'The chain plate has a backing face at its original anchor');
    }
    mesh.material.dispose();
  } finally {
    masonry.dispose();
    gilding.dispose();
  }
});

test('the upper water lands in the basin and overflow comes from its rim on all four sides', () => {
  const [landingY, landingZ] = aqueductFlow[aqueductFlow.length - 1];
  assert.ok(landingY < basinWater.y + .061);
  assert.ok(landingZ > basinWater.center && landingZ < basinWater.rim);
  const [exitY, exitZ] = overflowFlow[2];
  assert.ok(Math.abs(exitY - basinWater.y) < .09 && Math.abs(exitZ - basinWater.rim) < .09);
  const [bottomY, , , opacity] = overflowFlow[overflowFlow.length - 1];
  assert.ok(bottomY < -4.3);
  assert.equal(opacity, 0);

  const water = createFoundationWater();
  try {
    water.computeBoundingBox();
    const { min, max } = water.boundingBox!;
    assert.ok(Math.abs(min.x + max.x) < .00001 && Math.abs(min.z + max.z) < .00001);
    assert.ok(Math.abs(max.x - max.z) < .00001 && max.x < 13.3);
    assert.ok(water.getIndex()!.count / 3 < 3200);
  } finally { water.dispose(); }
});
