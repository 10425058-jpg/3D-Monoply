import * as THREE from 'three';
import { basinY, mascotIslands, outletBench } from './mascotIslandPlan';
import { ISLAND_SCALE, islandPosition, PLAYER_ISLANDS } from './playerIslandLayout';

type WaterRow = [radius: number, height: number, span: number, opacity: number];

// Atlas coordinates match createCascadeTexture, shared with the main board's aqueduct.
const curtainU = .692;
const glintU = [.721, .917] as const;
const foamU = .957;

export function makeMascotWater() {
  const positions: number[] = [], coordinates: number[] = [], colors: number[] = [], indices: number[] = [];
  const tint = new THREE.Color();
  for (const island of mascotIslands) {
    const [x, y, z] = islandPosition(PLAYER_ISLANDS[island.seat]);
    for (const spillway of island.spillways) {
      const { angle, rim, source, center, width, depth, drop } = outletBench(island, spillway);
      const sin = Math.sin(angle), cos = Math.cos(angle);
      const vertex = (lateral: number, height: number, radius: number, u: number, v: number, color: string, alpha: number) => {
        positions.push(x + (sin * radius + cos * lateral) * ISLAND_SCALE, y + height,
          z + (cos * radius - sin * lateral) * ISLAND_SCALE);
        coordinates.push(u, v);
        colors.push(...tint.set(color).toArray(), alpha);
      };
      const curtain = (rows: WaterRow[]) => {
        const start = positions.length / 3, columns = 8;
        let distance = angle * .091;
        rows.forEach(([radius, height, span, opacity], row) => {
          if (row) distance += Math.hypot(radius - rows[row - 1][0], height - rows[row - 1][1]);
          for (let column = 0; column <= columns; column++) {
            const u = column / columns, bow = .027 * Math.sin(u * Math.PI) + .013 * Math.sin(u * 18 + row * .7);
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

      const landing = rim + .096, lip = center + depth;
      disk(basinY + .008, center, 0, width * .92, depth * .91, true);
      curtain([
        [source - .13, -.154, width * .80, .95],
        [rim + .052, -.153, width * .90, 1],
        [rim + .090, -.205, width * .88, 1],
        [rim + .113, -.359, width * .83, .99],
        [rim + .108, -.635, width * .81, .97],
        [landing, basinY + .012, width * .83, .95],
      ]);
      for (const [index, offset] of [-.27, -.095, .09, .265].entries()) {
        disk(basinY + .019 + index * .0008, landing + .018 * Math.sin(index), width * offset,
          width * .235, depth * (.26 + .04 * (index % 2)), false);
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
