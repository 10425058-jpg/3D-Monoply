import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { mayAnimateEnvironment } from './environmentMotion';

export function useEnvironmentTime(enabled = true) {
  const time = useMemo(() => ({ value: 0 }), []);
  useFrame((_, delta) => { if (mayAnimateEnvironment(enabled)) time.value += Math.min(delta, .1); });
  return time;
}
