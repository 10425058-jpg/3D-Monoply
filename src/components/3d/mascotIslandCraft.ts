import * as THREE from 'three';
import { finial, lancet } from './royalArchitecture';
import { BoardModel, royalStone as s } from './royalBoardKit';
import type { IslandDetail, IslandVector } from './mascotIslandDetails';
import type { IslandAdd } from './playerIslandGeometry';

export const sapphire = '#23529e';
export const navy = '#142f68';
export const gilt = '#f5c675';
export const ivory = '#fff0dc';
export const greens = ['#46753c', '#679849', '#87a943', '#376938'];
export type Court = { add: IslandAdd; model: BoardModel; details: IslandDetail[] };

export function detail(court: Court, kind: IslandDetail['kind'], color: string, position: IslandVector,
  size: IslandVector, rotation: IslandVector = [0, 0, 0]) {
  court.details.push({ kind, color, position, size, rotation });
}

export function profile(court: Court, finish: 'painted' | 'metal', color: string, location: IslandVector,
  points: [number, number][], scale: IslandVector = [1, 1, 1], segments = 26) {
  court.add(finish, new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments),
    color, location, scale);
}

export function moulding(court: Court, finish: 'metal' | 'painted', color: string, path: IslandVector[], width: number) {
  const curve = new THREE.CatmullRomCurve3(path.map(point => new THREE.Vector3(...point)));
  court.add(finish, new THREE.TubeGeometry(curve, path.length * 2, width, 5, false), color);
}

export function carvedColumn(court: Court, x: number, y: number, z: number, h: number, diameter: number) {
  const { model: m } = court;
  m.add('plinth', s.shade, [x, y + .042, z], [diameter * 1.56, .088, diameter * 1.56]);
  m.add('plinth', ivory, [x, y + .087, z], [diameter * 1.43, .051, diameter * 1.43]);
  m.gold('column', [x, y + .108, z], [diameter * 1.10, .021, diameter * 1.10]);
  detail(court, 'column', ivory, [x, y + (h + .083) / 2, z], [diameter, h - .083, diameter]);
  m.add('plinth', s.limestone, [x, y + h - .026, z], [diameter * 1.30, .074, diameter * 1.30]);
  m.add('plinth', ivory, [x, y + h + .021, z], [diameter * 1.58, .056, diameter * 1.58]);
  m.gold('column', [x, y + h + .053, z], [diameter * 1.43, .024, diameter * 1.43]);
}

export function mouldedArch(court: Court, x: number, spring: number, z: number, span: number, height: number,
  depth: number, yaw = 0) {
  const { model: m } = court;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const point = (u: number, h: number, d: number): IslandVector => [x + u * cos + d * sin, h, z - u * sin + d * cos];
  m.add('arch', s.limestone, [x, spring, z], [span, height * 2, depth], [0, yaw, 0]);
  m.add('arch', ivory, point(0, spring + .024, depth * .49), [span * 1.016, (height + .019) * 2, .058], [0, yaw, 0]);
  for (const [scale, width] of [[.371, .016], [.503, .015]]) {
    const trim = Array.from({ length: 9 }, (_, index) => {
      const angle = index * Math.PI / 8;
      return point(span * scale * Math.cos(angle), spring + .012 + height * scale * 2 * Math.sin(angle), depth * .5 + .027);
    });
    moulding(court, 'metal', gilt, trim, width);
  }
  for (const degree of [30, 62, 90, 118, 150]) {
    const theta = degree * Math.PI / 180;
    m.gold('gem', point(Math.cos(theta) * span * .447, spring + Math.sin(theta) * height * .94,
      depth * .5 + .043), [span * .041, span * .076, .041], [0, yaw, theta - Math.PI / 2]);
  }
}

export function portico(court: Court, x: number, y: number, z: number, span: number, spring: number,
  rise: number, depth = .22, yaw = 0) {
  const offset = span * .43;
  for (const side of [-1, 1]) carvedColumn(court, x + side * offset * Math.cos(yaw), y,
    z - side * offset * Math.sin(yaw), spring, span * .13);
  mouldedArch(court, x, y + spring + .039, z, span, rise, depth, yaw);
}

