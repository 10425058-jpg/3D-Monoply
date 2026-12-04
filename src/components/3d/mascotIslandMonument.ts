import * as THREE from 'three';
import { gilt, ivory, moulding, navy, profile, stair, type Court } from './mascotIslandCraft';
import { islandDeckY, shorePoint } from './mascotIslandPlan';
import { STATUE_PLINTH_TOP } from './playerIslandLayout';

function crown() {
  return new THREE.Shape().moveTo(-.50, .26).lineTo(-.33, -.28).quadraticCurveTo(0, -.35, .33, -.28)
    .lineTo(.50, .26).lineTo(.23, .079).lineTo(.14, .30).lineTo(0, .466).lineTo(-.14, .30).lineTo(-.23, .079).closePath();
}

function cloud() {
  return new THREE.Shape().moveTo(-.49, -.15).bezierCurveTo(-.61, .07, -.45, .26, -.24, .19)
    .bezierCurveTo(-.20, .55, .19, .48, .27, .21).bezierCurveTo(.64, .29, .67, -.23, .29, -.244)
    .lineTo(-.32, -.244).quadraticCurveTo(-.42, -.24, -.49, -.15).closePath();
}

function wing() {
  return new THREE.Shape().moveTo(0, -.34).bezierCurveTo(.26, -.28, .64, .01, .68, .41)
    .quadraticCurveTo(.48, .29, .25, .24).lineTo(.60, .52).quadraticCurveTo(.22, .46, .13, .25)
    .quadraticCurveTo(-.14, .03, 0, -.34).closePath();
}

function griffin() {
  return new THREE.Shape().moveTo(-.42, .25).lineTo(-.50, .18).lineTo(-.19, .15).lineTo(-.25, -.06)
    .bezierCurveTo(-.13, -.02, -.01, .02, -.07, -.24).lineTo(.25, -.32).quadraticCurveTo(.26, -.15, .45, -.151)
    .quadraticCurveTo(.64, -.041, .52, .14).quadraticCurveTo(.53, -.018, .31, .032)
    .quadraticCurveTo(.47, .27, .49, .48).lineTo(.048, .27).lineTo(-.005, .41).lineTo(-.14, .315)
    .quadraticCurveTo(-.33, .39, -.42, .25).closePath();
}

function shield() {
  return new THREE.Shape().moveTo(0, .447).quadraticCurveTo(.23, .355, .36, .366)
    .lineTo(.344, -.13).quadraticCurveTo(.256, -.33, 0, -.476)
    .quadraticCurveTo(-.256, -.33, -.344, -.13).lineTo(-.36, .366).quadraticCurveTo(-.23, .355, 0, .447).closePath();
}

function relief(shape: THREE.Shape, depth = .026) {
  return new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: .013, bevelSize: .014, bevelSegments: 1, steps: 1, curveSegments: 5,
  });
}

export function heraldry(court: Court, seat: number, x: number, y: number, z: number, size: number, angle = 0, owner = false) {
  const { add } = court;
  const yaw: [number, number, number] = [0, angle, 0];
  const at = (outward: number): [number, number, number] =>
    [x + Math.sin(angle) * outward, y, z + Math.cos(angle) * outward];
  add('metal', relief(shield()), gilt, at(0), [size, size, .82], yaw);
  add(owner ? 'accent' : 'painted', relief(shield(), .014), owner ? '#f6e9dc' : navy, at(.028),
    [size * .82, size * .84, .53], yaw);
  const emblem = [griffin, cloud, crown, wing][seat]();
  add('metal', relief(emblem, .012), '#ffe09c', at(.049), [size * .55, size * .56, .48], yaw);
  if (seat === 3) {
    add('metal', relief(wing(), .012), '#ffe09c', at(.049), [-size * .55, size * .56, .48], yaw);
  }
}

export function celestialCrest(court: Court, x: number, y: number, z: number) {
  for (const side of [-1, 1]) {
    court.add('metal', relief(wing()), gilt, [x + side * .118, y - .071, z - .013], [side * .764, .532, .711]);
    court.add('painted', relief(wing(), .011), ivory, [x + side * .123, y - .057, z + .009],
      [side * .682, .461, .594]);
  }
  heraldry(court, 3, x, y, z, .548);
  court.model.gold('gem', [x, y + .247, z + .016], [.109, .142, .071]);
}

