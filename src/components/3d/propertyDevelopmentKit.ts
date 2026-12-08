import * as THREE from 'three';
import { indexSculpturePrimitive } from './sculptureGeometry';
import { royalStone as s } from './royalBoardKit';
import { finishReflectiveSurface } from '../environment/royalSurfaceFinish';

type Vector = [number, number, number];
type Point = [number, number];

function profile(points: Point[]) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5);
}

// Roof heights start at the eaves. Each ring defines height, half width and half depth.
function hipRoof(rings: Vector[]) {
  const faces = rings.map(([y, w, d]) => [[-w, y, d], [w, y, d], [w, y, -d], [-w, y, -d]]);
  const vertices: number[] = [];
  for (let tier = 1; tier < faces.length; tier++) {
    const lower = faces[tier - 1], upper = faces[tier];
    for (let side = 0; side < 4; side++) {
      const next = (side + 1) % 4;
      vertices.push(...lower[side], ...lower[next], ...upper[next], ...lower[side], ...upper[next], ...upper[side]);
    }
  }
  const bottom = faces[0], top = faces.at(-1)!;
  vertices.push(...bottom[0], ...bottom[2], ...bottom[1], ...bottom[0], ...bottom[3], ...bottom[2],
    ...top[0], ...top[1], ...top[2], ...top[0], ...top[2], ...top[3]);
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function archPoints(base: number) {
  return Array.from({ length: 7 }, (_, index): Point => {
    const angle = index * Math.PI / 6;
    return [.5 * Math.cos(angle), base + (1 - base) * Math.sin(angle)];
  });
}

const domeProfile: Point[] = [[.5, 0], [.49, .25], [.405, .57], [.24, .81], [.055, .97], [0, 1]];

function domeRibs() {
  const vertices: number[] = [];
  for (let rib = 0; rib < 5; rib++) {
    const angle = rib * Math.PI * 2 / 5;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    const edge = ([radius, height]: Point, width: number) =>
      [(radius + .009) * sin + width * cos, height, (radius + .009) * cos - width * sin];
    for (let tier = 1; tier < domeProfile.length; tier++) {
      const lower = domeProfile[tier - 1], upper = domeProfile[tier];
      const a = edge(lower, -.014), b = edge(lower, .014), c = edge(upper, .014), d = edge(upper, -.014);
      vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createGeometry() {
  return {
    box: new THREE.BoxGeometry(1, 1, 1),
    plinth: new THREE.CylinderGeometry(.5, .46, 1, 8).rotateY(Math.PI / 8),
    drum: new THREE.CylinderGeometry(.5, .5, 1, 8).rotateY(Math.PI / 8),
    dome: new THREE.LatheGeometry(domeProfile.map(([radius, height]) => new THREE.Vector2(radius, height)), 10),
    domeRibs: domeRibs(),
    gable: profile([[-.5, 0], [.5, 0], [0, 1]]),
    swept: profile([[-.5, .18], [-.36, .02], [.36, .02], [.5, .18], [.30, .26], [.13, .64], [0, 1], [-.13, .64], [-.30, .26]]),
    butterfly: profile([[-.5, .78], [-.5, .99], [.03, .34], [.5, .96], [.5, .71], [.03, .08]]),
    butterflyAttic: profile([[-.5, 0], [.5, 0], [.5, .74], [.03, .094], [-.5, .81]]),
    barrel: profile(archPoints(0)),
    hip: hipRoof([[0, .50, .50], [.77, .22, .32], [1, .065, .26]]),
    mansard: hipRoof([[0, .50, .50], [.72, .38, .32], [1, .23, .19]]),
    arch: profile([[-.5, 0], [.5, 0], ...archPoints(.64)]),
    pointed: profile([[-.5, 0], [.5, 0], [.5, .56], [.40, .75], [0, 1], [-.40, .75], [-.5, .56]]),
    banner: profile([[-.5, .5], [.5, .5], [.5, -.31], [0, -.5], [-.5, -.31]]),
    diamond: new THREE.OctahedronGeometry(.5),
    shrub: new THREE.IcosahedronGeometry(.5, 0),
  };
}

export function createPropertyDevelopmentKit() {
  const geometry = createGeometry();
  Object.values(geometry).forEach(indexSculpturePrimitive);
  const materials = {
    satin: new THREE.MeshStandardMaterial({ roughness: .67 }),
    gilt: finishReflectiveSurface(new THREE.MeshStandardMaterial(), 'gold'),
    glaze: finishReflectiveSurface(new THREE.MeshStandardMaterial(), 'glaze'),
    glass: new THREE.MeshBasicMaterial(),
  };
  return {
    geometry,
    materials,
    dispose() {
      Object.values(geometry).forEach(shape => shape.dispose());
      Object.values(materials).forEach(material => material.dispose());
    },
  };
}

type DevelopmentKit = ReturnType<typeof createPropertyDevelopmentKit>;
export type DevelopmentShape = keyof DevelopmentKit['geometry'];
type Finish = keyof DevelopmentKit['materials'];

export type DevelopmentPiece = {
  shape: DevelopmentShape;
  finish: Finish;
  /** A null pigment takes the current owner's color. */
  color: string | null;
  matrix: THREE.Matrix4;
};

export class DevelopmentModel {
  readonly pieces: DevelopmentPiece[] = [];
  private readonly transform = new THREE.Object3D();

  add(shape: DevelopmentShape, color: DevelopmentPiece['color'], position: Vector, size: Vector,
    rotation: Vector = [0, 0, 0], finish: Finish = 'satin') {
    this.transform.position.fromArray(position);
    this.transform.scale.fromArray(size);
    this.transform.rotation.set(...rotation);
    this.transform.updateMatrix();
    this.pieces.push({ shape, color, finish, matrix: this.transform.matrix.clone() });
  }

  box(color: DevelopmentPiece['color'], x: number, y: number, z: number, w: number, h: number, d: number) {
    this.add('box', color, [x, y, z], [w, h, d]);
  }

  gild(shape: DevelopmentShape, position: Vector, size: Vector, rotation?: Vector) {
    this.add(shape, s.gold, position, size, rotation, 'gilt');
  }

  place(model: DevelopmentModel, position: Vector, yaw = 0) {
    const transform = new THREE.Matrix4().makeRotationY(yaw).setPosition(...position);
    for (const piece of model.pieces) this.pieces.push({ ...piece, matrix: transform.clone().multiply(piece.matrix) });
  }
}

export function groupDevelopmentPieces<T extends DevelopmentPiece>(pieces: readonly T[]) {
  const batches = new Map<string, T[]>();
  for (const piece of pieces) {
    const key = `${piece.finish}-${piece.shape}`;
    const batch = batches.get(key);
    if (batch) batch.push(piece);
    else batches.set(key, [piece]);
  }
  return batches;
}
