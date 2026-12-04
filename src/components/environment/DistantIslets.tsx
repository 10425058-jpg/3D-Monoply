import { useEffect, useMemo } from 'react';
import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { DISTANT_ISLETS } from './atmosphereLayout';
import { DistantTerrainMaterial } from './DistantTerrainMaterial';
import { variation } from './environmentLayout';

function createIslets() {
  const positions: number[] = [], colors: number[] = [], opacity: number[] = [], indices: number[] = [];
  const sides = 12;
  const strata = [
    { radius: .86, height: .15, color: '#8ca19c', alpha: .88 },
    { radius: 1, height: -.03, color: '#9695ad', alpha: .88 },
    { radius: .89, height: -.22, color: '#76778f', alpha: .78 },
    { radius: .67, height: -.49, color: '#8580a3', alpha: .58 },
    { radius: .30, height: -.78, color: '#77739e', alpha: .30 },
  ];
  const cap = new Color('#a1aaa8');
  const tint = new Color();
  DISTANT_ISLETS.forEach(({ position: [x, y, z], size }, i) => {
    const base = positions.length / 3;
    const seed = 571 + i * 11;
    const rotation = variation(i, 79) * Math.PI * 2;
    const stretch = .60 + variation(i, 81) * .33;
    strata.forEach(({ radius, height, color, alpha }, ring) => {
      for (let side = 0; side < sides; side++) {
        const angle = rotation + side / sides * Math.PI * 2;
        const rim = .81 + variation(side, seed) * .27 + variation(side, seed + ring) * .13;
        positions.push(x + (Math.cos(angle) * radius * rim + height * .24) * size,
          y + (height + (variation(side, seed + 1) - .5) * .17) * size,
          z + (Math.sin(angle) * radius * rim * stretch - height * .20) * size);
        tint.set(color).multiplyScalar(.86 + variation(side, seed + 2) * .29);
        colors.push(tint.r, tint.g, tint.b);
        opacity.push(alpha);

        const a = base + ring * sides + side;
        const b = base + ring * sides + (side + 1) % sides;
        if (ring < strata.length - 1) indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    });
    const top = positions.length / 3;
    positions.push(x - size * .16, y + size * (.27 + variation(i, 207) * .21), z + size * .11);
    colors.push(cap.r, cap.g, cap.b);
    opacity.push(.87);
    const tip = positions.length / 3;
    positions.push(x - size * .29, y - size * .88, z + size * .18);
    tint.set('#8f85b3');
    colors.push(tint.r, tint.g, tint.b);
    opacity.push(.06);
    const bottom = base + (strata.length - 1) * sides;
    for (let side = 0; side < sides; side++) {
      const next = (side + 1) % sides;
      indices.push(top, base + next, base + side, bottom + side, bottom + next, tip);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('terrainOpacity', new Float32BufferAttribute(opacity, 1));
  geometry.setIndex(indices);
  return geometry;
}

export function DistantIslets() {
  const geometry = useMemo(createIslets, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} name="distant-islets" renderOrder={-1} raycast={() => {}}>
    <DistantTerrainMaterial />
  </mesh>;
}