function clothSwag(court: Court, angle: number) {
  const count = 14, positions: number[] = [], indices: number[] = [], colors: number[] = [];
  const border: [number, number, number][] = [];
  const tint = new THREE.Color('#1a4294');
  const shade = new THREE.Color();
  for (let row = 0; row <= 4; row++) for (let column = 0; column <= count; column++) {
    const t = column / count, v = row / 4, wave = Math.sin(Math.PI * t);
    const radius = 1.521 + .026 * wave + .009 * Math.cos(t * 37 + v * 2) * wave;
    const [x, z] = shorePoint(angle + .028 + t * .727, radius);
    const y = .306 - wave * (.052 + .168 * v);
    positions.push(x, y, z);
    colors.push(...shade.copy(tint).multiplyScalar(.84 + .26 * v + .19 * Math.cos(t * 37 + v * 2)).toArray());
    if (row === 4) border.push([x, y + .006, z]);
    if (row && column) {
      const current = row * (count + 1) + column;
      indices.push(current - count - 2, current - 1, current, current - count - 2, current, current - count - 1);
    }
  }
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  cloth.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  cloth.setIndex(indices);
  cloth.computeVertexNormals();
  court.add('painted', cloth);
  moulding(court, 'metal', gilt, border, .010);
}

export function buildMonument(court: Court, seat: number) {
  const origin: [number, number, number] = [0, 0, 0], y = STATUE_PLINTH_TOP;
  const stoneSides = [12, 36, 44, 32][seat];
  profile(court, 'painted', '#e8ccb0', origin, [[0, .007], [1.59, .007], [1.63, .034], [1.60, .089],
    [1.52, .110], [1.46, .133], [1.47, .167], [0, .168]], undefined, stoneSides);
  profile(court, 'metal', gilt, origin, [[1.553, .066], [1.607, .067], [1.610, .084], [1.553, .105]], undefined, stoneSides);
  profile(court, 'painted', '#d8b693', origin, [[1.425, .107], [1.469, .115], [1.484, .143], [1.484, .30],
    [1.497, .316], [1.527, .337], [1.46, .367]], undefined, stoneSides);
  court.add('accent', new THREE.LatheGeometry([[1.490, .144], [1.492, .311]].map(([r, h]) => new THREE.Vector2(r, h)), stoneSides),
    '#d8c6ba');
  for (const height of [.131, .312]) {
    profile(court, 'metal', gilt, origin, [[1.475, height - .013], [1.508, height], [1.508, height + .018],
      [1.477, height + .028]], undefined, stoneSides);
  }
  profile(court, 'painted', ivory, origin, [[1.44, .315], [1.526, .344], [1.539, .363], [1.527, .389],
    [1.444, .417], [1.373, y], [0, y]], undefined, 44);
  for (const [r, color, width] of [[1.288, '#d4a66b', .012], [1.314, '#ffe4ac', .009], [1.113, '#c7a77e', .006]] as const) {
    court.add('painted', new THREE.TorusGeometry(r, width, 5, 44), color, [0, y + .003, 0], undefined, [Math.PI / 2, 0, 0]);
  }
  for (let stone = 0; stone < 16; stone++) {
    const theta = stone * Math.PI / 8;
    const [x, z] = shorePoint(theta, 1.23);
    court.model.add('box', '#d0b58f', [x, y + .002, z], [.010, .006, .107], [0, theta, 0]);
  }
  for (let panel = 0; panel < 8; panel++) {
    const theta = (panel + .45) * Math.PI / 4;
    const [x, z] = shorePoint(theta, 1.494);
    if (panel % 2 === 0) {
      heraldry(court, seat, x - .006 * Math.sin(theta), .229, z - .006 * Math.cos(theta), .377, theta, true);
      for (const side of [-1, 1]) for (let leaf = 0; leaf < 3; leaf++) {
        const a = theta + side * (.092 + leaf * .023);
        const [lx, lz] = shorePoint(a, 1.497);
        court.model.add('gem', leaf % 2 ? gilt : '#ffe2a0', [lx, .173 + leaf * .039, lz],
          [.059, .031, .028], [0, theta, side * .50], 'gilt');
      }
    } else {
      court.model.add('plinth', '#e5caab', [x, .229, z], [.132, .177, .049], [0, theta, 0]);
      court.model.gold('gem', [x * 1.015, .229, z * 1.015], [.109, .143, .034], [0, theta, 0]);
    }
    if (panel % 2 === 0) clothSwag(court, theta);
    court.model.gold('bead', [x, .296, z], [.077, .058, .045]);
  }
  const stairAngle = [-.38, -.38, 0, .34][seat];
  const [footX, footZ] = shorePoint(stairAngle, 1.987), [topX, topZ] = shorePoint(stairAngle, 1.317);
  stair(court, [footX, islandDeckY, footZ], [topX, y - .006, topZ], 5, seat === 2 ? .77 : .64, seat !== 1);
}
