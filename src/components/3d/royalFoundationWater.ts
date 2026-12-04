import * as THREE from 'three';
import { basinWater, foundationSides, spillways } from './royalFoundationGeometry';

type WaterCourse = [height: number, outward: number, width: number, opacity: number];

// Upper sheet ends in the basin. The lower sheet begins across the basin's
// spillway and thins as it falls past the last stone course.
export const aqueductFlow: readonly WaterCourse[] = [
  [-.845, 11.34, .88, .86],
  [-.845, 11.69, .93, .96],
  [-.879, 11.865, .93, .99],
  [-1.006, 11.984, .91, .98],
  [-1.318, 12.075, .84, .96],
  [-1.731, 12.166, .83, .90],
  [basinWater.y + .026, 12.254, 1.02, .83],
];

export const overflowFlow: readonly WaterCourse[] = [
  [basinWater.y + .077, 12.587, .73, .81],
  [basinWater.y + .077, 12.922, .77, .96],
  [basinWater.y + .041, 13.093, .77, .98],
  [-2.301, 13.177, .72, .96],
  [-2.710, 13.23, .65, .85],
  [-3.489, 13.209, .62, .71],
  [-4.210, 13.142, .55, .53],
  [-4.692, 13.09, .36, 0],
];

export function createFoundationWater() {
  const positions: number[] = [], indices: number[] = [], coordinates: number[] = [], colors: number[] = [];
  const tint = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), vertex = new THREE.Vector3();
  const place = (yaw: number, x: number, y: number, z: number, u: number, v: number, color: string, alpha: number) => {
    positions.push(...vertex.set(x, y, z).applyAxisAngle(up, yaw).toArray());
    coordinates.push(u, v);
    colors.push(...tint.set(color).toArray(), alpha);
  };

  const columns = 8;
  const cascade = (yaw: number, x: number, flow: readonly WaterCourse[]) => {
    let distance = .1;
    const start = positions.length / 3;
    for (let row = 0; row < flow.length; row++) {
      const [y, z, width, alpha] = flow[row];
      if (row) distance += Math.hypot(z - flow[row - 1][1], y - flow[row - 1][0]);
      for (let col = 0; col <= columns; col++) {
        const u = col / columns;
        const ripple = Math.sin(u * Math.PI) * .041 + Math.sin(u * Math.PI * 6 + row * .26) * .020;
        const shoulder = row < 2 ? .30 : 1;
        const variation = .015 * Math.sin(col * 1.9 + row * .63) * shoulder;
        place(yaw, x + (u - .5) * width, y + variation, z + ripple, u, distance * .68,
          row <= 2 ? '#d7f1fc' : '#c6e7f3', alpha);
      }
      if (!row) continue;
      for (let col = 0; col < columns; col++) {
        const a = start + (row - 1) * (columns + 1) + col, b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  };

  const wake = (yaw: number, x: number, radius: number, alpha: number, angle: number) => {
    const start = positions.length / 3;
    const steps = 13;
    for (let step = 0; step <= steps; step++) {
      const progress = step / steps;
      const t = angle + progress * Math.PI * 1.58;
      for (const edge of [-1, 0, 1]) {
        const span = radius + edge * .031;
        place(yaw, x + Math.cos(t) * span, basinWater.y + .069,
          12.251 + Math.sin(t) * span * .355, .44 + .035 * Math.sin(t * 3), progress * .22,
          '#e6f4ff', edge === 0 ? alpha * Math.sin(Math.PI * progress) : 0);
      }
      if (step > 0) for (let ring = 0; ring < 2; ring++) {
        const a = start + (step - 1) * 3 + ring, b = a + 3;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  };

  for (const yaw of foundationSides) for (const x of spillways) {
    cascade(yaw, x, aqueductFlow);
    cascade(yaw, x, overflowFlow);
    wake(yaw, x, .42, .89, -.31);
    wake(yaw, x, .61, .75, -.10);
    wake(yaw, x, .81, .51, .22);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coordinates, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  return geometry;
}

export function createCascadeTexture() {
  const width = 64, height = 128;
  const data = new Uint8Array(width * height * 4);
  const cycle = Math.PI * 2;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const u = x / (width - 1), phase = y / height * cycle;
    const threads = (.5 + .5 * Math.sin(u * 67 + .82 * Math.cos(phase - u * 14))) ** 6;
    const flow = .5 + .5 * Math.cos(phase * 3 + u * 44 + Math.sin(u * 60));
    const glint = threads * (.32 + flow * .55);
    const veil = .5 + .5 * Math.sin(u * 20 + .82 * Math.sin(phase));
    const shoulder = THREE.MathUtils.smoothstep(Math.min(u, 1 - u), 0, .132);
    const shine = glint * .88 + veil * .12;
    const pixel = (y * width + x) * 4;
    data.set([78 + shine * 177, 175 + shine * 80, 207 + shine * 48,
      shoulder * (229 + shine * 26)], pixel);
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.name = 'Royal aqueduct flow';
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
