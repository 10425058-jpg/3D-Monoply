import * as THREE from 'three';
import { releaseInstanceBuffers } from '../environment/instanceResources';
import { ISLAND_SCALE, islandPosition, PLAYER_ISLANDS } from './playerIslandLayout';

export type IslandVector = [number, number, number];
export type IslandDetail = {
  kind: 'column' | 'baluster' | 'leaf' | 'bloom';
  position: IslandVector;
  size: IslandVector;
  rotation: IslandVector;
  color: string;
};

function flute() {
  const shape = [.417, .476, .415, .352, .367, .468, .461];
  const lathe = new THREE.LatheGeometry(shape.map((radius, row) =>
    new THREE.Vector2(radius, [-.5, -.439, -.407, -.249, .381, .436, .5][row])), 24);
  const position = lathe.getAttribute('position');
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index), z = position.getZ(index);
    const angle = Math.atan2(x, z);
    const profile = 1 - .086 * (1 - Math.cos(angle * 8)) * Math.sin(Math.PI * (position.getY(index) + .5));
    position.setXYZ(index, x * profile, position.getY(index), z * profile);
  }
  lathe.computeVertexNormals();
  return lathe;
}

function baluster() {
  return new THREE.LatheGeometry([
    [.49, -.5], [.49, -.384], [.33, -.357], [.25, -.292], [.275, -.229],
    [.41, -.091], [.38, .021], [.229, .186], [.209, .303], [.39, .375], [.42, .5],
  ].map(([r, y]) => new THREE.Vector2(r, y)), 7);
}

function leaf() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([
    0, -.50, 0, -.34, -.27, .11, -.50, .06, .12, -.27, .32, .20,
    .08, .50, .26, .33, .24, .09, .51, -.035, .06, .28, -.31, .02, 0, -.004, .276,
  ], 3));
  geometry.setIndex(Array.from({ length: 8 }, (_, side) => [8, side, (side + 1) % 8]).flat());
  geometry.computeVertexNormals();
  return geometry;
}

function bloom() {
  const positions: number[] = [], indices: number[] = [];
  const sides = 7;
  const lobe = (angle: number, center: number, span: number, length: number, peak: number) => {
    const start = positions.length / 3;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    positions.push(sin * center, peak, cos * center);
    for (let edge = 0; edge < sides; edge++) {
      const phase = edge / sides * 2 * Math.PI;
      const x = Math.cos(phase) * span, z = center + Math.sin(phase) * length;
      positions.push(x * cos + z * sin, .106 + .055 * Math.sin(phase), z * cos - x * sin);
      indices.push(start, start + 1 + (edge + 1) % sides, start + 1 + edge);
    }
  };
  for (let petal = 0; petal < 5; petal++) lobe(petal * Math.PI * .4, .265, .234, .285, .224);
  lobe(0, 0, .158, .158, .284);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function makeMascotDetailMeshes(details: readonly IslandDetail[][]) {
  const forms = { column: flute(), baluster: baluster(), leaf: leaf(), bloom: bloom() };
  const material = new THREE.MeshStandardMaterial({ roughness: .73, side: THREE.DoubleSide });
  const transform = new THREE.Object3D(), tint = new THREE.Color();
  const matrices = PLAYER_ISLANDS.map(site =>
    new THREE.Matrix4().makeScale(ISLAND_SCALE, 1, ISLAND_SCALE).setPosition(...islandPosition(site)));
  const meshes = (Object.keys(forms) as IslandDetail['kind'][]).map(kind => {
    const count = details.flat().filter(part => part.kind === kind).length;
    const mesh = new THREE.InstancedMesh(forms[kind], material, count);
    mesh.name = 'mascot-island-' + kind + '-instances';
    mesh.raycast = () => {};
    let index = 0;
    details.forEach((items, seat) => {
      for (const part of items) {
        if (part.kind !== kind) continue;
        transform.position.fromArray(part.position);
        transform.scale.fromArray(part.size);
        transform.rotation.set(...part.rotation);
        transform.updateMatrix();
        mesh.setMatrixAt(index, transform.matrix.premultiply(matrices[seat]));
        mesh.setColorAt(index, tint.set(part.color));
        index++;
      }
    });
    mesh.computeBoundingSphere();
    return mesh;
  });
  return {
    meshes,
    dispose() {
      for (const mesh of meshes) {
        releaseInstanceBuffers(mesh);
        mesh.geometry.dispose();
      }
      material.dispose();
    },
  };
}
