import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { finishEnvironmentMaterial, isScenicEnvironmentAsset } from './environmentMaterial';
import { releaseInstanceBuffers } from './instanceResources';
import { createInstanceVisibility } from './instanceVisibility';
import { environmentModelUrl } from '../../loading/sceneAssetUrls';
import { useCachedGpuModel } from './cachedGpuResources';
export { environmentModelUrl } from '../../loading/sceneAssetUrls';

export interface EnvironmentPlacement {
  position: [number, number, number];
  scale: number;
  rotation?: number;
}
/** Each exported material is one instanced draw, even for several distant copies.
 * GLB geometry/atlas stay in Drei's URL cache; background models never intercept
 * board input or join the board's real-time shadow pass.
 */
export function GltfEnvironmentModel({ file, placements, name, atmosphere = 0, waterTime }: {
  file: string; placements: readonly EnvironmentPlacement[]; name: string; atmosphere?: number; waterTime?: THREE.IUniform<number>;
}) {
  const { scene } = useGLTF(environmentModelUrl(file));
  useCachedGpuModel(scene);
  const group = useRef<THREE.Group>(null);
  const parts = useMemo(() => {
    scene.updateMatrixWorld(true);
    const result: { geometry: THREE.BufferGeometry; material: THREE.Material; matrix: THREE.Matrix4 }[] = [];
    scene.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      if (Array.isArray(object.material)) throw new Error(`Unsplit GLB material group: ${file}`);
      const fabric=file.startsWith('fantasy-airship') && object.material.name==='Ivory limestone' ? '#4979db' : undefined;
      // The board's decorative foundation/dressing keep their exact V6 finish.
      const scenic=isScenicEnvironmentAsset(file);
      const material = finishEnvironmentMaterial(object.material, atmosphere, fabric, scenic, waterTime, file.endsWith('-low.glb'));
      result.push({ geometry: object.geometry, material, matrix: object.matrixWorld.clone() });
    });
    return result;
  }, [scene, file, atmosphere, waterTime]);
  const culling = useMemo(() => {
    const bounds=new THREE.Box3().setFromObject(scene).getBoundingSphere(new THREE.Sphere());
    const transform=new THREE.Object3D();
    const spheres=placements.map(site=>{
      transform.position.fromArray(site.position);transform.rotation.set(0,site.rotation??0,0);
      transform.scale.setScalar(site.scale);transform.updateMatrix();
      return bounds.clone().applyMatrix4(transform.matrix);
    });
    return createInstanceVisibility(spheres);
  },[scene,placements,parts]);
  useFrame(({camera})=>{
    if(!group.current)return;
    const visible = culling.update(camera, group.current);
    if (!visible) return;
    const show = visible.length > 0;
    group.current.visible = show;
    if (placements.length === 1 || !show) {
      group.current.children.forEach(object => {
        if (object instanceof THREE.InstancedMesh) object.count = visible.length;
      });
      return;
    }
    group.current.children.forEach(object=>{
      if(!(object instanceof THREE.InstancedMesh))return;
      const matrices=object.userData.placementMatrices as THREE.Matrix4[]|undefined;
      if(!matrices)return;
      for (let slot = 0; slot < visible.length; slot++) object.setMatrixAt(slot, matrices[visible[slot]]);
      object.count = visible.length;
      object.instanceMatrix.clearUpdateRanges();
      object.instanceMatrix.addUpdateRange(0, visible.length * 16);
      object.instanceMatrix.needsUpdate = true;
    });
  });
  useEffect(() => () => { parts.forEach(part => part.material.dispose()); }, [parts]);
  return <group ref={group} name={name}>{parts.map((part, index) => <ModelPart key={index} {...part} placements={placements} />)}</group>;
}

function ModelPart({ geometry, material, matrix, placements }: {
  geometry: THREE.BufferGeometry; material: THREE.Material; matrix: THREE.Matrix4; placements: readonly EnvironmentPlacement[];
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const transform = new THREE.Object3D();
    const matrices:THREE.Matrix4[]=[];
    const instance = ref.current!;
    if (placements.length > 1) instance.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    placements.forEach((placement, index) => {
      transform.position.fromArray(placement.position);
      transform.rotation.set(0, placement.rotation ?? 0, 0);
      transform.scale.setScalar(placement.scale); transform.updateMatrix();
      const placed=transform.matrix.clone().multiply(matrix);
      matrices.push(placed);instance.setMatrixAt(index, placed);
    });
    instance.userData.placementMatrices=matrices;
    instance.instanceMatrix.needsUpdate = true; instance.computeBoundingSphere();
    // Instance buffers belong to this component; cached geometry/atlas do not.
    return () => { releaseInstanceBuffers(instance); };
  }, [placements, matrix]);
  return <instancedMesh ref={ref} args={[geometry, material, placements.length]} matrixAutoUpdate={false}
    frustumCulled={false} dispose={null} raycast={() => {}}
    castShadow={false} receiveShadow={false} />;
}
