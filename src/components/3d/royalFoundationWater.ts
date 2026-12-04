import * as THREE from 'three';
import { basinWater, foundationSides, lowerBasinWater, spillways } from './royalFoundationGeometry';

type WaterCourse = [height: number, outward: number, width: number, opacity: number, shift?: number];
type Basin = typeof basinWater | typeof lowerBasinWater;

export const aqueductFlow: readonly WaterCourse[] = [
  [-.838, 11.32, 1.12, .72],
  [-.842, 11.65, 1.17, .96],
  [-.884, 11.877, 1.18, 1],
  [-1.073, 12.004, 1.14, .99],
  [-1.452, 12.098, 1.08, .94],
  [-1.914, 12.189, 1.14, .89],
  [basinWater.y + .008, 12.265, 1.42, .92],
];

export const overflowFlow: readonly WaterCourse[] = [
  [basinWater.y + .027, 12.91, .89, .66],
  [basinWater.y + .031, 13.18, .96, .95],
  [basinWater.y + .020, 13.40, 1.01, .99],
  [-2.442, 13.54, .96, .98, .025],
  [-2.923, 13.61, .91, .89, .090],
  [-3.423, 13.66, .88, .85, .18],
  [lowerBasinWater.y + .008, 13.71, 1.20, .91, lowerBasinWater.shift],
];

export const lowerOverflow: readonly WaterCourse[] = [
  [lowerBasinWater.y + .027, 14.09, .68, .61, lowerBasinWater.shift],
  [lowerBasinWater.y + .034, 14.32, .76, .93, lowerBasinWater.shift],
  [lowerBasinWater.y + .022, 14.54, .78, .97, lowerBasinWater.shift],
  [-4.113, 14.70, .72, .92, .30],
  [-4.621, 14.78, .66, .81, .33],
  [-5.275, 14.75, .55, .63, .37],
  [-5.878, 14.69, .43, .38, .43],
  [-6.284, 14.64, .32, 0, .48],
];

const cascadeAtlasWidth = .81;
const foamU = .93;

