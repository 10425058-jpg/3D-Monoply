import * as THREE from 'three';
import { basinY, mascotIslands, outletBench } from './mascotIslandPlan';
import { ISLAND_SCALE, islandPosition, PLAYER_ISLANDS } from './playerIslandLayout';

type WaterRow = [radius: number, height: number, span: number, opacity: number];

const curtainU = .675;
const glintU = [.721, .917] as const;
const foamU = .957;

export function createMascotWaterAtlas() {
  const width = 192, height = 128;
  const pixels = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) {
    const v = row * 2 * Math.PI / height, u = column / (width - 1);
    const index = (row * width + column) * 4;
    if (u < .701) {
      const s = u / curtainU;
      const boundary = THREE.MathUtils.clamp(Math.min(s, 1 - s) * 19, 0, 1);
      const stream = .5 + .5 * Math.sin(s * 33 + .7 * Math.sin(2 * v + s * 14));
      const threads = (.5 + .5 * Math.sin(s * 82 + .73 * Math.sin(3 * v - s * 11))) ** 5;
      const ripple = (.5 + .5 * Math.cos(3 * v + s * 23)) ** 3;
      const pearl = .34 * stream + .43 * threads + .23 * ripple;
      pixels.set([78 + 151 * pearl, 161 + 78 * pearl, 215 + 40 * pearl, (190 + 60 * pearl) * boundary], index);
    } else if (u < .934) {
      const ripples = (.5 + .5 * Math.sin(v * 3 + u * 152 + .8 * Math.cos(v * 2 + u * 62))) ** 9;
      pixels.set([112 + 130 * ripples, 206 + 43 * ripples, 229 + 26 * ripples, 30 + ripples * 108], index);
    } else {
      const spray = .5 + .5 * Math.cos(v * 7 + u * 431);
      pixels.set([227 + 28 * spray, 246 + 9 * spray, 255, 187 + 64 * spray], index);
    }
  }
  const atlas = new THREE.DataTexture(pixels, width, height);
  atlas.name = 'royal-island-water-and-foam';
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.wrapT = THREE.RepeatWrapping;
  atlas.minFilter = atlas.magFilter = THREE.LinearFilter;
  atlas.needsUpdate = true;
  return atlas;
}

export function makeMascotWater() {
  const positions: number[] = [], coordinates: number[] = [], colors: number[] = [], indices: number[] = [];
  const tint = new THREE.Color();
  for (const island of mascotIslands) {
    const [x, y, z] = islandPosition(PLAYER_ISLANDS[island.seat]);
    for (const spillway of island.spillways) {
      const { angle, rim, head, headStart, headY, center, width, depth, drop } = outletBench(island, spillway);
      const sin = Math.sin(angle), cos = Math.cos(angle);
      const vertex = (lateral: number, height: number, radius: number, u: number, v: number, color: string, alpha: number) => {
        positions.push(x + (sin * radius + cos * lateral) * ISLAND_SCALE, y + height,
          z + (cos * radius - sin * lateral) * ISLAND_SCALE);
        coordinates.push(u, v);
        colors.push(...tint.set(color).toArray(), alpha);
      };
      const curtain = (rows: WaterRow[]) => {
        const start = positions.length / 3, columns = 12;
        let distance = angle * .091;
        rows.forEach(([radius, height, span, opacity], row) => {
          if (row) distance += Math.hypot(radius - rows[row - 1][0], height - rows[row - 1][1]);
          for (let column = 0; column <= columns; column++) {
            const u = column / columns, bow = .035 * Math.sin(u * Math.PI) + .018 * Math.sin(u * 18 + row * .7);
            vertex(span * (u - .5), height + .008 * Math.sin(u * 19 + row), radius + bow,
              u * curtainU, distance * .49, row > 2 ? '#d9f3ff' : '#f4fbff', opacity);
            if (row && column) {
              const lower = start + row * (columns + 1) + column - 1, upper = lower - columns - 1;
              indices.push(upper, lower, upper + 1, upper + 1, lower, lower + 1);
            }
          }
        });
      };
      const disk = (height: number, radius: number, lateral: number, across: number, length: number, reflection: boolean) => {
        const start = positions.length / 3, sides = reflection ? 24 : 8;
        const textureU = reflection ? (glintU[0] + glintU[1]) / 2 : foamU;
        vertex(lateral, height, radius, textureU, radius * .47, reflection ? '#bbf6ff' : '#fcffff', reflection ? .66 : .97);
        for (let index = 0; index < sides; index++) {
          const theta = 2 * Math.PI * index / sides, u = Math.cos(theta), v = Math.sin(theta);
          vertex(lateral + across * u, height, radius + length * v,
            textureU + u * (reflection ? .098 : .013), (radius + length * v) * .47, '#dffaff', reflection ? .80 : 0);
          indices.push(start, start + index + 1, start + (index + 1) % sides + 1);
        }
      };

      const landing = rim + .083, lip = center + depth;
      disk(basinY + .008, center, 0, width * .92, depth * .91, true);
      if (head) disk(headY - .004, rim - (head === 'pond' ? .547 : .241), 0,
        head === 'pond' ? .547 : width * .59, head === 'pond' ? .42 : .27, true);
      curtain([
        [headStart, headY, width * .76, head ? .48 : .84],
        [rim - .063, headY, width * .96, .98],
        [rim + .047, headY - .013, width * 1.01, 1],
        [rim + .092, headY - .086, width * .97, 1],
        [rim + .108, headY - .267, width * .86, .99],
        [rim + .103, basinY + .22, width * .81, .96],
        [landing, basinY + .012, width * .87, .96],
      ]);
      for (const [index, offset] of [-.27, -.095, .09, .265].entries()) {
        disk(basinY + .019 + index * .0008, landing + .018 * Math.sin(index), width * offset,
          width * .235, depth * (.26 + .04 * (index % 2)), false);
      }
      for (const [index, offset] of [-.405, -.30, .29, .40].entries()) {
        disk(basinY + .023, landing - .063 * Math.sin(index * 1.87), width * offset,
          width * .113, depth * .12, false);
      }

      curtain([
        [lip - depth * .26, basinY + .017, width * .96, .82],
        [lip + .013, basinY + .013, width * 1.04, 1],
        [lip + .080, basinY - .052, width * 1.02, .99],
        [lip + .104, basinY - .17, width * .96, .95],
        [lip + .118, basinY - .36, width * .91, .93],
        [lip + .131, basinY - drop * .59, width * .78, .84],
        [lip + .139, basinY - drop * .88, width * .64, .40],
        [lip + .156, basinY - drop, width * .53, 0],
      ]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coordinates, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  return geometry;
}
