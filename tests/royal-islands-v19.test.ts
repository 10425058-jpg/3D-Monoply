import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { MeshoptDecoder } from 'meshoptimizer';
import { Box3, Matrix4, Quaternion, Vector3 } from 'three';
import { decodeView, digest, extension, readGlb, sourceDigest } from '../tools/blender/pack_royal_islands.mjs';
import { fantasyWorldFiles, royalIslandBatches } from '../src/components/environment/environmentAssets';
import { ARCHIPELAGO } from '../src/components/environment/archipelagoLayout';
import { FAR_LEFT, FAR_RIGHT, LEFT_ISLAND, LOW_FAR_LEFT, RIGHT_ISLAND, SUNSET_KINGDOM } from '../src/components/environment/sunsetKingdomLayout';

const dir = new URL('../public/assets/models/environment/royal-islands-v19/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('royal-islands-v19-manifest.json', dir), 'utf8'));
const inspection = JSON.parse(readFileSync(new URL('../docs/v19-royal-islands/evidence/geometry.json', import.meta.url), 'utf8'));
const qualities = ['low', 'balanced', 'high'] as const;

test('V19 ships validated source topology and a lossless Meshopt round trip for all 29 models', async () => {
  await MeshoptDecoder.ready;
  assert.equal(manifest.assets.length, 29);
  assert.equal(inspection.valid, true);
  assert.equal(inspection.assets.length, 29);
  assert.equal(manifest.compression, extension);
  const budget = { high: 1_250_000, balanced: 1_000_000, low: 610_000, distant: 260_000 };
  for (const record of manifest.assets) {
    const file = readFileSync(new URL(record.file, dir));
    assert.equal(digest(file), record.sha256, record.file);
    assert.equal(file.length, record.bytes);
    assert(record.bytes < budget[record.tier as keyof typeof budget], record.file);
    const raw = inspection.assets.find((asset: { file: string }) => asset.file === record.file);
    assert.equal(raw.sha256, record.uncompressedSha256);
    assert.equal(raw.bytes, record.uncompressedBytes);
    assert.equal(raw.triangles, record.triangles);
    assert.deepEqual(raw.bounds.min, record.bounds.min);
    assert.deepEqual(raw.bounds.max, record.bounds.max);

    const { doc, binary } = readGlb(file);
    assert.deepEqual(doc.extensionsRequired, [extension]);
    assert.equal(doc.meshes.length, 1);
    assert(doc.meshes[0].primitives.length <= 4);
    assert.equal(doc.images.length, 1);
    assert(!doc.images[0].uri);
    assert(!doc.animations && !doc.cameras && !doc.skins);
    assert.deepEqual(doc.bufferViews.map((_view: unknown, index: number) => digest(decodeView(doc, binary, index))),
      record.decodedViewHashes, record.file);
    const anchors = doc.nodes.filter((node: { mesh?: number }) => node.mesh === undefined);
    const trees = anchors.filter((anchor: { name: string }) => anchor.name.startsWith('sakura_root_'));
    assert(trees.length >= 1 && trees.length <= 3, `${record.file} provides root placements for the shared Sakura model`);
    assert.equal(anchors.length, Object.keys(record.anchors).length);
    for (const anchor of anchors) {
      assert.equal(anchor.extras.role, 'effect-anchor');
      const name = anchor.name.replace(/\.\d+$/, '');
      const position = record.anchors[name];
      assert(position, anchor.name);
      anchor.translation.forEach((value: number, axis: number) => assert(Math.abs(value-position[axis]) < .00001));
      if (anchor.name.startsWith('waterfall_origin_')) {
        assert.equal(anchor.extras.bakedChannel, true);
        assert(anchor.extras.width > 1 && anchor.extras.width < 2);
      }
      if (anchor.name.startsWith('sakura_root_')) {
        assert(anchor.extras.treeScale >= .40 && anchor.extras.treeScale <= .90);
        assert(position[1] >= -.076 && position[1] <= 1.04);
      }
    }
  }
  for (const [path, expected] of Object.entries(manifest.sourceHashes)) {
    assert.equal(sourceDigest(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')), expected, path);
  }
});

test('each quality shares the original island sites and keeps the V19 models clear of gameplay', () => {
  const original = [LEFT_ISLAND, RIGHT_ISLAND, ...Object.values(ARCHIPELAGO).flat(),
    ...Object.entries(SUNSET_KINGDOM).filter(([name]) => name !== 'royal-garden-dressing').flatMap(([,sites]) => sites)];
  const axis = new Vector3(0, 1, 0);
  for (const quality of qualities) {
    const batches = royalIslandBatches(quality);
    const key = (site: unknown) => JSON.stringify(site);
    const far = quality === 'low' ? LOW_FAR_LEFT : quality === 'balanced' ? FAR_LEFT : [...FAR_LEFT, ...FAR_RIGHT];
    assert.deepEqual(batches.flatMap(batch => batch.placements).map(key).sort(), [...original, ...far].map(key).sort());
    assert.equal(batches.filter(batch => !batch.file.endsWith('-distant.glb')).length, 9);
    const files = fantasyWorldFiles(quality);
    assert.equal(new Set(files).size, files.length);
    assert.deepEqual(files.slice(0, -1), batches.map(batch => batch.file));
    assert.match(files.at(-1)!, /^fantasy-airship(?:-balanced|-low)?\.glb$/);

    let waterfallCount = 0;
    const footprints = batches.flatMap(batch => {
      const asset = manifest.assets.find((record: { file: string }) => record.file === batch.file.split('/').at(-1));
      assert(asset, batch.file);
      const radius = Math.hypot(Math.max(...[asset.bounds.min[0], asset.bounds.max[0]].map(Math.abs)),
        Math.max(...[asset.bounds.min[2], asset.bounds.max[2]].map(Math.abs)));
      for (const { variant } of batch.waterfalls ?? []) {
        const anchor = (type: string): number[] => {
          const entry = Object.entries(asset.anchors).find(([name]) => name.startsWith(`waterfall_${type}_${variant}`));
          assert(entry, `${asset.file} waterfall ${type}`);
          return entry[1] as number[];
        };
        const source = anchor('origin'), end = anchor('end');
        assert(source[1] > end[1] && Math.hypot(source[0]-end[0], source[2]-end[2]) > 1.5);
        waterfallCount += batch.placements.length;
      }
      return batch.placements.map(site => {
        assert(Math.hypot(site.position[0],site.position[2])-radius*site.scale > 15, `${batch.id} clears the board column`);
        const matrix = new Matrix4().compose(new Vector3(...site.position), new Quaternion().setFromAxisAngle(axis,site.rotation ?? 0),
          new Vector3().setScalar(site.scale));
        const box = new Box3(new Vector3(...asset.bounds.min),new Vector3(...asset.bounds.max)).applyMatrix4(matrix);
        assert(box.max.y < -6, `${batch.id} stays below the board and mascots`);
        return { box, id: batch.id };
      });
    });
    assert.equal(waterfallCount, 21);
    for (const [index, { box, id }] of footprints.entries()) {
      for (const other of footprints.slice(index+1)) {
        assert(!box.intersectsBox(other.box), `${quality} ${id} intersects ${other.id}`);
      }
    }
  }
});
