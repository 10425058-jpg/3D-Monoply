// Pack V19 GLBs with the same Meshopt codec already bundled by the game.
// The original atlas and every decoded accessor byte survive the round trip.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

export const extension = 'EXT_meshopt_compression';
export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export const sourceDigest = source => digest(source.replace(/\r\n/g, '\n'));
const manifestFile = 'royal-islands-v19-manifest.json';
const align4 = size => Math.ceil(size / 4) * 4;

export function readGlb(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const jsonEnd = 20 + bytes.readUInt32LE(12);
  assert.equal(bytes.toString('ascii', 16, 20), 'JSON');
  assert.equal(bytes.toString('ascii', jsonEnd + 4, jsonEnd + 8), 'BIN\0');
  assert.equal(jsonEnd + 8 + bytes.readUInt32LE(jsonEnd), bytes.length);
  return { doc: JSON.parse(bytes.toString('utf8', 20, jsonEnd)), binary: bytes.subarray(jsonEnd + 8) };
}

function glb(doc, binary) {
  const json = Buffer.from(JSON.stringify(doc));
  const prefix = Buffer.alloc(20 + align4(json.length) + 8, 0x20);
  prefix.write('glTF');
  prefix.writeUInt32LE(2, 4);
  prefix.writeUInt32LE(prefix.length + binary.length, 8);
  prefix.writeUInt32LE(align4(json.length), 12);
  prefix.write('JSON', 16);
  json.copy(prefix, 20);
  prefix.writeUInt32LE(binary.length, prefix.length - 8);
  prefix.write('BIN\0', prefix.length - 4);
  return Buffer.concat([prefix, binary]);
}

export function decodeView(doc, binary, index) {
  const view = doc.bufferViews[index];
  const spec = view.extensions?.[extension];
  if (!spec) {
    assert.equal(view.buffer, 0);
    return binary.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength);
  }
  assert.equal(spec.buffer, 0);
  assert.equal(spec.count * spec.byteStride, view.byteLength);
  assert(spec.byteOffset + spec.byteLength <= binary.length);
  const target = Buffer.alloc(view.byteLength);
  MeshoptDecoder.decodeGltfBuffer(target, spec.count, spec.byteStride,
    binary.subarray(spec.byteOffset, spec.byteOffset + spec.byteLength), spec.mode, spec.filter);
  return target;
}

function pack(bytes) {
  const { doc, binary } = readGlb(bytes);
  assert.equal(doc.buffers.length, 1);
  assert(!doc.extensionsRequired?.length);
  const byView = new Map(doc.accessors.map(accessor => [accessor.bufferView, accessor]));
  assert.equal(byView.size, doc.accessors.length, 'Blender exports one tightly packed view per accessor');
  const chunks = [], decodedHashes = [];
  let storedBytes = 0;
  let fallbackBytes = 0;
  for (const [i, view] of doc.bufferViews.entries()) {
    const original = decodeView(doc, binary, i);
    const accessor = byView.get(i);
    let stored = original;
    view.byteOffset = storedBytes;
    if (accessor) {
      const stride = view.byteLength / accessor.count;
      assert(Number.isInteger(stride) && !accessor.sparse && !accessor.byteOffset);
      // INDICES preserves the original sequence, including triangle start
      // vertices. TRIANGLES may rotate indices while preserving the geometry.
      const mode = view.target === 34963 ? 'INDICES' : 'ATTRIBUTES';
      stored = MeshoptEncoder.encodeGltfBuffer(original, accessor.count, stride, mode);
      view.byteOffset = fallbackBytes;
      view.buffer = 1;
      view.extensions = { [extension]: { buffer: 0, byteOffset: storedBytes, byteLength: stored.length,
        byteStride: stride, count: accessor.count, mode } };
      fallbackBytes += align4(view.byteLength);
    }
    chunks.push(stored, Buffer.alloc(align4(stored.length) - stored.length));
    storedBytes += align4(stored.length);
    decodedHashes.push(digest(original));
  }
  const packed = Buffer.concat(chunks, storedBytes);
  doc.buffers = [{ byteLength: storedBytes }, { byteLength: fallbackBytes, extensions: { [extension]: { fallback: true } } }];
  doc.extensionsUsed = [...(doc.extensionsUsed ?? []), extension];
  doc.extensionsRequired = [extension];
  for (const [i, hash] of decodedHashes.entries()) assert.equal(digest(decodeView(doc, packed, i)), hash);
  return { bytes: glb(doc, packed), decodedHashes };
}

async function main(source, target) {
  assert(source && target && resolve(source) !== resolve(target), 'Provide distinct source and target asset directories');
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
  const manifest = JSON.parse(await readFile(join(source, manifestFile), 'utf8'));
  assert.equal(manifest.phase, 'final');
  assert.equal(manifest.assets.length, 29);
  await mkdir(target, { recursive: true });
  for (const record of manifest.assets) {
    assert.match(record.file, /^royal-island-v19-[a-z-]+\.glb$/);
    const raw = await readFile(join(source, record.file));
    assert.equal(digest(raw), record.sha256, record.file);
    const packed = pack(raw);
    assert(packed.bytes.length < raw.length);
    record.uncompressedBytes = raw.length;
    record.uncompressedSha256 = record.sha256;
    record.bytes = packed.bytes.length;
    record.sha256 = digest(packed.bytes);
    record.decodedViewHashes = packed.decodedHashes;
    await writeFile(join(target, record.file), packed.bytes);
    console.log(`${record.file} ${raw.length} -> ${record.bytes} bytes`);
  }
  manifest.compression = extension;
  manifest.sourceHashes['tools/blender/pack_royal_islands.mjs'] = sourceDigest(await readFile(new URL(import.meta.url), 'utf8'));
  await writeFile(join(target, manifestFile), JSON.stringify(manifest, null, 2) + '\n');
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  await main(...process.argv.slice(2));
}
