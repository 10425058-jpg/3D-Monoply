import { useMemo } from 'react';
import { DoubleSide, type IUniform } from 'three';
import { ROYAL_SUN_DIRECTION } from './royalDaylight';
import { CURTAIN_U, SIMPLE_WATER, waterLighting } from './waterShading';

// Both terrace batches pack waterfall, pool and whitewater UVs into the same
// three bands. Vertex alpha retains their authored endpoints and splash shapes.
export function TerraceWater({ time, low }: { time: IUniform<number>; low: boolean }) {
  const uniforms = useMemo(() => ({ uTime: time, uWaterSun: { value: ROYAL_SUN_DIRECTION } }), [time]);
  return <shaderMaterial key={Number(low)} uniforms={uniforms} defines={low ? SIMPLE_WATER : undefined}
    vertexColors transparent depthWrite={false} side={DoubleSide} forceSinglePass
    vertexShader={/* glsl */`
      varying vec2 vFlow;
      varying vec4 vTint;
      varying vec3 vWorld;
      varying vec3 vNormal;
      void main() {
        vFlow = uv;
        vTint = color;
        vec4 world = modelMatrix * vec4(position, 1.);
        vWorld = world.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`}
    fragmentShader={/* glsl */`
      uniform float uTime;
      varying vec2 vFlow;
      varying vec4 vTint;
      varying vec3 vWorld;
      varying vec3 vNormal;
      ${waterLighting}

      void main() {
        vec3 view = normalize(cameraPosition - vWorld);
        vec3 color;
        float alpha = vTint.a;
        if (vFlow.x <= ${CURTAIN_U}) {
          float across = vFlow.x / ${CURTAIN_U};
          vec3 n = normalize(vNormal);
          // The normal tracks the tilt from the shallow inlet to the fall.
          float spill = smoothstep(.025, .50, 1. - abs(n.y));
          vec4 liquid = curtainColor(vec2(across, vFlow.y), uTime * .59, n, view, spill);
          color = liquid.rgb * vTint.rgb;
          alpha *= liquid.a * smoothstep(0., .11, min(across, 1. - across));
        } else if (vFlow.x < .934) {
          // The pool center is blue-green. The authored vertex tint lifts the
          // perimeter so the shallow ledge stays visible through the surface.
          float shallow = clamp((1. - vTint.r) * 2.1 + .19, .12, .94);
          color = poolColor(vWorld.xz, uTime, shallow, view);
          alpha = .58 + .32 * alpha;
        } else {
          float turbulence = sin(vFlow.y * 15. - uTime * 3.5) * cos(vWorld.x * 14. + vWorld.z * 17.);
          color = mix(vec3(.22, .62, .75), whiteWater, .67 + turbulence * .23);
          alpha *= .50 + turbulence * .23;
        }
        gl_FragColor = vec4(color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`} />;
}
