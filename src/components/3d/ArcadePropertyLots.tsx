import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BOARD_SPACES, type District } from '../../data/boardData';
import type { ArcadeLevel } from '../../types/game';
import { usePresentationEvents } from '../../presentation/PresentationProvider';
import type { PresentationEvent } from '../../presentation/effectEvents';
import { useSceneState } from '../../presentation/SceneStore';
import { releaseInstanceBuffers } from '../environment/instanceResources';
import { useEnvironmentTime } from '../environment/useEnvironmentTime';
import { finishMiniatureWater } from '../environment/miniatureWater';
import { arcadeDevelopment, unassignedDevelopmentColor } from './propertyDevelopments';
import { createPropertyDevelopmentKit, groupDevelopmentPieces } from './propertyDevelopmentKit';
import { useInvalidateBoardShadow } from './BoardShadowLight';
import { ContactOcclusion, type Contact } from './ContactOcclusion';
import { smoothStep } from '../../presentation/animationMath';
import {
  ARCADE_CONSTRUCTION_MS, CONSTRUCTION_MS,
  arcadeConstructionPose, arcadePlotPlacement,
} from './arcadePropertyLayout';

type Site = {
  spaceId: number;
  ownerId: number;
  level: ArcadeLevel;
  color: string;
  mortgaged: boolean;
};
type Construction = { event: PresentationEvent; duration: number };

const streets = BOARD_SPACES.filter(space => space.type === 'property');
const NO_RAYCAST = () => {};

// Contiguous slots for a single lot usually touch only a small part of a batch.
// Preserve pending writes when a mesh is culled or two sites animate together.
function includeMatrix(attribute: THREE.InstancedBufferAttribute, index: number) {
  const start = index * 16;
  const range = attribute.updateRanges[0];
  if (range) {
    const end = Math.max(range.start + range.count, start + 16);
    range.start = Math.min(range.start, start);
    range.count = end - range.start;
  } else attribute.addUpdateRange(start, 16);
  attribute.needsUpdate = true;
}
const settledPose = arcadeConstructionPose(CONSTRUCTION_MS, CONSTRUCTION_MS);

function nextCapacity(count: number) {
  let cap = 16;
  while (cap < count) cap *= 2;
  return cap;
}

const WHITE = new THREE.Color('#ffffff');

function DevelopmentPart({ name, geometry, material, count, castShadow, receiveShadow, meshes }: {
  name: string; geometry: THREE.BufferGeometry; material: THREE.Material; count: number;
  castShadow: boolean; receiveShadow: boolean; meshes: MutableRefObject<Map<string, THREE.InstancedMesh>>;
}) {
  const capacityRef = useRef(0);
  const capacity = Math.max(capacityRef.current, nextCapacity(count));
  capacityRef.current = capacity;
  const attach = useCallback((mesh: THREE.InstancedMesh | null) => {
    const previous = meshes.current.get(name);
    if (previous === mesh) return;
    // Three caches vertex bindings for the attribute objects. Disposing and
    // recreating buffers under live attributes can leave those bindings stale.
    if (previous) releaseInstanceBuffers(previous);
    if (!mesh) {
      meshes.current.delete(name);
      return;
    }
    meshes.current.set(name, mesh);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // Ensure instanceColor attribute exists at full capacity from creation.
    mesh.setColorAt(capacity - 1, WHITE);
    mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  }, [capacity, meshes, name]);

  return <instancedMesh ref={attach} key={capacity} name={name} args={[geometry, material, capacity]}
    count={count} visible={count > 0} matrixAutoUpdate={false}
    castShadow={castShadow} receiveShadow={receiveShadow} dispose={null} raycast={NO_RAYCAST} />;
}

function compileDevelopments(sites: readonly Site[]) {
  const mortgageOwner = new THREE.Color('#848394');
  const mortgageStone = new THREE.Color('#aaa6ad');
  const pigment = new THREE.Color();
  const pieces = sites.flatMap(site => {
    const owner = new THREE.Color(site.color);
    if (site.mortgaged) owner.lerp(mortgageOwner, .6);
    const ownerColor = `#${owner.getHexString()}`;
    const district = BOARD_SPACES[site.spaceId].colorGroup as District;
    return arcadeDevelopment(district, site.level).pieces.map(piece => {
      const color = piece.color ?? ownerColor;
      return { ...piece, site, color: site.mortgaged ? `#${pigment.set(color).lerp(mortgageStone, .26).getHexString()}` : color };
    });
  });
  const batches = [...groupDevelopmentPieces(pieces)];
  const slots = new Map<number, { name: string; index: number; local: THREE.Matrix4 }[]>();
  for (const [name, batch] of batches) batch.forEach(({ site, matrix }, index) => {
    const list = slots.get(site.spaceId) ?? [];
    list.push({ name, index, local: matrix });
    slots.set(site.spaceId, list);
  });
  return { batches, slots };
}

