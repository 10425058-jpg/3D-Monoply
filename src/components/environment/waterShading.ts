// UV bands shared by the board and mascot terrace meshes.
export const CURTAIN_U = .675;
export const POOL_U = [.721, .917] as const;
export const FOAM_U = .957;
export const SIMPLE_WATER = { ROYAL_WATER_SIMPLE: 1 };

// Shared linear-light palette and analytic reflections. The displaced normal
// reflects a broad sky lobe and the directional key with no scene texture.
export const waterLighting = /* glsl */`
  uniform vec3 uWaterSun;

  const vec3 deepWater = vec3(.014, .21, .31);
  const vec3 shallowWater = vec3(.047, .50, .51);
  const vec3 whiteWater = vec3(.82, 1.03, 1.04);

  vec3 waterReflection(vec3 n, vec3 view, float spread) {
    n = faceforward(n, -view, n);
    float grazing = 1. - clamp(dot(n, view), 0., 1.);
    float fresnel = grazing * grazing * grazing;
    float bright = max(0., dot(n, normalize(uWaterSun + view)));
    #ifdef ROYAL_WATER_SIMPLE
      float highlight = smoothstep(.91, .99, bright) * .64;
    #else
      float highlight = pow(bright, spread);
    #endif
    return vec3(.27, .45, .68) * fresnel * .64 + vec3(.95, .86, .62) * highlight * .50;
  }

  vec3 poolColor(vec2 p, float time, float shallow, vec3 view) {
    float a = dot(p, vec2(12., 7.)) - time * 1.9;
    float b = dot(p, vec2(-6., 15.)) + time * 1.45;
    #ifdef ROYAL_WATER_SIMPLE
      float wave = sin(a) * sin(b);
      vec3 base = mix(deepWater, shallowWater, clamp(shallow + .12 * wave, 0., 1.));
      return base + vec3(.07, .12, .12) * smoothstep(.48, .96, wave)
        + waterReflection(vec3(.03 * wave, 1., .0), view, 44.) * .62;
    #else
    float bend = sin(b * .43);
    float waveA = sin(a + bend * 1.2);
    float waveB = sin(b);
    float crossing = waveA * waveB;
    vec3 n = normalize(vec3(cos(a + bend), 15., cos(b)));
    float depth = clamp(shallow + .09 * crossing, 0., 1.);
    vec3 base = mix(deepWater, shallowWater, depth);
    // Thin intersecting caustics show through in the shallows. Fade above the
    // screen-space Nyquist limit instead of turning fine waves into sparkles.
    float detail = 1. - smoothstep(.38, 1.3, max(fwidth(a), fwidth(b)));
    float filament = 1. - abs(waveA * .81 + waveB * .66);
    float caustic = smoothstep(.86, .98, filament) * (.3 + .7 * abs(waveB)) * detail * depth;
    return base + vec3(.065, .12, .105) * caustic + waterReflection(n, view, 44.) * .62;
    #endif
  }

  vec4 curtainColor(vec2 flow, float time, vec3 n, vec3 view) {
    float t = flow.y - time;
    float roll = sin(t * 8. + flow.x * 8.) + .48 * sin(t * 17. - flow.x * 13.);
    float x = flow.x * 42. + roll * 1.9;
    #ifndef ROYAL_WATER_SIMPLE
      x += sin(flow.x * 14. + t * 6.3) * 1.45;
    #endif
    float sheet = .5 + .5 * sin(x);
    float surge = .5 + .5 * sin(t * 13. + flow.x * 11. + sheet * 1.6);
    float pearl = smoothstep(.64, 1., sheet) * (.08 + .39 * surge);
    #ifndef ROYAL_WATER_SIMPLE
      float threads = .5 + .5 * sin(x * 2.35 - t * 19. + .8 * sin(t * 14.));
      float fine = 1. - smoothstep(.35, 1.65, fwidth(x) * 2.35);
      pearl += smoothstep(.77, 1., threads) * (.15 + surge * .16) * fine;
    #endif
    float lit = .74 + .26 * abs(dot(n, uWaterSun));
    vec3 color = mix(deepWater, shallowWater, sheet * .6 + .23) * lit;
    color = mix(color, whiteWater, pearl) + waterReflection(n, view, 26.) * (.34 + .4 * sheet);
    float edge = .11 + .028 * roll;
    float shape = smoothstep(0., edge, flow.x) * smoothstep(0., edge, 1. - flow.x);
    return vec4(color, shape * (.69 + .25 * sheet));
  }

  float advancingRipple(float radius, float time, float seed) {
    float wave = fract(radius * 2.8 - time * .63 + seed);
    return smoothstep(.66, .81, wave) * (1. - smoothstep(.83, .99, wave))
      * (1. - smoothstep(.06, .16, fwidth(radius)));
  }
`;
