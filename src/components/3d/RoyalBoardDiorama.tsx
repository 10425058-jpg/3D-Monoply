import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three-stdlib';
import { BOARD_SPACES, getSpaceTransform } from '../../data/boardData';
import { releaseInstanceBuffers } from '../environment/instanceResources';
import { useReducedMotion } from '../../presentation/useMotionPreferences';
import { archway, crown, finial, flag, flowerbed, lantern, topiary } from './royalArchitecture';
import { BoardModel, createRoyalBoardKit, groupBoardPieces, royalStone as s, type BoardPiece, type RoyalBoardKit } from './royalBoardKit';
import { districtLandmarks } from './royalDistricts';
import { cornerLandmarks, specialLandmarks } from './royalLandmarks';

const noop = () => {};

function SculptureBatch({ name, pieces, kit }: { name: string; pieces: BoardPiece[]; kit: RoyalBoardKit }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const { shape, finish } = pieces[0];
  useLayoutEffect(() => {
    const instance = mesh.current!;
    const color = new THREE.Color();
    pieces.forEach((piece, index) => {
      instance.setMatrixAt(index, piece.matrix);
      instance.setColorAt(index, color.set(piece.color));
    });
    instance.instanceMatrix.needsUpdate = true;
    instance.instanceColor!.needsUpdate = true;
    instance.computeBoundingSphere();
    return () => releaseInstanceBuffers(instance);
  }, [pieces]);
  return <instancedMesh ref={mesh} name={name} args={[kit.geometry[shape], kit.materials[finish], pieces.length]}
    matrixAutoUpdate={false} dispose={null} receiveShadow={finish === 'satin'} raycast={noop} />;
}

function buildDistricts() {
  const model = new BoardModel();
  for (const space of BOARD_SPACES) {
    const { position, rotationY, isCorner } = getSpaceTransform(space.id);
    const landmark = new BoardModel();
    const paint = cornerLandmarks[space.id] ?? specialLandmarks[space.id] ?? districtLandmarks[space.id];
    paint(landmark);
    // Corners share an edge with the next path. Keep their courtyards on the
    // corner's own rear apron so a tower cannot sit on a neighbouring nameplate.
    const depth = isCorner ? 1.02 : space.type === 'property' ? 1.94 : 1.65;
    const x = position[0] - Math.sin(rotationY) * depth;
    const z = position[2] - Math.cos(rotationY) * depth;
    if (space.type === 'property') {
      const garden = new BoardModel();
      garden.add('plinth', '#779055', [0, -.023, 0], [1.72, .095, 1.1]);
      garden.gold('box', [0, .009, .45], [1.59, .035, .064]);
      garden.box(s.limestone, 0, .004, -.44, 1.56, .022, .12);
      model.place(garden, [x, .30, z], rotationY);
    }
    model.place(landmark, [x, .316, z], rotationY, isCorner ? [1.05, 1.16, .68] : [1, 1, .83]);
  }
  return model;
}

const spouts = [-3.16, 3.16];
const edges = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

function waterfallLip(edge: BoardModel, x: number) {
  edge.box(s.limestone, x, -.70, 11.28, 1.11, .29, .50);
  edge.gold('arch', [x, -.74, 11.54], [1.22, .72, .09]);
  edge.light('box', s.water, [x, -.792, 11.46], [.82, .049, .34]);
  for (let i = -3; i <= 3; i++) {
    edge.light('round', s.foam, [x + i * .106, -.809, 11.61], [.17, .085, .12]);
  }
}

function FrameWaterfalls() {
  const reducedMotion = useReducedMotion();
  const mesh = useRef<THREE.InstancedMesh>(null);
  const water = useMemo(() => {
    const width = 32, height = 64;
    const data = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const streak = Math.pow(.5 + .5 * Math.sin(x * 1.19 + Math.sin(y / height * Math.PI * 2) * .47), 5);
      const sheen = streak * (.39 + .25 * Math.sin(x + y / height * Math.PI * 4));
      data.set([72 + 177 * sheen, 152 + 118 * sheen, 213 + 60 * sheen, 255], (y * width + x) * 4);
    }
    const texture = new THREE.DataTexture(data, width, height);
    texture.name = 'Royal frame cascade';
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.y = 2.6;
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }, []);
  useLayoutEffect(() => {
    const instance = mesh.current!;
    const actor = new THREE.Object3D(), rotation = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    let index = 0;
    for (const yaw of edges) for (const x of spouts) {
      actor.position.set(x, -2.38, 11.65).applyAxisAngle(up, yaw);
      actor.rotation.set(-.058, 0, x < 0 ? .022 : -.022);
      actor.quaternion.premultiply(rotation.setFromAxisAngle(up, yaw));
      actor.updateMatrix();
      instance.setMatrixAt(index++, actor.matrix);
    }
    instance.instanceMatrix.needsUpdate = true;
    instance.computeBoundingSphere();
    return () => releaseInstanceBuffers(instance);
  }, []);
  useEffect(() => () => water.dispose(), [water]);
  useFrame((_, delta) => { if (!reducedMotion) water.offset.y = (water.offset.y + delta * .62) % 1; });
  return <instancedMesh ref={mesh} name="royal-frame-waterfalls" args={[undefined, undefined, 8]} raycast={noop}>
    <planeGeometry args={[.84, 3.19]} />
    <meshBasicMaterial map={water} color="#d4e6ff" toneMapped={false} side={THREE.DoubleSide} />
  </instancedMesh>;
}

