import { BufferAttribute, BufferGeometry } from 'three';
import { mergeAttributes } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Small authored primitives only. Compare every Float32 bit, including UV seams and split normals.
 * Keep triangle order and material-group offsets unchanged. Operates before the first upload. */
export function indexSculpturePrimitive(geometry: BufferGeometry) {
  if (geometry.index) return;
  const count = geometry.getAttribute('position').count;
  const attributes = Object.entries(geometry.attributes);
  const words = attributes.map(([, a]) => {
    if (!(a instanceof BufferAttribute) || !(a.array instanceof Float32Array)) throw Error('Expected a Float32 sculpture attribute');
    return new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length);
  });
  const keys = new Map<string, number>(), first: number[] = [], indices: number[] = [];
  for (let v = 0; v < count; v++) {
    let key = '';
    attributes.forEach(([, a], k) => {
      for (let c = 0; c < a.itemSize; c++) key += words[k][v * a.itemSize + c] + ',';
    });
    let slot = keys.get(key);
    if (slot === undefined) { slot = first.length; keys.set(key, slot); first.push(v); }
    indices.push(slot);
  }
  const stride = attributes.reduce((n, [, a]) => n + a.itemSize * 4, 0);
  if ((count - first.length) * stride <= count * (first.length < 65536 ? 2 : 4)) return;
  attributes.forEach(([name, a], k) => {
    const data = new Uint32Array(first.length * a.itemSize);
    first.forEach((v, slot) => data.set(words[k].subarray(v * a.itemSize, (v + 1) * a.itemSize), slot * a.itemSize));
    geometry.setAttribute(name, new BufferAttribute(new Float32Array(data.buffer), a.itemSize, a.normalized));
  });
  geometry.setIndex(indices);
}

/** Private single-material parts with matching attribute layouts. A single typed index allocation
 * handles mixed indexed and triangle-list sources without expanding shared vertices. */
export function mergeSculptureParts(parts: readonly BufferGeometry[]) {
  const merged = new BufferGeometry();
  if (!parts.length) throw Error('Empty sculpture batch');
  let vertices = 0, count = 0;
  for (const g of parts) {
    const n = g.getAttribute('position').count;
    vertices += n;
    count += g.index?.count ?? n;
  }
  const index = vertices <= 65535 ? new Uint16Array(count) : new Uint32Array(count);
  let offset = 0, cursor = 0;
  for (const g of parts) {
    const n = g.getAttribute('position').count;
    if (g.index) {
      const source = g.index.array;
      for (let i = 0; i < source.length; i++) index[cursor++] = offset + source[i];
    } else {
      for (let i = 0; i < n; i++) index[cursor++] = offset + i;
    }
    offset += n;
  }
  for (const key of Object.keys(parts[0].attributes)) {
    merged.setAttribute(key, mergeAttributes(parts.map(g => g.getAttribute(key) as BufferAttribute)));
  }
  merged.setIndex(new BufferAttribute(index, 1));
  return merged;
}
