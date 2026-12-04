import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { District } from '../../data/boardData';
import { classicDevelopment } from './propertyDevelopments';
import { createPropertyDevelopmentKit } from './propertyDevelopmentKit';

export function createClassicDevelopmentGeometry() {
  const kit = createPropertyDevelopmentKit();
  const models = new Map<string, { body: THREE.BufferGeometry; heraldry: THREE.BufferGeometry }>();

  return {
    get(district: District, kind: 'cottage' | 'hotel') {
      const key = `${district}-${kind}`;
      const cached = models.get(key);
      if (cached) return cached;

      const body: THREE.BufferGeometry[] = [];
      const heraldry: THREE.BufferGeometry[] = [];
      const pigment = new THREE.Color();
      for (const { shape, color, matrix } of classicDevelopment(district, kind).pieces) {
        const source = kit.geometry[shape];
        const part = source.index ? source.toNonIndexed() : source.clone();
        part.deleteAttribute('uv');
        part.applyMatrix4(matrix);
        if (color === null) heraldry.push(part);
        else {
          pigment.set(color);
          const vertexColors = new Float32Array(part.getAttribute('position').count * 3);
          for (let vertex = 0; vertex < vertexColors.length; vertex += 3) pigment.toArray(vertexColors, vertex);
          part.setAttribute('color', new THREE.BufferAttribute(vertexColors, 3));
          body.push(part);
        }
      }
      const model = { body: mergeGeometries(body)!, heraldry: mergeGeometries(heraldry)! };
      models.set(key, model);
      return model;
    },
    dispose() {
      for (const model of models.values()) {
        model.body.dispose();
        model.heraldry.dispose();
      }
      kit.dispose();
    },
  };
}
