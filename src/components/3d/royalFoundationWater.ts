import * as THREE from 'three';
import { CURTAIN_U, FOAM_U, POOL_U } from '../environment/waterShading';
import { basinLip, basins, cascades, foundationSides, keelFloor, lowerTerrace, terraceRim, upperTerrace,
  type Basin } from './royalFoundationPlan';

type WaterCourse = [x: number, y: number, z: number, width: number, alpha: number];
type Fall = { path: WaterCourse[]; source?: Basin; landing?: Basin };

function aqueduct(x: number, width: number, landing: Basin): Fall {
  const z = landing.z + .10, y = landing.y + .008;
  return { landing, path: [
    [x, -.845, 11.27, width * .93, .73],
    [x, -.847, 11.62, width, .98],
    [x, -.865, 11.974, width, .99],
    [x, -1.121, 12.118, width * .96, .99],
    [x, THREE.MathUtils.lerp(-1.121, y, .46), THREE.MathUtils.lerp(12.118, z, .46), width * .85, .95],
    [x, THREE.MathUtils.lerp(-1.121, y, .84), THREE.MathUtils.lerp(12.118, z, .82), width * .90, .90],
    [x, y, z, width * 1.15, .88],
  ] };
}

function spillway(source: Basin, landing?: Basin): Fall {
  const lip = basinLip(source), x = source.x, y = source.y, width = source.mouth * 1.93;
  const crest = Math.max(lip, terraceRim(landing ? upperTerrace : lowerTerrace, x));
  const endX = landing?.x ?? x + .12;
  const endZ = landing ? landing.z + .22 : crest + .405;
  const endY = landing ? landing.y + .008 : keelFloor + .46;
  return { source, landing, path: [
    [x, y + .029, lip - .45, width * .90, .67],
    [x, y + .034, lip - .12, width * .97, .97],
    [x, y + .032, crest + .051, width, .99],
    [THREE.MathUtils.lerp(x, endX, .075), y - .211, crest + .185, width * .95, .98],
    [THREE.MathUtils.lerp(x, endX, .35), THREE.MathUtils.lerp(y, endY, .48),
      THREE.MathUtils.lerp(crest + .185, endZ, .48), width * .90, .92],
    [THREE.MathUtils.lerp(x, endX, .73), THREE.MathUtils.lerp(y, endY, .81),
      THREE.MathUtils.lerp(crest + .185, endZ, .83), width * (landing ? .92 : .69), landing ? .86 : .59],
    [endX, endY, endZ, width * (landing ? 1.24 : .43), landing ? .89 : 0],
  ] };
}

export const foundationFalls = cascades.flatMap(({ upper, lower, inlets }) => [
  ...inlets.map(({ x, width }) => aqueduct(x, width, upper)),
  spillway(upper, lower), spillway(lower),
]);

