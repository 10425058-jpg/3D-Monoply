import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { indexSculpturePrimitive, mergeSculptureParts } from '../src/components/3d/sculptureGeometry';

function triangle() {
  const mesh = new BufferGeometry();
  // Shared positions with a split normal, UV seam, and near-coincident point.
  mesh.setAttribute('position', new Float32BufferAttribute([
    0, 0, 0, 1, 0, 0, 0, 1, 0,
    0, 0, 0, 1, 0, 0, 0, 1, 0,
    0, 0, 0, 1, 0, 0, 0, 1, 0,
    0.00000001, 0, 0, 1, 0, 0, 0, 1, 0,
  ], 3));
  mesh.setAttribute('normal', new Float32BufferAttribute([
    0, 0, 1, 0, 0, 1, 0, 0, 1,
    0, 0, 1, 0, 0, 1, 0, 0, 1,
    0, 1, 0, 0, 0, 1, 0, 0, 1,
    0, 0, 1, 0, 0, 1, 0, 0, 1,
  ], 3));
  mesh.setAttribute('uv', new Float32BufferAttribute([
    0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 1,
  ], 2));
  return mesh;
}

test('exact indexing keeps the order and bytes of every position, split normal, and UV', () => {
  const source = triangle();
  source.addGroup(0, 3, 0);
  source.addGroup(3, 9, 1);
  const optimized = source.clone();
  indexSculpturePrimitive(optimized);
  assert.equal(optimized.getAttribute('position').count, 6);
  assert.deepEqual(optimized.groups, source.groups);
  const expanded = optimized.toNonIndexed();
  for (const key of Object.keys(source.attributes)) {
    assert.deepEqual(expanded.getAttribute(key).array, source.getAttribute(key).array, key);
  }
});

test('merged indexed and non-indexed sculpture parts keep the original draw stream', () => {
  const left = triangle();
  const right = triangle().translate(4, 0, 0);
  const indexed = left.clone();
  indexSculpturePrimitive(indexed);
  const merged = mergeSculptureParts([indexed, right]);
  assert.equal(merged.index?.count, 24);
  const expanded = merged.toNonIndexed();
  for (const key of Object.keys(left.attributes)) {
    assert.deepEqual(Array.from(expanded.getAttribute(key).array),
      [...left.getAttribute(key).array, ...right.getAttribute(key).array], key);
  }
});
