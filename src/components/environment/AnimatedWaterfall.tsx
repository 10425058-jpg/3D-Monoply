import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { environmentModelUrl } from './GltfEnvironmentModel';
import { ROYAL_SUN_DIRECTION } from './royalDaylight';
import { waterfallProfile } from './waterfallProfile';
import { SIMPLE_WATER, waterLighting } from './waterShading';

function waterRibbon(parts: { points: THREE.Vector3[]; across?: THREE.Vector3 }[], width: number, columns: number) {
  const positions: number[] = [], uv: number[] = [], cascade: number[] = [], indices: number[] = [];
  for (const { points, across } of parts) {
    const start = positions.length / 3;
    const count = across ? columns : 4;
    for (const [row, point] of points.entries()) {
      const t = row / (points.length - 1);
      const tangent = points[Math.min(row + 1, points.length - 1)].clone().sub(points[Math.max(0, row - 1)]);
      const sideways = across ?? new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      const outward = new THREE.Vector3(sideways.z, 0, -sideways.x);
      for (let col = 0; col < count; col++) {
        const u = col / (count - 1);
        const profile = across ? waterfallProfile(t, u, width) : { sideways: (u - .5) * width * .85, bulge: 0, vertical: 0 };
        positions.push(point.x + sideways.x * profile.sideways + outward.x * profile.bulge, point.y + profile.vertical,
          point.z + sideways.z * profile.sideways + outward.z * profile.bulge);
        uv.push(u, t);
        cascade.push(across ? 1 : 0);
        if (row && col) {
          const n = start + row * count + col;
          indices.push(n - count - 1, n - count, n - 1, n - count, n, n - 1);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('cascade', new THREE.Float32BufferAttribute(cascade, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += .055;
  return geometry;
}

function waterfallMist(sites: THREE.Vector3[], width: number, landsInPool: boolean) {
  const positions: number[] = [], corners: number[] = [], sizes: number[] = [], roles: number[] = [], indices: number[] = [];
  sites.forEach((point, index) => {
    const role = index === 0 ? 0 : landsInPool ? 2 : 1;
    for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      positions.push(...point.toArray());
      corners.push(...corner);
      sizes.push(width * (role === 0 ? .65 : 1.35), width * (role === 0 ? .21 : role === 2 ? .40 : .96));
      roles.push(role);
    }
    const n = index * 4;
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('corner', new THREE.Float32BufferAttribute(corners, 2));
  geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 2));
  geometry.setAttribute('mistRole', new THREE.Float32BufferAttribute(roles, 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += width * 1.75;
  return geometry;
}

/** One convex curtain and a small mist batch, driven by the exported outlet
 * anchors and the world's shared water clock. */
export function AnimatedWaterfall({ file, variant, time, low, name, landsInPool = false }: {
  file: string; variant: 'left' | 'right'; time: THREE.IUniform<number>; low: boolean; name?: string; landsInPool?: boolean;
}) {
  const { scene } = useGLTF(environmentModelUrl(file));
  const { geometry, mist, bakedChannel } = useMemo(() => {
    scene.updateMatrixWorld(true);
    const anchor = (prefix: string) => {
      let found: THREE.Object3D | undefined;
      scene.traverse(object => { if (object.name.startsWith(prefix)) found = object; });
      if (!found) throw new Error(`Missing GLB effect anchor ${prefix}: ${file}`);
      return found;
    };
    const origin = anchor(`waterfall_origin_${variant}`);
    const source = origin.getWorldPosition(new THREE.Vector3());
    const end = anchor(`waterfall_end_${variant}`).getWorldPosition(new THREE.Vector3());
    const bakedChannel = origin.userData.bakedChannel === true;
    const scale = Number(origin.userData.cascadeScale) || 1;
    const outward = (bakedChannel ? new THREE.Vector3(end.x - source.x, 0, end.z - source.z)
      : new THREE.Vector3(source.x, 0, source.z)).normalize();
    const lip = source.clone().addScaledVector(outward, .48 * scale);
    lip.y -= .27 * scale;
    const middle = source.clone().lerp(end, .46).addScaledVector(outward, .74 * scale);
    const curve = new THREE.CatmullRomCurve3([source, lip, middle, end]);
    const across = new THREE.Vector3(-outward.z, 0, outward.x);
    const width = Number(origin.userData.width) || 1.2;
    const parts: { points: THREE.Vector3[]; across?: THREE.Vector3 }[] = [{ points: curve.getPoints(low ? 16 : 28), across }];
    if (!bakedChannel) {
      const river: THREE.Vector3[] = [];
      scene.traverse(object => {
        const match = object.name.match(new RegExp(`^watercourse_(\\d+).*_${variant}`));
        if (match) river[Number(match[1])] = object.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, .025, 0));
      });
      const sign = Math.sign(source.x);
      const fallback = [new THREE.Vector3(sign * 2.7, .11, 1.5), new THREE.Vector3(sign * 3.6, .10, 2.5),
        new THREE.Vector3(sign * 4.6, .09, 3.4), source];
      const points = river.filter(Boolean);
      parts.push({ points: points.length < 2 ? fallback : points });
    }
    const sites = [source, landsInPool ? end.clone().add(new THREE.Vector3(0, .19, 0)) : curve.getPoint(.92)];
    if (!low && !landsInPool) sites.push(end.clone().addScaledVector(across, width * .20));
    return { geometry: waterRibbon(parts, width, low ? 9 : 13), mist: waterfallMist(sites, width, landsInPool), bakedChannel };
  }, [scene, file, variant, low, landsInPool]);
  const uniforms = useMemo(() => ({
    uTime: time, uWaterSun: { value: ROYAL_SUN_DIRECTION }, uLanding: { value: Number(landsInPool) },
    uChannelScale: { value: bakedChannel ? .68 : 1 },
  }), [time, landsInPool, bakedChannel]);
  useEffect(() => () => { geometry.dispose(); mist.dispose(); }, [geometry, mist]);

  return <group name={name ?? `waterfall-${variant}`}>
    <mesh geometry={geometry} raycast={() => {}}>
      <shaderMaterial uniforms={uniforms} defines={low ? SIMPLE_WATER : undefined} transparent depthWrite={false} side={THREE.DoubleSide} forceSinglePass
        vertexShader={/* glsl */`
          attribute float cascade;
          varying float vCascade;
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vWorld;
          void main() {
            vUv = uv;
            vCascade = cascade;
            vec4 world = modelMatrix * vec4(position, 1.);
            vWorld = world.xyz;
            vNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * world;
          }`}
        fragmentShader={/* glsl */`
          uniform float uTime;
          uniform float uLanding;
          uniform float uChannelScale;
          varying float vCascade;
          varying vec2 vUv;
          varying vec3 vNormal;
          varying vec3 vWorld;
          ${waterLighting}
          void main() {
            vec3 view = normalize(cameraPosition - vWorld);
            vec3 n = normalize(vNormal);
            float downstream = vUv.y * (1.10 + .57 * vUv.y);
            if (vCascade < .5) {
              // Legacy outlets still supply a separate upstream ribbon.
              float alpha = curtainColor(vec2(vUv.x, downstream), uTime * .56, n, view).a;
              gl_FragColor = vec4(poolColor(vWorld.xz, uTime, .56, view), alpha);
            } else {
              float bank = min(vUv.x, 1. - vUv.x);
              float core = smoothstep(.04, .44, bank);
              // Keep the broad cross-sheet variation fixed. Only the pulse
              // moves, following downstream distance along the authored fall.
              float sheet = .5 + .5 * cos(vUv.x * 16. + .42);
              float pulse = .5 + .5 * sin((downstream - uTime * .56) * 19. + vUv.x * 4.);
              float lit = .85 + .15 * abs(dot(n, uWaterSun));
              vec3 color = mix(deepWater, shallowWater, .34 + .27 * core + .10 * sheet + .055 * pulse) * lit;
              color = mix(color, whiteWater, .035 + .11 * sheet * pulse);
              color += waterReflection(n, view, 26.) * .39;

              float bend = smoothstep(0., .16, vUv.y);
              if (vUv.y < .16) {
                float shallows = uChannelScale < 1. ? .50 + .30 * (1. - core) : .56;
                vec3 channel = poolColor(vWorld.xz * uChannelScale, uTime, shallows, view);
                color = mix(channel, color, bend);
              }
              // A soft patch of aeration forms at the bend and a second patch
              // appears at the bottom only when the fall lands in a pool.
              float crest = smoothstep(.01, .032, vUv.y) * (1. - smoothstep(.045, .095, vUv.y));
              float impact = smoothstep(.84, .98, vUv.y) * uLanding;
              color = mix(color, whiteWater, (crest * (.07 + .15 * sheet) + impact * .23) * (.65 + .35 * pulse));

              float edge = smoothstep(0., mix(.05, .13, bend), bank);
              float tail = 1. - smoothstep(mix(.69 + .07 * core, .92, uLanding), 1., vUv.y);
              float opacity = mix(.95, .76 + .10 * core + .025 * pulse, bend);
              gl_FragColor = vec4(color, edge * tail * opacity);
            }
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`} />
    </mesh>
    <mesh geometry={mist} raycast={() => {}}>
      <shaderMaterial uniforms={uniforms} transparent depthWrite={false}
        vertexShader={/* glsl */`
          attribute vec2 corner;
          attribute vec2 size;
          attribute float mistRole;
          varying vec2 vUv;
          varying float vRole;
          void main() {
            vUv = corner;
            vRole = mistRole;
            vec4 mv = modelViewMatrix * vec4(position, 1.);
            mv.xy += corner * size * length(modelMatrix[0].xyz);
            gl_Position = projectionMatrix * mv;
          }`}
        fragmentShader={/* glsl */`
          uniform float uTime;
          varying vec2 vUv;
          varying float vRole;
          void main() {
            vec2 p = vUv;
            p.x += sin(p.y * 3. + uTime * .73) * .14;
            float radius = dot(p, p);
            float cloud = exp(-radius * 3.6) * (1. - smoothstep(.37, 1., radius));
            float puffs = .66 + .34 * sin(p.x * 10. - p.y * 8. - uTime * 2.);
            float opacity = vRole < .5 ? .16 : vRole < 1.5 ? .24 : .44;
            gl_FragColor = vec4(.70, .87, .96, cloud * opacity * puffs);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`} />
    </mesh>
  </group>;
}