export function createFoundationWater() {
  const positions: number[] = [], indices: number[] = [], coordinates: number[] = [], colors: number[] = [];
  const tint = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), vertex = new THREE.Vector3();
  const place = (yaw: number, x: number, y: number, z: number, u: number, v: number, color: string, alpha: number) => {
    positions.push(...vertex.set(x, y, z).applyAxisAngle(up, yaw).toArray());
    coordinates.push(u, v);
    colors.push(...tint.set(color).toArray(), alpha);
  };

  const columns = 9;
  const cascade = (yaw: number, flow: WaterCourse[]) => {
    let distance = .13 + flow[0][0] * .056;
    const start = positions.length / 3;
    for (let row = 0; row < flow.length; row++) {
      const [x, y, z, width, alpha] = flow[row];
      if (row) distance += Math.hypot(z - flow[row - 1][2], y - flow[row - 1][1], x - flow[row - 1][0]);
      for (let col = 0; col <= columns; col++) {
        const u = col / columns;
        const curl = Math.sin(u * Math.PI) * (row < 3 ? .033 : .085) + Math.sin(u * Math.PI * 5 + row * .48) * .019;
        const ripple = .019 * Math.sin(col * 1.81 + row * .82) * (row < 3 ? .34 : 1);
        place(yaw, x + (u - .5) * width, y + ripple, z + curl, u * CURTAIN_U,
          distance * .44, row < 3 ? '#fbfeff' : '#e6f6ff', alpha);
      }
      if (!row) continue;
      for (let col = 0; col < columns; col++) {
        const a = start + (row - 1) * (columns + 1) + col, b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  };

  const reflection = (yaw: number, basin: Basin) => {
    const start = positions.length / 3, steps = 30;
    place(yaw, basin.x, basin.y + .008, basin.z, (POOL_U[0] + POOL_U[1]) / 2, 0, '#fafffd', .80);
    for (let step = 0; step < steps; step++) {
      const angle = step * 2 * Math.PI / steps, u = Math.cos(angle), v = Math.sin(angle);
      place(yaw, basin.x + u * basin.width * .973, basin.y + .008, basin.z + v * basin.depth * .973,
        THREE.MathUtils.lerp(...POOL_U, (u + 1) / 2), v * basin.depth * .47, '#c3ffff', .68);
      indices.push(start, start + 1 + step, start + 1 + (step + 1) % steps);
    }
  };

  const fleck = (yaw: number, x: number, y: number, z: number, width: number, depth: number, alpha: number, seed: number) => {
    const start = positions.length / 3;
    place(yaw, x, y, z, FOAM_U, seed, '#fffdf5', alpha);
    for (let step = 0; step < 6; step++) {
      const angle = step * Math.PI / 3, u = Math.cos(angle), v = Math.sin(angle);
      const variation = .88 + .15 * Math.cos(seed * 4 + angle * 3);
      place(yaw, x + u * width * variation, y, z + v * depth * variation, FOAM_U + u * .013, seed + v * .10,
        '#ceefff', 0);
      indices.push(start, start + 1 + step, start + 1 + (step + 1) % 6);
    }
  };

  const wake = (yaw: number, x: number, y: number, z: number, radius: number, angularOffset: number) => {
    const start = positions.length / 3, steps = 11;
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      const angle = angularOffset + t * 1.55 * Math.PI;
      for (const edge of [-1, 0, 1]) {
        const span = radius + edge * .047 + .032 * Math.sin(angle * 5.3 + radius * 4);
        place(yaw, x + Math.cos(angle) * span, y + .020, z + Math.sin(angle) * span * .46,
          FOAM_U + .012 * Math.sin(angle * 2.8), t * .48 + radius, '#e4ffff',
          edge ? 0 : Math.sin(Math.PI * t) * (.70 - radius * .21));
      }
      if (step) for (let ring = 0; ring < 2; ring++) {
        const a = start + (step - 1) * 3 + ring, b = a + 3;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  };

  const whitewater = (yaw: number, { landing, path }: Fall) => {
    if (!landing) return;
    const [x, , z, width] = path[path.length - 1];
    const y = landing.y;
    wake(yaw, x, y, z, width * .61, -.11);
    wake(yaw, x, y, z, width * .81, .48);
    for (let step = 0; step < 10; step++) {
      const t = step / 9 - .5;
      fleck(yaw, x + t * width * .82, y + .025, z + .065 * Math.sin(step * 2.45),
        .138 + .096 * Math.sin(step * 1.33) ** 2, .072 + .13 * Math.cos(t * 2.38), .95, step * .67);
    }
    for (let step = 0; step < 5; step++) {
      const angle = step * 2.39996, radius = .30 + step * .081;
      fleck(yaw, x + Math.cos(angle) * radius, y + .035, z + .16 + Math.sin(angle) * radius * .50,
        .059 + .032 * Math.cos(step * 2.2), .06, .61, .45 + step * .61);
    }
  };

  for (const yaw of foundationSides) {
    for (const basin of basins) reflection(yaw, basin);
    for (const fall of foundationFalls) cascade(yaw, fall.path);
    for (const fall of foundationFalls) whitewater(yaw, fall);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coordinates, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += .018;
  return geometry;
}