export function createFoundationWater() {
  const positions: number[] = [], indices: number[] = [], coordinates: number[] = [], colors: number[] = [];
  const tint = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), vertex = new THREE.Vector3();
  const place = (yaw: number, x: number, y: number, z: number, u: number, v: number, color: string, alpha: number) => {
    positions.push(...vertex.set(x, y, z).applyAxisAngle(up, yaw).toArray());
    coordinates.push(u, v);
    colors.push(...tint.set(color).toArray(), alpha);
  };

  const columns = 9;
  const cascade = (yaw: number, x: number, flow: readonly WaterCourse[]) => {
    let distance = .105 + x * .031;
    const start = positions.length / 3;
    for (let row = 0; row < flow.length; row++) {
      const [y, z, width, alpha, shift = 0] = flow[row];
      if (row) distance += Math.hypot(z - flow[row - 1][1], y - flow[row - 1][0]);
      for (let col = 0; col <= columns; col++) {
        const u = col / columns;
        const roll = Math.sin(u * Math.PI) * .068 + Math.sin(u * Math.PI * 6 + row * .37) * .018;
        const lift = .014 * Math.sin(col * 1.9 + row * .75) * (row < 3 ? .42 : 1);
        place(yaw, x + Math.sign(x) * shift + (u - .5) * width, y + lift, z + roll, u * cascadeAtlasWidth,
          distance * .49, row <= 2 ? '#f1fcff' : '#deefff', alpha);
      }
      if (!row) continue;
      for (let col = 0; col < columns; col++) {
        const a = start + (row - 1) * (columns + 1) + col, b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  };

  const wake = (yaw: number, x: number, basin: Basin, position: number, radius: number, alpha: number, startAngle: number) => {
    const start = positions.length / 3;
    const steps = 12;
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      const angle = startAngle + t * Math.PI * 1.67;
      for (const edge of [-1, 0, 1]) {
        const span = radius + edge * .043 + .021 * Math.sin(angle * 5 + radius * 3);
        place(yaw, x + Math.cos(angle) * span, basin.y + .012,
          position + Math.sin(angle) * span * .37, foamU + .019 * Math.sin(angle * 3), t * .44 + radius,
          '#eafaff', edge === 0 ? alpha * Math.sin(Math.PI * t) : 0);
      }
      if (step) for (let ring = 0; ring < 2; ring++) {
        const a = start + (step - 1) * 3 + ring, b = a + 3;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  };

  const glint = (yaw: number, x: number, y: number, z: number, span: number, depth: number, alpha: number, seed: number) => {
    const start = positions.length / 3;
    place(yaw, x, y, z, foamU, seed, '#fffdfa', alpha);
    for (const [u, v] of [[-1, -.2], [-.31, -.77], [.86, -.28], [1, .25], [.21, .73], [-.84, .37]]) {
      place(yaw, x + u * span, y, z + v * depth, foamU + u * .025, seed + v * .3, '#d4f5ff', 0);
    }
    for (let edge = 0; edge < 6; edge++) indices.push(start, start + 1 + edge, start + 1 + (edge + 1) % 6);
  };

  const pool = (yaw: number, x: number, basin: Basin, landing: WaterCourse) => {
    const [, origin, width, , shift = 0] = landing;
    const center = x + Math.sign(x) * shift;
    for (const [radius, alpha, angle] of [[.38, .91, -.36], [.64, .79, -.23], [.89, .68, .18], [1.10, .44, .27]]) {
      wake(yaw, center, basin, origin, radius, alpha, angle);
    }
    for (let step = 0; step < 12; step++) {
      const t = step / 11 - .5;
      glint(yaw, center + t * width * .76, basin.y + .021, origin + .048 * Math.sin(step * 2.7), .09 + .11 * Math.cos(t * 1.8),
        .085 + .074 * (1 + Math.sin(step * 2.3)) * .5, .88, step * .41);
    }
    for (let step = 0; step < 12; step++) {
      const angle = step * 2.39996, radius = Math.sqrt((step + 1) / 13) * .89;
      const tx = Math.cos(angle) * radius, tz = Math.sin(angle) * radius;
      glint(yaw, center + tx * basin.width, basin.y + .009, basin.center + tz * (basin.rim - basin.center),
        .064 + .10 * (1 + Math.cos(step * 2.8)) * .5, .028, .38 + .12 * Math.cos(step * 3.4), step * .73);
    }
  };

  for (const yaw of foundationSides) for (const x of spillways) {
    cascade(yaw, x, aqueductFlow);
    cascade(yaw, x, overflowFlow);
    cascade(yaw, x, lowerOverflow);
    pool(yaw, x, basinWater, aqueductFlow[aqueductFlow.length - 1]);
    pool(yaw, x, lowerBasinWater, overflowFlow[overflowFlow.length - 1]);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coordinates, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  return geometry;
}

export function createCascadeTexture() {
  const width = 128, height = 192;
  const data = new Uint8Array(width * height * 4);
  const cycle = Math.PI * 2;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const atlasU = x / (width - 1), phase = y / height * cycle;
    const pixel = (y * width + x) * 4;
    if (atlasU >= .86) {
      const shimmer = .74 + .26 * Math.sin(phase * 5 + atlasU * 85) * Math.cos(phase * 9 - atlasU * 37);
      data.set([245, 251, 255, 204 + shimmer * 51], pixel);
      continue;
    }
    if (atlasU > cascadeAtlasWidth) continue;
    const u = atlasU / cascadeAtlasWidth;
    const sweep = .66 * Math.cos(phase - u * 16) + .35 * Math.sin(phase * 2 + u * 5);
    const threads = (.5 + .5 * Math.sin(u * 98 + sweep)) ** 6;
    const flow = .55 + .45 * Math.cos(phase * 3 + u * 43 + Math.sin(u * 71));
    const sparkle = (.5 + .5 * Math.sin(phase * 6 + u * 166)) ** 8;
    const veil = .5 + .5 * Math.sin(u * 23 + .75 * Math.sin(phase));
    const shine = Math.min(1, threads * (.52 + flow * .36 + sparkle * .12) + veil * .21);
    const shoulder = THREE.MathUtils.smoothstep(Math.min(u, 1 - u), 0, .154);
    data.set([72 + shine * 154, 170 + shine * 75, 205 + shine * 46, shoulder * (221 + shine * 28)], pixel);
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.name = 'Royal aqueduct flow and foam atlas';
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
