import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three-stdlib';
import { BOARD_SPACES, getSpaceTransform } from '../../data/boardData';
import { releaseInstanceBuffers } from '../environment/instanceResources';
import { useEnvironmentTime } from '../environment/useEnvironmentTime';
import { finishMiniatureWater } from '../environment/miniatureWater';
import { flag, flowerbed, lantern, topiary } from './royalArchitecture';
import { BoardModel, createRoyalBoardKit, groupBoardPieces, royalStone as s, type BoardPiece, type RoyalBoardKit } from './royalBoardKit';
import { districtLandmarks } from './royalDistricts';
import { cornerLandmarks, specialLandmarks } from './royalLandmarks';
import { RoyalBoardFoundation } from './RoyalBoardFoundation';
import { foundationSides } from './royalFoundationGeometry';
import { addFoundationArchitecture } from './royalFoundationDetails';

const noop = () => {};

function SculptureBatch({ name, pieces, kit, material }: { name: string; pieces: BoardPiece[]; kit: RoyalBoardKit; material: THREE.Material }) {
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
  return <instancedMesh ref={mesh} name={name} args={[kit.geometry[shape], material, pieces.length]}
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
  const gardenWalk = promenades();
  const rim = new BoardModel();
  // Keep the visible V16 board lip and its surface ornaments at their original elevations.
  rim.gold('box', [0, -.16, 11.48], [22.64, .075, .12]);
  for (const x of [-10.98, -4.8, 0, 4.8, 10.98]) {
    rim.gold('gem', [x, .051, 11.45], [.25, .40, .26]);
    rim.add('gem', '#b87cca', [x, .054, 11.57], [.13, .21, .09]);
  }
  const corner = new BoardModel();
  corner.gold('plinth', [0, -.065, 0], [1.76, .16, 1.76]);
  corner.add('plinth', s.marble, [0, .031, 0], [1.68, .075, 1.68]);
  topiary(corner, 0, .07, .12, 1.44, true);
  flag(corner, .37, .06, -.18, s.sapphire, .72);
  for (const yaw of foundationSides) {
    model.place(rim, [0, 0, 0], yaw);
    model.place(gardenWalk, [0, 0, 0], yaw);
    const position = new THREE.Vector3(10.89, 0, 10.89).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    model.place(corner, position.toArray(), yaw + Math.PI / 4);
  }
  addFoundationArchitecture(model);
  return groupBoardPieces(model.pieces);
}

export const RoyalBoardDiorama = memo(function RoyalBoardDiorama({ low }: { low: boolean }) {
  const kit = useMemo(createRoyalBoardKit, []);
  const batches = useMemo(buildArchitecture, []);
  const time = useEnvironmentTime();
  const miniatureWater = useMemo(() => ({
    'luminous-plinth': finishMiniatureWater(new THREE.MeshBasicMaterial(), time),
    'luminous-box': finishMiniatureWater(new THREE.MeshBasicMaterial({ toneMapped: false }), time, s.water),
  }), [time]);
  const stone = useMemo(() => ({
    deck: new RoundedBoxGeometry(22.99, .39, 22.99, 2, .105),
    inlay: new RoundedBoxGeometry(22.71, .082, 22.71, 2, .031),
    cornice: new RoundedBoxGeometry(22.93, .17, 22.93, 2, .041),
  }), []);
  useEffect(() => () => {
    kit.dispose();
    Object.values(stone).forEach(geometry => geometry.dispose());
    Object.values(miniatureWater).forEach(material => material.dispose());
  }, [kit, stone, miniatureWater]);
  return <group name="royal-board-diorama">
    <RoyalBoardFoundation low={low} />
    <mesh geometry={stone.deck} position-y={-.045} receiveShadow raycast={noop}>
      <meshStandardMaterial color={s.limestone} roughness={.64} />
    </mesh>
    <mesh geometry={stone.cornice} position-y={-.281} raycast={noop}>
      <meshStandardMaterial color={s.ivory} roughness={.68} />
    </mesh>
    <mesh geometry={stone.inlay} position-y={.142} raycast={noop} receiveShadow>
      <meshStandardMaterial color={s.gold} metalness={.21} roughness={.45} />
    </mesh>
    <mesh position-y={.219} receiveShadow raycast={noop}>
      <boxGeometry args={[22.43, .079, 22.43]} />
      <meshStandardMaterial color={s.marble} roughness={.65} />
    </mesh>
    {[...batches].map(([name, pieces]) => {
      const { shape, finish } = pieces[0];
      const glazed = finish === 'satin' && ['roof', 'pagoda', 'dome', 'spire'].includes(shape);
      const material = miniatureWater[name as keyof typeof miniatureWater] ?? kit.materials[glazed ? 'glaze' : finish];
      return <SculptureBatch key={name} name={`royal-board-${name}`} pieces={pieces} kit={kit} material={material} />;
    })}
  </group>;
});
