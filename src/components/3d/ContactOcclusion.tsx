import { useLayoutEffect, useRef, type RefObject } from 'react';
import * as THREE from 'three';
import { releaseInstanceBuffers } from '../environment/instanceResources';

// Ground-local ambient contact: one instanced draw, no depth/scene pass.
// Castle upgrades retain the footprint; animated canopies remain untouched.
export type Contact = readonly [x: number, y: number, z: number, width: number, depth: number, yaw?: number];

const CONTACTS: readonly Contact[] = [
  [-4.8, .465, -2.6, 2, 2], [4.8, .465, -2.6, 2, 2],
  [-2.8, .465, -1.8, 1.7, 1.7], [2.8, .465, -1.8, 1.7, 1.7],
  [-3.2, .375, 2, 1.7, 1.7], [3.2, .375, 2, 1.7, 1.7],
  [-5.4, .345, 5.8, 1.9, 1.9], [5.4, .345, 5.8, 1.9, 1.9],
  [-2.4, .465, -.6, 1.3, 1.3], [2.4, .465, -.6, 1.3, 1.3],
  [-1.8, .345, 2.6, 1.2, 1.2], [1.8, .345, 2.6, 1.2, 1.2],
  [-1.8, .345, 5.8, 1.2, 1.2], [1.8, .345, 5.8, 1.2, 1.2],
  [0, .465, -1.8, 10.3, 6.4],
];

export function ContactOcclusion({ contacts = CONTACTS, dynamic, capacity }: {
  contacts?: readonly Contact[]; dynamic?: RefObject<THREE.InstancedMesh>; capacity?: number;
}) {
  const local = useRef<THREE.InstancedMesh>(null);
  const mesh = dynamic ?? local;
  const maxCount = Math.max(1, capacity ?? contacts.length);
  useLayoutEffect(() => {
    const instance = mesh.current!;
    if (dynamic || capacity !== undefined) instance.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return () => releaseInstanceBuffers(instance);
  }, [maxCount, dynamic, capacity, mesh]);
  useLayoutEffect(() => {
    const instance = mesh.current!;
    instance.count = contacts.length;
    instance.visible = contacts.length > 0;
    if (contacts.length === 0) return;
    const dummy = new THREE.Object3D();
    contacts.forEach(([x, y, z, width, depth, yaw = 0], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(-Math.PI / 2, yaw, 0, 'YXZ');
      dummy.scale.set(width, depth, 1); dummy.updateMatrix();
      instance.setMatrixAt(i, dummy.matrix);
    });
    instance.instanceMatrix.clearUpdateRanges();
    instance.instanceMatrix.addUpdateRange(0, contacts.length * 16);
    instance.instanceMatrix.needsUpdate = true;
    instance.computeBoundingSphere();
  }, [contacts, mesh]);
  return <instancedMesh ref={mesh} args={[undefined, undefined, maxCount]} count={contacts.length} visible={contacts.length > 0} frustumCulled={!dynamic} raycast={() => {}}>
    <planeGeometry args={[1, 1]} />
    <shaderMaterial transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1}
      vertexShader={`varying vec2 contactUv;
        void main() { contactUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`}
      fragmentShader={`varying vec2 contactUv;
        void main() {
          vec2 centered = (contactUv - .5) * 2.;
          float radius = dot(centered, centered);
          float core = 1. - smoothstep(.04, .65, radius);
          float penumbra = 1. - smoothstep(.12, 1., radius);
          gl_FragColor = vec4(.042, .035, .055, core * .22 + penumbra * .12);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`} />
  </instancedMesh>;
}