function façade() {
  const edge = new BoardModel();
  for (const x of [-9.48, -6.32, -3.16, 0, 3.16, 6.32, 9.48]) {
    archway(edge, x, -1.69, 11.36, 2.54, .50, .18);
    for (const side of [-1, 1]) {
      const pier = x + side * 1.115;
      edge.box(s.shade, pier, -.92, 11.33, .19, .94, .29);
      edge.box(s.limestone, pier, -1.55, 11.42, .27, .16, .35);
      edge.gold('gem', [pier, -1.73, 11.40], [.18, .21, .20]);
    }
    if (spouts.includes(x)) waterfallLip(edge, x);
    else {
      const width = x === 0 ? .94 : .54;
      edge.gold('banner', [x, -.80, 11.57], [width, width * 1.14, .041]);
      edge.add('banner', s.sapphire, [x, -.77, 11.595], [width * .86, width * 1.03, .030]);
      crown(edge, x, -.73, 11.621, width * 2.20);
      finial(edge, x, -1.26, 11.61, width * .16);
    }
    if (x) {
      flowerbed(edge, x + .42, -.245, 11.46, .58);
      for (const i of [0, 1, 2, 3]) {
        edge.add('leaf', i % 2 ? s.leaf : '#89a654', [x + .47 + .08 * Math.sin(i), -.23 - i * .16, 11.58],
          [.16, .31, .15], [0, 0, i * .26]);
      }
    }
  }
  edge.gold('box', [0, -.16, 11.48], [22.64, .075, .12]);
  edge.gold('box', [0, -.36, 11.47], [22.57, .045, .10]);
  // The existing chains attach to a shallow projecting balcony on each side.
  edge.add('plinth', s.limestone, [0, -.33, 11.96], [1.52, .42, 1.37]);
  edge.gold('plinth', [0, -.122, 11.96], [1.55, .072, 1.42]);
  edge.add('plinth', s.marble, [0, -.070, 11.96], [1.43, .068, 1.33]);
  edge.add('roof', s.ivory, [0, -.76, 11.76], [1.18, .69, 1.02], [0, 0, Math.PI]);
  edge.gold('banner', [0, -.86, 12.63], [.59, .70, .038]);
  edge.add('banner', s.sapphire, [0, -.844, 12.657], [.49, .61, .030]);
  crown(edge, 0, -.79, 12.679, 1.33);
  for (const x of [-10.98, -4.8, 0, 4.8, 10.98]) {
    edge.gold('gem', [x, .051, 11.45], [.25, .40, .26]);
    edge.add('gem', '#b87cca', [x, .054, 11.57], [.13, .21, .09]);
  }
  return edge;
}

function promenades() {
  const m = new BoardModel();
  m.box(s.limestone, 0, .264, 7.30, 14.48, .068, .58);
  m.box(s.marble, 0, .308, 7.30, 14.39, .025, .47);
  m.gold('box', [0, .324, 7.53], [14.39, .028, .046]);
  m.box(s.shade, 0, .322, 7.08, 14.39, .024, .048);
  for (let i = -9; i <= 9; i++) {
    m.box(i % 2 ? '#e9d1bb' : '#f5e1cc', i * .746, .323, 7.30, .72, .012, .33);
  }
  for (const x of [-6.27, -2.16, 2.16, 6.27]) {
    lantern(m, x, .326, 7.04, .43);
    flowerbed(m, x + .39, .319, 6.98, .49, x > 0 ? s.bud : '#f2e3ac');
  }
  return m;
}

