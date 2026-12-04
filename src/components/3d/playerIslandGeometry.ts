import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildMascotCourt } from './mascotIslandArchitecture';
import type { IslandDetail } from './mascotIslandDetails';
import { addMascotLandform } from './mascotIslandLandform';
import { mascotIslands } from './mascotIslandPlan';
import { createRoyalBoardKit, type RoyalBoardKit } from './royalBoardKit';
import {
  ISLAND_BOARD_DOCK, ISLAND_BOARD_DOCK_Y, ISLAND_DISTANCE, ISLAND_DOCK, ISLAND_DOCK_Y,
  ISLAND_SURFACE_Y,
} from './playerIslandLayout';

type Point = [number, number, number];
type Surface = 'painted' | 'metal' | 'light' | 'accent';
const gold = '#dba14a';
const gild = '#efba62';
const trim = '#ffe09b';
const ivory = '#ead5ae';
const disc = (top: number, bottom: number, height: number, sides = 32) => new THREE.CylinderGeometry(top, bottom, height, sides);
const torus = (radius: number, tube: number, sides = 24) => new THREE.TorusGeometry(radius, tube, 7, sides);
const bead = (radius: number) => new THREE.SphereGeometry(radius, 8, 5);

/** Shared finishes keep the monument, landscaping, and decoration in four draws per island. */
function islandBatch() {
  const parts: Record<Surface, THREE.BufferGeometry[]> = { painted: [], metal: [], light: [], accent: [] };
  const add = (surface: Surface, source: THREE.BufferGeometry, color?: string, at: Point = [0, 0, 0],
    scale: Point = [1, 1, 1], rotate: Point = [0, 0, 0]) => {
    const mesh = source;
    // Preserve shared vertices on mouldings, toruses and cylinders when batching their finishes.
    if (!mesh.index) mesh.setIndex(Array.from({ length: mesh.getAttribute('position').count }, (_, index) => index));
    mesh.deleteAttribute('uv');
    mesh.scale(...scale).rotateX(rotate[0]).rotateY(rotate[1]).rotateZ(rotate[2]).translate(...at);
    if (color) {
      const tint = new THREE.Color(color);
      const colors = new Float32Array(mesh.getAttribute('position').count * 3);
      for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
      mesh.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
    parts[surface].push(mesh);
  };
  const finish = (surface: Surface) => {
    const geometry = mergeGeometries(parts[surface]);
    parts[surface].forEach(mesh => mesh.dispose());
    return geometry;
  };
  return { add, finish };
}

export type IslandAdd = ReturnType<typeof islandBatch>['add'];

function fleur() {
  return new THREE.Shape().moveTo(0, .53).bezierCurveTo(-.35, .24, -.13, .14, -.065, -.10)
    .bezierCurveTo(-.23, .21, -.56, .17, -.51, -.12).quadraticCurveTo(-.42, -.22, -.37, -.08)
    .quadraticCurveTo(-.18, -.05, -.14, -.24).lineTo(-.23, -.28).lineTo(-.10, -.34)
    .lineTo(0, -.52).lineTo(.10, -.34).lineTo(.23, -.28).lineTo(.14, -.24)
    .quadraticCurveTo(.18, -.05, .37, -.08).quadraticCurveTo(.42, -.22, .51, -.12)
    .bezierCurveTo(.56, .17, .23, .21, .065, -.10).bezierCurveTo(.13, .14, .35, .24, 0, .53).closePath();
}

function relief(shape: THREE.Shape, depth = .014, bevel = .008) {
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel,
    bevelThickness: bevel, bevelSegments: 1, steps: 1, curveSegments: 4 });
}

const courtFinishes = { satin: 'painted', gilt: 'metal', luminous: 'light' } as const;

