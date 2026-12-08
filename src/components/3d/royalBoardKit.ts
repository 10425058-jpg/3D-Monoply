import * as THREE from 'three';
import { indexSculpturePrimitive } from './sculptureGeometry';
import { finishReflectiveSurface } from '../environment/royalSurfaceFinish';

type Vector = [number, number, number];
export type BoardShape = 'box' | 'plinth' | 'column' | 'spire' | 'dome' | 'roof' |
  'pagoda' | 'arch' | 'door' | 'banner' | 'round' | 'bead' | 'leaf' | 'gem' | 'ring';
type Finish = 'satin' | 'gilt' | 'luminous';
export type BoardPiece = { shape: BoardShape; finish: Finish; color: string; matrix: THREE.Matrix4 };

export const royalStone = {
  ivory: '#fff0d6',
  limestone: '#e5cba9',
  shade: '#bc967c',
  marble: '#f7e8d6',
  brass: '#d49a42',
  gold: '#f4c373',
  glint: '#fff0a1',
  sapphire: '#244bb1',
  lapis: '#356bc8',
  wood: '#8e5438',
  glass: '#466c91',
  lamp: '#ffdf87',
  water: '#35b7df',
  foam: '#b9edff',
  moss: '#708847',
  leaf: '#537c42',
  bud: '#e991bb',
  petal: '#ffc1dc',
} as const;

function relief(outline: THREE.Shape) {
  return new THREE.ExtrudeGeometry(outline, { depth: 1, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -.5);
}

function profile(points: readonly [number, number][]) {
  const outline = new THREE.Shape();
  points.forEach(([x, y], index) => index ? outline.lineTo(x, y) : outline.moveTo(x, y));
  outline.closePath();
  return relief(outline);
}

function archBand() {
  const outline = new THREE.Shape().moveTo(.5, 0);
  outline.absarc(0, 0, .5, 0, Math.PI, false);
  outline.lineTo(-.365, 0);
  outline.absarc(0, 0, .365, Math.PI, 0, true);
  outline.closePath();
  return relief(outline);
}

function archedDoor() {
  const outline = new THREE.Shape().moveTo(.5, 0).lineTo(.5, .5);
  outline.absarc(0, .5, .5, 0, Math.PI, false);
  outline.lineTo(-.5, 0).closePath();
  return relief(outline);
}

function pavilionRoof() {
  const tiers = [[-.5, .5], [-.36, .44], [.08, .29], [.5, .14]];
  const vertices: number[] = [];
  const corners = (y: number, r: number) => [[-r, y, r], [r, y, r], [r, y, -r], [-r, y, -r]];
  for (let tier = 1; tier < tiers.length; tier++) {
    const lower = corners(tiers[tier - 1][0], tiers[tier - 1][1]);
    const upper = corners(tiers[tier][0], tiers[tier][1]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      vertices.push(...lower[i], ...lower[j], ...upper[j], ...lower[i], ...upper[j], ...upper[i]);
    }
  }
  const roof = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  roof.computeVertexNormals();
  return roof;
}

export function createRoyalBoardKit() {
  const geometry: Record<BoardShape, THREE.BufferGeometry> = {
    box: new THREE.BoxGeometry(1, 1, 1),
    plinth: new THREE.CylinderGeometry(.5, .46, 1, 8).rotateY(Math.PI / 8),
    column: new THREE.CylinderGeometry(.46, .5, 1, 8),
    spire: new THREE.ConeGeometry(.5, 1, 8),
    dome: new THREE.SphereGeometry(.5, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1),
    roof: profile([[-.5, -.5], [.5, -.5], [0, .5]]),
    pagoda: pavilionRoof(),
    arch: archBand(),
    door: archedDoor(),
    banner: profile([[-.5, .5], [.5, .5], [.5, -.29], [0, -.5], [-.5, -.29]]),
    round: new THREE.SphereGeometry(.5, 8, 5),
    bead: new THREE.SphereGeometry(.5, 6, 3),
    leaf: new THREE.IcosahedronGeometry(.5, 1),
    gem: new THREE.OctahedronGeometry(.64),
    ring: new THREE.TorusGeometry(.43, .05, 5, 24),
  };
  Object.values(geometry).forEach(indexSculpturePrimitive);
  const materials = {
    satin: new THREE.MeshStandardMaterial({ roughness: .71 }),
    gilt: finishReflectiveSurface(new THREE.MeshStandardMaterial(), 'gold'),
    glaze: finishReflectiveSurface(new THREE.MeshStandardMaterial(), 'glaze'),
    luminous: new THREE.MeshBasicMaterial({ toneMapped: false }),
  };
  return {
    geometry,
    materials,
    dispose() {
      Object.values(geometry).forEach(geometry => geometry.dispose());
      Object.values(materials).forEach(material => material.dispose());
    },
  };
}

export type RoyalBoardKit = ReturnType<typeof createRoyalBoardKit>;

/** Parts stay in local coordinates so the same models can be batched around the board. */
export class BoardModel {
  readonly pieces: BoardPiece[] = [];
  private readonly transform = new THREE.Object3D();

  add(shape: BoardShape, color: string, position: Vector, size: Vector, rotation: Vector = [0, 0, 0], finish: Finish = 'satin') {
    const { transform } = this;
    transform.position.fromArray(position);
    transform.scale.fromArray(size);
    transform.rotation.set(...rotation);
    transform.updateMatrix();
    this.pieces.push({ shape, color, finish, matrix: transform.matrix.clone() });
  }

  box(color: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.add('box', color, [x, y, z], [w, h, d]);
  }

  gold(shape: BoardShape, position: Vector, size: Vector, rotation?: Vector) {
    this.add(shape, royalStone.gold, position, size, rotation, 'gilt');
  }

  light(shape: BoardShape, color: string, position: Vector, size: Vector, rotation?: Vector) {
    this.add(shape, color, position, size, rotation, 'luminous');
  }

  place(model: BoardModel, origin: Vector, yaw = 0, size: Vector = [1, 1, 1]) {
    const matrix = new THREE.Matrix4().makeRotationY(yaw).scale(new THREE.Vector3(...size)).setPosition(...origin);
    for (const piece of model.pieces) this.pieces.push({ ...piece, matrix: matrix.clone().multiply(piece.matrix) });
  }
}

export function groupBoardPieces<T extends BoardPiece>(pieces: readonly T[]) {
  const groups = new Map<string, T[]>();
  for (const piece of pieces) {
    const key = `${piece.finish}-${piece.shape}`;
    let batch = groups.get(key);
    if (!batch) groups.set(key, batch = []);
    batch.push(piece);
  }
  return groups;
}