function buildArchitecture() {
  const model = buildDistricts();
  const edge = façade();
  const gardenWalk = promenades();
  for (const yaw of edges) {
    model.place(edge, [0, 0, 0], yaw);
    model.place(gardenWalk, [0, 0, 0], yaw);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const buttress = new BoardModel();
    buttress.add('column', s.limestone, [0, -.71, 0], [1.58, 1.23, 1.58]);
    buttress.gold('plinth', [0, -.065, 0], [1.76, .16, 1.76]);
    buttress.add('plinth', s.marble, [0, .031, 0], [1.68, .075, 1.68]);
    buttress.gold('spire', [0, -1.46, 0], [.69, .48, .69], [Math.PI, 0, 0]);
    topiary(buttress, 0, .07, .12, 1.44, true);
    flag(buttress, .37, .06, -.18, s.sapphire, .72);
    model.place(buttress, [x * 10.89, 0, z * 10.89], Math.atan2(x, z));
  }
  return groupBoardPieces(model.pieces);
}

function rockShelf() {
  const colors = ['#635777', '#8b7998', '#7b6e8a', '#625571', '#93839d', '#746582'].map(color => new THREE.Color(color));
  const height = [-.352, -1.28, -2.65, -3.47];
  const sizes = [11.15, 10.68, 8.96, 6.15];
  const perimeter = Array.from({ length: 36 }, (_, index) => {
    const angle = index / 36 * Math.PI * 2;
    const sin = Math.sin(angle), cos = Math.cos(angle);
    // Flatten the sides and chip the rim into irregular planes.
    return [Math.sign(sin) * Math.abs(sin) ** .19, Math.sign(cos) * Math.abs(cos) ** .19];
  });
  const vertices: number[] = [], pigment: number[] = [];
  const ledge = (tier: number, i: number) => {
    const [x, z] = perimeter[i];
    const cut = .30 * Math.sin(i * 5.1 + tier * 2.83);
    return [x * (sizes[tier] + cut), height[tier] + cut * tier * .57, z * (sizes[tier] + cut)];
  };
  const face = (a: number[], b: number[], c: number[], tone: number) => {
    vertices.push(...a, ...b, ...c);
    for (let vertex = 0; vertex < 3; vertex++) pigment.push(...colors[tone % colors.length].toArray());
  };
  for (let i = 0; i < perimeter.length; i++) {
    const j = (i + 1) % perimeter.length;
    for (let tier = 1; tier < height.length; tier++) {
      face(ledge(tier - 1, i), ledge(tier, i), ledge(tier, j), i + tier);
      face(ledge(tier - 1, i), ledge(tier, j), ledge(tier - 1, j), i + tier + 3);
    }
    face(ledge(3, i), [0, -3.90, 0], ledge(3, j), i + 3);
  }
  const rock = new THREE.BufferGeometry();
  rock.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  rock.setAttribute('color', new THREE.Float32BufferAttribute(pigment, 3));
  rock.computeVertexNormals();
  return rock;
}

export function RoyalBoardDiorama() {
  const kit = useMemo(createRoyalBoardKit, []);
  const batches = useMemo(buildArchitecture, []);
  const stone = useMemo(() => ({
    deck: new RoundedBoxGeometry(22.99, .39, 22.99, 2, .105),
    inlay: new RoundedBoxGeometry(22.71, .082, 22.71, 2, .031),
    cornice: new RoundedBoxGeometry(22.93, .17, 22.93, 2, .041),
    backing: new RoundedBoxGeometry(22.27, .76, 22.27, 2, .105),
    rock: rockShelf(),
  }), []);
  useEffect(() => () => {
    kit.dispose();
    Object.values(stone).forEach(geometry => geometry.dispose());
  }, [kit, stone]);
  return <group name="royal-board-diorama">
    <mesh geometry={stone.rock} raycast={noop}>
      <meshStandardMaterial vertexColors roughness={.94} side={THREE.DoubleSide} />
    </mesh>
    <mesh geometry={stone.deck} position-y={-.045} receiveShadow raycast={noop}>
      <meshStandardMaterial color={s.limestone} roughness={.64} />
    </mesh>
    <mesh geometry={stone.cornice} position-y={-.281} raycast={noop}>
      <meshStandardMaterial color={s.ivory} roughness={.68} />
    </mesh>
    <mesh geometry={stone.backing} position-y={-.64} raycast={noop}>
      <meshStandardMaterial color={s.shade} roughness={.81} />
    </mesh>
    <mesh geometry={stone.inlay} position-y={.142} raycast={noop} receiveShadow>
      <meshStandardMaterial color={s.gold} metalness={.21} roughness={.45} />
    </mesh>
    <mesh position-y={.219} receiveShadow raycast={noop}>
      <boxGeometry args={[22.43, .079, 22.43]} />
      <meshStandardMaterial color={s.marble} roughness={.65} />
    </mesh>
    {[...batches].map(([name, pieces]) => <SculptureBatch key={name} name={`royal-board-${name}`} pieces={pieces} kit={kit} />)}
    <FrameWaterfalls />
  </group>;
}