export function sapphireRoof(court: Court, x: number, y: number, z: number, radius: number, h: number, spire = false) {
  const [r1, r2, r3] = spire ? [.76, .49, .24] : [.97, .78, .44];
  const roof: [number, number][] = [[radius, 0], [radius * r1, h * .32], [radius * r2, h * .70],
    [radius * r3, h * .92], [.018, h]];
  profile(court, 'painted', sapphire, [x, y, z], roof, undefined, 32);
  profile(court, 'metal', gilt, [x, y, z], [[radius * .985, -.019], [radius * 1.021, .008], [radius, .030]], undefined, 32);
  for (const [index, [r, height]] of roof.slice(1, -1).entries()) {
    profile(court, 'painted', index === 1 ? '#2d61b5' : '#1b418b', [x, y + height, z],
      [[r * 1.024, -h * .008], [r * 1.029, h * .013], [r * .974, h * .025]], undefined, 32);
  }
  for (let rib = 0; rib < 8; rib++) {
    const angle = rib * Math.PI / 4;
    moulding(court, 'metal', rib % 2 ? '#d9a456' : gilt, roof.map(([r, dy]) =>
      [x + (r + .004) * Math.sin(angle), y + dy, z + (r + .004) * Math.cos(angle)]), .010);
  }
  finial(court.model, x, y + h + .059, z, radius * .18);
}

export function lantern(court: Court, x: number, y: number, z: number, scale: number) {
  const { model: m } = court;
  m.add('plinth', s.limestone, [x, y + .038 * scale, z], [.25 * scale, .076 * scale, .25 * scale]);
  m.gold('plinth', [x, y + .103 * scale, z], [.165 * scale, .072 * scale, .165 * scale]);
  m.add('column', navy, [x, y + .36 * scale, z], [.052 * scale, .56 * scale, .052 * scale]);
  m.gold('column', [x, y + .641 * scale, z], [.188 * scale, .091 * scale, .188 * scale]);
  m.light('column', '#ffe3a4', [x, y + .771 * scale, z], [.158 * scale, .211 * scale, .158 * scale]);
  for (const dx of [-.055, .055]) for (const dz of [-.052, .052]) {
    m.gold('column', [x + dx * scale, y + .77 * scale, z + dz * scale], [.019 * scale, .232 * scale, .019 * scale]);
  }
  m.gold('spire', [x, y + .922 * scale, z], [.230 * scale, .160 * scale, .23 * scale]);
  finial(m, x, y + 1.026 * scale, z, .063 * scale);
}

export function rail(court: Court, points: IslandVector[], height = .233) {
  const { model: m } = court;
  const caps: IslandVector[] = [];
  for (const [index, [x, y, z]] of points.entries()) {
    const end = index === 0 || index === points.length - 1;
    if (end) {
      m.add('plinth', ivory, [x, y + height * .49, z], [.135, height, .135]);
      m.gold('plinth', [x, y + height, z], [.127, .029, .127]);
      if (height >= .16) finial(m, x, y + height + .037, z, .041);
    } else {
      detail(court, 'baluster', index % 3 ? ivory : '#e6c9a2', [x, y + height / 2, z], [.070, height, .070]);
    }
    caps.push([x, y + height, z]);
  }
  moulding(court, 'painted', ivory, caps, .039);
  moulding(court, 'metal', gilt, caps.map(([x, y, z]) => [x, y + .033, z]), .010);
}

