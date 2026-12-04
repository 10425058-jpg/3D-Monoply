import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ISLAND_BOARD_DOCK, ISLAND_BOARD_DOCK_Y, ISLAND_DISTANCE, ISLAND_RADIUS } from '../src/components/3d/playerIslandLayout';
import { createFoundationBedrock, createFoundationMasonry } from '../src/components/3d/royalFoundationGeometry';
import {
  basinLip, cascades, keelFloor, lowerTerrace, terraceGardens, terraceRim, upperTerrace,
} from '../src/components/3d/royalFoundationPlan';
import { createFoundationWater, foundationFalls } from '../src/components/3d/royalFoundationWater';
import { fantasyWorldFiles } from '../src/components/environment/environmentAssets';

test('the historic crown base is absent from every live scenery and preload tier', () => {
  for (const tier of ['low', 'balanced', 'high'] as const) {
    const files = fantasyWorldFiles(tier);
    assert.ok(files.every(file => !file.startsWith('crown-foundation')));
    assert.ok(files.some(file => file.startsWith('royal-islands-v19/royal-island-v19-westgate')));
    assert.ok(files.some(file => file.startsWith('royal-islands-v19/royal-island-v19-eastcourt')));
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
    assert.ok(Math.abs(rock.boundingBox!.min.y - keelFloor) < .02);
    assert.ok(rock.boundingBox!.max.x < 14.55);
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

test('both terraces support their basins and gardens and leave clearance at the player islands', () => {
  const { masonry, gilding } = createFoundationMasonry();
  const mesh = new THREE.Mesh(masonry);
  try {
    const deck = (x: number, y: number, z: number) => {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, y + .007, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(mesh)[0];
      assert.ok(hit && Math.abs(hit.point.y - y) < .026, `Expected a terrace under (${x}, ${y}, ${z})`);
    };
    for (const { x, z, terrace, width } of terraceGardens) {
      for (const across of [-.72, 0, .72]) deck(x + width * across, terrace.y, z);
    }
    for (const { upper, lower } of cascades) for (const basin of [upper, lower]) {
      const terrace = basin === upper ? upperTerrace : lowerTerrace;
      for (let step = 0; step < 20; step++) {
        const angle = step * Math.PI / 10;
        deck(basin.x + Math.cos(angle) * basin.width * .93, terrace.y, basin.z + Math.sin(angle) * basin.depth * .93);
      }
    }
    for (const terrace of [upperTerrace, lowerTerrace]) {
      for (let x = -10; x <= 10; x += .25) {
        assert.ok(Math.hypot(x, ISLAND_DISTANCE - terraceRim(terrace, x)) > ISLAND_RADIUS + .35);
      }
    }
    masonry.computeBoundingBox();
    assert.ok(masonry.boundingBox!.max.y < 0, 'The masonry stays below every playable tile');
  } finally {
    mesh.material.dispose();
    masonry.dispose();
    gilding.dispose();
  }
});

test('the paired aqueducts share a basin and every waterfall meets the intended bank or landing', () => {
  assert.equal(foundationFalls.filter(fall => fall.landing === cascades[0].upper).length, 2);
  for (const { source, landing, path } of foundationFalls) {
    if (source) {
      const [x, y, z] = path[2];
      assert.equal(x, source.x);
      const bank = terraceRim(landing ? upperTerrace : lowerTerrace, source.x);
      assert.ok(path[0][2] < basinLip(source));
      assert.ok(y > source.y && z > Math.max(basinLip(source), bank));
    }
    const [endX, endY, endZ, , alpha] = path[path.length - 1];
    if (landing) {
      assert.ok(Math.abs(endY - landing.y) < .018);
      assert.ok(((endX - landing.x) / landing.width) ** 2 + ((endZ - landing.z) / landing.depth) ** 2 < .96);
    } else {
      assert.ok(endY < -7.5);
      assert.equal(alpha, 0);
    }
  }

  const water = createFoundationWater();
  try {
    water.computeBoundingBox();
    const { min, max } = water.boundingBox!;
    assert.ok(Math.abs(min.x + max.x) < .00001 && Math.abs(min.z + max.z) < .00001);
    assert.ok(Math.abs(max.x - max.z) < .00001 && max.x < 16);
    assert.ok(water.getIndex()!.count / 3 < 8500);
  } finally { water.dispose(); }
});