export function makePlayerIsland(seat: number, sharedKit?: RoyalBoardKit, details: IslandDetail[] = []) {
  const { add, finish } = islandBatch();
  const island = mascotIslands[seat];
  addMascotLandform(add, island);

  const kit = sharedKit ?? createRoyalBoardKit();
  try {
    for (const piece of buildMascotCourt(add, island, details).pieces) {
      const geometry = kit.geometry[piece.shape].clone().applyMatrix4(piece.matrix);
      add(courtFinishes[piece.finish], geometry, piece.color);
    }
  } finally {
    if (!sharedKit) kit.dispose();
  }

  // Keep the original mint pockets inset in the same three masonry medallions.
  for (const [x, z, sx, sz, tint] of [[-1.95, 1.47, .63, .41, '#d2ab90'], [-2.25, -.04, .40, .63, '#b6bcd7'],
    [2.105, 1.17, .56, .46, '#ddc38c']] as const) {
    add('painted', disc(.95, 1, .051, 20), '#dfc6a2', [x, .031, z], [sx, 1, sz]);
    add('painted', disc(.90, .90, .012, 20), tint, [x, .057, z], [sx, 1, sz]);
    add('metal', torus(.938, .027, 22), gild, [x, .064, z], [sx, sz, .70], [Math.PI / 2, 0, 0]);
    add('painted', torus(.704, .012, 22), '#f0e1bb', [x, .064, z], [sx, sz, .36], [Math.PI / 2, 0, 0]);
    add('metal', new THREE.ShapeGeometry(fleur(), 5), '#ffe1a2', [x, .066, z], [.378, .361, 1], [-Math.PI / 2, 0, 0]);
    for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      add('painted', new THREE.OctahedronGeometry(.036), '#fff0cf',
        [x + Math.sin(angle) * sx * .70, .065, z + Math.cos(angle) * sz * .70], [.73, .12, .93], [0, angle, 0]);
    }
  }

  return { painted: finish('painted'), metal: finish('metal'), light: finish('light'), accent: finish('accent') };
}

/** The global anchor positions stay fixed. Only the five interlocking links are instanced. */
export function makeIslandChain() {
  const { add, finish } = islandBatch();
  const boardZ = ISLAND_BOARD_DOCK - ISLAND_DISTANCE;
  const boardY = ISLAND_BOARD_DOCK_Y - ISLAND_SURFACE_Y;
  const islandZ = -ISLAND_DOCK, islandY = ISLAND_DOCK_Y;
  const shield = new THREE.Shape().moveTo(0, .33).lineTo(.279, .207).lineTo(.29, -.054)
    .quadraticCurveTo(.27, -.21, 0, -.316).quadraticCurveTo(-.27, -.21, -.29, -.054).lineTo(-.279, .207).closePath();
  for (const [z, y, face] of [[boardZ, boardY, 1], [islandZ, islandY, -1]]) {
    add('metal', relief(shield, .079, .027), gold, [0, y, z - face * .055], [1.12, 1, 1], [0, face < 0 ? Math.PI : 0, 0]);
    add('metal', disc(.237, .271, .074, 10), '#d59142', [0, y - .018, z + face * .052], undefined, [Math.PI / 2, 0, 0]);
    add('metal', torus(.176, .055, 20), trim, [0, y - .018, z + face * .102], [.96, 1, 1]);
    add('metal', torus(.232, .016, 20), trim, [0, y - .018, z + face * .078]);
    for (const x of [-.248, .248]) add('metal', bead(.038), trim, [x, y + .112, z + face * .085], [1, 1, .57]);
    add('metal', new THREE.OctahedronGeometry(.091), gild, [0, y + .237, z + face * .087], [1, .83, .60]);
    add(face > 0 ? 'metal' : 'accent', new THREE.OctahedronGeometry(.061), face > 0 ? '#eac079' : '#ffffff',
      [0, y + .237, z + face * .114], [.84, .92, .71]);
  }

  const link = new THREE.TorusGeometry(.129, .061, 8, 22).scale(1, 1.65, 1);
  const start = new THREE.Vector3(0, boardY - .018, boardZ + .122);
  const end = new THREE.Vector3(0, islandY - .018, islandZ - .122);
  const forward = new THREE.Vector3(0, 0, 1), localX = new THREE.Vector3(1, 0, 0);
  const linkPlane = new THREE.Quaternion().setFromAxisAngle(localX, Math.PI / 2);
  const matrices = Array.from({ length: 5 }, (_, index) => {
    const t = (index + .5) / 5;
    const point = start.clone().lerp(end, t);
    point.y -= .245 * 4 * t * (1 - t);
    const tangent = end.clone().sub(start);
    tangent.y -= .98 * (1 - 2 * t);
    const frame = new THREE.Quaternion().setFromUnitVectors(forward, tangent.normalize());
    const twist = new THREE.Quaternion().setFromAxisAngle(forward, -.43 + (index % 2) * Math.PI / 2);
    return new THREE.Matrix4().compose(point, frame.multiply(twist).multiply(linkPlane), new THREE.Vector3(1, 1, 1));
  });
  return { mounts: finish('metal'), jewels: finish('accent'), link, matrices };
}
