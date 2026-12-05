import { Vector3 } from 'three';

export const ROYAL_SUN_POSITION: [number, number, number] = [-15, 26, 14];
export const ROYAL_SUN_DIRECTION = new Vector3(...ROYAL_SUN_POSITION).normalize();