function PropertyBatch({ sites, quality, active, hovered, selected }: {
  sites: readonly Site[]; quality: string; active: ReadonlyMap<number, Construction>;
  hovered: number | null; selected: number | null;
}) {
  const kit = useMemo(createPropertyDevelopmentKit, []);
  const time = useEnvironmentTime(sites.length > 0);
  useLayoutEffect(() => { if (sites.length === 0) time.value = 0; }, [sites.length, time]);
  const pondMaterial = useMemo(() => finishMiniatureWater(new THREE.MeshBasicMaterial(), time), [time]);
  const { batches, slots } = useMemo(() => compileDevelopments(sites), [sites]);
  const meshes = useRef(new Map<string, THREE.InstancedMesh>());
  const animated = useRef(new Set<number>());
  const pose = useMemo(() => ({ actor: new THREE.Object3D(), matrix: new THREE.Matrix4() }), []);
  const invalidateShadow = useInvalidateBoardShadow();
  const shadows = quality === 'high';
  const contacts = useMemo(() => sites.map(({spaceId, level}): Contact => {
    const {position: [x, y, z], rotationY} = arcadePlotPlacement(spaceId, hovered, selected);
    return [x, y - .014, z, 1.08 + level * .07, .52 + level * .047, rotationY];
  }), [sites, hovered, selected]);

  useEffect(() => () => { kit.dispose(); pondMaterial.dispose(); }, [kit, pondMaterial]);
  function place(site: Site, shape: ReturnType<typeof arcadeConstructionPose>, partial = false) {
    const plot = arcadePlotPlacement(site.spaceId, hovered, selected);
    pose.actor.position.fromArray(plot.position);
    pose.actor.rotation.y = plot.rotationY;
    pose.actor.scale.set(shape.width, shape.height, shape.width);
    pose.actor.updateMatrix();
    for (const { name, index, local } of slots.get(site.spaceId) ?? []) {
      const mesh = meshes.current.get(name);
      if (!mesh) continue;
      mesh.setMatrixAt(index, pose.matrix.multiplyMatrices(pose.actor.matrix, local));
      if (partial) includeMatrix(mesh.instanceMatrix, index);
    }
  }

  useLayoutEffect(() => {
    const color = new THREE.Color();
    for (const [name, batch] of batches) {
      const mesh = meshes.current.get(name);
      if (!mesh) continue;
      mesh.count = batch.length;
      mesh.visible = batch.length > 0;
      batch.forEach((piece, index) => mesh.setColorAt(index, color.set(piece.color)));
      if (mesh.instanceColor) {
        mesh.instanceColor.clearUpdateRanges();
        mesh.instanceColor.addUpdateRange(0, batch.length * 3);
        mesh.instanceColor.needsUpdate = true;
      }
    }
  }, [batches]);

  useLayoutEffect(() => {
    animated.current.clear();
    for (const site of sites) place(site, settledPose);
    for (const [name, batch] of batches) {
      const mesh = meshes.current.get(name);
      if (!mesh) continue;
      mesh.count = batch.length;
      mesh.visible = batch.length > 0;
      const attr = mesh.instanceMatrix;
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, batch.length * 16);
      attr.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    if (shadows) invalidateShadow();
    return shadows ? invalidateShadow : undefined;
  }, [batches, sites, hovered, selected, shadows, invalidateShadow]);

  useFrame(() => {
    if (!active.size && !animated.current.size) return;
    const now = performance.now();
    let changed = false;
    for (const site of sites) {
      const construction = active.get(site.spaceId);
      const elapsed = construction ? now - construction.event.createdAt : Infinity;
      const shape = construction && elapsed < construction.duration
        ? arcadeConstructionPose(elapsed, construction.duration, site.level) : settledPose;
      if (shape.t < 1) animated.current.add(site.spaceId);
      else if (!animated.current.delete(site.spaceId)) continue;
      place(site, shape, true);
      changed = true;
    }
    if (!changed) return;
    if (shadows) invalidateShadow();
  });

  // Hidden 1-instance proxies allow startup compileAsync to pre-compile every
  // development shader variant (including USE_INSTANCING + USE_INSTANCING_COLOR)
  // before the first purchase or upgrade occurs.
  const warmupProxy = useCallback((mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    mesh.setColorAt(0, WHITE);
  }, []);

  return <group name="royal-district-developments" userData={{ sites, slots }}>
    <group name="development-shader-warmup" visible={false}>
      <instancedMesh ref={warmupProxy} args={[kit.geometry.box, kit.materials.satin, 1]} visible={false}
        castShadow={shadows} receiveShadow={quality !== 'low'} dispose={null} raycast={NO_RAYCAST} />
      <instancedMesh ref={warmupProxy} args={[kit.geometry.box, kit.materials.glaze, 1]} visible={false}
        castShadow={shadows} receiveShadow={quality !== 'low'} dispose={null} raycast={NO_RAYCAST} />
      <instancedMesh ref={warmupProxy} args={[kit.geometry.box, kit.materials.gilt, 1]} visible={false}
        dispose={null} raycast={NO_RAYCAST} />
      <instancedMesh ref={warmupProxy} args={[kit.geometry.box, kit.materials.glass, 1]} visible={false}
        dispose={null} raycast={NO_RAYCAST} />
      <instancedMesh ref={warmupProxy} args={[kit.geometry.box, pondMaterial, 1]} visible={false}
        dispose={null} raycast={NO_RAYCAST} />
    </group>
    <ContactOcclusion contacts={contacts} capacity={streets.length} />
    {batches.map(([name, pieces]) => {
      const { shape, finish } = pieces[0];
      const glazed = finish === 'satin' && ['gable', 'swept', 'butterfly', 'barrel', 'hip', 'mansard', 'dome'].includes(shape);
      const material = name === 'glass-plinth' ? pondMaterial : kit.materials[glazed ? 'glaze' : finish];
      return <DevelopmentPart key={name} name={name} geometry={kit.geometry[shape]} material={material} count={pieces.length}
        castShadow={shadows && finish === 'satin'} receiveShadow={quality !== 'low' && finish === 'satin'} meshes={meshes} />;
    })}
  </group>;
}