export function stair(court: Court, from: IslandVector, to: IslandVector, steps: number, width: number, carpet: boolean) {
  const { model: m } = court;
  const yaw = Math.atan2(to[0] - from[0], to[2] - from[2]);
  const run = Math.hypot(to[0] - from[0], to[2] - from[2]) / steps;
  const rise = (to[1] - from[1]) / steps;
  const at = (lateral: number, up: number, distance: number): IslandVector =>
    [from[0] + Math.cos(yaw) * lateral + Math.sin(yaw) * distance, up,
      from[2] + Math.cos(yaw) * distance - Math.sin(yaw) * lateral];
  for (let index = 0; index < steps; index++) {
    const dy = rise * (index + 1), z = (index + .5) * run, top = from[1] + dy, height = dy + .025;
    m.add('box', index % 2 ? ivory : '#f0dabc', at(0, top - height / 2, z),
      [width, height, run + .008], [0, yaw, 0]);
    if (carpet) {
      for (const side of [-1, 1]) m.add('box', s.limestone, at(side * width * .445, top - rise * .23, z - run * .5),
        [width * .144, .024, .027], [0, yaw, 0]);
    } else m.add('box', s.limestone, at(0, top - rise * .22, z - run * .5), [width * 1.036, .028, .027], [0, yaw, 0]);
  }
  if (carpet) {
    const path: [height: number, run: number][] = [[from[1] + .010, -.066], [from[1] + .010, -.020]];
    for (let step = 0; step < steps; step++) {
      const nose = step * run, top = from[1] + rise * (step + 1);
      path.push([top - .014, nose - .021], [top + .010, nose + .006],
        [top + .010, (step + 1) * run - .022]);
    }
    const spans = [-.361, -.350, -.333, -.321, -.305, 0, .305, .321, .333, .350, .361];
    const positions: number[] = [], indices: number[] = [], colors: number[] = [];
    const tint = new THREE.Color();
    for (const [row, [up, distance]] of path.entries()) {
      for (const [column, across] of spans.entries()) {
        positions.push(...at(across * width, up, distance));
        const edge = Math.abs(across);
        colors.push(...tint.set(edge > .318 && edge < .343 ? gilt : edge > .34 ? navy : '#1649a3').toArray());
        if (column && row) {
          const index = row * spans.length + column;
          indices.push(index - spans.length - 1, index - 1, index, index - spans.length - 1, index, index - spans.length);
        }
      }
    }
    const fabric = new THREE.BufferGeometry();
    fabric.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    fabric.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    fabric.setIndex(indices);
    fabric.computeVertexNormals();
    court.add('painted', fabric);
  }
  for (const side of [-1, 1]) {
    const x = side * (width * .51 + .036);
    const stops = steps === 7 ? 7 : 5;
    rail(court, Array.from({ length: stops }, (_, index) => at(x, from[1] + index * rise * steps / (stops - 1),
      run * steps * index / (stops - 1))), .108);
  }
}

export function garden(court: Court, x: number, y: number, z: number, rx: number, rz: number,
  palette: readonly string[], seed: number) {
  const { model: m } = court;
  profile(court, 'painted', s.limestone, [x, y, z],
    [[.0, -.025], [.88, -.025], [1, .016], [1, .068], [.93, .116], [.0, .116]], [rx, 1, rz], 24);
  profile(court, 'metal', gilt, [x, y, z], [[.983, .057], [1.005, .067], [.994, .081]], [rx, 1, rz], 24);
  profile(court, 'painted', '#689443', [x, y, z], [[0, .106], [.941, .101], [.905, .149], [0, .174]], [rx, 1, rz], 24);
  for (let tuft = 0; tuft < 9; tuft++) {
    const angle = tuft * 2.39996 + seed, r = .20 + .65 * Math.sqrt(tuft / 8);
    const px = x + r * rx * Math.cos(angle), pz = z + r * rz * Math.sin(angle);
    const size = .144 + .031 * Math.sin(tuft * 1.46);
    m.add('round', greens[(tuft + Math.floor(seed)) % greens.length], [px, y + .179, pz], [size * 1.65, size * 1.18, size * 1.56]);
    for (let leaf = 0; leaf < 3; leaf++) {
      const theta = leaf * 2.09 + angle;
      detail(court, 'leaf', greens[(tuft + leaf) % greens.length], [px, y + .213, pz],
        [.099, .153, .118], [.87, theta, 0]);
    }
    if (tuft % 3 !== 1) detail(court, 'bloom', palette[tuft % palette.length], [px, y + .259, pz],
      [size, size, size], [0, angle, 0]);
  }
}

export function turret(court: Court, x: number, y: number, z: number, r: number, wall: number, crest = true) {
  const { model: m } = court;
  profile(court, 'painted', ivory, [x, y, z], [[0, 0], [r * 1.24, 0], [r * 1.24, .090],
    [r * 1.06, .136], [r, .225], [r * .97, wall - .15], [r * 1.17, wall - .034], [r * 1.18, wall], [0, wall]], undefined, 12);
  for (const [level, thickness] of [[.115, .033], [wall * .405, .018], [wall - .074, .033]]) {
    profile(court, 'metal', gilt, [x, y + level, z], [[r * 1.18, 0], [r * 1.19, thickness], [r, thickness * 1.3]], undefined, 12);
  }
  lancet(m, x, y + wall * .43, z + .96 * r, r * .69, wall * .32, s.lamp);
  if (crest) sapphireRoof(court, x, y + wall - .014, z, r * 1.23, r * 1.53, true);
}
