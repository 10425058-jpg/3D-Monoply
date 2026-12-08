import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BoxGeometry, MeshBasicMaterial, Texture } from 'three';
import {
  rememberSharedGpuMaterial, rememberSharedGpuResource, retainGameRendererResources,
} from '../src/components/environment/cachedGpuResources';

test('cached GPU bindings survive overlapping canvases and release after the final exit', async () => {
  const releaseSolo = retainGameRendererResources();
  const releaseOnline = retainGameRendererResources();
  const geometry = new BoxGeometry();
  const texels = { width: 1, height: 1 };
  const texture = new Texture(texels);
  const material = new MeshBasicMaterial({ map: texture });
  const position = geometry.getAttribute('position');
  const disposals: string[] = [];
  geometry.addEventListener('dispose', () => disposals.push('geometry'));
  material.addEventListener('dispose', () => disposals.push('material'));
  texture.addEventListener('dispose', () => disposals.push('texture'));
  rememberSharedGpuResource(geometry);
  rememberSharedGpuMaterial(material);
  rememberSharedGpuMaterial(material);

  releaseSolo();
  await Promise.resolve();
  assert.deepEqual(disposals, []);
  releaseOnline();
  // The replacement can mount in the same React commit.
  const releaseReplacement = retainGameRendererResources();
  await Promise.resolve();
  assert.deepEqual(disposals, []);
  releaseReplacement();
  await Promise.resolve();
  assert.deepEqual(disposals, ['geometry', 'material', 'texture']);
  assert.strictEqual(geometry.getAttribute('position'), position);
  assert.strictEqual(texture.image, texels);
});