type BurstGeometry = { ring: THREE.RingGeometry; crown: THREE.RingGeometry; spark: THREE.OctahedronGeometry };

function ConstructionBurst({ site, construction, quality, geometry }: {
  site: Site & ReturnType<typeof arcadePlotPlacement>; construction: Construction; quality: string; geometry: BurstGeometry;
}) {
  const { event, duration } = construction;
  const level = event.developmentLevel!;
  const hotel = level === 3;
  const count = quality === 'low' || level === 0 ? 0 : (quality === 'high' ? 6 : 4) + level * 2;
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>>(null);
  const crown = useRef<THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>>(null);
  const sparks = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useLayoutEffect(() => {
    const mesh = sparks.current;
    if (!mesh) return;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return () => releaseInstanceBuffers(mesh);
  }, [count]);
  useFrame(() => {
    const progress = (performance.now() - event.createdAt) / duration;
    if (!group.current || !ring.current) return;
    group.current.visible = progress < 1;
    if (progress >= 1) return;
    const strength = level === 1 ? 1 - smoothStep(progress) : Math.sin(progress * Math.PI);
    ring.current.scale.set(.68 + progress * .22, .28 + progress * .16, 1);
    ring.current.material.opacity = strength * (level === 0 ? .46 : .84);
    if (crown.current) {
      const reveal = smoothStep((progress - .38) / .62);
      crown.current.position.y = .37 + reveal * 1.32;
      crown.current.scale.set(.43 + reveal * .34, .27 + reveal * .22, 1);
      crown.current.material.opacity = Math.sin(reveal * Math.PI) * .74;
    }
    if (sparks.current) {
      for (let i = 0; i < count; i++) {
        const angle = i * Math.PI * 2 / count + progress * (level > 1 ? 1.2 : .45);
        const loft = level === 1 ? .31 * Math.sin(Math.PI * progress) : (level === 2 ? .62 : 1.3) * smoothStep(progress);
        dummy.position.set(Math.cos(angle) * (.27 + progress * .58), .09 + loft * (.65 + (i % 4) * .14),
          Math.sin(angle) * (.15 + progress * .29));
        dummy.rotation.set(progress * 2, angle, i);
        dummy.scale.setScalar(strength * (i % 3 === 0 ? .076 : .043));
        dummy.updateMatrix();
        sparks.current.setMatrixAt(i, dummy.matrix);
      }
      sparks.current.instanceMatrix.needsUpdate = true;
    }
  });
  return <group ref={group} position={site.position} rotation={[0, site.rotationY, 0]}
    name={`arcade-construction-${site.spaceId}`} userData={{ spaceId: site.spaceId, level: event.developmentLevel }}>
    <mesh ref={ring} geometry={geometry.ring} position={[0, .118, 0]} rotation={[-Math.PI / 2, 0, 0]} dispose={null} raycast={NO_RAYCAST}>
      <meshBasicMaterial color={hotel ? '#fff2aa' : '#ffcb61'} transparent opacity={0} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} forceSinglePass />
    </mesh>
    {hotel && <mesh ref={crown} geometry={geometry.crown} rotation={[-Math.PI / 2, 0, 0]} dispose={null} raycast={NO_RAYCAST}>
      <meshBasicMaterial color="#ffe47f" transparent opacity={0} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} forceSinglePass />
    </mesh>}
    {count > 0 && <instancedMesh ref={sparks} args={[geometry.spark, undefined, count]} frustumCulled={false} dispose={null} raycast={NO_RAYCAST}>
      <meshBasicMaterial color={level === 1 ? '#dfb994' : '#ffe5a4'} toneMapped={false} />
    </instancedMesh>}
  </group>;
}

export function ArcadePropertyLots({ quality, reduced, visible }: { quality: string; reduced: boolean; visible: boolean }) {
  const events = usePresentationEvents();
  const properties = useSceneState(s => s.properties);
  const colors = useSceneState(s => s.players.map(player => `${player.id}:${player.color}`).join('|'));
  const hovered = useSceneState(s => s.hoveredSpaceId);
  const selected = useSceneState(s => s.selectedSpaceId);
  const speed = useSceneState(s => s.gameSpeed);
  const mountedAt = useRef(performance.now());
  const burstGeometry = useMemo<BurstGeometry>(() => ({
    ring: new THREE.RingGeometry(.92, 1, 32),
    crown: new THREE.RingGeometry(.90, 1, 32),
    spark: new THREE.OctahedronGeometry(1, 0),
  }), []);
  useEffect(() => () => Object.values(burstGeometry).forEach(shape => shape.dispose()), [burstGeometry]);
  const sites = useMemo(() => {
    const ownerColors = new Map(colors.split('|').map(entry => entry.split(':') as [string, string]));
    return streets.flatMap(({ id: spaceId }): Site[] => {
      const property = properties[spaceId];
      if (!property || property.ownerId === null || property.developmentLevel === undefined) return [];
      return [{
        color: ownerColors.get(String(property.ownerId)) ?? unassignedDevelopmentColor,
        ownerId: property.ownerId,
        mortgaged: property.isMortgaged,
        level: property.developmentLevel,
        spaceId,
      }];
    });
  }, [colors, properties]);
  const active = useMemo(() => {
    const result = new Map<number, Construction>();
    if (reduced || !visible) return result;
    const now = performance.now();
    for (const event of events) {
      if (event.kind !== 'construction' || event.createdAt < mountedAt.current || event.spaceId === undefined || event.developmentLevel === undefined) continue;
      const property = properties[event.spaceId];
      if (!property || property.ownerId !== event.playerId || property.developmentLevel !== event.developmentLevel) continue;
      const duration = ARCADE_CONSTRUCTION_MS[event.developmentLevel] / speed;
      if (now - event.createdAt >= duration) continue;
      result.set(event.spaceId, { event, duration });
    }
    return result;
  }, [events, properties, reduced, speed, visible]);
  return <group name="arcade-property-buildings">
    <PropertyBatch sites={sites} quality={quality} active={active} hovered={hovered} selected={selected} />
    <group name="construction-burst-warmup" visible={false}>
      <mesh geometry={burstGeometry.ring} visible={false} dispose={null} raycast={NO_RAYCAST}>
        <meshBasicMaterial color="#ffcb61" transparent opacity={0} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} forceSinglePass />
      </mesh>
      <instancedMesh args={[burstGeometry.spark, undefined, 1]} visible={false} dispose={null} raycast={NO_RAYCAST}>
        <meshBasicMaterial color="#ffe5a4" toneMapped={false} />
      </instancedMesh>
    </group>
    {sites.flatMap(site => {
      const construction = active.get(site.spaceId);
      const pose = arcadePlotPlacement(site.spaceId, hovered, selected);
      return construction ? <ConstructionBurst key={construction.event.id} site={{ ...site, ...pose }}
        construction={construction} quality={quality} geometry={burstGeometry} /> : [];
    })}
  </group>;
}
